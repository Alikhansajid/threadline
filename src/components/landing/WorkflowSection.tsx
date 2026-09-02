"use client";

import { motion } from "framer-motion";
import {
  MessageSquare,
  Calculator,
  FileText,
  CheckCircle2,
  ClipboardList,
  CalendarClock,
  Layers,
  Package,
  Factory,
  Truck,
  Receipt,
  Ship,
  Eye,
  ArrowDown,
  Users,
} from "lucide-react";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

const WORKFLOW_STEPS = [
  { icon: Users, label: "BUYER", desc: "Overseas customer or sourcing team" },
  { icon: MessageSquare, label: "INQUIRY", desc: "Detailed sourcing request with specs" },
  { icon: Calculator, label: "COSTING", desc: "Fabric, trims, labor, freight, margins" },
  { icon: FileText, label: "QUOTATION", desc: "Structured pricing sent for approval" },
  { icon: CheckCircle2, label: "ORDER", desc: "Confirmed export purchase order" },
  { icon: CalendarClock, label: "T&A", desc: "Time & action calendar with milestones" },
  { icon: Layers, label: "BOM", desc: "Bill of materials from approved costing" },
  { icon: Package, label: "MATERIALS", desc: "Fabric, yarn, trims — purchased & received" },
  { icon: Factory, label: "SUPPLIERS", desc: "External production & outsourced work" },
  { icon: ClipboardList, label: "PRODUCTION", desc: "Cut → Print → Sew → Wash → Finish → Pack" },
  { icon: Package, label: "PACKING", desc: "Carton packing lists & container details" },
  { icon: Receipt, label: "INVOICE", desc: "Commercial & proforma invoices" },
  { icon: Ship, label: "SHIPMENT", desc: "Shipping documents & dispatch" },
  { icon: Eye, label: "BUYER PORTAL", desc: "Controlled visibility for your customer" },
];

export function WorkflowSection() {
  return (
    <section id="workflow" className="py-24 bg-white border-y border-zinc-200">
      <div className="max-w-4xl mx-auto px-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="text-center mb-16"
        >
          <p className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
            Everything Connected
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mb-4">
            One Order. One Source of Truth.
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Threadline eliminates disconnected spreadsheets and manual handoffs.
            Every step flows into the next — from the first buyer inquiry to the final shipment.
          </p>
        </motion.div>

        {/* Vertical workflow */}
        <div className="relative max-w-md mx-auto">
          {/* Vertical line */}
          <div className="absolute left-6 top-0 bottom-0 w-px bg-zinc-200" />

          {WORKFLOW_STEPS.map((step, i) => {
            const Icon = step.icon;
            const isLast = i === WORKFLOW_STEPS.length - 1;
            return (
              <motion.div
                key={step.label}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ ...spring, delay: i * 0.04 }}
                className="relative flex items-start gap-4 pb-6 last:pb-0"
              >
                {/* Icon node */}
                <div
                  className={`relative z-10 w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                    isLast
                      ? "bg-emerald-500 border-emerald-400 text-white"
                      : "bg-zinc-950 border-zinc-800 text-emerald-400"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                {/* Text */}
                <div className="pt-1.5">
                  <h3 className="font-mono text-xs font-bold text-zinc-900 tracking-wider">
                    {step.label}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">{step.desc}</p>
                </div>

                {/* Arrow between items */}
                {!isLast && (
                  <div className="absolute left-6 top-12 -translate-x-[calc(50%-0.5px)]">
                    <ArrowDown className="w-3 h-3 text-zinc-300" />
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Supporting message */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="text-center mt-14"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-950 border border-zinc-800 text-emerald-400 text-xs font-mono font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            One order. One source of truth. One connected workflow.
          </div>
        </motion.div>
      </div>
    </section>
  );
}
