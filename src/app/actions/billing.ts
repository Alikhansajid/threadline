"use server";

import { redirect } from "next/navigation";
import { configureLemonSqueezy } from "@/lib/lemonsqueezy";
import { createCheckout } from "@lemonsqueezy/lemonsqueezy.js";
import { getOfficeMembership } from "@/lib/auth-helpers";

export async function createCheckoutSession(plan: "monthly" | "yearly" = "monthly") {
  const { user, organization, isOwner } = await getOfficeMembership();
  if (!isOwner) throw new Error("Office owner required.");
  if (plan !== "monthly" && plan !== "yearly") throw new Error("Invalid billing interval.");
  if (organization.subscription?.lemonSqueezySubscriptionId &&
      organization.subscription.status !== "CANCELED") throw new Error("Manage the existing subscription.");
  configureLemonSqueezy();
  const userEmail = user.email;

  const variantId =
    plan === "yearly"
      ? process.env.LEMONSQUEEZY_PRO_YEARLY_VARIANT_ID!
      : process.env.LEMONSQUEEZY_PRO_MONTHLY_VARIANT_ID!;

  if (!variantId) {
    return { error: `LemonSqueezy ${plan} variant ID is not configured.` };
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const checkoutData = {
    checkoutData: {
      email: userEmail,
      ...(organization.subscription?.lemonSqueezyCustomerId ? { customerId: organization.subscription.lemonSqueezyCustomerId } : {}),
      custom: { organization_id: organization.id },
    },
    productOptions: {
      redirectUrl: `${origin}/dashboard/billing/success?plan=${plan}`,
    },
  };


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
  const { organization, isOwner } = await getOfficeMembership();
  if (!isOwner) throw new Error("Office owner required.");

  if (!organization.subscription) {
    throw new Error("Organization subscription not found");
  }

  const customerPortalUrl = "https://app.lemonsqueezy.com/my-orders";

  redirect(customerPortalUrl);
}
