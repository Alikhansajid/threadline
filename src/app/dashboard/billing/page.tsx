import { getOfficeMembership } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import { billingSummary } from "@/lib/subscription-gate";
import PlanCard from "./PlanCard";

export default async function BillingPage(props: {
  searchParams: Promise<{ success?: string }>;
}) {
  const { organization, isOwner } = await getOfficeMembership();
  if (!isOwner) return <p className="p-6">Contact your office owner to manage the subscription or restore access.</p>;
  if (!organization?.subscription) redirect("/onboarding");
  if ((await props.searchParams).success === "true") redirect("/dashboard/billing/success");

  const plan = billingSummary(organization.subscription, {
    monthly: process.env.LEMONSQUEEZY_PRO_MONTHLY_VARIANT_ID,
    yearly: process.env.LEMONSQUEEZY_PRO_YEARLY_VARIANT_ID,
  });

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-16">
      <div className="pt-2">
        <h1 className="text-2xl font-bold text-slate-900">Billing &amp; Subscription</h1>
        <p className="mt-1 text-sm text-slate-500">Manage the office subscription for {organization.name}.</p>
      </div>
      <PlanCard key={plan.interval ?? "unknown"} plan={plan} />

      <div className="pt-4">
        <h2 className="text-lg font-bold text-slate-900 mb-4">Available Add-ons</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
