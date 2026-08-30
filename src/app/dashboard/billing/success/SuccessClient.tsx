"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Receipt,
  Download,
  ArrowRight,
  ShieldCheck,
  Package,
  Layers,
  FileSpreadsheet,
  Users,
  Printer,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { createCustomerPortalSession } from "@/app/actions/billing";

interface SuccessClientProps {
  organizationName: string;
  userEmail: string;
  userName: string;
  plan: "monthly" | "yearly";
  subscriptionStatus: string;
  currentPeriodEnd?: string | null;
}

export function SuccessClient({
  organizationName,
  userEmail,
  userName,
  plan,
  subscriptionStatus,
  currentPeriodEnd,
}: SuccessClientProps) {
  const [portalLoading, setPortalLoading] = useState(false);
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; size: number; color: string; duration: number }>>([]);

  const isYearly = plan === "yearly";
  const amountPaid = isYearly ? "$2,149.00 USD" : "$199.00 USD";
  const billingCycle = isYearly ? "Annual Plan (10% discount applied)" : "Monthly Plan";
  const formattedDate = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Generate lightweight celebration particles on mount
  useEffect(() => {
    const colors = ["#10B981", "#34D399", "#6EE7B7", "#047857", "#F59E0B", "#3B82F6"];
    const newParticles = Array.from({ length: 30 }, (_, i) => ({
      id: i,
      x: (Math.random() - 0.5) * 400,
      y: (Math.random() - 0.5) * 350 - 50,
      size: Math.random() * 8 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      duration: Math.random() * 1.5 + 1.2,
    }));
    setParticles(newParticles);
  }, []);

  const handlePortal = async () => {
    setPortalLoading(true);
    try {
      await createCustomerPortalSession();
    } catch (err) {
      console.error(err);
      setPortalLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto w-full py-6 sm:py-10 px-4 space-y-8">
      {/* ─── Hero Celebration Card ─── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative bg-white border border-[#D4E4C1] rounded-3xl p-6 sm:p-10 shadow-lg text-center overflow-hidden"
      >
        {/* Floating Celebration Particles */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {particles.map((p) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 1, scale: 0, x: 0, y: 0 }}
              animate={{
                opacity: [1, 1, 0],
                scale: [0, 1.2, 0.8],
                x: p.x,
                y: p.y,
              }}
              transition={{
                duration: p.duration,
                ease: "easeOut",
              }}
              style={{
                position: "absolute",
                left: "50%",
                top: "40%",
                width: p.size,
                height: p.size,
                backgroundColor: p.color,
                borderRadius: p.id % 2 === 0 ? "50%" : "2px",
              }}
            />
          ))}
        </div>

        {/* Success Icon Badge */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.1 }}
          className="relative inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-emerald-50 border-2 border-emerald-200 text-emerald-600 shadow-md mb-6"
        >
          <CheckCircle2 className="w-12 h-12 sm:w-14 sm:h-14 stroke-[2.5]" />
          <motion.div
            animate={{ scale: [1, 1.4, 1], opacity: [0.6, 0, 0.6] }}
            transition={{ duration: 2.5, repeat: Infinity }}
            className="absolute inset-0 rounded-full border-2 border-emerald-400"
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-2 max-w-xl mx-auto"
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>PAYMENT CONFIRMED &amp; VERIFIED</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-950 tracking-tight">
            Thank You for Your Order!
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 font-medium">
            Your subscription to <strong className="text-zinc-900">Threadline Pro</strong> is now active. Your factory workspace <span className="text-emerald-700 font-bold font-mono">[{organizationName}]</span> has been upgraded with unlimited production pipeline capacity.
          </p>
        </motion.div>

        {/* Primary Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-8"
        >
          <Link
            href="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <span>Go to Production Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            href="/dashboard/orders/new"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-[#D4E4C1] text-zinc-800 hover:bg-[#F8FBF4] hover:border-emerald-300 font-bold text-sm transition-all shadow-2xs active:scale-95 cursor-pointer"
          >
            <span>Create Export Order</span>
          </Link>
        </motion.div>
      </motion.div>

      {/* ─── Transaction Receipt & Formalities Grid ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:block">
        {/* Formal Receipt Card */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.35 }}
          className="lg:col-span-7 bg-white border border-[#D4E4C1] rounded-2xl p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#E2F0CC] pb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-zinc-100 text-zinc-700">
                <Receipt className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-zinc-900 text-base">Payment Receipt &amp; Summary</h3>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 font-mono font-bold cursor-pointer print:hidden"
              title="Print Receipt"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>

          <div className="divide-y divide-[#F0F6E8] text-xs font-mono">
            <div className="py-3 flex justify-between items-center">
              <span className="text-zinc-500">Plan</span>
              <strong className="text-zinc-900 text-sm">Threadline Pro</strong>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-zinc-500">Billing Schedule</span>
              <span className="text-zinc-800 font-semibold">{billingCycle}</span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-zinc-500">Amount Charged</span>
              <strong className="text-emerald-700 text-base font-bold">{amountPaid}</strong>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-zinc-500">Payment Status</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]">
                <CheckCircle2 className="w-3 h-3" />
                <span>PAID &amp; SETTLED</span>
              </span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-zinc-500">Date &amp; Time</span>
              <span className="text-zinc-800">{formattedDate}</span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-zinc-500">Organization</span>
              <strong className="text-zinc-900">{organizationName}</strong>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-zinc-500">Account Owner</span>
              <span className="text-zinc-800 truncate max-w-[220px]" title={userEmail}>
                {userName} ({userEmail})
              </span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-zinc-500">Merchant of Record</span>
              <span className="text-zinc-700">LemonSqueezy Inc. (PCI-DSS Level 1)</span>
            </div>
          </div>

          {/* Tax Invoice Notice & Customer Portal Trigger */}
          <div className="p-4 rounded-xl bg-[#F8FBF4] border border-[#D4E4C1] space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-xs text-zinc-600 leading-relaxed font-sans">
                An official VAT/Tax Invoice and electronic payment receipt has been automatically issued and dispatched to <strong className="text-zinc-800">{userEmail}</strong>.
              </p>
            </div>

            <div className="pt-1 flex items-center justify-between">
              <button
                type="button"
                onClick={handlePortal}
                disabled={portalLoading}
                className="inline-flex items-center gap-1.5 text-xs text-emerald-700 hover:text-emerald-900 font-bold hover:underline cursor-pointer disabled:opacity-50"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{portalLoading ? "Opening Portal..." : "Manage Billing & Download Official PDF Invoices"}</span>
              </button>
            </div>
          </div>
        </motion.div>

        {/* Unlocked Features & Compliance Formalities Card */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
          className="lg:col-span-5 bg-white border border-[#D4E4C1] rounded-2xl p-6 shadow-xs space-y-5 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E2F0CC] pb-4">
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-zinc-900 text-base">Account Formalities &amp; Access</h3>
                <p className="text-xs text-zinc-500 font-mono">All enterprise modules operational</p>
              </div>
            </div>

            <ul className="space-y-3 text-xs">
              {[
                {
                  title: "Unlimited Export Orders",
                  desc: "Create and monitor unlimited active purchase orders and lines.",
                  icon: Package,
                },
                {
                  title: "White-Label Buyer Tracking Links",
                  desc: "Share real-time production milestone tracking with overseas buyers.",
                  icon: Layers,
                },
                {
                  title: "Commercial Invoicing & Costing BOM",
                  desc: "Generate professional export invoices and garment bill-of-materials.",
                  icon: FileSpreadsheet,
                },
                {
                  title: "Role-Based Team Visibility (RBAC)",
                  desc: "Configurable factory vs buyer roles, order confidentiality, and audit logs.",
                  icon: Users,
                },
              ].map((item, idx) => (
                <li key={idx} className="flex items-start gap-3 p-2.5 rounded-xl bg-[#F8FBF4] border border-[#D4E4C1]/60">
                  <div className="p-1.5 rounded-lg bg-emerald-100/60 text-emerald-700 shrink-0 mt-0.5">
                    <item.icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="space-y-0.5">
                    <strong className="text-zinc-900 block font-semibold">{item.title}</strong>
                    <span className="text-zinc-500 block leading-tight">{item.desc}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#E2F0CC] flex items-center justify-between text-xs text-zinc-500 font-mono">
            <span>Security: 256-bit SSL encrypted</span>
            <span className="text-emerald-700 font-bold">100% Upgraded</span>
          </div>
        </motion.div>
      </div>

      {/* ─── Footer Return Link ─── */}
      <div className="text-center pt-4 print:hidden">
        <Link
          href="/dashboard"
          className="text-xs font-mono text-zinc-500 hover:text-emerald-700 font-bold transition-colors inline-flex items-center gap-1"
        >
          <span>&larr; Return to SMK SONS Production Dashboard</span>
        </Link>
      </div>
    </div>
  );
}
