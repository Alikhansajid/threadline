"use server";

import { redirect } from "next/navigation";
import { configureLemonSqueezy } from "@/lib/lemonsqueezy";
import { createCheckout } from "@lemonsqueezy/lemonsqueezy.js";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { clerkClient } from "@clerk/nextjs/server";

export async function createCheckoutSession(plan: "monthly" | "yearly" = "monthly") {
  configureLemonSqueezy();

  const { userId, organization } = await getOrgContextWithRole();

  const clerk = await clerkClient();
  const clerkUser = await clerk.users.getUser(userId);
  const userEmail = clerkUser.emailAddresses[0]?.emailAddress;

  const variantId =
    plan === "yearly"
      ? process.env.LEMONSQUEEZY_PRO_YEARLY_VARIANT_ID!
      : process.env.LEMONSQUEEZY_PRO_MONTHLY_VARIANT_ID!;

  if (!variantId) {
    return { error: `LemonSqueezy ${plan} variant ID is not configured.` };
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const checkoutData: any = {
    checkoutData: {
      email: userEmail,
      custom: { organization_id: organization.id },
    },
    productOptions: {
      redirectUrl: `${origin}/dashboard/billing?success=true`,
    },
  };

  if (organization.subscription?.lemonSqueezyCustomerId) {
    checkoutData.checkoutData.customerId =
      organization.subscription.lemonSqueezyCustomerId;
  }

  const { data, error } = await createCheckout(
    process.env.LEMONSQUEEZY_STORE_ID!,
    variantId,
    checkoutData
  );

  if (error || !data) {
    return { error: "Failed to create checkout session. Please try again." };
  }

  redirect(data.data.attributes.url);
}

export async function createCustomerPortalSession() {
  configureLemonSqueezy();

  const { organization } = await getOrgContextWithRole();

  if (!organization.subscription) {
    throw new Error("Organization subscription not found");
  }

  const customerPortalUrl = "https://app.lemonsqueezy.com/my-orders";

  redirect(customerPortalUrl);
}
