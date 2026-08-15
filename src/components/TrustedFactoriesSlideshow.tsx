"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Star,
  Building2,
  Globe2,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  MessageSquareOff,
  Clock,
  Sparkles,
  Award,
  ArrowUpRight,
  Layers,
} from "lucide-react";

export interface FactoryTestimonial {
  id: string;
  factoryName: string;
  location: string;
  countryCode: string;
  flag: string;
  name: string;
  role: string;
  quote: string;
  rating: number;
  capacity: string;
  metric1: { label: string; value: string };
  metric2: { label: string; value: string };
  metric3: { label: string; value: string };
  category: string;
  verifiedYear: string;
  avatarBg: string;
  accentGlow: string;
}

export interface MarqueeLogo {
  name: string;
  country: string;
  flag: string;
  category: string;
}

const FACTORY_LOGOS: MarqueeLogo[] = [
  { name: "Pacific Tex Apparel", country: "Bangladesh", flag: "🇧🇩", category: "Knitwear & Hoodies" },
  { name: "Vanguard Garments Inc.", country: "Vietnam", flag: "🇻🇳", category: "Woven & Denim" },
  { name: "Apex Knitwear Ltd.", country: "India", flag: "🇮🇳", category: "Activewear & Tees" },
  { name: "Istanbul Textile Corp", country: "Turkey", flag: "🇹🇷", category: "Outerwear & Fashion" },
  { name: "Cambodia Garment Hub", country: "Cambodia", flag: "🇰🇭", category: "Sportswear & Uniforms" },
  { name: "Horizon Denim Manufacturing", country: "Mexico", flag: "🇲🇽", category: "Premium Denim" },
  { name: "Lanka Weaving & Export", country: "Sri Lanka", flag: "🇱🇰", category: "Intimate Wear & Tops" },
  { name: "Orient Sourcing & Mills", country: "Indonesia", flag: "🇮🇩", category: "Eco-Cottons & Linens" },
];

const TESTIMONIALS: FactoryTestimonial[] = [
  {
    id: "global-garments",
    factoryName: "Global Garments Manufacturing",
    location: "Dhaka, Bangladesh",
    countryCode: "BD",
    flag: "🇧🇩",
    name: "Tariq Rahman",
    role: "Head of Production",
    quote: "WhatsApp messages dropped to zero within 48 hours. The buyer portal does all the communicating for us. Buyers track cutting, stitching, and QC live without calling us once.",
    rating: 5,
    capacity: "250,000 pcs/mo",
    metric1: { label: "Buyer Queries", value: "-98%" },
    metric2: { label: "On-Time Shipping", value: "99.8%" },
    metric3: { label: "Time Saved/Wk", value: "18 hrs" },
    category: "Knitwear & Export",
    verifiedYear: "2024",
    avatarBg: "from-emerald-500 to-teal-700",
    accentGlow: "rgba(16, 185, 129, 0.15)",
  },
  {
    id: "vanguard-inc",
    factoryName: "Vanguard Apparel Group",
    location: "Ho Chi Minh City, Vietnam",
    countryCode: "VN",
    flag: "🇻🇳",
    name: "Sarah Lin",
    role: "VP of Sourcing & Logistics",
    quote: "Having a live real-time view of all our export POs gave our European buyers 100% confidence. It is hands-down the most intuitive visibility platform in the apparel industry.",
    rating: 5,
    capacity: "450,000 pcs/mo",
    metric1: { label: "Ops Efficiency", value: "+42%" },
    metric2: { label: "Buyer Rating", value: "5.0 / 5" },
    metric3: { label: "Live PO Units", value: "1.2M+" },
    category: "Woven & Denim",
    verifiedYear: "2023",
    avatarBg: "from-blue-500 to-indigo-700",
    accentGlow: "rgba(59, 130, 246, 0.15)",
  },
  {
    id: "apex-knitwear",
    factoryName: "Apex Knitwear & Mills",
    location: "Tiruppur, India",
    countryCode: "IN",
    flag: "🇮🇳",
    name: "Rajesh Kumar",
    role: "Factory Owner & Director",
    quote: "The automated stage tracking and FOB costing engine paid for itself in week one. Excellent software for garment manufacturers wanting to streamline global export operations.",
    rating: 5,
    capacity: "180,000 pcs/mo",
    metric1: { label: "Cost Saved", value: "$45k/yr" },
    metric2: { label: "Stage Accuracy", value: "100%" },
    metric3: { label: "Dispute Rate", value: "0.0%" },
    category: "Activewear & Tees",
    verifiedYear: "2024",
    avatarBg: "from-amber-500 to-orange-700",
    accentGlow: "rgba(245, 158, 11, 0.15)",
  },
  {
    id: "istanbul-tex",
    factoryName: "Bosporus Textile & Fashion Hub",
    location: "Istanbul, Turkey",
    countryCode: "TR",
    flag: "🇹🇷",
    name: "Mehmet Yilmaz",
    role: "Export Operations Lead",
    quote: "Before Threadline, floor delays triggered endless back-and-forth emails. Now, buyers check live progress on their custom link and adjust container booking with zero friction.",
    rating: 5,
    capacity: "320,000 pcs/mo",
    metric1: { label: "Buyer Satisfaction", value: "100%" },
    metric2: { label: "Lead Time Shift", value: "-3 Days" },
    metric3: { label: "Active Brands", value: "16 Retailers" },
    category: "Outerwear & Fashion",
    verifiedYear: "2024",
    avatarBg: "from-purple-500 to-violet-700",
    accentGlow: "rgba(168, 85, 247, 0.15)",
  },
  {
    id: "horizon-denim",
    factoryName: "Horizon Denim Manufacturing",
    location: "Puebla, Mexico",
    countryCode: "MX",
    flag: "🇲🇽",
    name: "Carlos Santos",
    role: "VP of Quality Control",
    quote: "The live audit trail eliminated 100% of delivery disputes with our US retail clients. Absolute transparency from raw fabric arrival straight to final export shipment.",
    rating: 5,
    capacity: "210,000 pcs/mo",
    metric1: { label: "Audit Accuracy", value: "99.9%" },
    metric2: { label: "Dispute Claims", value: "Zero" },
    metric3: { label: "Export Speed", value: "2x Faster" },
    category: "Premium Denim",
    verifiedYear: "2023",
    avatarBg: "from-rose-500 to-pink-700",
    accentGlow: "rgba(244, 63, 94, 0.15)",
  },
];

