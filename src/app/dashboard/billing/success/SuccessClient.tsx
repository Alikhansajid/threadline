"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Receipt,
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
  subscriptionStatus: string;
  currentPeriodEnd?: string | null;
}

export function SuccessClient({
  organizationName,
  userEmail,
  userName,
  subscriptionStatus,
  currentPeriodEnd,
}: SuccessClientProps) {
  const [portalLoading, setPortalLoading] = useState(false);
  const particles = Array.from({ length: 30 }, (_, id) => ({
    id, x: (id * 137) % 400 - 200, y: (id * 93) % 350 - 225,
    size: 4 + id % 8, duration: 1.2 + (id % 15) / 10,
    color: ["#10B981", "#34D399", "#6EE7B7", "#047857"][id % 4],
  }));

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
            <span>SUBSCRIPTION ACTIVE</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-950 tracking-tight">
            Your office subscription is active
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
              <h3 className="font-bold text-zinc-900 text-base">Subscription summary</h3>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 font-mono font-bold cursor-pointer print:hidden"
              title="Print summary"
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
              <span className="text-zinc-500">Subscription status</span>
              <strong className="text-emerald-700">{subscriptionStatus}</strong>
            </div>
            {currentPeriodEnd && <div className="py-3 flex justify-between items-center">
              <span>Current period ends (UTC)</span><strong>{currentPeriodEnd.slice(0,10)}</strong>
            </div>}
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
              <span className="text-zinc-700">Lemon Squeezy</span>
            </div>
          </div>

          {/* Tax Invoice Notice & Customer Portal Trigger */}
          <div className="p-4 rounded-xl bg-[#F8FBF4] border border-[#D4E4C1] space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-xs text-zinc-600 leading-relaxed font-sans">
                Open the billing portal to verify the amount charged and download your official invoice.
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
