"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Calculator,
  FileText,
  Package,
  CalendarClock,
  Layers,
  Factory,
  ClipboardList,
  Truck,
  Receipt,
  Eye,
  BarChart3,
  Box,
  ShoppingBag,
  ChevronDown,
  CheckCircle2,
} from "lucide-react";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

interface FeatureCategory {
  id: string;
  icon: React.ElementType;
  title: string;
  headline: string;
  description: string;
  features: string[];
  flow?: string[];
}

const CATEGORIES: FeatureCategory[] = [
  {
    id: "orders",
    icon: Package,
    title: "Order Management",
    headline: "Manage the Complete Export Order Lifecycle.",
    description:
      "Create and manage export purchase orders with buyer details, Incoterms, payment terms, delivery deadlines, and multiple styles per order.",
    features: [
      "Export purchase orders with buyer details",
      "FOB, CIF, DDP, and custom Incoterms",
      "Payment terms & delivery deadlines",
      "Multiple styles per order with size/quantity matrices",
      "Style codes, fabric GSM, colors & unit pricing",
      "Order pipeline: in-progress, completed, shipped, archived",
      "Order search & lifecycle management",
    ],
  },
  {
    id: "costing",
    icon: Calculator,
    title: "Costing & Pricing",
    headline: "Know Your Cost Before You Quote.",
    description:
      "Build a complete garment cost, calculate your target margin, and turn approved costing into commercial documents without rebuilding the data.",
    features: [
      "Fabric consumption & weight calculations",
      "Trim costs, labor & Cut-Make (CM)",
      "Freight, overheads & target profit margins",
      "Multi-currency: USD, EUR, GBP, PKR, BDT, INR",
      "Real-time currency conversion",
      "BOM calculations & wastage estimates",
      "Costing PDF export",
      "Costing-to-invoice conversion",
    ],
  },
  {
    id: "quotations",
    icon: FileText,
    title: "Quotations",
    headline: "From Costing to Quotation in One Workflow.",
    description:
      "Generate structured quotations from approved costing with revision history, owner approval, and buyer-facing delivery.",
    features: [
      "Structured quotations from costing data",
      "Fabric, trim & labor breakdown",
      "Quotation versions & revision history",
      "Draft quotations & owner approval",
      "Buyer-facing quotation delivery",
      "Buyer acceptance & change requests",
    ],
    flow: ["Inquiry", "Costing", "Pricing", "Quotation", "Owner Approval", "Buyer"],
  },
  {
    id: "production",
    icon: ClipboardList,
    title: "Production Tracking",
    headline: "Know Exactly Where Every Order Is in Production.",
    description:
      "Track the cut-to-pack production workflow with stage-level visibility, operator tracking, defect rates, and real-time progress.",
    features: [
      "Cut → Print → Sew → Wash → Finish → Pack workflow",
      "Production stage tracking with units completed",
      "Operator tracking & defect rates",
      "Cumulative validation across stages",
      "Real-time production progress",
      "Cycle-time tracking",
      "Ahead/behind deadline indicators",
      "Production bottleneck analytics",
    ],
  },
  {
    id: "merchandising",
    icon: CalendarClock,
    title: "Merchandising & T&A",
    headline: "Keep Every Merchandising Milestone on Track.",
    description:
      "Automated Time & Action calendars with backward scheduling, delay detection, and sample tracking from prototype to TOP.",
    features: [
      "Automated T&A calendars from ex-factory date",
      "Backward scheduling & target milestone dates",
      "Actual completion & variance tracking",
      "Delay detection & downstream alerts",
      "Prototype, fit, size-set, PP & TOP samples",
      "Sample deadlines, status & revision history",
      "Courier/AWB tracking",
      "Buyer approvals & rejections",
    ],
  },
  {
    id: "bom",
    icon: Layers,
    title: "BOM & Materials",
    headline: "Connect Costing Directly to Material Requirements.",
    description:
      "Automatically generate bills of materials from approved costing, track purchases, and manage partial and full receipts.",
    features: [
      "Automated BOM from costing data",
      "Fabric, yarn, thread & trim requirements",
      "Wastage calculations",
      "Material requisitions & purchase tracking",
      "Partial & full receipts",
      "Material requirement tracking",
    ],
    flow: ["Costing", "BOM", "Material Requirement", "Purchase", "Receipt", "Production"],
  },
  {
    id: "inventory",
    icon: Box,
    title: "Inventory",
    headline: "Track Every Roll, Cone, and Trim in Stock.",
    description:
      "Manage fabric and yarn inventory with stock levels, transactions, lot tracking, and low-stock alerts.",
    features: [
      "Fabric inventory: type, GSM, color, meterage/yardage",
      "Yarn inventory: type, count, composition, lot number",
      "Stock levels & stock transactions",
      "Low-stock alerts",
      "Net weight tracking for yarn",
      "Stock-in and stock-out history",
    ],
  },
  {
    id: "suppliers",
    icon: Factory,
    title: "Suppliers & Outsourcing",
    headline: "Manage Your External Production Network.",
    description:
      "Track outsourced production, manage supplier contacts and facilities, and maintain visibility into work performed outside your factory.",
    features: [
      "External factory directory",
      "Supplier contacts & facilities",
      "Outsourced orders & supplier purchase orders",
      "Supplier milestones & production tracking",
      "Units completed at supplier",
      "Supplier notes & health monitoring",
    ],
  },
  {
    id: "packing",
    icon: Truck,
    title: "Packing & Shipping",
    headline: "From Packed Cartons to Shipped Containers.",
    description:
      "Generate packing lists, manage container details, and prepare shipping documentation for export dispatch.",
    features: [
      "Packing lists with solid-size and ratio-assorted packing",
      "Solid-color & mixed carton configurations",
      "Container numbers & customs seal numbers",
      "Commercial invoice references",
      "Shipping documentation & dispatch records",
    ],
  },
  {
    id: "invoicing",
    icon: Receipt,
    title: "Invoicing",
    headline: "Generate Export Documents Without Re-entering Data.",
    description:
      "Create commercial and proforma invoices with multi-currency support, bank details, and professional PDF export.",
    features: [
      "Commercial & proforma invoices",
      "Multi-currency invoicing",
      "Sequential invoice numbering",
      "Payment terms & bank details (IBAN, SWIFT)",
      "Line-item breakdown & signature blocks",
      "Invoice PDF generation",
      "Invoice lifecycle: Draft → Issued → Paid → Cancelled",
      "Payment receipt auditing",
    ],
  },
  {
    id: "buyer-portal",
    icon: Eye,
    title: "Buyer Portal",
    headline: "Give Buyers Visibility Without Giving Away Your Internal Data.",
    description:
      "Give overseas customers a secure view of their orders and production progress while keeping internal factory information private.",
    features: [
      "Dedicated buyer portal with secure access",
      "Order progress & milestone timeline",
      "Completion percentage & stage logs",
      "Shared documents: tech packs, spec sheets, lab dips",
      "Commercial invoice access",
      "Buyer inquiry creation & RFQs",
      "Buyer responses & change requests",
      "Buyers see what you share — not your internal data",
    ],
  },
  {
    id: "dashboard",
    icon: BarChart3,
    title: "Dashboard & Analytics",
    headline: "See Your Business, Not Just Your Data.",
    description:
      "Centralized operational view with active orders, production progress, bottlenecks, delivery performance, and buyer activity.",
    features: [
      "Active orders & production progress",
      "Production bottleneck identification",
      "Delivery performance & T&A delays",
      "Buyer inquiries & quotation pipeline",
      "Inventory levels & supplier activity",
      "Outsourced production monitoring",
      "Invoice status & payment tracking",
    ],
  },
];

