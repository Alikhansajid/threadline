"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { STAGES } from "@/components/HoodiePhotoScroll";
import { ArrowRight, Activity, CheckCircle2 } from "lucide-react";

export function ProcessMarquee() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Duplicate stages for seamless 100% continuous infinite loop
  const marqueeStages = [...STAGES, ...STAGES];

  return (
    <section className="py-16 bg-zinc-950 border-y border-zinc-800/80 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-500/10 blur-[120px] pointer-events-none rounded-full" />

      {/* Section Header */}
      <div className="max-w-6xl mx-auto px-5 mb-10 text-center relative z-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[11px] font-mono font-medium mb-3">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span>END-TO-END PRODUCTION PIPELINE</span>
        </div>
        <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
          Automated 9-Stage Factory Process
        </h2>
        <p className="text-zinc-400 text-xs sm:text-sm mt-2 max-w-xl mx-auto">
          Every stage automatically updates in real-time. Hover over any phase to inspect tolerances and live audit metrics.
        </p>
      </div>

      {/* Fade Gradients for edge masking */}
      <div className="absolute left-0 top-0 bottom-0 w-24 sm:w-40 bg-gradient-to-r from-zinc-950 to-transparent z-20 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-24 sm:w-40 bg-gradient-to-l from-zinc-950 to-transparent z-20 pointer-events-none" />

      {/* Continuous Sliding Track */}
      <div className="flex overflow-hidden group select-none py-3">
        <motion.div
          className="flex items-center gap-4 shrink-0"
          animate={{ x: ["0%", "-50%"] }}
          transition={{
            x: {
              repeat: Infinity,
              repeatType: "loop",
              duration: 32,
              ease: "linear",
            },
          }}
        >
          {marqueeStages.map((stage, i) => {
            const isHovered = hoveredIdx === i;
            return (
              <div
                key={`${stage.id}-${i}`}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`flex items-center gap-4 transition-all duration-300 ${
                  isHovered ? "scale-[1.03] z-30" : "scale-100"
                }`}
              >
                {/* Stage Card */}
                <div
                  className={`w-72 sm:w-80 p-4 rounded-xl border backdrop-blur-md transition-all duration-300 flex flex-col justify-between ${
                    isHovered
                      ? "bg-zinc-900 border-emerald-500/60 shadow-xl shadow-emerald-950/40"
                      : "bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700"
                  }`}
                >
                  {/* Top Bar */}
                  <div className="flex items-center justify-between mb-2 text-xs font-mono">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold">
                      {stage.step}
                    </span>
                    <span className="text-zinc-500 text-[10px]">
                      STAGE {stage.id}/09
                    </span>
                  </div>

                  {/* Stage Title & Spec */}
                  <div className="my-1 space-y-1">
                    <h3 className="font-bold text-sm text-zinc-100 tracking-tight group-hover:text-white flex items-center justify-between">
                      <span>{stage.name}</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 opacity-80" />
                    </h3>
                    <p className="text-[11px] text-zinc-400 line-clamp-1">
                      {stage.spec}
                    </p>
                  </div>

                  {/* Bottom Metric & Details */}
                  <div className="pt-2 mt-2 border-t border-zinc-800/60 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <Activity className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="text-zinc-300">{stage.metric}</span>
                    </div>
                    <span className="text-emerald-400/90 font-medium">LIVE AUDIT OK</span>
                  </div>
                </div>

                {/* Flow Connector Arrow */}
                <div className="flex items-center justify-center shrink-0">
                  <ArrowRight className="w-4 h-4 text-zinc-700" />
                </div>
              </div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
