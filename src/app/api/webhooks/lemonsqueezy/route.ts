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

    const hmac = crypto.createHmac("sha256", secret);
    const digest = Buffer.from(hmac.update(rawBody).digest("hex"), "utf8");
    const signatureBuffer = Buffer.from(signature, "utf8");

    if (digest.length !== signatureBuffer.length || !crypto.timingSafeEqual(digest, signatureBuffer)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const eventName = payload.meta.event_name;
    const customData = payload.meta.custom_data;
    
    if (!customData || !customData.organization_id) {
      return NextResponse.json({ error: "Missing organization_id in custom_data" }, { status: 400 });
    }

    const orgId = customData.organization_id;
    const subscriptionData = payload.data.attributes;

    let status = "ACTIVE";
    const plan = "PRO"; // Only one plan exists
    let currentPeriodEnd = new Date(subscriptionData.renews_at || subscriptionData.ends_at);

    if (eventName === "subscription_created" || eventName === "subscription_updated") {
       if (subscriptionData.status === "active" || subscriptionData.status === "on_trial") {
         status = "ACTIVE";
       } else if (subscriptionData.status === "past_due") {
         status = "PAST_DUE";
       } else if (subscriptionData.status === "cancelled" || subscriptionData.status === "expired") {
         status = "CANCELED";
       }
    } else if (eventName === "subscription_cancelled") {
      status = "CANCELED";
    } else if (eventName === "subscription_payment_failed") {
      status = "PAST_DUE";
    } else if (eventName === "subscription_payment_success") {
      status = "ACTIVE";
    }
    
    await prisma.subscription.upsert({
      where: { organizationId: orgId },
      update: {
        status: status as any,
        plan: plan as any,
        lemonSqueezyCustomerId: subscriptionData.customer_id.toString(),
        lemonSqueezySubscriptionId: payload.data.id,
        currentPeriodEnd,
      },
      create: {
        organizationId: orgId,
        status: status as any,
        plan: plan as any,
        lemonSqueezyCustomerId: subscriptionData.customer_id.toString(),
        lemonSqueezySubscriptionId: payload.data.id,
        currentPeriodEnd,
      }
    });

    revalidateTag("subscription", { expire: 0 });

    if (eventName === "subscription_created" || eventName === "subscription_payment_success") {
      try {
        if (process.env.RESEND_API_KEY) {
          const org = await prisma.organization.findUnique({
            where: { id: orgId },
            include: {
              memberships: {
                where: { role: "OWNER" },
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
            const isYearly = (payload.data.attributes?.product_name || "").toLowerCase().includes("annual") || (payload.data.attributes?.variant_name || "").toLowerCase().includes("annual") || (payload.data.attributes?.variant_name || "").toLowerCase().includes("yearly");
            const emailData = paymentReceiptEmail({
              userName: `${owner.firstName || ""} ${owner.lastName || ""}`.trim() || owner.email,
              factoryName: org.name,
              planName: "Threadline Pro",
              amount: isYearly ? "$2,149.00 USD" : "$199.00 USD",
              period: isYearly ? "Annual (-10% Savings)" : "Monthly",
              dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/dashboard`,
            });
            await resend.emails.send({
              from: process.env.RESEND_FROM_EMAIL || "Threadline <notifications@threadline.app>",
              to: owner.email,
              subject: emailData.subject,
              html: emailData.html,
            });
          }
        }
      } catch (emailErr) {
        console.error("Failed to send payment receipt email in webhook:", emailErr);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Webhook Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
