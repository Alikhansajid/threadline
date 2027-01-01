"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Factory,
  ShoppingBag,
  ArrowLeftRight,
  ClipboardList,
  Package,
  Calculator,
  Layers,
  Users,
  Receipt,
  MessageSquare,
  Search,
  FileText,
  Eye,
} from "lucide-react";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

const FACTORY_FEATURES = [
  { icon: ClipboardList, label: "Production" },
  { icon: Package, label: "Orders" },
  { icon: Calculator, label: "Costing" },
  { icon: Layers, label: "Inventory" },
  { icon: Factory, label: "Suppliers" },
  { icon: Users, label: "Team" },
  { icon: Receipt, label: "Invoicing" },
];

const BUYER_FEATURES = [
  { icon: MessageSquare, label: "My Inquiries" },
  { icon: FileText, label: "Create Inquiry" },
  { icon: Search, label: "Supplier Discovery" },
  { icon: Package, label: "Orders & Production" },
  { icon: Eye, label: "Buyer Documents" },
  { icon: Users, label: "Buyer Collaboration" },
];

export function DualModeSection() {
  const [activeMode, setActiveMode] = useState<"factory" | "buyer">("factory");

  return (
    <section className="py-24 bg-white border-y border-zinc-200">
      <div className="max-w-5xl mx-auto px-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="text-center mb-14"
        >
          <p className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">
            Dual Mode
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight mb-4">
            Your Factory Can Be a Buyer Too.
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            A textile business doesn&apos;t only sell — it also sources fabric, yarn, trims, services, and outsourced production.
            Threadline lets the same organization switch between Factory Mode and Buyer Mode without creating another account.
          </p>
        </motion.div>

        {/* Mode switcher */}
        <div className="max-w-lg mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={spring}
            className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Toggle */}
            <div className="flex border-b border-zinc-800">
              <button
                onClick={() => setActiveMode("factory")}
                className={`flex-1 py-3.5 text-sm font-semibold font-mono tracking-wider transition-all ${
                  activeMode === "factory"
                    ? "bg-emerald-500/15 text-emerald-400 border-b-2 border-emerald-500"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Factory className="w-4 h-4 inline-block mr-2 -mt-0.5" />
                FACTORY MODE
              </button>
              <button
                onClick={() => setActiveMode("buyer")}
                className={`flex-1 py-3.5 text-sm font-semibold font-mono tracking-wider transition-all ${
                  activeMode === "buyer"
                    ? "bg-emerald-500/15 text-emerald-400 border-b-2 border-emerald-500"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <ShoppingBag className="w-4 h-4 inline-block mr-2 -mt-0.5" />
                BUYER MODE
              </button>
            </div>

            {/* Content */}
            <div className="p-6 min-h-[280px]">
              <AnimatePresence mode="wait">
                {activeMode === "factory" ? (
                  <motion.div
                    key="factory"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.2 }}
                  >
                    <p className="text-zinc-400 text-xs mb-5">
                      Manage your factory operations — production, orders, costing, inventory, and more.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {FACTORY_FEATURES.map((f) => {
                        const Icon = f.icon;
                        return (
                          <div
                            key={f.label}
                            className="flex items-center gap-3 p-3 rounded-lg bg-zinc-900 border border-zinc-800"
                          >
                            <div className="w-8 h-8 rounded-md bg-emerald-500/15 flex items-center justify-center">
                              <Icon className="w-4 h-4 text-emerald-400" />
                            </div>
                            <span className="text-xs font-medium text-zinc-300">
                              {f.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="buyer"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.2 }}
                  >
                    <p className="text-zinc-400 text-xs mb-5">
                      Source materials and outsource production — send inquiries, discover suppliers, and track orders.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {BUYER_FEATURES.map((f) => {
                        const Icon = f.icon;
                        return (
                          <div
                            key={f.label}
                            className="flex items-center gap-3 p-3 rounded-lg bg-zinc-900 border border-zinc-800"
                          >
                            <div className="w-8 h-8 rounded-md bg-emerald-500/15 flex items-center justify-center">
                              <Icon className="w-4 h-4 text-emerald-400" />
                            </div>
                            <span className="text-xs font-medium text-zinc-300">
                              {f.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Switch indicator */}
            <div className="border-t border-zinc-800 px-6 py-3 flex items-center justify-center gap-2 text-xs text-zinc-500 font-mono">
              <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" />
              Same organization. Same account. Switch instantly.
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