function FeatureCategoryCard({
  category,
  isOpen,
  onToggle,
}: {
  category: FeatureCategory;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const Icon = category.icon;

  return (
    <div className="border-b border-zinc-200 last:border-0">
      <button
        onClick={onToggle}
        className="w-full py-5 flex items-center gap-4 text-left group"
      >
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
            isOpen
              ? "bg-emerald-500 text-white"
              : "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100"
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-zinc-900 text-sm group-hover:text-emerald-700 transition-colors">
            {category.title}
          </h3>
          <p className="text-xs text-zinc-500 truncate">{category.headline}</p>
        </div>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={spring}
          className="shrink-0"
        >
          <ChevronDown className="w-4 h-4 text-zinc-400" />
        </motion.div>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pb-6 pl-14">
              <p className="text-sm text-zinc-600 leading-relaxed mb-4">
                {category.description}
              </p>

              <ul className="space-y-2 mb-4">
                {category.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-2 text-sm text-zinc-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    {f}
                  </li>
                ))}
              </ul>

              {category.flow && (
                <div className="flex flex-wrap items-center gap-1.5 mt-3">
                  {category.flow.map((step, i) => (
                    <span key={step} className="flex items-center gap-1.5">
                      <span className="px-2 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs font-mono text-zinc-600">
                        {step}
                      </span>
                      {i < category.flow!.length - 1 && (
                        <span className="text-zinc-400 text-xs">→</span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FeatureShowcase() {
  const [openId, setOpenId] = useState<string | null>("orders");

  return (
    <section id="features" className="py-24 bg-[#FAFAFA]">
      <div className="max-w-4xl mx-auto px-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="text-center mb-14"
        >
          <p className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
            Capabilities
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mb-4">
            One Platform, Every Workflow.
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base max-w-2xl mx-auto">
            Every feature your textile business needs — organized by the way you actually work.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={spring}
          className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
          style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
        >
          {CATEGORIES.map((cat) => (
            <FeatureCategoryCard
              key={cat.id}
              category={cat}
              isOpen={openId === cat.id}
              onToggle={() =>
                setOpenId(openId === cat.id ? null : cat.id)
              }
            />
          ))}
        </motion.div>
      </div>
    </section>
  );
}
