"use client";

import { useState, useTransition } from "react";
import { CalendarDays, Check, CreditCard } from "lucide-react";
import { createCheckoutSession, createCustomerPortalSession } from "@/app/actions/billing";
import type { BillingInterval, billingSummary } from "@/lib/subscription-gate";

const intervals = { monthly: "Monthly", yearly: "Annually" };
const dates = new Intl.DateTimeFormat("en-US", {
  month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
});

export default function PlanCard({ plan }: { plan: ReturnType<typeof billingSummary> }) {
  const [selected, setSelected] = useState<BillingInterval>(plan.interval ?? "monthly");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const yearly = selected === "yearly";
  const current = plan.active && plan.interval === selected;
  const price = yearly ? "$2,149" : "$200";
  const features = [
    "Unlimited active orders", "Unlimited team members", "Buyer portal access", "Custom production stages",
    ...(yearly ? ["Unlimited buyer access", "Excel / PO import", "Fabric inventory & stock alerts",
      "Automatic buyer email notifications", "Full audit trail & progress history", "Priority email support"] : ["Email support"]),
  ];
  return (
    <section aria-label="Threadline Pro" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 p-5 sm:px-7">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-slate-950">Threadline Pro</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${plan.active ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
              {plan.status}
            </span>
          </div>
          {plan.active && <p className="mt-1 text-sm text-slate-600">
            {plan.interval ? (plan.interval === "yearly" ? "Billed annually" : "Billed monthly") : "Billing interval unavailable"}
          </p>}
        </div>
        {plan.start && <div className="text-slate-700">
          <p className="text-xs font-medium">Period started</p>
          <time dateTime={plan.start} className="font-semibold text-slate-950">{dates.format(new Date(plan.start))}</time>
        </div>}
        {plan.date && <div className="flex items-center gap-3 text-slate-700">
          <CalendarDays className="h-5 w-5 text-emerald-700" aria-hidden />
          <div>
            <p className="text-xs font-medium">{plan.dateLabel}</p>
            <time dateTime={plan.date} className="font-semibold text-slate-950">{dates.format(new Date(plan.date))}</time>
          </div>
        </div>}
        {plan.note && <p className="w-full text-sm text-slate-600">{plan.note}</p>}
      </div>
      <div className="space-y-6 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Billing interval" className="inline-flex rounded-xl bg-slate-100 p-1">
            {(["monthly","yearly"] as const).map(interval => (
              <button type="button" key={interval} aria-pressed={selected === interval} disabled={pending}
                onClick={() => { setSelected(interval); setError(""); }}
                className={`rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-emerald-700 ${selected === interval ? "bg-emerald-700 text-white shadow-sm" : "text-slate-600 hover:text-slate-950"}`}>
                {intervals[interval]}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="text-sm font-medium text-slate-600">
            {current ? "Current plan" : plan.active ? "Price preview" : "Per office"}
          </div>
        </div>
        <div aria-live="polite">
          <p className="text-slate-500"><span className="text-4xl font-bold tracking-tight text-slate-950">{price}</span>
            {yearly ? " / year" : " / month"}</p>
          <p className="mt-2 text-sm text-slate-600">
            {yearly ? "$179.08 per month, billed annually. Save $251 per year." : "Billed monthly for your entire office."}
          </p>
        </div>
        <ul className="grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
          {features.map(feature => <li key={feature} className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden />{feature}
          </li>)}
        </ul>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 p-5 sm:px-7">
        {plan.manage ? <>
          <p className="max-w-sm text-sm text-slate-600">
            {plan.active && !current ? "Previewing prices won’t change your subscription." : "Manage payments, download invoices or cancel."}
          </p>
          <form action={createCustomerPortalSession}>
            <button className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white">
              <CreditCard className="h-4 w-4" aria-hidden />{plan.overdue ? "Update payment method" : "Manage subscription"}
            </button>
          </form>
        </> : <button type="button" disabled={pending}
          onClick={() => start(async () => {
            const result = await createCheckoutSession(selected);
            if (result?.error) setError(result.error);
          })}
          className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-60">
          {pending ? "Opening checkout…" : `Subscribe for ${price} / ${yearly ? "year" : "month"}`}
        </button>}
      </div>
    </section>
  );
}
