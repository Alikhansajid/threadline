"use client";

import { useState } from "react";
import { Rocket, Check, Lock } from "lucide-react";
import { createCheckoutSession } from "@/app/actions/billing";

interface PricingCardsProps {
  currentPlan: string;
  isTrialing: boolean;
}

export function PricingCards({ currentPlan, isTrialing }: PricingCardsProps) {
  const isSubscribed = currentPlan !== "FREE" && currentPlan !== "TRIAL";

  const getCTAButtonLabel = () => {
    if (isSubscribed) return "Current Plan";
    if (isTrialing) return "Start Pro Plan";
    return "Upgrade to Pro";
  };

  const getButtonClass = () => {
    if (isSubscribed) {
      return "w-full py-2.5 px-4 rounded-lg font-semibold text-sm transition-all bg-slate-100 text-slate-500 cursor-not-allowed border border-slate-200";
    }
    return "w-full py-2.5 px-4 rounded-lg font-semibold text-white text-sm transition-all hover:bg-blue-700 active:scale-95 bg-blue-600 shadow-sm";
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Billing & Plans</h2>
          <p className="text-slate-500 mt-1">Manage your subscription and billing preferences</p>
        </div>
      </div>

      <div className="max-w-md">
        {/* Pro Plan */}
        <div className="bg-white rounded-2xl border-2 border-blue-600 p-6 flex flex-col relative shadow-md">
          <div className="absolute top-0 right-6 transform -translate-y-1/2">
            <span className="bg-blue-600 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              Pro Plan
            </span>
          </div>
          <div className="mb-4 mt-2">
            <div className="h-10 w-10 bg-blue-50 rounded-xl flex items-center justify-center mb-4 text-blue-600">
              <Rocket className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Threadline Pro</h3>
            <p className="text-sm text-slate-500 mt-1 line-clamp-2 min-h-[40px]">Everything you need to scale your production floor.</p>
          </div>
          
          <div className="my-6">
            <div className="flex items-baseline text-slate-900">
              <span className="text-4xl font-extrabold tracking-tight">$99</span>
              <span className="text-slate-500 ml-1 text-sm font-medium">/mo</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Billed monthly</p>
          </div>

          <form action={async () => { await createCheckoutSession("PRO"); }}>
            <button
              disabled={isSubscribed}
              className={getButtonClass()}
            >
              {getCTAButtonLabel()}
            </button>
          </form>

          <div className="mt-8 space-y-4 flex-grow">
            <Feature included text="Unlimited team members" />
            <Feature included text="Unlimited active orders" />
            <Feature included text="Unlimited buyer portal invites" />
            <Feature included text="Excel/PO import" />
            <Feature included text="Fabric inventory & stock alerts" />
            <Feature included text="Real-time buyer portal updates" />
            <Feature included text="Advanced analytics" />
            <Feature included text="Priority support" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({ included, text, accent = "text-blue-600" }: { included: boolean; text: string; accent?: string }) {
  return (
    <div className="flex items-start gap-3">
      {included ? (
        <Check className={`h-5 w-5 shrink-0 ${accent}`} />
      ) : (
        <Lock className="h-4 w-4 mt-0.5 shrink-0 text-slate-300" />
      )}
      <span className={`text-sm ${included ? "text-slate-700 font-medium" : "text-slate-400"}`}>
        {text}
      </span>
    </div>
  );
}
