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
  Play,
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
} from "lucide-react";
import { useState, useEffect } from "react";
import { HoodiePhotoScroll, STAGES as PHOTO_STAGES } from "@/components/HoodiePhotoScroll";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";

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

// ─── Feature card ───
function FeatureCard({
  icon: Icon,
  title,
  desc,
  accent,
  delay,
}: {
  icon: React.ElementType;
  title: string;
  desc: string;
  accent?: boolean;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ ...spring, delay: delay || 0 }}
      whileHover={{ scale: 1.018, borderColor: "#10b981" }}
      className={`relative p-6 rounded-xl border transition-all cursor-default ${
        accent
          ? "bg-zinc-950 border-zinc-800 text-white"
          : "bg-white border-zinc-200 text-zinc-900"
      }`}
      style={{ boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 1px 3px rgba(0,0,0,0.06)" }}
    >
      <div
        className={`w-9 h-9 rounded-lg flex items-center justify-center mb-4 ${
          accent ? "bg-emerald-500/15 text-emerald-400" : "bg-emerald-50 text-emerald-600"
        }`}
      >
        <Icon className="w-4.5 h-4.5" size={18} />
      </div>
      <h3 className={`font-semibold text-sm mb-1.5 ${accent ? "text-white" : "text-zinc-900"}`}>{title}</h3>
      <p className={`text-xs leading-relaxed ${accent ? "text-zinc-400" : "text-zinc-500"}`}>{desc}</p>
    </motion.div>
  );
}

