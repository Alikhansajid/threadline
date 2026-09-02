"use client";

import Link from "next/link";
import {
  motion,
  useScroll,
  useMotionValueEvent,
  AnimatePresence,
} from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  ArrowRight,
  Activity,
  Eye,
  Upload,
  Mail,
  BarChart3,
  FileText,
  AlertTriangle,
  MessageSquare,
  FileWarning,
  ArrowLeftRight,
} from "lucide-react";
import { useState, useEffect } from "react";
import { HoodiePhotoScroll, STAGES as PHOTO_STAGES } from "@/components/HoodiePhotoScroll";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
import { ProcessMarquee } from "@/components/ProcessMarquee";
import { TrustedFactoriesSlideshow } from "@/components/TrustedFactoriesSlideshow";
import { InteractivePreloader } from "@/components/InteractivePreloader";

// ─── Landing section components ───
import { WorkflowSection } from "@/components/landing/WorkflowSection";
import { AudienceSection } from "@/components/landing/AudienceSection";
import { FeatureShowcase } from "@/components/landing/FeatureShowcase";
import { BuyerInquirySection } from "@/components/landing/BuyerInquirySection";
import { DualModeSection } from "@/components/landing/DualModeSection";
import { PricingSection } from "@/components/landing/PricingSection";
import { DashboardPreview } from "@/components/landing/DashboardPreview";
import { SecuritySection } from "@/components/landing/SecuritySection";
import { FinalCTA } from "@/components/landing/FinalCTA";
import { LandingFooter } from "@/components/landing/LandingFooter";

// ─── Spring config ───
const spring = { type: "spring" as const, stiffness: 260, damping: 20 };

// ─── Live counter (simulated telemetry) ───
function LiveCounter({ base, delta = 3 }: { base: number; delta?: number }) {
  const [val, setVal] = useState(base);
  useEffect(() => {
    const id = setInterval(() => {
      setVal((v) => v + Math.floor(Math.random() * delta));
    }, 2200);
    return () => clearInterval(id);
  }, [delta]);
  return <span className="tabular-nums">{val.toLocaleString()}</span>;
}

