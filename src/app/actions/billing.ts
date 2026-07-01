"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { configureLemonSqueezy } from "@/lib/lemonsqueezy";
import { createCheckout } from "@lemonsqueezy/lemonsqueezy.js";

export async function createCheckoutSession(
  planId: "STARTER" | "GROWTH" | "SCALE"
) {
  configureLemonSqueezy();

  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    throw new Error("Unauthorized");
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    include: { subscription: true },
  });

  if (!organization) {
    throw new Error("Organization not found");
  }

  // Ensure variants exist in .env
  const variantIdMap = {
    STARTER: process.env.LEMONSQUEEZY_STARTER_ANNUAL_VARIANT_ID,
    GROWTH: process.env.LEMONSQUEEZY_GROWTH_ANNUAL_VARIANT_ID,
    SCALE: process.env.LEMONSQUEEZY_SCALE_ANNUAL_VARIANT_ID,
  };

  const variantId = variantIdMap[planId];
  if (!variantId) {
    throw new Error(`Missing LemonSqueezy variant ID for plan ${planId}`);
  }

  // Need user email for checkout (ideally passed, or retrieved from clerk, but let's just pass a placeholder or get it)
  // The user said: "get from Clerk user object"
  // Let's import clerkClient
  const { clerkClient } = await import("@clerk/nextjs/server");
  const clerk = await clerkClient();
  const user = await clerk.users.getUser(userId);
  const userEmail = user.emailAddresses[0]?.emailAddress || "";

  const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const { data, error } = await createCheckout(
    process.env.LEMONSQUEEZY_STORE_ID!,
    variantId,
    {
      checkoutOptions: { embed: false },
      checkoutData: {
        email: userEmail,
        custom: { organization_id: organization.id },
      },
      productOptions: {
        redirectUrl: `${origin}/dashboard/billing?success=true`,
      },
    }
  );

  if (error || !data) {
    console.error("LemonSqueezy Checkout Error:", error);
    throw new Error("Failed to create checkout session");
  }

  redirect(data.data.attributes.url);
}

export async function createCustomerPortalSession() {
  configureLemonSqueezy();

  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    throw new Error("Unauthorized");
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    include: { subscription: true },
  });

  if (!organization || !organization.subscription) {
    throw new Error("Organization or subscription not found");
  }

  // The instructions specify:
  // LemonSqueezy customer portal URL format: https://app.lemonsqueezy.com/my-orders
  const customerPortalUrl = "https://app.lemonsqueezy.com/my-orders";
  
  // Could deep-link if needed, but the instructions just say redirect there.
  redirect(customerPortalUrl);
}
