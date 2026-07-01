"use client";

import { useState } from "react";
import { Zap, Building2, Rocket, Check, Lock } from "lucide-react";
import { createCheckoutSession } from "@/app/actions/billing";

interface PricingCardsProps {
  currentPlan: string;
  isTrialing: boolean;
}

export function PricingCards({ currentPlan, isTrialing }: PricingCardsProps) {
  const [isAnnual, setIsAnnual] = useState(true);

  const getCTAButtonLabel = (planId: "STARTER" | "GROWTH" | "SCALE") => {
    if (currentPlan === planId) return "Current Plan";
    if (isTrialing) return `Start with ${planId.charAt(0) + planId.slice(1).toLowerCase()}`;
    const planOrder = { STARTER: 1, GROWTH: 2, SCALE: 3 };
    if (planOrder[planId] > planOrder[currentPlan as keyof typeof planOrder]) {
      return `Upgrade to ${planId.charAt(0) + planId.slice(1).toLowerCase()}`;
    }
    return `Downgrade to ${planId.charAt(0) + planId.slice(1).toLowerCase()}`;
  };

  const getButtonClass = (planId: "STARTER" | "GROWTH" | "SCALE", accentClass: string) => {
    if (currentPlan === planId) {
      return "w-full py-2.5 px-4 rounded-lg font-semibold text-sm transition-all bg-[#1e293b] text-gray-400 cursor-not-allowed";
    }
    return `w-full py-2.5 px-4 rounded-lg font-semibold text-white text-sm transition-all hover:opacity-90 active:scale-95 ${accentClass}`;
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-[#dbe1ff] tracking-tight">Billing & Plans</h2>
          <p className="text-[#7F89AC] mt-1">Manage your subscription and billing preferences</p>
        </div>
        
        <div className="flex items-center gap-3 bg-[#0A1739] px-4 py-2 rounded-full border border-[#0A1330]">
          <span className={`text-sm font-medium cursor-pointer ${!isAnnual ? 'text-[#dbe1ff]' : 'text-[#7F89AC]'}`} onClick={() => setIsAnnual(false)}>Monthly</span>
          
          <button 
            onClick={() => setIsAnnual(!isAnnual)}
            className="relative inline-flex h-6 w-11 items-center rounded-full bg-[#1e293b] transition-colors focus:outline-none"
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-[#CC3CFE] transition-transform ${isAnnual ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>

          <span className={`text-sm font-medium cursor-pointer ${isAnnual ? 'text-[#dbe1ff]' : 'text-[#7F89AC]'}`} onClick={() => setIsAnnual(true)}>Annually</span>
          <span className="bg-green-500/10 text-green-400 text-xs px-2.5 py-0.5 rounded-full font-semibold">
            Save ~25%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Starter Plan */}
        <div className="bg-[#0A1739] rounded-2xl border border-[#0A1330] p-6 flex flex-col relative">
          <div className="mb-4">
            <div className="h-10 w-10 bg-[#20C3FC]/10 rounded-xl flex items-center justify-center mb-4 text-[#20C3FC]">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-[#dbe1ff]">Starter</h3>
            <p className="text-sm text-[#7F89AC] mt-1 line-clamp-2 min-h-[40px]">Perfect for small factories starting to digitize.</p>
          </div>
          
          <div className="my-6">
            <div className="flex items-baseline text-[#dbe1ff]">
              <span className="text-4xl font-extrabold tracking-tight">${isAnnual ? "39" : "49"}</span>
              <span className="text-[#7F89AC] ml-1 text-sm font-medium">/mo</span>
            </div>
            {isAnnual ? (
              <p className="text-xs text-[#7F89AC] mt-1">Billed $468/yr (or $49/mo)</p>
            ) : (
              <p className="text-xs text-[#7F89AC] mt-1">Billed monthly</p>
            )}
          </div>

          <form action={async () => { await createCheckoutSession("STARTER"); }}>
            <button
              disabled={currentPlan === "STARTER"}
              className={getButtonClass("STARTER", "bg-[#20C3FC] text-[#081027]")}
            >
              {getCTAButtonLabel("STARTER")}
            </button>
          </form>

          <div className="mt-8 space-y-4 flex-grow">
            <Feature included text="2 team members" />
            <Feature included text="Up to 20 active orders" />
            <Feature included text="3 buyer portal invites" />
            <Feature included text="Manual order entry" />
            <Feature included text="Production progress tracking" />
            <Feature included text="Basic dashboard" />
            <Feature included={false} text="Excel/PO import (Growth+)" />
            <Feature included={false} text="Fabric inventory (Growth+)" />
            <Feature included={false} text="Unlimited orders (Growth+)" />
          </div>
        </div>

        {/* Growth Plan */}
        <div className="bg-[#0A1739] rounded-2xl border border-[#0A1330] p-6 flex flex-col relative ring-2 ring-[#CC3CFE]/60 shadow-xl shadow-[#CC3CFE]/10">
          <div className="absolute top-0 right-6 transform -translate-y-1/2">
            <span className="bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              Most Popular
            </span>
          </div>
          <div className="mb-4 mt-2">
            <div className="h-10 w-10 bg-[#CC3CFE]/10 rounded-xl flex items-center justify-center mb-4 text-[#CC3CFE]">
              <Rocket className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-[#dbe1ff]">Growth</h3>
            <p className="text-sm text-[#7F89AC] mt-1 line-clamp-2 min-h-[40px]">Everything you need to scale your production floor.</p>
          </div>
          
          <div className="my-6">
            <div className="flex items-baseline text-[#dbe1ff]">
              <span className="text-4xl font-extrabold tracking-tight">${isAnnual ? "79" : "89"}</span>
              <span className="text-[#7F89AC] ml-1 text-sm font-medium">/mo</span>
            </div>
            {isAnnual ? (
              <p className="text-xs text-[#7F89AC] mt-1">Billed $948/yr (or $89/mo)</p>
            ) : (
              <p className="text-xs text-[#7F89AC] mt-1">Billed monthly</p>
            )}
          </div>

          <form action={async () => { await createCheckoutSession("GROWTH"); }}>
            <button
              disabled={currentPlan === "GROWTH"}
              className={getButtonClass("GROWTH", "bg-gradient-to-r from-[#CC3CFE] to-[#7133D4]")}
            >
              {getCTAButtonLabel("GROWTH")}
            </button>
          </form>

          <div className="mt-8 space-y-4 flex-grow">
            <Feature included text="10 team members" accent="text-[#CC3CFE]" />
            <Feature included text="Unlimited active orders" accent="text-[#CC3CFE]" />
            <Feature included text="Unlimited buyer portal invites" accent="text-[#CC3CFE]" />
            <Feature included text="Excel/PO import" accent="text-[#CC3CFE]" />
            <Feature included text="Fabric inventory & stock alerts" accent="text-[#CC3CFE]" />
            <Feature included text="Real-time buyer portal updates" accent="text-[#CC3CFE]" />
            <Feature included text="Basic analytics" accent="text-[#CC3CFE]" />
            <Feature included={false} text="Priority support (Scale)" />
          </div>
        </div>

        {/* Scale Plan */}
        <div className="bg-[#0A1739] rounded-2xl border border-[#0A1330] p-6 flex flex-col relative">
          <div className="mb-4">
            <div className="h-10 w-10 bg-[#FDB62A]/10 rounded-xl flex items-center justify-center mb-4 text-[#FDB62A]">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="text-xl font-bold text-[#dbe1ff]">Scale</h3>
            <p className="text-sm text-[#7F89AC] mt-1 line-clamp-2 min-h-[40px]">Advanced tools for high-volume manufacturers.</p>
          </div>
          
          <div className="my-6">
            <div className="flex items-baseline text-[#dbe1ff]">
              <span className="text-4xl font-extrabold tracking-tight">${isAnnual ? "119" : "139"}</span>
              <span className="text-[#7F89AC] ml-1 text-sm font-medium">/mo</span>
            </div>
            {isAnnual ? (
              <p className="text-xs text-[#7F89AC] mt-1">Billed $1,428/yr (or $139/mo)</p>
            ) : (
              <p className="text-xs text-[#7F89AC] mt-1">Billed monthly</p>
            )}
          </div>

          <form action={async () => { await createCheckoutSession("SCALE"); }}>
            <button
              disabled={currentPlan === "SCALE"}
              className={getButtonClass("SCALE", "bg-[#FDB62A] text-[#081027]")}
            >
              {getCTAButtonLabel("SCALE")}
            </button>
          </form>

          <div className="mt-8 space-y-4 flex-grow">
            <Feature included text="Unlimited team members" accent="text-[#FDB62A]" />
            <Feature included text="Unlimited active orders" accent="text-[#FDB62A]" />
            <Feature included text="Unlimited buyer portals" accent="text-[#FDB62A]" />
            <Feature included text="All Growth features" accent="text-[#FDB62A]" />
            <Feature included text="Advanced analytics & reporting" accent="text-[#FDB62A]" />
            <Feature included text="Custom PO parser tuning" accent="text-[#FDB62A]" />
            <Feature included text="Priority support" accent="text-[#FDB62A]" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({ included, text, accent = "text-[#20C3FC]" }: { included: boolean; text: string; accent?: string }) {
  return (
    <div className="flex items-start gap-3">
      {included ? (
        <Check className={`h-5 w-5 shrink-0 ${accent}`} />
      ) : (
        <Lock className="h-4 w-4 mt-0.5 shrink-0 text-gray-500" />
      )}
      <span className={`text-sm ${included ? "text-[#dbe1ff]" : "text-gray-400"}`}>
        {text}
      </span>
    </div>
  );
}