// ─── Pulsing green LED ───
function LiveDot({ size = "sm" }: { size?: "sm" | "md" }) {
  const s = size === "md" ? "w-2.5 h-2.5" : "w-2 h-2";
  return (
    <span className="relative flex shrink-0" style={{ width: size === "md" ? 10 : 8, height: size === "md" ? 10 : 8 }}>
      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60`} />
      <span className={`relative inline-flex rounded-full ${s} bg-emerald-500`} />
    </span>
  );
}

// ─── FAQ Accordion ───
function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-zinc-200">
      <button
        className="w-full py-5 flex items-center justify-between text-left group"
        onClick={() => setOpen(!open)}
      >
        <span className="font-semibold text-zinc-900 text-base group-hover:text-emerald-700 transition-colors">
          {q}
        </span>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={spring}>
          <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
        </motion.div>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <p className="pb-5 text-zinc-600 text-sm leading-relaxed">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Simulated chat messages ───
const CHAT_MSGS = [
  { from: "buyer", text: "Any update on PO#3262?" },
  { from: "buyer", text: "Please update ASAP" },
  { from: "buyer", text: "Still waiting on status" },
  { from: "buyer", text: "When will cutting finish?" },
  { from: "buyer", text: "Is stitching done yet?" },
];

// ─── Main page ───
export default function LandingPage() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeStage, setActiveStage] = useState(3);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (v) => setIsScrolled(v > 60));

  // cycle demo stage
  useEffect(() => {
    const id = setInterval(() => setActiveStage((s) => (s + 1) % PHOTO_STAGES.length), 2400);
    return () => clearInterval(id);
  }, []);

  return (
    <SmoothScrollProvider>
      {/* ─── INTERACTIVE SYSTEM PRELOADER ─── */}
      <InteractivePreloader />

      <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 antialiased selection:bg-emerald-500 selection:text-black" style={{ fontFamily: "'Inter', 'Geist', system-ui, sans-serif" }}>

        {/* 2% SVG Film Grain Overlay */}
        <div
          className="fixed inset-0 pointer-events-none z-50 opacity-[0.025] mix-blend-overlay"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
          }}
        />

        {/* ─── NAV ─── */}
        <motion.nav
          className="fixed top-0 left-0 right-0 z-50 transition-all duration-200"
          style={{
            background: isScrolled ? "rgba(9,9,11,0.85)" : "transparent",
            backdropFilter: isScrolled ? "blur(12px)" : "none",
            borderBottom: isScrolled ? "1px solid rgba(39,39,42,0.8)" : "1px solid transparent",
          }}
        >
          <div className="max-w-7xl mx-auto px-5 h-[60px] flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-2.5">
              <img src="/favicon.jpeg" alt="Threadline" className="w-6 h-6 rounded-md object-contain" />
              <span className={`text-base font-bold tracking-tight transition-colors ${isScrolled ? "text-white" : "text-zinc-900"}`}>Threadline</span>
            </div>

            {/* Links */}
            <div className={`hidden md:flex items-center gap-7 text-sm font-medium transition-colors ${isScrolled ? "text-zinc-400" : "text-zinc-500"}`}>
              {[
                { label: "Features", href: "#features" },
                { label: "Workflow", href: "#workflow" },
                { label: "Pricing", href: "#pricing" },
                { label: "Buyer Portal", href: "#buyer-portal" },
                { label: "FAQ", href: "#faq" },
              ].map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  className="hover:text-emerald-400 transition-colors"
                >
                  {l.label}
                </a>
              ))}
            </div>

            {/* CTA */}
            <div className="flex items-center gap-3">
              <Link href="/sign-in" className={`hidden sm:block text-sm font-medium transition-colors ${isScrolled ? "text-zinc-400 hover:text-white" : "text-zinc-500 hover:text-zinc-900"}`}>
                Sign in
              </Link>
              <AnimatePresence>
                {isScrolled && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    transition={spring}
                  >
                    <Link
                      href="/sign-up"
                      className="bg-emerald-600 text-white text-sm font-semibold px-5 py-2.5 rounded-lg hover:bg-emerald-500 transition-colors shadow-sm"
                    >
                      Start Free Trial
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.nav>

        {/* ═══════════════════════════════════════
            1. HERO SECTION
        ═══════════════════════════════════════ */}
        <section className="pt-28 pb-12 px-5 relative overflow-hidden bg-white border-b border-zinc-200">
          {/* Subtle grid */}
          <div
            className="absolute inset-0 pointer-events-none opacity-60"
            style={{
              backgroundImage: "linear-gradient(rgba(0,0,0,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.03) 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          />

          <div className="max-w-4xl mx-auto text-center relative z-10">
            {/* System status badge */}
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={spring}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-zinc-200 bg-white text-xs font-mono font-medium text-zinc-500 mb-6 shadow-sm"
            >
              <LiveDot />
              <span>The Operating System for Textile & Apparel Businesses</span>
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.06 }}
              className="text-4xl sm:text-5xl md:text-6xl font-bold leading-[1.05] tracking-tight text-zinc-950 mb-5"
            >
              Run Your Entire Textile Business<br />
              <span className="text-emerald-600">in One Place.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.12 }}
              className="text-base sm:text-lg text-zinc-500 leading-relaxed max-w-2xl mx-auto mb-4"
            >
              From buyer inquiry and costing to production, shipment, invoicing, and buyer
              collaboration — Threadline connects your entire textile and apparel operation
              in one platform.
            </motion.p>

            {/* Trial info */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ ...spring, delay: 0.15 }}
              className="text-xs text-zinc-400 font-mono mb-8"
            >
              14-day free trial · Unlimited team members · All features
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.18 }}
              className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-10"
            >
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} transition={spring}>
                <Link
                  href="/sign-up"
                  className="flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-emerald-500 transition-colors shadow-sm"
                >
                  Start Free Trial
                  <ArrowRight className="w-4 h-4 text-white" />
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={spring}>
                <a
                  href="#workflow"
                  className="flex items-center gap-2 bg-white border border-zinc-200 text-zinc-700 px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-zinc-50 hover:border-zinc-300 transition-all"
                >
                  Explore Threadline
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
                </a>
              </motion.div>
            </motion.div>

            {/* Live PO Card */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ ...spring, delay: 0.24 }}
              className="max-w-lg mx-auto bg-zinc-950 border border-zinc-800 rounded-2xl p-5 text-left shadow-2xl"
            >
              {/* Card header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-zinc-500">PO#3262</span>
                    <span className="text-zinc-700">·</span>
                    <span className="font-mono text-xs text-zinc-400">Mens Basic Tee</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <LiveDot size="md" />
                    <span className="text-emerald-400 text-xs font-medium font-mono">LIVE TRACKING</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-2xl font-bold text-white">65%</div>
                  <div className="text-zinc-400 text-xs">COMPLETED</div>
                </div>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden mb-4">
                <motion.div
                  initial={{ width: "62%" }}
                  animate={{ width: "65%" }}
                  transition={{ duration: 1.2, ease: "easeOut" }}
                  className="h-full bg-emerald-500 rounded-full"
                />
              </div>

              {/* Stages */}
              <div className="grid grid-cols-9 gap-1">
                {PHOTO_STAGES.map((s, i) => (
                  <div
                    key={i}
                    className={`text-center py-1.5 rounded-md transition-all ${
                      i < 4
                        ? "bg-emerald-500/20 text-emerald-400"
                        : i === 4
                        ? "bg-emerald-500/40 text-emerald-300 ring-1 ring-emerald-500"
                        : "bg-zinc-800 text-zinc-600"
                    }`}
                  >
                    <div className="text-xs font-mono leading-none">{s.id}</div>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-zinc-500 font-mono">Stitching: <span className="text-zinc-300"><LiveCounter base={975} delta={2} /></span> completed</span>
                <span className="text-zinc-400 font-mono">of 1,500 units</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ═══════════════════════════════════════
            2. HOODIE CANVAS PHOTO SCROLL ENGINE
        ═══════════════════════════════════════ */}
        <HoodiePhotoScroll />

        {/* ═══════════════════════════════════════
            3. PROBLEM SECTION
        ═══════════════════════════════════════ */}
        <section className="py-24 bg-[#FAFAFA] border-t border-zinc-200">
          <div className="max-w-6xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              className="text-center mb-14"
            >
              <p className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">The old way</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight">You know this problem.</h2>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-5">
              {/* Card 1 — WhatsApp chaos */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...spring, delay: 0.0 }}
                className="bg-white border border-zinc-200 rounded-xl p-6 overflow-hidden"
                style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
              >
                <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center mb-4">
                  <MessageSquare className="w-4.5 h-4.5 text-red-500" size={18} />
                </div>
                <h3 className="font-semibold text-zinc-900 text-sm mb-1.5">
                  14 &quot;any update?&quot; messages. Per week. Per buyer.
                </h3>
                <p className="text-zinc-500 text-xs leading-relaxed mb-4">
                  Your buyers message you constantly asking for status. You stop production to reply.
                </p>
                {/* Simulated chat */}
                <div className="space-y-1.5 p-3 bg-zinc-50 rounded-lg border border-zinc-100">
                  {CHAT_MSGS.map((m, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -8 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.08 }}
                      className="flex items-center gap-2"
                    >
                      <div className="w-5 h-5 rounded-full bg-zinc-300 shrink-0" />
                      <span className="text-xs text-zinc-600 bg-white border border-zinc-200 rounded-full px-2.5 py-1">
                        {m.text}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

              {/* Card 2 — Stale Excel */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...spring, delay: 0.08 }}
                className="bg-white border border-zinc-200 rounded-xl p-6 overflow-hidden"
                style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
              >
                <div className="w-9 h-9 bg-amber-50 rounded-lg flex items-center justify-center mb-4">
                  <FileWarning className="w-4.5 h-4.5 text-amber-500" size={18} />
                </div>
                <h3 className="font-semibold text-zinc-900 text-sm mb-1.5">
                  Excel files that are wrong before they&apos;re sent.
                </h3>
                <p className="text-zinc-500 text-xs leading-relaxed mb-4">
                  By the time you compile the report and email it, the numbers have already changed on the floor.
                </p>
                {/* Stale spreadsheet mockup */}
                <div className="rounded-lg border border-zinc-200 overflow-hidden text-xs font-mono">
                  <div className="bg-zinc-100 px-2 py-1.5 text-zinc-400 border-b border-zinc-200 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    production_report_v7_FINAL_REAL.xlsx
                  </div>
                  {[
                    { stage: "Cutting", v: "850", stale: true },
                    { stage: "Stitching", v: "400", stale: true },
                    { stage: "QC", v: "0", stale: false },
                  ].map((r, i) => (
                    <div key={i} className="flex border-b border-zinc-100 last:border-0">
                      <div className="px-2 py-1.5 text-zinc-500 border-r border-zinc-100 w-20">{r.stage}</div>
                      <div className={`px-2 py-1.5 flex-1 ${r.stale ? "text-amber-600" : "text-zinc-400"}`}>
                        {r.v} {r.stale && <span className="text-amber-400">⚠</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Card 3 — No audit trail */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ ...spring, delay: 0.16 }}
                className="bg-white border border-zinc-200 rounded-xl p-6 overflow-hidden"
                style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
              >
                <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center mb-4">
                  <AlertTriangle className="w-4.5 h-4.5 text-red-500" size={18} />
                </div>
                <h3 className="font-semibold text-zinc-900 text-sm mb-1.5">
                  No record when a dispute happens.
                </h3>
                <p className="text-zinc-500 text-xs leading-relaxed mb-4">
                  A shipment is delayed and your buyer claims they weren&apos;t informed. You have no proof.
                </p>
                {/* Empty audit log */}
                <div className="space-y-2">
                  {[
                    { t: "No log entry", c: "zinc-200" },
                    { t: "No log entry", c: "zinc-200" },
                    { t: "No log entry", c: "zinc-200" },
                  ].map((e, i) => (
                    <div key={i} className="flex items-center gap-2 opacity-40">
                      <div className="w-1 h-8 rounded-full bg-zinc-200" />
                      <div className="h-5 flex-1 rounded bg-zinc-100 border border-dashed border-zinc-300" />
                    </div>
                  ))}
                  <p className="text-xs text-red-400 font-mono mt-1">Audit trail: Empty</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════
            4. EVERYTHING CONNECTED — WORKFLOW
        ═══════════════════════════════════════ */}
        <WorkflowSection />

        {/* ═══════════════════════════════════════
            5. WHO IT'S BUILT FOR
        ═══════════════════════════════════════ */}
        <AudienceSection />

        {/* ═══════════════════════════════════════
            6. ONE PLATFORM, EVERY WORKFLOW — FEATURES
        ═══════════════════════════════════════ */}
        <FeatureShowcase />

        {/* ═══════════════════════════════════════
            7. BUYER INQUIRIES & RFQs
        ═══════════════════════════════════════ */}
        <BuyerInquirySection />

        {/* ═══════════════════════════════════════
            8. FACTORY MODE + BUYER MODE
        ═══════════════════════════════════════ */}
        <DualModeSection />

        {/* ═══════════════════════════════════════
            9. PROCESS MARQUEE
        ═══════════════════════════════════════ */}
        <ProcessMarquee />

        {/* ═══════════════════════════════════════
            10. BUYER PORTAL
        ═══════════════════════════════════════ */}
        <section id="buyer-portal" className="py-24 bg-[#FAFAFA]">
          <div className="max-w-6xl mx-auto px-5">
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden shadow-xl">
              <div className="flex flex-col lg:flex-row">
                {/* Left: copy */}
                <div className="lg:w-1/2 p-10 lg:p-14 flex flex-col justify-center gap-4">
                  <span className="inline-flex items-center gap-2 font-mono text-xs text-emerald-400 uppercase tracking-widest">
                    <LiveDot />
                    Buyer Portal
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                    Give Buyers Visibility<br />Without Giving Away<br />Your Internal Data.
                  </h2>
                  <p className="text-zinc-400 text-sm leading-relaxed">
                    Give overseas customers a secure view of their orders and production progress
                    while keeping internal factory information private. Buyers see what you choose
                    to share — not your internal costing, margins, supplier prices, or private
                    operational information.
                  </p>
                  <ul className="space-y-2 mt-2">
                    {[
                      "Order progress & milestone timeline",
                      "Completion percentage & stage logs",
                      "Shared documents & specifications",
                      "Buyer inquiry creation & RFQs",
                      "Commercial invoice access",
                    ].map((item) => (
                      <li key={item} className="flex items-center gap-2 text-xs text-zinc-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Right: phone mockup */}
                <div className="lg:w-1/2 p-8 flex items-center justify-center bg-zinc-900/50 border-t lg:border-t-0 lg:border-l border-zinc-800">
                  <div className="w-full max-w-[260px] bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
                    {/* Phone top bar */}
                    <div className="bg-zinc-900 border-b border-zinc-800 px-4 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <LiveDot />
                        <span className="text-emerald-400 font-mono text-xs uppercase tracking-wider">Live</span>
                      </div>
                      <span className="font-mono text-xs text-zinc-400">PO#3262</span>
                    </div>

                    <div className="p-3 space-y-2">
                      {[
                        { name: "Mens Basic Tee", pct: 65, color: "bg-emerald-500", status: "Stitching: 975", active: true },
                        { name: "Womens Polo", pct: 100, color: "bg-emerald-500", status: "Shipped: 500 units", active: false },
                        { name: "Kids Hoodie", pct: 30, color: "bg-amber-500", status: "Cutting: 450 of 1500", active: false },
                      ].map((item, i) => (
                        <div key={i} className={`rounded-lg p-2.5 border ${item.active ? "border-emerald-500/30 bg-emerald-500/5" : "border-zinc-800 bg-zinc-900"}`}>
                          <div className="flex justify-between items-center mb-1.5">
                            <span className="text-xs font-medium text-zinc-200">{item.name}</span>
                            <span className={`font-mono text-xs font-bold ${item.pct === 100 ? "text-emerald-400" : item.pct < 50 ? "text-amber-400" : "text-emerald-400"}`}>{item.pct}%</span>
                          </div>
                          <div className="h-1 bg-zinc-800 rounded-full overflow-hidden mb-1.5">
                            <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }} />
                          </div>
                          <span className="text-xs text-zinc-400 font-mono">{item.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════
            11. DASHBOARD & ANALYTICS
        ═══════════════════════════════════════ */}
        <DashboardPreview />

        {/* ═══════════════════════════════════════
            12. RBAC & SECURITY
        ═══════════════════════════════════════ */}
        <section id="security">
          <SecuritySection />
        </section>

        {/* ═══════════════════════════════════════
            13. TRUSTED FACTORIES SLIDESHOW
        ═══════════════════════════════════════ */}
        <TrustedFactoriesSlideshow />

        {/* ═══════════════════════════════════════
            14. PRICING
        ═══════════════════════════════════════ */}
        <PricingSection />

        {/* ═══════════════════════════════════════
            15. FAQ
        ═══════════════════════════════════════ */}
        <section id="faq" className="py-24 bg-white border-t border-zinc-200">
          <div className="max-w-2xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              className="text-center mb-12"
            >
              <p className="font-mono text-xs text-zinc-400 uppercase tracking-widest mb-3">FAQ</p>
              <h2 className="text-3xl font-bold text-zinc-950 tracking-tight">Frequently asked questions.</h2>
            </motion.div>

            <div>
              {[
                {
                  q: "Who is Threadline for?",
                  a: "Textile manufacturers, garment factories, apparel exporters, buying houses, merchandising teams, marketing teams, and businesses involved in textile sourcing and production.",
                },
                {
                  q: "Can I add unlimited employees?",
                  a: "Yes. The launch plan includes unlimited team members at no additional per-user cost.",
                },
                {
                  q: "Does Threadline support buyers?",
                  a: "Yes. Threadline includes a dedicated Buyer Portal and a complete buyer inquiry/RFQ workflow. Buyers can create inquiries, specify requirements, attach files, and send them to a selected factory or buying house.",
                },
                {
                  q: "Can a factory also use Threadline as a buyer?",
                  a: "Yes. Organizations can switch between Factory Mode and Buyer Mode to manage both their factory operations and their sourcing/outsourcing needs from the same account.",
                },
                {
                  q: "Can buyers send inquiries to factories?",
                  a: "Yes. Buyers can create detailed inquiries with product specifications, quantity breakdowns, fabric requirements, and file attachments, then send them directly to their chosen factory or buying house.",
                },
                {
                  q: "Can the owner assign inquiries to employees?",
                  a: "Yes. Submitted inquiries appear in the recipient organization's owner workflow, where the owner can assign them to the appropriate merchandising or marketing team member.",
                },
                {
                  q: "Can buyers see internal costing?",
                  a: "No. Internal costing, margins, supplier pricing, and private operational information remain protected by the organization's permission settings. Buyers only see what you choose to share.",
                },
                {
                  q: "Does Threadline support multiple currencies?",
                  a: "Yes. The costing workflow supports USD, EUR, GBP, PKR, BDT, and INR with real-time currency conversion.",
                },
                {
                  q: "Is there a free trial?",
                  a: "Yes. The launch plan includes a 14-day free trial with access to all features and unlimited team members.",
                },
                {
                  q: "How much does Threadline cost?",
                  a: "$199/month or $2,149/year (save $239/year with annual billing). One plan, everything included.",
                },
                {
                  q: "Are there per-user charges?",
                  a: "No. The launch plan includes unlimited team members. There are no per-seat or per-user fees.",
                },
                {
                  q: "Is my data secure?",
                  a: "Yes. Threadline uses role-based access control, organization-level data isolation, and controlled buyer visibility to protect your business information. Activity history and audit trails are maintained for accountability.",
                },
              ].map((item) => (
                <FAQItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════
            16. FINAL CTA
        ═══════════════════════════════════════ */}
        <FinalCTA />

        {/* ═══════════════════════════════════════
            17. FOOTER
        ═══════════════════════════════════════ */}
        <LandingFooter />
      </div>
    </SmoothScrollProvider>
  );
}