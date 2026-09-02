"use client";

import { motion } from "framer-motion";
import {
  Shield,
  Eye,
  Lock,
  Users,
  FileText,
  History,
} from "lucide-react";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

const ROLES = [
  {
    role: "OWNER",
    desc: "Full business visibility",
    color: "text-emerald-400",
    bg: "bg-emerald-500/15",
  },
  {
    role: "PRODUCTION",
    desc: "Production information only",
    color: "text-blue-400",
    bg: "bg-blue-500/15",
  },
  {
    role: "MARKETING",
    desc: "Buyer & commercial workflow",
    color: "text-amber-400",
    bg: "bg-amber-500/15",
  },
  {
    role: "BUYER",
    desc: "Shared buyer-facing information",
    color: "text-purple-400",
    bg: "bg-purple-500/15",
  },
];

const SECURITY_FEATURES = [
  { icon: Lock, label: "Role-based access control" },
  { icon: Shield, label: "Organization-level data isolation" },
  { icon: Eye, label: "Controlled buyer visibility" },
  { icon: FileText, label: "Permission-based data access" },
  { icon: History, label: "Activity history & audit trails" },
  { icon: Users, label: "Protected internal costing" },
];

export function SecuritySection() {
  return (
    <section className="py-24 bg-[#FAFAFA]">
      <div className="max-w-6xl mx-auto px-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="text-center mb-14"
        >
          <p className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
            Access Control & Security
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mb-4">
            Give Every Team Member the Right Information.
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base max-w-2xl mx-auto">
            Control which fields and production information each role can access.
            Keep internal costing, margins, and supplier pricing visible only to those who need it.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* RBAC visualization */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={spring}
            className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl"
          >
            <h3 className="font-mono text-xs text-emerald-400 uppercase tracking-widest mb-6">
              Role-Based Visibility
            </h3>

            <div className="space-y-3">
              {ROLES.map((r, i) => (
                <motion.div
                  key={r.role}
                  initial={{ opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ ...spring, delay: i * 0.06 }}
                  className="flex items-center gap-4 p-3.5 rounded-xl bg-zinc-900 border border-zinc-800"
                >
                  <div
                    className={`w-10 h-10 rounded-lg ${r.bg} flex items-center justify-center`}
                  >
                    <span className={`font-mono text-xs font-bold ${r.color}`}>
                      {r.role.charAt(0)}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white font-mono tracking-wider">
                      {r.role}
                    </p>
                    <p className="text-xs text-zinc-500">{r.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <p className="text-xs text-zinc-600 font-mono mt-4">
              Owners can preview what each role sees using the role simulator.
            </p>
          </motion.div>

          {/* Security features */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ ...spring, delay: 0.1 }}
            className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8"
            style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
          >
            <h3 className="font-semibold text-zinc-900 text-base mb-1.5">
              Data Protection & Trust
            </h3>
            <p className="text-xs text-zinc-500 mb-6">
              Your factory data stays private. Buyers see only what you choose to share.
            </p>

            <div className="space-y-4">
              {SECURITY_FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.label}
                    className="flex items-center gap-3"
                  >
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-emerald-600" />
                    </div>
                    <span className="text-sm text-zinc-700">{f.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Highlight */}
            <div className="mt-6 p-4 rounded-lg bg-zinc-50 border border-zinc-200">
              <p className="text-xs text-zinc-600 leading-relaxed">
                <span className="font-semibold">Buyer confidentiality:</span> Internal costing, margins, supplier pricing, and private
                operational information remain protected by your organization&apos;s permission settings.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
