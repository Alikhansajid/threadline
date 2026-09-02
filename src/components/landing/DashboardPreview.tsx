"use client";

import { motion } from "framer-motion";
import {
  BarChart3,
  ClipboardList,
  Clock,
  MessageSquare,
  Package,
  TrendingUp,
  AlertTriangle,
  Receipt,
  Factory,
  Users,
} from "lucide-react";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

const DASHBOARD_ITEMS = [
  { icon: Package, label: "Active Orders", value: "24", sub: "In production" },
  { icon: ClipboardList, label: "Production", value: "78%", sub: "On schedule" },
  { icon: AlertTriangle, label: "Bottlenecks", value: "2", sub: "Need attention" },
  { icon: Clock, label: "T&A Delays", value: "3", sub: "Milestones behind" },
  { icon: MessageSquare, label: "Inquiries", value: "12", sub: "Pending response" },
  { icon: Receipt, label: "Invoices", value: "8", sub: "Awaiting payment" },
  { icon: Factory, label: "Suppliers", value: "6", sub: "Active outsourced" },
  { icon: TrendingUp, label: "Delivery", value: "94%", sub: "On-time rate" },
];

export function DashboardPreview() {
  return (
    <section className="py-24 bg-white border-y border-zinc-200">
      <div className="max-w-6xl mx-auto px-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="text-center mb-14"
        >
          <p className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
            Management Dashboard
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mb-4">
            See Your Business, Not Just Your Data.
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base max-w-2xl mx-auto">
            Get a centralized operational view instead of manually collecting
            information from different departments, spreadsheets, and WhatsApp groups.
          </p>
        </motion.div>

        {/* Dashboard mockup */}
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={spring}
          className="max-w-3xl mx-auto bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl"
        >
          {/* Top bar */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span className="font-mono text-xs text-zinc-400 uppercase tracking-wider">
                Business Overview
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="font-mono text-xs text-emerald-400">LIVE</span>
            </div>
          </div>

          {/* Grid */}
          <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {DASHBOARD_ITEMS.map((item, i) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ ...spring, delay: i * 0.04 }}
                  className="bg-zinc-900 border border-zinc-800 rounded-xl p-3.5"
                >
                  <div className="flex items-center gap-1.5 mb-2">
                    <Icon className="w-3.5 h-3.5 text-zinc-500" />
                    <span className="text-xs text-zinc-500 font-mono truncate">
                      {item.label}
                    </span>
                  </div>
                  <div className="font-mono text-xl font-bold text-white">
                    {item.value}
                  </div>
                  <div className="text-xs text-zinc-600 font-mono mt-0.5">
                    {item.sub}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
