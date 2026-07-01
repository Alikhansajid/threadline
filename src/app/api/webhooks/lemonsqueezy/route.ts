import { NextResponse } from "next/server";
import { headers } from "next/headers";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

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
    let plan = "STARTER"; // You might want to map variant_id to plan names here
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

    // Determine plan from variant_id
    const variantId = subscriptionData.variant_id.toString();
    if (variantId === process.env.LEMONSQUEEZY_GROWTH_MONTHLY_VARIANT_ID) plan = "GROWTH";
    if (variantId === process.env.LEMONSQUEEZY_SCALE_MONTHLY_VARIANT_ID) plan = "SCALE";
    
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

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Webhook Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