const AUTO_PLAY_DURATION = 6000; // 6 seconds per slide

export function TrustedFactoriesSlideshow() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [direction, setDirection] = useState<"left" | "right">("right");
  const progressRef = useRef<HTMLDivElement>(null);
  const marqueeItems = [...FACTORY_LOGOS, ...FACTORY_LOGOS];

  const handleNext = useCallback(() => {
    setDirection("right");
    setCurrentIndex((prev) => (prev + 1) % TESTIMONIALS.length);
  }, []);

  const handlePrev = useCallback(() => {
    setDirection("left");
    setCurrentIndex((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);
  }, []);

  const handleDotClick = (index: number) => {
    setDirection(index > currentIndex ? "right" : "left");
    setCurrentIndex(index);
  };

  // Autoplay timer effect
  useEffect(() => {
    if (!isPlaying || isHovered) return;
    const interval = setInterval(() => {
      handleNext();
    }, AUTO_PLAY_DURATION);
    return () => clearInterval(interval);
  }, [isPlaying, isHovered, handleNext]);

  const active = TESTIMONIALS[currentIndex];

  const slideVariants = {
    enter: (dir: string) => ({
      x: dir === "right" ? 60 : -60,
      opacity: 0,
      scale: 0.96,
      filter: "blur(4px)",
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
      filter: "blur(0px)",
      transition: {
        x: { type: "spring" as const, stiffness: 300, damping: 28 },
        opacity: { duration: 0.35 },
        scale: { duration: 0.35 },
        filter: { duration: 0.2 },
      },
    },
    exit: (dir: string) => ({
      x: dir === "right" ? -60 : 60,
      opacity: 0,
      scale: 0.96,
      filter: "blur(4px)",
      transition: {
        x: { type: "spring" as const, stiffness: 300, damping: 28 },
        opacity: { duration: 0.25 },
        filter: { duration: 0.2 },
      },
    }),
  };

  return (
    <section className="py-24 bg-white border-y border-zinc-200 relative overflow-hidden">
      {/* Background ambient subtle grid & radial glow */}
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 30%, rgba(16, 185, 129, 0.06) 0%, transparent 60%), linear-gradient(rgba(0,0,0,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.02) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 32px 32px, 32px 32px",
        }}
      />

      <div className="max-w-6xl mx-auto px-5 relative z-10">
        {/* ─── HEADER ─── */}
        <div className="text-center mb-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-emerald-500/20 bg-emerald-50 text-emerald-700 font-mono text-[11px] font-semibold uppercase tracking-widest mb-4 shadow-xs"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>Global Manufacturing Network</span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: 0.05 }}
            className="text-3xl sm:text-5xl font-bold text-zinc-950 tracking-tight"
          >
            Trusted by factories worldwide.
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: 0.1 }}
            className="mt-3 text-zinc-600 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed"
          >
            Over <span className="font-semibold text-zinc-900">1.2M+ garments tracked</span> across export hubs in Asia, Europe, and Latin America. See how leading manufacturers eliminate production chaos.
          </motion.p>
        </div>

        {/* ─── INFINITE CONTINUOUS BRAND MARQUEE ─── */}
        <div className="mb-14 relative overflow-hidden rounded-xl bg-zinc-950 p-3 border border-zinc-800 shadow-xl">
          {/* Fade Mask Left & Right */}
          <div className="absolute left-0 top-0 bottom-0 w-16 sm:w-28 bg-gradient-to-r from-zinc-950 to-transparent z-20 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-16 sm:w-28 bg-gradient-to-l from-zinc-950 to-transparent z-20 pointer-events-none" />

          <div className="flex overflow-hidden select-none py-1">
            <motion.div
              className="flex items-center gap-6 shrink-0"
              animate={{ x: ["0%", "-50%"] }}
              transition={{
                x: {
                  repeat: Infinity,
                  repeatType: "loop",
                  duration: 28,
                  ease: "linear",
                },
              }}
            >
              {marqueeItems.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800 text-zinc-300 hover:text-white hover:border-emerald-500/40 transition-colors shrink-0 font-sans text-xs"
                >
                  <span className="text-sm">{item.flag}</span>
                  <span className="font-semibold text-white tracking-tight">{item.name}</span>
                  <span className="text-[10px] text-zinc-500 font-mono border-l border-zinc-800 pl-2">
                    {item.category}
                  </span>
                </div>
              ))}
            </motion.div>
          </div>
        </div>

        {/* ─── MAIN SLIDESHOW SHOWCASE ─── */}
        <div
          className="relative max-w-4xl mx-auto"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Top Control Bar: Slide counter & Autoplay pause toggle */}
          <div className="flex items-center justify-between mb-4 px-2">
            <div className="flex items-center gap-2 font-mono text-xs text-zinc-500">
              <Building2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                FACILITY <span className="text-zinc-900 font-bold">0{currentIndex + 1}</span> / 0{TESTIMONIALS.length}
              </span>
              <span className="text-zinc-300">·</span>
              <span className="text-emerald-600 font-semibold">{active.category}</span>
            </div>

            <div className="flex items-center gap-3">
              {/* Autoplay status button */}
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition-colors cursor-pointer"
                title={isPlaying ? "Pause auto-slide" : "Play auto-slide"}
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3 h-3 text-emerald-600" />
                    <span>AUTOPLAY ON</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 text-zinc-400" />
                    <span>PAUSED</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Slide Deck Container */}
          <div className="relative min-h-[420px] rounded-2xl bg-zinc-950 border border-zinc-800 p-6 sm:p-10 shadow-2xl text-white overflow-hidden">
            {/* Ambient color aura according to active factory theme */}
            <div
              className="absolute top-0 right-0 w-96 h-96 blur-[120px] pointer-events-none transition-all duration-700 rounded-full opacity-30"
              style={{ backgroundColor: active.accentGlow }}
            />

            {/* Glowing top line indicator */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-zinc-800">
              {isPlaying && !isHovered && (
                <motion.div
                  key={`progress-${currentIndex}`}
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{ duration: AUTO_PLAY_DURATION / 1000, ease: "linear" }}
                  className="h-full bg-emerald-500 shadow-[0_0_12px_#10b981]"
                />
              )}
            </div>

            <AnimatePresence custom={direction} mode="wait">
              <motion.div
                key={active.id}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="relative z-10 flex flex-col justify-between h-full"
              >
                {/* Upper Section: Factory Header Badge & Rating Stars */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-5 border-b border-zinc-800/80">
                    <div className="flex items-center gap-3">
                      {/* Flag & Location Pill */}
                      <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs font-mono">
                        <span className="text-base">{active.flag}</span>
                        <span className="text-zinc-300 font-medium">{active.location}</span>
                      </div>

                      {/* Capacity badge */}
                      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                        <Layers className="w-3 h-3" />
                        {active.capacity}
                      </span>
                    </div>

                    {/* Rating stars & verified badge */}
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1 text-amber-400">
                        {[...Array(active.rating)].map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded">
                        <ShieldCheck className="w-3 h-3 text-emerald-400" />
                        VERIFIED {active.verifiedYear}
                      </span>
                    </div>
                  </div>

                  {/* Main Quote */}
                  <blockquote className="text-lg sm:text-2xl font-medium text-zinc-100 leading-snug tracking-tight mb-8 italic">
                    "{active.quote}"
                  </blockquote>
                </div>

                {/* Lower Section: Reviewer Profile & Live Metrics Bar */}
                <div className="pt-6 border-t border-zinc-800/80 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  {/* Left: Manager Info */}
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-11 h-11 rounded-xl bg-gradient-to-br ${active.avatarBg} flex items-center justify-center text-white font-bold text-base shadow-md border border-white/20 shrink-0`}
                    >
                      {active.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-white text-base tracking-tight flex items-center gap-2">
                        {active.name}
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      </div>
                      <div className="text-xs text-zinc-400 font-medium">
                        {active.role} · <span className="text-zinc-300 font-semibold">{active.factoryName}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Key Factory Impact Metrics */}
                  <div className="grid grid-cols-3 gap-2 bg-zinc-900/90 border border-zinc-800 rounded-xl p-2.5 sm:px-4 sm:py-2.5 text-center">
                    <div>
                      <div className="text-emerald-400 font-mono font-bold text-sm sm:text-base">
                        {active.metric1.value}
                      </div>
                      <div className="text-[10px] text-zinc-400 font-mono uppercase tracking-wider">
                        {active.metric1.label}
                      </div>
                    </div>
                    <div className="border-x border-zinc-800">
                      <div className="text-white font-mono font-bold text-sm sm:text-base">
                        {active.metric2.value}
                      </div>
                      <div className="text-[10px] text-zinc-400 font-mono uppercase tracking-wider">
                        {active.metric2.label}
                      </div>
                    </div>
                    <div>
                      <div className="text-emerald-400 font-mono font-bold text-sm sm:text-base">
                        {active.metric3.value}
                      </div>
                      <div className="text-[10px] text-zinc-400 font-mono uppercase tracking-wider">
                        {active.metric3.label}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* ─── NAVIGATION CONTROLS (Arrows & Dots) ─── */}
          <div className="mt-6 flex items-center justify-between">
            {/* Left/Right Prev Next Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrev}
                className="w-10 h-10 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 hover:border-zinc-300 text-zinc-800 flex items-center justify-center transition-all shadow-sm active:scale-95 cursor-pointer"
                aria-label="Previous slide"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={handleNext}
                className="w-10 h-10 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 hover:border-zinc-300 text-zinc-800 flex items-center justify-center transition-all shadow-sm active:scale-95 cursor-pointer"
                aria-label="Next slide"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Pagination Dots with Active Pill */}
            <div className="flex items-center gap-2">
              {TESTIMONIALS.map((item, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleDotClick(idx)}
                    className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                      isActive
                        ? "w-8 bg-emerald-600 shadow-sm"
                        : "w-2.5 bg-zinc-300 hover:bg-zinc-400"
                    }`}
                    aria-label={`Go to slide ${idx + 1}`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* ─── GLOBAL STATS TICKER BAR ─── */}
        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Partner Factories", val: "250+", sub: "Across 14 countries", icon: Building2 },
            { label: "Garments Tracked", val: "1.2M+", sub: "Live production units", icon: Globe2 },
            { label: "On-Time Visibility", val: "99.4%", sub: "Zero ship disputes", icon: TrendingUp },
            { label: "Communication Overhead", val: "-95%", sub: "Automated buyer portal", icon: MessageSquareOff },
          ].map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
              className="bg-white border border-zinc-200 rounded-xl p-5 shadow-xs hover:border-emerald-500/40 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mb-3">
                <stat.icon className="w-4 h-4" />
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-zinc-950 tracking-tight">
                {stat.val}
              </div>
              <div className="font-semibold text-xs text-zinc-900 mt-1">{stat.label}</div>
              <div className="text-[11px] text-zinc-500 mt-0.5">{stat.sub}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
