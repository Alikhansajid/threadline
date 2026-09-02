"use client";

import { motion } from "framer-motion";
import {
  Factory,
  Ship,
  Building2,
  Megaphone,
  ShoppingBag,
} from "lucide-react";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

const AUDIENCES = [
  {
    icon: Factory,
    title: "Textile & Garment Factories",
    desc: "Manage your complete factory operation from orders to shipment.",
    items: [
      "Orders & production",
      "Costing & pricing",
      "Inventory management",
      "Supplier coordination",
      "Merchandising & T&A",
      "Commercial invoicing",
    ],
  },
  {
    icon: Ship,
    title: "Apparel Exporters",
    desc: "Manage buyers, export documentation, and shipping workflows.",
    items: [
      "Buyer management",
      "Export order lifecycle",
      "Commercial documents",
      "Packing & shipping",
      "Payment terms",
      "Buyer communication",
    ],
  },
  {
    icon: Building2,
    title: "Buying Houses",
    desc: "Coordinate between overseas buyers and your supplier network.",
    items: [
      "Buyer inquiries & RFQs",
      "Quotation management",
      "Supplier coordination",
      "Order tracking",
      "Production visibility",
      "Document management",
    ],
  },
  {
    icon: Megaphone,
    title: "Marketing & Merchandising Teams",
    desc: "Manage the full pre-production and commercial workflow.",
    items: [
      "Buyer leads & inquiries",
      "Costing & quotations",
      "Sample tracking",
      "T&A scheduling",
      "Buyer communication",
      "RFQ responses",
    ],
  },
  {
    icon: ShoppingBag,
    title: "Internal Buyers",
    desc: "Source fabric, yarn, trims, and outsourced production through Buyer Mode.",
    items: [
      "Find factories & suppliers",
      "Send inquiries",
      "Request quotations",
      "Manage supplier relationships",
      "Track outsourced work",
      "Buyer documents",
    ],
  },
];

export function AudienceSection() {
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
            Built for your team
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mb-4">
            Who Threadline Is Built For
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base max-w-2xl mx-auto">
            Whether you run a factory floor, manage overseas buyers, or coordinate an entire supply chain — Threadline fits your role.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 sm:grid-cols-2 gap-5">
          {AUDIENCES.map((a, i) => {
            const Icon = a.icon;
            return (
              <motion.div
                key={a.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...spring, delay: i * 0.06 }}
                whileHover={{ scale: 1.015, borderColor: "#10b981" }}
                className="bg-white border border-zinc-200 rounded-xl p-6 transition-all cursor-default"
                style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-emerald-600" />
                </div>
                <h3 className="font-semibold text-zinc-900 text-sm mb-1.5">
                  {a.title}
                </h3>
                <p className="text-xs text-zinc-500 leading-relaxed mb-4">
                  {a.desc}
                </p>
                <ul className="space-y-1.5">
                  {a.items.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2 text-xs text-zinc-600"
                    >
                      <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
