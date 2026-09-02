"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, ArrowRight } from "lucide-react";
import Link from "next/link";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

function LiveDot() {
  return (
    <span className="relative flex shrink-0" style={{ width: 8, height: 8 }}>
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
      <span className="relative inline-flex rounded-full w-2 h-2 bg-emerald-500" />
    </span>
  );
}

const FEATURES = [
  "All Threadline features",
  "Unlimited team members",
  "Buyer Portal",
  "Buyer inquiries & RFQs",
  "Costing & pricing",
  "Quotations",
  "Export order management",
  "Production tracking",
  "Merchandising & T&A",
  "BOM & materials",
  "Fabric & yarn inventory",
  "Supplier & outsourcing management",
  "Packing & shipping",
  "Commercial & proforma invoicing",
  "Management dashboards",
  "RBAC & visibility controls",
  "Factory Mode + Buyer Mode",
  "14-day free trial",
];

export function PricingSection() {
  const [plan, setPlan] = useState<"monthly" | "yearly">("monthly");

  const price = plan === "monthly" ? "$199" : "$2,149";
  const period = plan === "monthly" ? "/month" : "/year";
  const savingsBadge = plan === "yearly";
  // Monthly annual would be 199*12 = 2388, so savings = 2388-2149 = 239
  const savings = "$239";

  return (
    <section id="pricing" className="py-24 bg-[#FAFAFA]">
      <div className="max-w-5xl mx-auto px-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="text-center mb-14"
        >
          <p className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
            Pricing
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mb-4">
            Simple. One Plan. Everything Included.
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base max-w-xl mx-auto">
            No hidden tiers. No per-user charges. One plan with every feature Threadline offers.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={spring}
          className="max-w-md mx-auto bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl"
        >
          {/* Top stripe */}
          <div className="h-1 bg-emerald-500" />

          <div className="p-8">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-bold text-white text-sm uppercase tracking-widest font-mono">
                  Threadline
                </h3>
                <div className="flex items-center gap-2 mt-1">
                  <LiveDot />
                  <span className="text-emerald-400 text-xs font-mono">
                    14-day free trial
                  </span>
                </div>
              </div>
              <span className="text-xs text-zinc-500 font-mono">
                Everything included
              </span>
            </div>

            {/* Plan toggle */}
            <div className="flex items-center gap-1 p-1 bg-zinc-900 rounded-lg border border-zinc-800 mb-6">
              <button
                onClick={() => setPlan("monthly")}
                className={`flex-1 py-2 text-xs font-semibold font-mono rounded-md transition-all ${
                  plan === "monthly"
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setPlan("yearly")}
                className={`flex-1 py-2 text-xs font-semibold font-mono rounded-md transition-all relative ${
                  plan === "yearly"
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Yearly
                {plan !== "yearly" && (
                  <span className="absolute -top-2 -right-1 px-1.5 py-0.5 bg-emerald-500 text-zinc-950 text-[10px] font-bold rounded-full">
                    SAVE
                  </span>
                )}
              </button>
            </div>

            {/* Price */}
            <div className="mb-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={plan}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className="flex items-baseline gap-1">
                    <span className="text-5xl font-bold text-white">
                      {price}
                    </span>
                    <span className="text-zinc-500 text-sm">{period}</span>
                  </div>
                  {savingsBadge && (
                    <p className="text-xs text-emerald-400 font-mono mt-1.5">
                      Save {savings}/year compared to monthly
                    </p>
                  )}
                  {!savingsBadge && (
                    <p className="text-xs text-zinc-500 font-mono mt-1.5">
                      or $2,149/year (save {savings})
                    </p>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Features */}
            <ul className="space-y-2.5 mb-8 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
              {FEATURES.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 text-sm text-zinc-300"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>

            {/* CTA */}
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={spring}
            >
              <Link
                href="/sign-up"
                className="flex items-center justify-center gap-2 w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-lg text-sm transition-colors"
              >
                Start 14-Day Free Trial
                <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>

            <p className="text-center text-xs text-zinc-600 mt-3 font-mono">
              No credit card required to start
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
