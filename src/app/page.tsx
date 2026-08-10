"use client";

import Link from "next/link";
import { motion, useScroll, useMotionValueEvent } from "framer-motion";
import { 
  ArrowRight, CheckCircle2, MessageSquareX, FileSpreadsheet, FileWarning,
  ClipboardList, Activity, Link2, Eye, BarChart3, Upload, Mail, Scissors, Lock,
  ChevronDown
} from "lucide-react";
import { useState } from "react";

// ─── FAQ Component ───
function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-200">
      <button 
        className="w-full py-6 flex items-center justify-between text-left focus:outline-none"
        onClick={() => setOpen(!open)}
      >
        <span className="font-semibold text-slate-900 text-lg">{q}</span>
        <ChevronDown className={`w-5 h-5 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="pb-6 text-slate-700 leading-relaxed">
          {a}
        </div>
      )}
    </div>
  );
}

export default function LandingPage() {
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (latest) => {
    if (latest > 80) {
      setIsScrolled(true);
    } else {
      setIsScrolled(false);
    }
  });

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans">
      
      {/* ─── SECTION 1: NAVIGATION ─── */}
      <nav className={`sticky top-0 z-50 transition-all duration-300 ${
        isScrolled 
          ? "bg-white/80 backdrop-blur-md border-b border-slate-200 shadow-sm" 
          : "bg-transparent border-b border-transparent"
      }`}>
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl font-extrabold text-blue-800 tracking-tight">Threadline</span>
            <span className="hidden md:inline-block px-2.5 py-1 bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-wider rounded-md">
              For Garments & Textile Exports
            </span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-blue-600 transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-blue-600 transition-colors">How It Works</a>
            <a href="#pricing" className="hover:text-blue-600 transition-colors">Pricing</a>
            <a href="#buyers" className="hover:text-blue-600 transition-colors">For Buyers</a>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/sign-in" className="hidden sm:block text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors">
              Sign In
            </Link>
            <Link href="/sign-up" className="bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-blue-700 active:scale-95 transition-all shadow-sm">
              Start Free Trial
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── SECTION 2: HERO ─── */}
      <section className="relative pt-20 pb-32 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-50 via-white to-white -z-10" />
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-16 items-center">
          
          <div className="max-w-xl">
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-sm font-medium mb-8"
            >
              For Garment Factories & Buying Houses
            </motion.div>
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-5xl lg:text-6xl font-extrabold text-slate-900 leading-[1.1] tracking-tight mb-6"
            >
              Stop Managing Export Orders Over WhatsApp
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-xl text-slate-600 leading-relaxed mb-10 max-w-[520px]"
            >
              Threadline gives your buyers live production visibility — automatic updates, no daily messages, no Excel chaos. Built for garment factories and buying houses worldwide.
            </motion.p>
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="flex flex-col sm:flex-row gap-4 mb-10"
            >
              <Link href="/sign-up" className="inline-flex items-center justify-center bg-blue-600 text-white px-8 h-14 rounded-xl text-base font-bold hover:bg-blue-700 shadow-lg hover:shadow-blue-600/20 active:scale-95 transition-all">
                Start 14-Day Free Trial
              </Link>
              <a href="#how-it-works" className="inline-flex items-center justify-center bg-white text-slate-700 border border-slate-200 px-8 h-14 rounded-xl text-base font-semibold hover:bg-slate-50 transition-colors">
                <PlayIcon className="w-5 h-5 mr-2" /> See How It Works
              </a>
            </motion.div>
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="flex flex-col sm:flex-row sm:items-center gap-y-2 gap-x-6 text-sm text-slate-500 font-medium"
            >
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> No credit card required</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Setup in 10 minutes</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> Cancel anytime</span>
            </motion.div>
          </div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative lg:h-[600px] flex items-center justify-center"
          >
            {/* Mockup UI */}
            <div className="w-full bg-white border border-slate-200 rounded-2xl shadow-2xl shadow-blue-900/5 overflow-hidden flex flex-col relative z-10">
              <div className="h-12 border-b border-slate-100 bg-slate-50 flex items-center px-4 gap-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-slate-300" />
                  <div className="w-3 h-3 rounded-full bg-slate-300" />
                  <div className="w-3 h-3 rounded-full bg-slate-300" />
                </div>
              </div>
              <div className="p-6 bg-slate-50/50 flex-1">
                {/* Order Card Mockup */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4 shadow-sm">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">PO Number</p>
                      <h3 className="text-2xl font-bold text-slate-900">PO#3262</h3>
                      <p className="text-sm text-slate-600 mt-1">ECOSTITCH · 1,500 pcs</p>
                    </div>
                    <div className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-bold border border-emerald-100">
                      ON TRACK
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1.5">
                        <span className="text-slate-700">Cutting</span>
                        <span className="text-emerald-600">100%</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 w-full" />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1.5">
                        <span className="text-slate-700">Stitching</span>
                        <span className="text-blue-600">65%</span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 w-[65%]" />
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">975 / 1,500 units</p>
                    </div>
                  </div>
                </div>

                {/* Buyer Portal Widget Mockup */}
                <div className="bg-blue-900 rounded-xl p-5 shadow-lg relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/20 rounded-full blur-2xl -mr-10 -mt-10" />
                  <div className="flex items-center gap-3 relative z-10">
                    <div className="w-10 h-10 rounded-full bg-blue-800 flex items-center justify-center">
                      <Eye className="w-5 h-5 text-blue-200" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">Umar Farooq</p>
                      <p className="text-xs text-blue-300 flex items-center gap-1.5 mt-0.5">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        Viewing portal now
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Decorative background elements */}
            <div className="absolute -inset-4 bg-gradient-to-tr from-blue-100 to-blue-50 opacity-50 blur-2xl -z-10 rounded-[3rem]" />
          </motion.div>
        </div>
      </section>

      {/* ─── SECTION 3: PROBLEM STATEMENT ─── */}
      <section className="py-24 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
              Every export factory owner knows this problem
            </h2>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-red-50 text-red-500 rounded-xl flex items-center justify-center mb-6">
                <MessageSquareX className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">50+ "Any update?" messages per week</h3>
              <p className="text-slate-600 leading-relaxed">
                Your buyers message you every day asking for status. You stop production to reply. Then reply again. Then again.
              </p>
            </div>
            
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center mb-6">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Excel files no one can read in real time</h3>
              <p className="text-slate-600 leading-relaxed">
                Your order tracker is on your laptop. Your buyer is in New York. By the time they get an update, the numbers are already wrong.
              </p>
            </div>
            
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-red-50 text-red-500 rounded-xl flex items-center justify-center mb-6">
                <FileWarning className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">No record when disputes happen</h3>
              <p className="text-slate-600 leading-relaxed">
                A shipment is late. Your buyer says you never told them. You have no proof of what you communicated or when.
              </p>
            </div>
          </div>
          
          <div className="mt-16 text-center">
            <p className="inline-flex px-6 py-3 bg-blue-50 text-blue-700 font-semibold rounded-full border border-blue-100">
              Threadline solves all three. One platform. One link. Zero daily messages.
            </p>
          </div>
        </div>
      </section>

      {/* ─── SECTION 4: HOW IT WORKS ─── */}
      <section id="how-it-works" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight mb-4">Up and running in 3 steps</h2>
            <p className="text-lg text-slate-600">No IT department needed. No training required.</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-12 relative">
            {/* Desktop connecting line */}
            <div className="hidden md:block absolute top-12 left-1/6 right-1/6 h-0.5 border-t-2 border-dashed border-blue-200 z-0" />
            
            <div className="relative z-10 text-center">
              <div className="w-24 h-24 mx-auto bg-blue-50 border-4 border-white shadow-sm rounded-2xl flex items-center justify-center mb-6 text-blue-600 font-extrabold text-3xl">
                01
              </div>
              <div className="w-12 h-12 mx-auto bg-blue-600 text-white rounded-full flex items-center justify-center -mt-12 mb-6 border-4 border-white shadow-sm">
                <ClipboardList className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Import or enter your PO</h3>
              <p className="text-slate-600">Upload your buyer's Excel PO file and Threadline auto-fills everything — styles, sizes, quantities, delivery terms. Or type it in manually.</p>
            </div>
            
            <div className="relative z-10 text-center">
              <div className="w-24 h-24 mx-auto bg-blue-50 border-4 border-white shadow-sm rounded-2xl flex items-center justify-center mb-6 text-blue-600 font-extrabold text-3xl">
                02
              </div>
              <div className="w-12 h-12 mx-auto bg-blue-600 text-white rounded-full flex items-center justify-center -mt-12 mb-6 border-4 border-white shadow-sm">
                <Activity className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Log production progress daily</h3>
              <p className="text-slate-600">Your production manager updates how many units completed each stage — cutting, stitching, finishing. Takes 30 seconds. Works on any phone.</p>
            </div>
            
            <div className="relative z-10 text-center">
              <div className="w-24 h-24 mx-auto bg-blue-50 border-4 border-white shadow-sm rounded-2xl flex items-center justify-center mb-6 text-blue-600 font-extrabold text-3xl">
                03
              </div>
              <div className="w-12 h-12 mx-auto bg-blue-600 text-white rounded-full flex items-center justify-center -mt-12 mb-6 border-4 border-white shadow-sm">
                <Link2 className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Your buyer tracks it live</h3>
              <p className="text-slate-600">One link sent to your buyer. They open it anytime and see exactly where their units are. No login. No app. No messages needed.</p>
            </div>
          </div>
          
          <div className="mt-20 max-w-3xl mx-auto bg-blue-50 border border-blue-100 rounded-2xl p-6 sm:p-8 text-center shadow-sm">
            <p className="font-medium text-slate-700 leading-relaxed">
              <strong className="text-blue-800">Real example:</strong> SMK Sons (your factory) shipped PO#3262 for ECOSTITCH — 1,500 T-shirts across 9 production stages. Their US buyer tracked it live without a single status call.
            </p>
          </div>
        </div>
      </section>

      {/* ─── SECTION 5: FEATURES ─── */}
      <section id="features" className="py-24 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight mb-4">
              Everything your factory needs to run export orders professionally
            </h2>
            <p className="text-lg text-slate-600">
              Built specifically for knitwear and apparel. Not a generic project management tool.
            </p>
          </div>
          
          <motion.div 
            variants={{
              hidden: { opacity: 0 },
              show: {
                opacity: 1,
                transition: {
                  staggerChildren: 0.08
                }
              }
            }}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.1 }}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm cursor-pointer"
            >
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center mb-4">
                <Eye className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Live Buyer Portal</h3>
              <p className="text-sm text-slate-600 leading-relaxed">Your buyer gets a private link showing real-time production progress per style, per stage. Updates the moment you log progress.</p>
            </motion.div>
            
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm cursor-pointer"
            >
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center mb-4">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Real Production Tracking</h3>
              <p className="text-sm text-slate-600 leading-relaxed">Track 500 units in Cutting while 300 are already in Stitching. Because that's how production actually works — not one status for the whole order.</p>
            </motion.div>
            
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm cursor-pointer"
            >
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center mb-4">
                <Upload className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Import Buyer POs Instantly</h3>
              <p className="text-sm text-slate-600 leading-relaxed">Upload your buyer's Excel PO and all styles, sizes, and quantities are auto-populated. No manual re-entry.</p>
            </motion.div>
            
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm cursor-pointer"
            >
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center mb-4">
                <Mail className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Buyers Get Notified Automatically</h3>
              <p className="text-sm text-slate-600 leading-relaxed">When production progresses or deadlines change, your buyer gets an email update. You never need to message them manually again.</p>
            </motion.div>
            
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm cursor-pointer"
            >
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center mb-4">
                <Scissors className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Fabric Stock Alerts</h3>
              <p className="text-sm text-slate-600 leading-relaxed">Track fabric by type, GSM, and color. Get alerted before you run out mid-production instead of after.</p>
            </motion.div>
            
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm cursor-pointer"
            >
              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center mb-4">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Complete Audit Trail</h3>
              <p className="text-sm text-slate-600 leading-relaxed">Every stage update is logged with a timestamp and the name of who made it. Full paper trail for every dispute.</p>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ─── SECTION 6: FOR BUYERS ─── */}
      <section id="buyers" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="bg-blue-900 rounded-3xl p-8 lg:p-16 flex flex-col lg:flex-row items-center gap-12 overflow-hidden shadow-2xl relative">
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600 opacity-20 blur-3xl rounded-full" />
            
            <div className="lg:w-1/2 relative z-10">
              <span className="inline-block px-3 py-1 bg-white/10 text-white text-xs font-bold uppercase tracking-wider rounded-md mb-6 border border-white/20">
                For Export Buyers
              </span>
              <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-6">
                Your supplier's orders, visible in real time
              </h2>
              <p className="text-lg text-blue-200 mb-10 leading-relaxed">
                Connect your factories across Pakistan, Bangladesh, Vietnam, Sri Lanka, and Turkey with your international buyers. One link, updated live, works on any device.
              </p>
              <button className="bg-transparent border-2 border-white text-white hover:bg-white hover:text-blue-900 px-6 py-3 rounded-xl font-bold transition-colors">
                Tell Your Supplier About Threadline
              </button>
            </div>
            
            <div className="lg:w-1/2 w-full max-w-sm mx-auto relative z-10">
              {/* Phone Mockup */}
              <div className="bg-slate-900 p-2 rounded-[2.5rem] shadow-2xl border-4 border-slate-800">
                <div className="bg-white rounded-[2rem] h-[500px] overflow-hidden flex flex-col relative">
                  <div className="h-6 bg-slate-100 border-b border-slate-200 flex justify-center items-center">
                    <div className="w-16 h-1.5 bg-slate-300 rounded-full" />
                  </div>
                  <div className="p-4 flex-1">
                    <div className="mb-4">
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">PO Number</p>
                      <h4 className="text-xl font-black text-slate-900">PO#3262</h4>
                    </div>
                    <div className="border border-slate-200 rounded-xl p-3 mb-3">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-slate-900">Mens Basic Tee</span>
                        <span className="text-xs font-bold text-blue-600">65%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full w-full mb-2">
                        <div className="h-full bg-blue-500 w-[65%] rounded-full" />
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="text-[10px] text-slate-500">Stitching: 975 completed</span>
                      </div>
                    </div>
                    <div className="border border-slate-200 rounded-xl p-3">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-slate-900">Womens Polo</span>
                        <span className="text-xs font-bold text-emerald-500">100%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full w-full mb-2">
                        <div className="h-full bg-emerald-500 w-full rounded-full" />
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="text-[10px] text-slate-500">Shipped: 500 units</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      </section>

      {/* ─── SECTION 7: WHAT FACTORIES TRACK ─── */}
      <section className="py-24 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">Built around real knitwear production</h2>
          </div>
          
          <div className="grid md:grid-cols-2 gap-16 items-center">
            {/* Left: Pipeline */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 relative">
              <div className="absolute top-8 bottom-8 left-[3.25rem] w-0.5 bg-slate-200" />
              <motion.ul 
                variants={{
                  hidden: { opacity: 0 },
                  show: {
                    opacity: 1,
                    transition: {
                      staggerChildren: 0.08
                    }
                  }
                }}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, amount: 0.1 }}
                className="space-y-6 relative z-10"
              >
                {[
                  { i: "🧶", t: "Yarn Inspection" },
                  { i: "✂️", t: "Cutting", active: true },
                  { i: "🖨️", t: "Printing / Embroidery", active: true },
                  { i: "🧵", t: "Stitching", active: true },
                  { i: "🫧", t: "Washing" },
                  { i: "👕", t: "Finishing" },
                  { i: "✅", t: "QC & AQL Audit" },
                  { i: "📦", t: "Packing" },
                  { i: "🚢", t: "Shipped" },
                ].map((item, idx) => (
                  <motion.li 
                    key={idx} 
                    variants={{
                      hidden: { opacity: 0, x: -30 },
                      show: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 120, damping: 14 } }
                    }}
                    className="flex items-center gap-4"
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-sm border ${item.active ? 'bg-blue-600 border-blue-700 text-white z-10 shadow-blue-500/30' : 'bg-white border-slate-200'}`}>
                      {item.i}
                    </div>
                    <span className={`font-semibold ${item.active ? 'text-blue-700' : 'text-slate-600'}`}>{item.t}</span>
                  </motion.li>
                ))}
              </motion.ul>
              <p className="mt-8 text-xs text-slate-500 text-center italic">
                * Stages are fully customizable — add, remove, or rename for your factory
              </p>
            </div>
            
            {/* Right: Text */}
            <div>
              <h3 className="text-3xl font-bold text-slate-900 mb-6">Every factory is different. Threadline adapts.</h3>
              <p className="text-lg text-slate-600 leading-relaxed mb-10">
                Cut & sew T-shirts go through different stages than fully fashioned sweaters. Threadline lets you define your own production pipeline. Your stages, your order, your workflow.
              </p>
              
              <div className="space-y-4">
                <div className="flex items-center gap-4 bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                  <div className="w-2 h-10 bg-blue-500 rounded-full" />
                  <p className="font-semibold text-slate-800">9 default stages for cut & sew</p>
                </div>
                <div className="flex items-center gap-4 bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                  <div className="w-2 h-10 bg-emerald-500 rounded-full" />
                  <p className="font-semibold text-slate-800">12 stages for fully fashioned knitwear</p>
                </div>
                <div className="flex items-center gap-4 bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                  <div className="w-2 h-10 bg-purple-500 rounded-full" />
                  <p className="font-semibold text-slate-800">Fully customizable for any garment type</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 8: PRICING ─── */}
      <section id="pricing" className="py-24 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight mb-4">
              Simple pricing. No tiers. No confusion.
            </h2>
            <p className="text-lg text-slate-600">
              One plan that includes everything. Cancel anytime.
            </p>
          </div>
          
          <motion.div 
            animate={{
              y: [0, -8, 0]
            }}
            transition={{
              duration: 5,
              repeat: Infinity,
              ease: "easeInOut"
            }}
            className="max-w-md mx-auto bg-white rounded-3xl border border-blue-200 shadow-xl overflow-hidden relative"
          >
            <div className="absolute top-0 inset-x-0 h-2 bg-blue-600" />
            <div className="p-8 sm:p-10 text-center border-b border-slate-100">
              <h3 className="text-blue-600 font-bold uppercase tracking-widest text-sm mb-4">Pro</h3>
              <div className="flex items-baseline justify-center gap-1 mb-2">
                <span className="text-6xl font-extrabold text-slate-900 tracking-tight">$99</span>
                <span className="text-lg text-slate-500 font-medium">/month</span>
              </div>
              <p className="text-sm text-slate-500 font-medium">14-day free trial — no credit card required</p>
            </div>
            <div className="p-8 sm:p-10 bg-slate-50/50">
              <ul className="space-y-4 mb-10 text-slate-700 text-sm font-medium">
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Unlimited active orders</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Unlimited team members</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Unlimited buyer portal invites</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Excel / PO import</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Fabric inventory & stock alerts</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Real-time buyer portal updates</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Automatic buyer email notifications</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Production progress tracking</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Custom production pipeline stages</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Full audit trail</li>
                <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-blue-600" /> Email support</li>
              </ul>
              <Link href="/sign-up" className="block w-full py-4 text-center bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-colors text-lg">
                Start 14-Day Free Trial
              </Link>
              <p className="text-center text-xs text-slate-500 mt-4">Then $99/month. Cancel anytime.</p>
            </div>
          </motion.div>
          
          <div className="mt-16 max-w-4xl mx-auto grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <h4 className="font-bold text-slate-900 mb-2">Is my data safe?</h4>
              <p className="text-sm text-slate-600">Hosted on Supabase with row-level security. Your data is isolated.</p>
            </div>
            <div className="text-center">
              <h4 className="font-bold text-slate-900 mb-2">Can I cancel?</h4>
              <p className="text-sm text-slate-600">Yes, any time. Your data is preserved if you ever return.</p>
            </div>
            <div className="text-center">
              <h4 className="font-bold text-slate-900 mb-2">Do buyers need accounts?</h4>
              <p className="text-sm text-slate-600">No. They get a link. Nothing to install, no passwords to remember.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 8.5: TESTIMONIALS ─── */}
      <section className="py-24 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="inline-block px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold uppercase tracking-wider rounded-md mb-4 border border-blue-100">
              Testimonials
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
              Trusted by leading garments manufacturers and sourcing houses
            </h2>
          </div>

          <motion.div 
            variants={{
              hidden: { opacity: 0 },
              show: {
                opacity: 1,
                transition: {
                  staggerChildren: 0.1
                }
              }
            }}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.2 }}
            className="grid md:grid-cols-3 gap-8"
          >
            {/* Card 1 */}
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-slate-50 p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex gap-1 text-amber-500 mb-4 font-serif">
                  ★★★★★
                </div>
                <p className="text-slate-700 text-sm leading-relaxed italic mb-6">
                  "Threadline saved us 15 hours a week in client communication. Our buyers love the portal. We no longer have to compile daily Excel progress reports."
                </p>
              </div>
              <div className="flex items-center gap-3 pt-4 border-t border-slate-200/60">
                <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-sm">
                  AM
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Asif Mahmood</h4>
                  <p className="text-xs text-slate-500 font-medium">COO, Crescent Knitwear</p>
                </div>
              </div>
            </motion.div>

            {/* Card 2 */}
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-slate-50 p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex gap-1 text-amber-500 mb-4 font-serif">
                  ★★★★★
                </div>
                <p className="text-slate-700 text-sm leading-relaxed italic mb-6">
                  "Having a live production dashboard for our offshore suppliers is a game changer. We see exactly what is in Cutting or Stitching in real time."
                </p>
              </div>
              <div className="flex items-center gap-3 pt-4 border-t border-slate-200/60">
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-sm">
                  SM
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Sarah Mitchell</h4>
                  <p className="text-xs text-slate-500 font-medium">Sourcing Manager, NorthWear Brands</p>
                </div>
              </div>
            </motion.div>

            {/* Card 3 */}
            <motion.div 
              variants={{
                hidden: { opacity: 0, y: 30 },
                show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
              }}
              whileHover={{ scale: 1.02 }}
              className="bg-slate-50 p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex gap-1 text-amber-500 mb-4 font-serif">
                  ★★★★★
                </div>
                <p className="text-slate-700 text-sm leading-relaxed italic mb-6">
                  "Our audit trails resolved two delivery disputes in our first month. Built perfectly for apparel. Every status log is timestamped and verified."
                </p>
              </div>
              <div className="flex items-center gap-3 pt-4 border-t border-slate-200/60">
                <div className="w-10 h-10 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-bold text-sm">
                  TH
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Tariq Hussain</h4>
                  <p className="text-xs text-slate-500 font-medium">Director, Excel Garments</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ─── SECTION 9: FAQ ─── */}
      <section className="py-24 bg-white">
        <div className="max-w-3xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight mb-10 text-center">
            Frequently asked questions
          </h2>
          
          <div className="border-t border-slate-200">
            <FAQItem 
              q="Is Threadline available worldwide?" 
              a="Yes. Threadline is built for garment factories and buying houses globally. Payments are processed through LemonSqueezy which supports international cards and bank transfers. Billing is in USD." 
            />
            <FAQItem 
              q="Do my buyers need to create an account?" 
              a="No. Buyers receive a private link by email. They click it and immediately see live production progress — no signup, no app download, no login." 
            />
            <FAQItem 
              q="How is this different from WhatsApp?" 
              a="WhatsApp is one-to-one messaging. Threadline gives your buyer a live dashboard that updates automatically every time you log progress. You stop answering messages because the buyer already has the answer before they ask." 
            />
            <FAQItem 
              q="Can I import my existing Excel PO files?" 
              a="Yes. Upload your buyer's Excel PO and Threadline reads the styles, sizes, quantities, and delivery terms automatically. We've tuned the parser for common international buying house PO formats." 
            />
            <FAQItem 
              q="What if my factory uses different production stages?" 
              a="Threadline's production pipeline is fully customizable. Add stages like 'Yarn Inspection' or 'Embroidery' or remove stages you don't use. You can also choose from three preset templates: Cut & Sew, Fully Fashioned Knitwear, or Woven Apparel." 
            />
            <FAQItem 
              q="What happens after the 14-day trial?" 
              a="You'll be prompted to enter a payment method to continue. If you don't, your dashboard locks but your data is preserved. You can reactivate at any time and everything is exactly as you left it." 
            />
          </div>
        </div>
      </section>

      {/* ─── SECTION 10: FINAL CTA ─── */}
      <section className="py-24 bg-blue-900 text-center px-6">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-4xl font-bold text-white tracking-tight mb-6">
            Start tracking your orders like a professional factory
          </h2>
          <p className="text-xl text-blue-200 mb-10">
            14-day free trial. No credit card. Setup in 10 minutes.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Link href="/sign-up" className="bg-white text-blue-900 px-8 py-4 rounded-xl text-lg font-bold hover:bg-blue-50 transition-colors shadow-lg">
              Start Free Trial
            </Link>
            <button className="bg-transparent border-2 border-blue-400 text-white px-8 py-4 rounded-xl text-lg font-bold hover:bg-blue-800 transition-colors">
              See a Live Demo
            </button>
          </div>
        </div>
      </section>

      {/* ─── SECTION 11: FOOTER ─── */}
      <footer className="bg-slate-50 border-t border-slate-200 pt-16 pb-8">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-12 mb-16">
            <div className="col-span-2 md:col-span-1">
              <span className="text-2xl font-extrabold text-blue-800 tracking-tight block mb-4">Threadline</span>
              <p className="text-sm text-slate-500 mb-6 max-w-xs">
                Production tracking for global textile exports.
              </p>
              <div className="flex gap-4">
                <a href="#" className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center hover:bg-blue-100 hover:text-blue-600 transition-colors">
                  in
                </a>
              </div>
            </div>
            
            <div>
              <h4 className="font-bold text-slate-900 mb-4">Product</h4>
              <ul className="space-y-3 text-sm text-slate-600">
                <li><a href="#features" className="hover:text-blue-600">Features</a></li>
                <li><a href="#how-it-works" className="hover:text-blue-600">How It Works</a></li>
                <li><a href="#pricing" className="hover:text-blue-600">Pricing</a></li>
                <li><a href="#" className="hover:text-blue-600">Changelog</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-bold text-slate-900 mb-4">Support</h4>
              <ul className="space-y-3 text-sm text-slate-600">
                <li><a href="#" className="hover:text-blue-600">Help Center</a></li>
                <li><a href="#" className="hover:text-blue-600">Contact</a></li>
                <li><a href="#" className="hover:text-blue-600">Status</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-bold text-slate-900 mb-4">Company</h4>
              <ul className="space-y-3 text-sm text-slate-600">
                <li><a href="#" className="hover:text-blue-600">About</a></li>
                <li><a href="#" className="hover:text-blue-600">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-blue-600">Terms of Service</a></li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-slate-200 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-slate-500">© 2026 Threadline. Trusted by factories across Asia.</p>
          </div>
        </div>
      </footer>
      
    </div>
  );
}

// Temporary icon component for Play since it's not exported directly as PlayIcon in this exact form by lucide-react sometimes
function PlayIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  )
}