// ─── Testimonial card ───
function TestiCard({
  quote,
  name,
  role,
  delay,
}: {
  quote: string;
  name: string;
  role: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ ...spring, delay: delay || 0 }}
      className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col gap-4"
      style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}
    >
      <div className="flex gap-0.5 text-amber-400 text-sm">{"★★★★★"}</div>
      <p className="text-zinc-700 text-sm leading-relaxed italic">"{quote}"</p>
      <div className="mt-auto pt-3 border-t border-zinc-100">
        <p className="font-semibold text-zinc-900 text-sm">{name}</p>
        <p className="text-xs text-zinc-400 mt-0.5">{role}</p>
      </div>
    </motion.div>
  );
}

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
              <span className={`text-[15px] font-bold tracking-tight transition-colors ${isScrolled ? "text-white" : "text-zinc-900"}`}>Threadline</span>
            </div>

            {/* Links */}
            <div className={`hidden md:flex items-center gap-7 text-[13px] font-medium transition-colors ${isScrolled ? "text-zinc-400" : "text-zinc-500"}`}>
              {["Features", "How It Works", "Pricing", "For Buyers"].map((l) => (
                <a
                  key={l}
                  href={`#${l.toLowerCase().replace(/\s+/g, "-")}`}
                  className="hover:text-emerald-400 transition-colors"
                >
                  {l}
                </a>
              ))}
            </div>

            {/* CTA */}
            <div className="flex items-center gap-3">
              <Link href="/sign-in" className={`hidden sm:block text-[13px] font-medium transition-colors ${isScrolled ? "text-zinc-400 hover:text-white" : "text-zinc-500 hover:text-zinc-900"}`}>
                Sign in
              </Link>
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} transition={spring}>
                <Link
                  href="/sign-up"
                  className="bg-emerald-500 text-zinc-950 text-[13px] font-bold px-4 py-2 rounded-lg hover:bg-emerald-400 transition-colors shadow-sm"
                >
                  Start Free Trial
                </Link>
              </motion.div>
            </div>
          </div>
        </motion.nav>

        {/* ─── HERO ─── */}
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
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-zinc-200 bg-white text-[11px] font-mono font-medium text-zinc-500 mb-6 shadow-sm"
            >
              <LiveDot />
              <span>SYSTEM LIVE — REAL-TIME PRODUCTION AUDIT</span>
            </motion.div>

            {/* Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.06 }}
              className="text-[42px] sm:text-[56px] md:text-[68px] font-bold leading-[1.05] tracking-tight text-zinc-950 mb-5"
            >
              Production tracking<br />
              <span className="text-emerald-600">that actually works.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.12 }}
              className="text-base sm:text-lg text-zinc-500 leading-relaxed max-w-2xl mx-auto mb-8"
            >
              From yarn sourcing to shipment — track every unit, every stage, every order.
              Give your buyers live visibility without sending a single message.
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
                  className="flex items-center gap-2 bg-emerald-600 text-white px-6 h-11 rounded-lg text-sm font-bold hover:bg-emerald-700 transition-colors shadow-md"
                >
                  Start Free Trial — 14 days free
                  <ArrowRight className="w-4 h-4 text-white" />
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={spring}>
                <a
                  href="#how-it-works"
                  className="flex items-center gap-2 bg-white border border-zinc-200 text-zinc-700 px-6 h-11 rounded-lg text-sm font-medium hover:bg-zinc-50 hover:border-zinc-300 transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-zinc-400 text-zinc-400" />
                  See a live demo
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
                  <div className="text-zinc-500 text-[10px]">COMPLETED</div>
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
                    <div className="text-[8px] font-mono leading-none">{s.id}</div>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between text-[11px]">
                <span className="text-zinc-500 font-mono">Stitching: <span className="text-zinc-300"><LiveCounter base={975} delta={2} /></span> completed</span>
                <span className="text-zinc-600 font-mono">of 1,500 units</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─── HOODIE CANVAS PHOTO SCROLL ENGINE ─── */}
        <HoodiePhotoScroll />

        {/* ─── PROBLEM SECTION ─── */}
        <section className="py-24 bg-[#FAFAFA] border-t border-zinc-200">
          <div className="max-w-6xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              className="text-center mb-14"
            >
              <p className="font-mono text-[11px] text-zinc-400 uppercase tracking-widest mb-3">The old way</p>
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
                  14 "any update?" messages. Per week. Per buyer.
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
                      <span className="text-[10px] text-zinc-600 bg-white border border-zinc-200 rounded-full px-2.5 py-1">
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
                  Excel files that are wrong before they're sent.
                </h3>
                <p className="text-zinc-500 text-xs leading-relaxed mb-4">
                  By the time you compile the report and email it, the numbers have already changed on the floor.
                </p>
                {/* Stale spreadsheet mockup */}
                <div className="rounded-lg border border-zinc-200 overflow-hidden text-[10px] font-mono">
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
                  A shipment is delayed and your buyer claims they weren't informed. You have no proof.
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
                  <p className="text-[10px] text-red-400 font-mono mt-1">AUDIT_TRAIL: EMPTY</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ─── HOW IT WORKS ─── */}
        <section id="how-it-works" className="py-24 bg-white border-y border-zinc-200">
          <div className="max-w-5xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              className="text-center mb-14"
            >
              <p className="font-mono text-[11px] text-zinc-400 uppercase tracking-widest mb-3">Setup</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight">Three steps. No IT team needed.</h2>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-6 relative">
              {/* Connector */}
              <div className="hidden md:block absolute top-8 left-[calc(16.67%+16px)] right-[calc(16.67%+16px)] h-px bg-zinc-200 z-0" />

              {[
                { n: "01", icon: Upload, title: "Import your PO", desc: "Manual entry or direct Excel upload. We parse your buyer's PO automatically." },
                { n: "02", icon: Activity, title: "Log progress daily", desc: "Takes 30 seconds on any phone. Your manager updates stage counts each morning." },
                { n: "03", icon: Eye, title: "Buyer tracks live", desc: "Give them a private link. No login needed. They see live progress, not stale reports." },
              ].map((s, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ ...spring, delay: i * 0.1 }}
                  className="relative z-10 text-center"
                >
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center mb-4 shadow-lg">
                    <span className="font-mono text-xl font-bold text-emerald-400">{s.n}</span>
                  </div>
                  <div className="w-9 h-9 mx-auto rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center -mt-8 mb-4 relative z-10">
                    <s.icon className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h3 className="font-semibold text-zinc-900 text-sm mb-2">{s.title}</h3>
                  <p className="text-zinc-500 text-xs leading-relaxed">{s.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── FEATURES BENTO ─── */}
        <section id="features" className="py-24 bg-[#FAFAFA]">
          <div className="max-w-6xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              className="text-center mb-14"
            >
              <p className="font-mono text-[11px] text-zinc-400 uppercase tracking-widest mb-3">Capabilities</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight">Everything your factory needs.</h2>
            </motion.div>

            <div className="grid md:grid-cols-3 gap-4">
              <FeatureCard icon={Activity} title="Live Production Tracking" desc="Concurrent unit tracking per stage — cut 500, stitch 300, QC 100 simultaneously." delay={0} />
              <FeatureCard icon={Eye} title="Buyer Portal" desc="Read-only live view. No login required. Just a secure private link." delay={0.05} />
              <FeatureCard icon={Upload} title="Excel PO Import" desc="Parses buyer PO files automatically. Styles, sizes, quantities — all pre-filled." delay={0.10} accent />
              <FeatureCard icon={Mail} title="Email Notifications" desc="Buyers notified automatically on stage completions and deadline changes." delay={0.15} />
              <FeatureCard icon={FileText} title="Invoice Generator" desc="Professional invoices with factory branding. Export PDF in one click." delay={0.20} />
              <FeatureCard icon={BarChart3} title="Costing Software" desc="FOB to DDP price waterfall calculation with fabric, CMT, logistics layers." delay={0.25} />
            </div>
          </div>
        </section>

        {/* ─── STAGE RAIL ─── */}
        <section className="py-16 bg-zinc-950 border-y border-zinc-800">
          <div className="max-w-6xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              className="text-center mb-10"
            >
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Built for every garment type.</h2>
              <p className="text-zinc-500 text-sm mt-2">Fully customizable — add or remove stages for your factory.</p>
            </motion.div>

            <motion.div
              variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.5 }}
              className="flex flex-wrap justify-center items-center gap-3"
            >
              {PHOTO_STAGES.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <motion.div
                    variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
                    onClick={() => setActiveStage(i)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-mono cursor-pointer transition-all ${
                      activeStage === i
                        ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-bold"
                        : i < activeStage
                        ? "bg-zinc-800 border-zinc-700 text-zinc-400"
                        : "bg-zinc-900 border-zinc-800 text-zinc-600"
                    }`}
                  >
                    <span className="text-emerald-400">{s.id}</span>
                    <span>{s.name}</span>
                  </motion.div>
                  {i < PHOTO_STAGES.length - 1 && <ArrowRight className="w-3 h-3 text-zinc-700 shrink-0" />}
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* ─── FOR BUYERS ─── */}
        <section id="for-buyers" className="py-24 bg-[#FAFAFA]">
          <div className="max-w-6xl mx-auto px-5">
            <div className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden shadow-xl">
              <div className="flex flex-col lg:flex-row">
                {/* Left: copy */}
                <div className="lg:w-1/2 p-10 lg:p-14 flex flex-col justify-center">
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] text-emerald-400 uppercase tracking-widest mb-5">
                    <LiveDot />
                    For Buyers
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-4">
                    Your supplier's factory floor.<br />In your browser.
                  </h2>
                  <p className="text-zinc-400 text-sm leading-relaxed mb-8">
                    Ask factories across Asia to use Threadline. You get live tracking free.
                    Stop chasing suppliers for updates.
                  </p>
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    transition={spring}
                    className="self-start border border-zinc-700 text-zinc-300 text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-zinc-800 hover:text-white transition-colors"
                  >
                    Recommend to Supplier
                  </motion.button>
                </div>

                {/* Right: phone mockup */}
                <div className="lg:w-1/2 p-8 flex items-center justify-center bg-zinc-900/50 border-t lg:border-t-0 lg:border-l border-zinc-800">
                  <div className="w-full max-w-[260px] bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
                    {/* Phone top bar */}
                    <div className="bg-zinc-900 border-b border-zinc-800 px-4 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <LiveDot />
                        <span className="text-emerald-400 font-mono text-[9px] uppercase tracking-wider">Live</span>
                      </div>
                      <span className="font-mono text-[9px] text-zinc-500">PO#3262</span>
                    </div>

                    <div className="p-3 space-y-2">
                      {[
                        { name: "Mens Basic Tee", pct: 65, color: "bg-emerald-500", status: "Stitching: 975", active: true },
                        { name: "Womens Polo", pct: 100, color: "bg-emerald-500", status: "Shipped: 500 units", active: false },
                        { name: "Kids Hoodie", pct: 30, color: "bg-amber-500", status: "Cutting: 450 of 1500", active: false },
                      ].map((item, i) => (
                        <div key={i} className={`rounded-lg p-2.5 border ${item.active ? "border-emerald-500/30 bg-emerald-500/5" : "border-zinc-800 bg-zinc-900"}`}>
                          <div className="flex justify-between items-center mb-1.5">
                            <span className="text-[10px] font-medium text-zinc-200">{item.name}</span>
                            <span className={`font-mono text-[10px] font-bold ${item.pct === 100 ? "text-emerald-400" : item.pct < 50 ? "text-amber-400" : "text-emerald-400"}`}>{item.pct}%</span>
                          </div>
                          <div className="h-1 bg-zinc-800 rounded-full overflow-hidden mb-1.5">
                            <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }} />
                          </div>
                          <span className="text-[9px] text-zinc-500 font-mono">{item.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── TESTIMONIALS ─── */}
        <section className="py-24 bg-white border-y border-zinc-200">
          <div className="max-w-6xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              className="text-center mb-12"
            >
              <p className="font-mono text-[11px] text-zinc-400 uppercase tracking-widest mb-3">Social Proof</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight">Trusted by factories worldwide.</h2>
            </motion.div>
            <div className="grid md:grid-cols-3 gap-5">
              <TestiCard
                quote="WhatsApp messages dropped to zero. The buyer portal does the communicating for us."
                name="Production Manager"
                role="Global Garments"
                delay={0}
              />
              <TestiCard
                quote="Live view of all my export orders. The best visibility tool I've seen in the apparel sector."
                name="US Sourcing Manager"
                role="Retail Brand"
                delay={0.08}
              />
              <TestiCard
                quote="The costing tool paid for itself in week one. Excellent software for garment manufacturers."
                name="Factory Owner"
                role="Apparel Export Co."
                delay={0.16}
              />
            </div>
          </div>
        </section>

        {/* ─── PRICING ─── */}
        <section id="pricing" className="py-24 bg-[#FAFAFA]">
          <div className="max-w-5xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              className="text-center mb-14"
            >
              <p className="font-mono text-[11px] text-zinc-400 uppercase tracking-widest mb-3">Pricing</p>
              <h2 className="text-3xl sm:text-4xl font-bold text-zinc-950 tracking-tight">Simple. One plan. Everything included.</h2>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={spring}
              className="max-w-sm mx-auto bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl"
            >
              {/* Top stripe */}
              <div className="h-1 bg-emerald-500" />

              <div className="p-8">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="font-bold text-white text-sm uppercase tracking-widest font-mono">Threadline Pro</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <LiveDot />
                      <span className="text-emerald-400 text-[10px] font-mono">14-day free trial</span>
                    </div>
                  </div>
                </div>

                <div className="mb-8">
                  <div className="flex items-baseline gap-1">
                    <span className="text-5xl font-bold text-white">$99</span>
                    <span className="text-zinc-500 text-sm">/month</span>
                  </div>
                </div>

                <ul className="space-y-3 mb-8">
                  {[
                    "All features included",
                    "Unlimited orders & users",
                    "Costing & Invoicing",
                    "Buyer portal links",
                    "Full audit trail",
                    "Email support",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-3 text-sm text-zinc-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>

                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={spring}>
                  <Link
                    href="/sign-up"
                    className="block w-full py-3 text-center bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-lg text-sm transition-colors"
                  >
                    Start Free Trial
                  </Link>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─── FAQ ─── */}
        <section className="py-24 bg-white border-t border-zinc-200">
          <div className="max-w-2xl mx-auto px-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              className="text-center mb-12"
            >
              <p className="font-mono text-[11px] text-zinc-400 uppercase tracking-widest mb-3">FAQ</p>
              <h2 className="text-3xl font-bold text-zinc-950 tracking-tight">Frequently asked questions.</h2>
            </motion.div>

            <div>
              {[
                { q: "Is Threadline available worldwide?", a: "Yes. Threadline is built for garment factories globally. Payments processed via LemonSqueezy, billing in USD." },
                { q: "Do buyers need an account?", a: "No. Buyers receive a private link. They click it and see live production progress — no signup, no app, no login." },
                { q: "Can I import Excel POs?", a: "Yes. Upload your buyer's Excel PO and Threadline reads styles, sizes, quantities, and delivery terms automatically." },
                { q: "Can I customize production stages?", a: "Yes. Add, remove, or rename stages to match your exact workflow. Choose from preset templates or build your own." },
                { q: "Is my data secure?", a: "Yes. Hosted on Supabase with row-level security. Your data is fully isolated from other organizations." },
                { q: "Can I cancel anytime?", a: "Yes. No long-term contracts. Cancel any time from your settings. Your data is preserved if you return." },
              ].map((item) => (
                <FAQItem key={item.q} q={item.q} a={item.a} />
              ))}
            </div>
          </div>
        </section>

        {/* ─── FINAL CTA ─── */}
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
                <span className="font-mono text-[11px] text-emerald-400 uppercase tracking-widest">System Live</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-4">
                Start tracking your production today.
              </h2>
              <p className="text-zinc-400 text-base mb-10">14-day free trial. No credit card. Up in 10 minutes.</p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} transition={spring}>
                  <Link href="/sign-up" className="flex items-center gap-2 bg-emerald-500 text-zinc-950 px-7 py-3 rounded-lg font-bold text-sm hover:bg-emerald-400 transition-colors">
                    Start Free Trial <ArrowRight className="w-4 h-4 text-zinc-950" />
                  </Link>
                </motion.div>
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={spring}>
                  <a href="#how-it-works" className="flex items-center gap-2 border border-zinc-700 text-zinc-300 px-7 py-3 rounded-lg font-medium text-sm hover:bg-zinc-900 transition-colors">
                    See Demo
                  </a>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ─── FOOTER ─── */}
        <footer className="bg-zinc-950 border-t border-zinc-800 py-10">
          <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <svg width="18" height="18" viewBox="0 0 22 22" fill="none">
                <circle cx="11" cy="11" r="10" stroke="#52525b" strokeWidth="1.5" />
                <path d="M6 11 Q11 5 16 11 Q11 17 6 11Z" stroke="#10b981" strokeWidth="1.5" fill="none" strokeLinejoin="round" />
                <circle cx="11" cy="11" r="1.5" fill="#10b981" />
              </svg>
              <span className="text-sm font-semibold text-zinc-400">Threadline</span>
              <span className="text-zinc-700 text-xs">— Production tracking for global garment factories.</span>
            </div>
            <p className="text-zinc-600 text-xs font-mono">© 2026 Threadline. Trusted by factories worldwide.</p>
          </div>
        </footer>
      </div>
    </SmoothScrollProvider>
  );
}