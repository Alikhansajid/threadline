"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { configureLemonSqueezy } from "@/lib/lemonsqueezy";
import { createCheckout } from "@lemonsqueezy/lemonsqueezy.js";

export async function createCheckoutSession(
  planId: "PRO"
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
    PRO: process.env.LEMONSQUEEZY_PRO_MONTHLY_VARIANT_ID || process.env.LEMONSQUEEZY_GROWTH_ANNUAL_VARIANT_ID, // fallback for now
  };

  const variantId = variantIdMap[planId];
  if (!variantId) {
    throw new Error(`Missing LemonSqueezy variant ID for plan ${planId}`);
  }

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

  const customerPortalUrl = "https://app.lemonsqueezy.com/my-orders";
  
  redirect(customerPortalUrl);
}
