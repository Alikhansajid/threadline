"use client";

import ThreadlineImage from "next/image";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Activity } from "lucide-react";

export function InteractivePreloader({ onComplete }: { onComplete?: () => void }) {
  const [progress, setProgress] = useState(0);
  const [statusLogIndex, setStatusLogIndex] = useState(0);
  const [isDone, setIsDone] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const STATUS_LOGS = [
    "INITIALIZING AUDIT TELEMETRY PIPELINE...",
    "CONNECTING TO GLOBAL FACTORY NODES...",
    "VERIFYING 9-STAGE STITCHING CANVASES...",
    "PRELOADING HIGH-SPEED WEBP SEQUENCE...",
    "SYSTEM OPTIMIZED — ALL NODES OPERATIONAL",
  ];

  useEffect(() => {
    // Prevent scroll while loading
    document.body.style.overflow = "hidden";

    // Progress counter animation
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsDone(true);
          return 100;
        }
        // Accelerate near the end
        const delta = Math.floor(Math.random() * 12) + 6;
        const next = Math.min(100, prev + delta);

        // Update status text based on progress thresholds
        if (next < 25) setStatusLogIndex(0);
        else if (next < 50) setStatusLogIndex(1);
        else if (next < 75) setStatusLogIndex(2);
        else if (next < 98) setStatusLogIndex(3);
        else setStatusLogIndex(4);

        return next;
      });
    }, 60);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const handleDismiss = () => {
    setIsDismissed(true);
    document.body.style.overflow = "";
    if (onComplete) onComplete();
  };

  // Auto dismiss shortly after reaching 100%
  useEffect(() => {
    if (isDone) {
      const timer = setTimeout(() => {
        setIsDismissed(true);
        document.body.style.overflow = "";
        onComplete?.();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [isDone, onComplete]);

  return (
    <AnimatePresence mode="wait">
      {!isDismissed && (
        <motion.div
          key="preloader-overlay"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.04,
            filter: "blur(10px)",
            transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
          }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-zinc-950 text-white select-none overflow-hidden"
        >
          {/* Ambient Background Glows */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(9,9,11,0.8)_100%)] pointer-events-none" />

          {/* SVG Tech Grid */}
          <div
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          />

          <div className="relative z-10 max-w-md w-full px-6 text-center">
            {/* Top Brand Logo Mark */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="relative w-16 h-16 mx-auto mb-8 flex items-center justify-center"
            >
              <div className="absolute inset-0 rounded-2xl bg-emerald-500/20 animate-ping opacity-50" />
              <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-emerald-500/40 flex items-center justify-center shadow-xl shadow-emerald-950/50">
                <ThreadlineImage unoptimized width={96} height={96} src="/threadline.webp" alt="Threadline" className="w-8 h-8 rounded-md object-contain" />
              </div>
            </motion.div>

            {/* Brand Title */}
            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="space-y-1 mb-8"
            >
              <span className="font-mono text-[11px] text-emerald-400 uppercase tracking-widest font-semibold flex items-center justify-center gap-1.5">
                <Activity className="w-3 h-3 text-emerald-400" />
                SYSTEM INITIALIZING
              </span>
              <h1 className="text-2xl font-bold text-white tracking-tight">Threadline</h1>
            </motion.div>

            {/* Progress Bar Component */}
            <div className="relative w-full mb-6">
              {/* Counter Display */}
              <div className="flex justify-between items-center text-xs font-mono mb-2">
                <span className="text-zinc-500">TELEMETRY PRELOAD</span>
                <span className="text-emerald-400 font-bold text-sm tabular-nums">{progress}%</span>
              </div>

              {/* Bar track */}
              <div className="h-2 w-full bg-zinc-900 border border-zinc-800 rounded-full overflow-hidden p-0.5">
                <motion.div
                  className="h-full bg-emerald-500 rounded-full shadow-[0_0_12px_#10b981]"
                  initial={{ width: "0%" }}
                  animate={{ width: `${progress}%` }}
                  transition={{ ease: "easeOut", duration: 0.1 }}
                />
              </div>
            </div>

            {/* Live Telemetry Status Line */}
            <div className="h-8 flex items-center justify-center mb-8">
              <motion.div
                key={statusLogIndex}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="font-mono text-[11px] text-zinc-400 bg-zinc-900/80 border border-zinc-800 px-3 py-1 rounded-md max-w-full truncate"
              >
                <span className="text-emerald-400 mr-1.5">❯</span>
                {STATUS_LOGS[statusLogIndex]}
              </motion.div>
            </div>

            {/* Interactive Enter Button (Shows on 100% or user skip) */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex justify-center"
            >
              <button
                onClick={handleDismiss}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs transition-all duration-300 cursor-pointer ${
                  isDone
                    ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25 scale-105"
                    : "bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800 hover:border-zinc-700"
                }`}
              >
                {isDone ? (
                  <>
                    <span>ENTER SYSTEM</span>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-950" />
                  </>
                ) : (
                  <>
                    <span>SKIP PRELOADER</span>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
                  </>
                )}
              </button>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
