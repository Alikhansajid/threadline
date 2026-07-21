import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CreditCard, AlertTriangle, Clock } from "lucide-react";
import { BillingClientWrapper } from "./ClientWrapper";
import { createCustomerPortalSession } from "@/app/actions/billing";
import { PricingCards } from "./PricingCards";

export default async function BillingPage(props: { searchParams: Promise<{ reason?: string }> }) {
  const searchParams = await props.searchParams;
  const reason = searchParams.reason;

  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/onboarding");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    include: { subscription: true },
  });

  if (!organization || !organization.subscription) {
    redirect("/onboarding");
  }

  const { subscription } = organization;
  const currentPlan = subscription.plan;
  const status = subscription.status;

  const isTrialing = status === "TRIALING";
  const isPastDue = status === "PAST_DUE";
  const isActive = status === "ACTIVE";

  let trialDaysRemaining = 0;
  if (isTrialing && subscription.trialEndsAt) {
    const diffTime = new Date(subscription.trialEndsAt).getTime() - new Date().getTime();
    trialDaysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }


  const isLockedOut = ["trial_expired", "payment_failed", "canceled"].includes(reason || "");

  let lockoutTitle = "";
  let lockoutMessage = "";
  if (reason === "trial_expired") {
    lockoutTitle = "Your 14-day free trial has ended.";
    lockoutMessage = "Your data is safe. Subscribe to a plan to continue.";
  } else if (reason === "payment_failed") {
    lockoutTitle = "Payment Failed";
    lockoutMessage = "Your payment method failed. Update it to restore access.";
  } else if (reason === "canceled") {
    lockoutTitle = "Subscription Canceled";
    lockoutMessage = "Your subscription has been canceled. Reactivate to restore access.";
  }

  return (
    <div className="max-w-6xl mx-auto w-full space-y-8 pb-12">
      <BillingClientWrapper />

      {isLockedOut && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center space-y-3 mb-8 shadow-sm">
          <AlertTriangle className="h-10 w-10 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-900">{lockoutTitle}</h2>
          <p className="text-slate-600 text-base">{lockoutMessage}</p>
        </div>
      )}

      <PricingCards currentPlan={currentPlan} isTrialing={isTrialing} />

      {!isLockedOut && (
        <>
          {/* Add-ons & Management */}
          <div className="mt-12 space-y-6">
            <h3 className="text-xl font-bold text-slate-900">Add-ons & Integrations</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <AddonCard name="Onboarding & Setup" price="$200–500" />
              <AddonCard name="WhatsApp Notifications" price="Coming soon" />
              <AddonCard name="PDF Export" price="Coming soon" />
              <AddonCard name="Custom PO Parser" price="Custom quote" />
            </div>
          </div>

          {isActive && (
            <div className="mt-12 pt-8 border-t border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Manage Billing</h3>
                <p className="text-sm text-slate-500 mt-1">View invoices, update payment methods, or cancel subscription.</p>
              </div>
              <form action={createCustomerPortalSession}>
                <button className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-900 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors border border-slate-200 shadow-sm">
                  <CreditCard className="h-4 w-4" />
                  Billing Portal
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}



function AddonCard({ name, price }: { name: string; price: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-center items-center text-center h-full shadow-sm">
      <h4 className="text-sm font-semibold text-slate-900 mb-1">{name}</h4>
      <p className="text-xs text-slate-500">{price}</p>
    </div>
  );
}
