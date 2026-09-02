"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

function LiveDot({ size = "sm" }: { size?: "sm" | "md" }) {
  const s = size === "md" ? "w-2.5 h-2.5" : "w-2 h-2";
  return (
    <span
      className="relative flex shrink-0"
      style={{ width: size === "md" ? 10 : 8, height: size === "md" ? 10 : 8 }}
    >
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
      <span className={`relative inline-flex rounded-full ${s} bg-emerald-500`} />
    </span>
  );
}

export function FinalCTA() {
  return (
    <section className="py-24 bg-zinc-950">
      <div className="max-w-3xl mx-auto px-5 text-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={spring}
        >
          <div className="flex items-center justify-center gap-2 mb-6">
            <LiveDot size="md" />
            <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest">
              Get Started
            </span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-4">
            Ready to Connect Your Entire Textile Operation?
          </h2>

          <p className="text-zinc-400 text-sm sm:text-base mb-4 max-w-2xl mx-auto leading-relaxed">
            Replace disconnected spreadsheets, scattered documents, and manual handoffs with one
            connected platform for your factory, merchandising, production, commercial, and buyer workflows.
          </p>

          <p className="text-zinc-500 text-xs font-mono mb-10">
            $199/month · Unlimited team members · All features included
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <motion.div
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={spring}
            >
              <Link
                href="/sign-up"
                className="flex items-center gap-2 bg-emerald-500 text-zinc-950 px-6 py-3 rounded-lg font-bold text-sm hover:bg-emerald-400 transition-colors"
              >
                Start Your 14-Day Free Trial
                <ArrowRight className="w-4 h-4 text-zinc-950" />
              </Link>
            </motion.div>
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={spring}
            >
              <a
                href="#pricing"
                className="flex items-center gap-2 border border-zinc-700 text-zinc-300 px-6 py-3 rounded-lg font-medium text-sm hover:bg-zinc-900 transition-colors"
              >
                View Pricing
              </a>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
