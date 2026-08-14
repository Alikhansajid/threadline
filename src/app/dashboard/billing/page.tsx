import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Check, AlertTriangle, Info, CheckCircle2, CreditCard } from "lucide-react";
import { createCheckoutSession, createCustomerPortalSession } from "@/app/actions/billing";

export default async function BillingPage(props: {
  searchParams: Promise<{ reason?: string; success?: string }>;
}) {
  const searchParams = await props.searchParams;
  const reason = searchParams.reason;
  const successParam = searchParams.success;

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
  const status = subscription.status;

  const isTrialing = status === "TRIALING";
  const isPastDue = status === "PAST_DUE";
  const isActive = status === "ACTIVE";
  const isCanceled = status === "CANCELED";

  let trialDaysRemaining = 0;
  if (isTrialing && subscription.trialEndsAt) {
    const diffTime = new Date(subscription.trialEndsAt).getTime() - Date.now();
    trialDaysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  }

  const showSuccessBanner = isActive && successParam === "true";
  const showManage = isActive || isPastDue;

  async function handlePortal(formData: FormData) {
    "use server";
    await createCustomerPortalSession();
  }

  return (
    <div className="max-w-3xl mx-auto w-full space-y-6 pb-16 px-4">
      {/* Page Header */}
      <div className="pt-2">
        <h1 className="text-2xl font-bold text-slate-900">Billing & Subscription</h1>
        <p className="text-slate-500 mt-1 text-sm">Manage your Threadline Pro subscription</p>
      </div>

      {/* ── Status Banners ── */}

      {/* Trial active */}
      {isTrialing && trialDaysRemaining > 0 && (
        <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4">
          <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-blue-900">
              Your 14-day free trial ends in {trialDaysRemaining} day{trialDaysRemaining !== 1 ? "s" : ""}.
            </p>
            <p className="text-sm text-blue-700 mt-0.5">
              Add a payment method to continue after the trial.
            </p>
          </div>
          <form action={async () => {
            "use server";
            await createCheckoutSession("monthly");
          }}>
            <button className="shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap">
              Add Payment Method
            </button>
          </form>
        </div>
      )}

      {/* Trial expired */}
      {isTrialing && trialDaysRemaining === 0 && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-900">Your free trial has ended.</p>
            <p className="text-sm text-red-700 mt-0.5">Subscribe to restore access.</p>
          </div>
          <form action={async () => {
            "use server";
            await createCheckoutSession("monthly");
          }}>
            <button className="shrink-0 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap">
              Subscribe Now
            </button>
          </form>
        </div>
      )}

      {/* Lockout banners from redirect reason */}
      {reason === "trial_expired" && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-900">Your 14-day free trial has ended.</p>
            <p className="text-sm text-red-700 mt-0.5">Your data is safe. Subscribe to continue.</p>
          </div>
        </div>
      )}
      {reason === "payment_failed" && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-900">Payment Failed</p>
            <p className="text-sm text-red-700 mt-0.5">Your payment method failed. Update it to restore access.</p>
          </div>
        </div>
      )}
      {reason === "canceled" && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-900">Subscription Canceled</p>
            <p className="text-sm text-red-700 mt-0.5">Your data is preserved. Reactivate to restore access.</p>
          </div>
        </div>
      )}

      {/* Past due */}
      {isPastDue && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-900">⚠ Payment failed.</p>
            <p className="text-sm text-red-700 mt-0.5">
              Update your payment method to avoid losing access.
            </p>
          </div>
          <form action={handlePortal}>
            <button className="shrink-0 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap">
              Update Payment Method
            </button>
          </form>
        </div>
      )}

      {/* Active success banner */}
      {showSuccessBanner && (
        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <p className="text-sm font-semibold text-emerald-900">
            ✓ You&apos;re subscribed to Threadline Pro. Welcome aboard!
          </p>
        </div>
      )}

      {/* ── Two Plan Cards ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {/* Monthly Plan */}
        <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col ${
          isActive && subscription.plan === "PRO" ? "border-blue-200" : "border-slate-200"
        }`}>
          <div className="p-6 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-5">
              <span className="bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border border-slate-200">
                Monthly
              </span>
              {isActive && (
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                  ✓ Active
                </span>
              )}
              {isTrialing && (
                <span className="text-xs font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full">
                  Trial
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1 mb-1">
              <span className="text-5xl font-extrabold text-slate-900 tracking-tight">$99</span>
              <span className="text-base text-slate-500 font-medium">/month</span>
            </div>
            <p className="text-xs text-slate-400 mb-6">Billed monthly · Cancel anytime</p>

            <ul className="space-y-2.5 flex-1">
              {[
                "Unlimited active orders",
                "Unlimited team members",
                "Buyer portal access",
                "Custom production stages",
                "Email support",
              ].map((feature) => (
                <li key={feature} className="flex items-center gap-2.5">
                  <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span className="text-sm text-slate-600">{feature}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              {isTrialing && (
                <form action={async () => {
                  "use server";
                  await createCheckoutSession("monthly");
                }}>
                  <button className="w-full py-2.5 px-4 rounded-xl font-bold text-white bg-slate-800 hover:bg-slate-900 active:scale-[0.98] transition-all shadow-sm text-sm">
                    Subscribe — $99/mo
                  </button>
                </form>
              )}
              {isActive && (
                <button disabled className="w-full py-2.5 px-4 rounded-xl font-bold text-slate-400 bg-slate-100 border border-slate-200 cursor-not-allowed text-sm">
                  Current Plan
                </button>
              )}
              {isPastDue && (
                <form action={handlePortal}>
                  <button className="w-full py-2.5 px-4 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 active:scale-[0.98] transition-all shadow-sm text-sm">
                    Update Payment
                  </button>
                </form>
              )}
              {isCanceled && (
                <form action={async () => {
                  "use server";
                  await createCheckoutSession("monthly");
                }}>
                  <button className="w-full py-2.5 px-4 rounded-xl font-bold text-white bg-slate-800 hover:bg-slate-900 active:scale-[0.98] transition-all shadow-sm text-sm">
                    Reactivate — $99/mo
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Annual Plan — Recommended */}
        <div className="bg-white rounded-2xl border-2 border-blue-600 shadow-lg overflow-hidden flex flex-col relative">
          {/* Savings ribbon */}
          <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-bl-xl">
            Save $189/yr
          </div>

          <div className="p-6 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-5">
              <span className="bg-blue-600 text-white text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                Annual
              </span>
              {isActive && (
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                  ✓ Active
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-1 mb-1">
              <span className="text-5xl font-extrabold text-slate-900 tracking-tight">$999</span>
              <span className="text-base text-slate-500 font-medium">/year</span>
            </div>
            <p className="text-xs text-slate-400 mb-6">
              That&apos;s <span className="font-bold text-blue-600">$83.25/mo</span> — 2 months free
            </p>

            <ul className="space-y-2.5 flex-1">
              {[
                "Everything in Monthly",
                "Unlimited buyer access",
                "Excel / PO import",
                "Fabric inventory & stock alerts",
                "Automatic buyer email notifications",
                "Full audit trail & progress history",
                "Priority email support",
              ].map((feature) => (
                <li key={feature} className="flex items-center gap-2.5">
                  <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span className="text-sm text-slate-600">{feature}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              {isTrialing && (
                <form action={async () => {
                  "use server";
                  await createCheckoutSession("yearly");
                }}>
                  <button className="w-full py-2.5 px-4 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all shadow-md text-sm text-white font-bold">
                    Subscribe — $999/yr
                  </button>
                </form>
              )}
              {isActive && (
                <button disabled className="w-full py-2.5 px-4 rounded-xl font-bold text-slate-400 bg-slate-100 border border-slate-200 cursor-not-allowed text-sm">
                  Current Plan
                </button>
              )}
              {isPastDue && (
                <form action={handlePortal}>
                  <button className="w-full py-2.5 px-4 rounded-xl font-bold text-white bg-red-600 hover:bg-red-700 active:scale-[0.98] transition-all shadow-sm text-sm">
                    Update Payment
                  </button>
                </form>
              )}
              {isCanceled && (
                <form action={async () => {
                  "use server";
                  await createCheckoutSession("yearly");
                }}>
                  <button className="w-full py-2.5 px-4 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] transition-all shadow-md text-sm text-white font-bold">
                    Reactivate — $999/yr
                  </button>
                </form>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-400 text-center pb-4 px-4">
            Cancel anytime. Your data is always preserved.
          </p>
        </div>
      </div>

      {/* ── Manage Subscription ── */}
      {showManage && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between gap-4 shadow-sm">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Manage your subscription</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update payment method, download invoices, or cancel.
            </p>
          </div>
          <form action={createCustomerPortalSession}>
            <button className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2 rounded-lg text-xs font-semibold transition-colors border border-slate-200 shrink-0">
              <CreditCard className="h-4 w-4" />
              Open Customer Portal →
            </button>
          </form>
        </div>
      )}

      {/* ── Add-ons Section ── */}
      <div className="pt-4">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Available Add-ons</h2>
        <div className="grid grid-cols-2 gap-3">
          <AddonCard
            name="Onboarding & Setup"
            price="$200–500 one-time"
            description="PO import tuning, team training, data migration"
          />
          <AddonCard
            name="WhatsApp Notifications"
            price="Coming soon"
            description="Automatic WhatsApp updates for buyers when production progresses"
          />
          <AddonCard
            name="PDF Export"
            price="Coming soon"
            description="Packing lists, shipment summaries, order reports"
          />
          <AddonCard
            name="Custom PO Parser"
            price="Custom quote"
            description="Parser tuned to your buyer's specific Excel format"
          />
        </div>
      </div>
    </div>
  );
}

function AddonCard({
  name,
  price,
  description,
}: {
  name: string;
  price: string;
  description: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-1 shadow-sm">
      <h4 className="text-sm font-semibold text-slate-900">{name}</h4>
      <p className="text-xs font-bold text-blue-600">{price}</p>
      <p className="text-xs text-slate-500 leading-snug">{description}</p>
    </div>
  );
}
