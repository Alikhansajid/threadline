import { paidPeriodEnd } from "@/lib/subscription-gate";
import { billingEnvelope, billingState } from "@/lib/billing-events";
import { configureLemonSqueezy } from "@/lib/lemonsqueezy";
import { getSubscription } from "@lemonsqueezy/lemonsqueezy.js";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { revalidateTag } from "next/cache";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const headersList = await headers();
    const signature = headersList.get("x-signature") || "";
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET || "";

    if (!secret) return NextResponse.json({ error: "Webhook unavailable" }, { status: 503 });
    const hmac = crypto.createHmac("sha256", secret);
    const digest = Buffer.from(hmac.update(rawBody).digest("hex"), "utf8");
    const signatureBuffer = Buffer.from(signature, "utf8");

    if (digest.length !== signatureBuffer.length || !crypto.timingSafeEqual(digest, signatureBuffer)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const raw: unknown = JSON.parse(rawBody);
    const parsed = billingEnvelope.safeParse(raw);
    if (!parsed.success) return NextResponse.json({ ignored: true });
    const { meta, data } = parsed.data;
    const orgId = meta.custom_data.organization_id;
    const payment = meta.event_name === "subscription_payment_success" && data.type === "subscription-invoices";
    const lifecycle = data.type === "subscriptions" && [
      "subscription_created", "subscription_updated", "subscription_cancelled",
      "subscription_resumed", "subscription_expired", "subscription_paused", "subscription_unpaused",
    ].includes(meta.event_name);
    const subscriptionId = payment ? data.attributes.subscription_id : data.id;
    if ((!payment && !lifecycle) || !subscriptionId) return NextResponse.json({ ignored: true });

    const previous = await prisma.subscription.findUnique({ where: { organizationId: orgId } });
    if (!previous) return NextResponse.json({ error: "Office subscription missing" }, { status: 409 });
    const replacing = previous.lemonSqueezySubscriptionId !== subscriptionId;
    if (replacing && (meta.event_name !== "subscription_created" ||
        (previous.lemonSqueezySubscriptionId && previous.status !== "CANCELED"))) {
      return NextResponse.json({ ignored: true });
    }

    // Refresh the subscription itself. A payment event carries an invoice ID and can arrive late.
    configureLemonSqueezy();
    const live = await getSubscription(subscriptionId);
    if (live.error || !live.data) return NextResponse.json({ error: "Billing lookup failed" }, { status: 503 });
    const state = billingState(live.data.data, {
      id: subscriptionId, store: process.env.LEMONSQUEEZY_STORE_ID,
      monthly: process.env.LEMONSQUEEZY_PRO_MONTHLY_VARIANT_ID,
      yearly: process.env.LEMONSQUEEZY_PRO_YEARLY_VARIANT_ID,
      test: process.env.LEMONSQUEEZY_TEST_MODE === "true",
    });
    if (!state || state.lemonSqueezyCustomerId !== data.attributes.customer_id ||
        (replacing && state.status === "CANCELED")) return NextResponse.json({ ignored: true });
    if (previous.status === "PAST_DUE" && state.status === "PAST_DUE" && !replacing) {
      state.currentPeriodEnd = previous.currentPeriodEnd;
    }
    // Only the initial subscription or a new paid cycle can establish a period.
    // Ignore adjustments and delayed events when the provider has a newer date.
    let currentPeriodStart: Date | null = null;
    if (state.status === "ACTIVE") {
      const interval = state.billingInterval;
      const invoice = data.attributes;
      const paidCycle = payment && invoice.status === "paid" &&
        (invoice.billing_reason === "initial" || invoice.billing_reason === "renewal");
      const stamp = (paidCycle || meta.event_name === "subscription_created") ? invoice.created_at : null;
      const start = stamp ? new Date(stamp) : null;
      const samePlan = !replacing && previous.status === "ACTIVE" &&
        previous.lemonSqueezyVariantId === state.lemonSqueezyVariantId;
      const priorEnd = samePlan ? previous.currentPeriodEnd : null;
      const priorStart = samePlan ? previous.currentPeriodStart : null;
      currentPeriodStart = start && (!priorStart || start > priorStart) ? start : priorStart;
      if (priorEnd && state.currentPeriodEnd && state.currentPeriodEnd > priorEnd &&
          (!currentPeriodStart || currentPeriodStart < priorEnd)) currentPeriodStart = priorEnd;
      if (!state.currentPeriodEnd) {
        const calculated = start ? paidPeriodEnd(start, interval) : null;
        state.currentPeriodEnd = priorEnd && (!calculated || priorEnd > calculated) ? priorEnd : calculated;
      }
    }
    const write = await prisma.subscription.updateMany({
      where: { id: previous.id, organizationId: orgId, updatedAt: previous.updatedAt },
      data: { ...state, currentPeriodStart },
    });
    if (!write.count) return NextResponse.json({ error: "Concurrent billing update" }, { status: 503 });
    revalidateTag("subscription", { expire: 0 });

    if (payment && state.status === "ACTIVE" && data.attributes.status === "paid" && data.attributes.total_formatted) {
      try {
        if (process.env.RESEND_API_KEY) {
          const org = await prisma.organization.findUnique({
            where: { id: orgId },
            include: {
              memberships: {
                where: { role: "OWNER", deletedAt: null, user: { deletedAt: null } },
                include: { user: true },
                take: 1,
              },
            },
          });
          const owner = org?.memberships?.[0]?.user;
          if (org && owner?.email) {
            const { Resend } = await import("resend");
            const { paymentReceiptEmail } = await import("@/lib/email-templates");
            const resend = new Resend(process.env.RESEND_API_KEY);
            const isYearly = state.lemonSqueezyVariantId === process.env.LEMONSQUEEZY_PRO_YEARLY_VARIANT_ID;
            const emailData = paymentReceiptEmail({
              userName: `${owner.firstName || ""} ${owner.lastName || ""}`.trim() || owner.email,
              factoryName: org.name,
              planName: "Threadline Pro",
              amount: data.attributes.total_formatted,
              period: isYearly ? "Annual" : "Monthly",
              dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/dashboard`,
            });
            await resend.emails.send({
              from: process.env.RESEND_FROM_EMAIL || "Threadline <notifications@threadline.app>",
              to: owner.email,
              subject: emailData.subject,
              html: emailData.html,
            }, { idempotencyKey: "receipt-" + crypto.createHash("sha256").update(orgId + "/" + data.id).digest("hex") });
          }
        }
      } catch {
        console.error("Failed to send payment receipt email in webhook.");
      }
    }

    return NextResponse.json({ success: true });
  } catch {
    console.error("Billing event processing failed.");
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
