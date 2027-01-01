import { getOfficeMembership } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { billingSummary } from "@/lib/subscription-gate";
import { SuccessClient } from "./SuccessClient";

export default async function BillingSuccessPage() {
  const { user, isOwner, organization } = await getOfficeMembership();
  if (!isOwner) redirect("/dashboard/billing");
  if (organization.subscription?.status !== "ACTIVE" || !organization.subscription.lemonSqueezySubscriptionId) {
    return <section className="mx-auto max-w-lg space-y-4 p-8">
      <h1 className="text-xl font-bold">Subscription activation pending</h1>
      <p>We have no confirmation of an active subscription yet. If you just checked out, refresh in a moment before trying another payment.</p>
      <Link href="/dashboard/billing" className="text-emerald-800 underline">Check billing status</Link>
    </section>;
  }

  const userName =
    `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
    user?.email ||
    "Account Owner";

  return (
    <SuccessClient
      organizationName={organization.name}
      userEmail={user.email}
      userName={userName}
      subscriptionStatus={organization.subscription.status}
      currentPeriodEnd={billingSummary(organization.subscription, {
        monthly: process.env.LEMONSQUEEZY_PRO_MONTHLY_VARIANT_ID,
        yearly: process.env.LEMONSQUEEZY_PRO_YEARLY_VARIANT_ID,
      }).date}
    />
  );
}
