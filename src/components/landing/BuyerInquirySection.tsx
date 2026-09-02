"use client";

import { motion } from "framer-motion";
import {
  MessageSquare,
  ArrowDown,
  Users,
  UserCheck,
  Calculator,
  FileText,
  CheckCircle2,
  Send,
  Upload,
  Ruler,
  Palette,
  Package,
  Scissors,
  DollarSign,
  Clock,
} from "lucide-react";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

const INQUIRY_FEATURES = [
  "Create detailed sourcing inquiries",
  "Select desired factory or buying house",
  "Inquiry numbers & product details",
  "Multiple styles with quantity & size breakdowns",
  "Color, fabric, GSM & composition specs",
  "Construction, printing, embroidery, washing requirements",
  "Packaging & delivery requirements",
  "Target pricing, Incoterms & payment terms",
  "Multiple attachments: Excel, PDF, images",
  "Draft & submit inquiries",
  "Inquiry status tracking",
];

const WORKFLOW_STEPS = [
  { icon: Users, label: "Buyer Creates Inquiry", sub: "Detailed specs, quantities, attachments" },
  { icon: Send, label: "Selects Factory / Buying House", sub: "Choose recipient organization" },
  { icon: MessageSquare, label: "Organization Owner Receives", sub: "Inquiry appears in owner workflow" },
  { icon: UserCheck, label: "Owner Assigns Employee", sub: "Routes to merchandising team" },
  { icon: Calculator, label: "Employee Works on Costing", sub: "Fabric, trims, labor, margins" },
  { icon: FileText, label: "Owner Approves Quotation", sub: "Final review before buyer sees it" },
  { icon: CheckCircle2, label: "Buyer Receives Response", sub: "Accepts, requests changes, or declines" },
];

export function BuyerInquirySection() {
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
            Buyer Inquiries & RFQs
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mb-4">
            Bring New Business Into the System.
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Buyers can create detailed sourcing inquiries and send them directly to the factory or buying house
            they want to work with — no emails, no WhatsApp threads, no lost requirements.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-8 items-start">
          {/* Left: Inquiry workflow */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={spring}
            className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl"
          >
            <h3 className="font-mono text-xs text-emerald-400 uppercase tracking-widest mb-6">
              Inquiry → Quotation Workflow
            </h3>

            <div className="space-y-0">
              {WORKFLOW_STEPS.map((step, i) => {
                const Icon = step.icon;
                const isLast = i === WORKFLOW_STEPS.length - 1;
                return (
                  <div key={step.label}>
                    <motion.div
                      initial={{ opacity: 0, x: -12 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ ...spring, delay: i * 0.05 }}
                      className="flex items-center gap-3"
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isLast
                            ? "bg-emerald-500 text-white"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-zinc-200">
                          {step.label}
                        </p>
                        <p className="text-xs text-zinc-500">{step.sub}</p>
                      </div>
                    </motion.div>
                    {!isLast && (
                      <div className="flex items-center pl-4 py-1">
                        <ArrowDown className="w-3 h-3 text-zinc-700" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* Right: Inquiry capabilities */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ ...spring, delay: 0.1 }}
            className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8"
            style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
          >
            <h3 className="font-semibold text-zinc-900 text-base mb-1.5">
              What Buyers Can Include in an Inquiry
            </h3>
            <p className="text-xs text-zinc-500 mb-5">
              Every field a factory needs to quote accurately.
            </p>

            <ul className="space-y-2.5">
              {INQUIRY_FEATURES.map((f) => (
                <li
                  key={f}
                  className="flex items-start gap-2.5 text-sm text-zinc-700"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  {f}
                </li>
              ))}
            </ul>

            {/* Highlight box */}
            <div className="mt-6 p-4 rounded-lg bg-emerald-50 border border-emerald-100">
              <p className="text-xs text-emerald-800 leading-relaxed">
                <span className="font-semibold">Complete sourcing workflow:</span> Buyers submit detailed requirements →
                Factory costs the inquiry → Owner approves → Buyer receives a structured quotation.
                No back-and-forth emails.
              </p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
