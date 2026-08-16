"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { saveBuyerProfileAction } from "@/app/actions/buyer";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  Hexagon,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User as UserIcon,
  Zap,
} from "lucide-react";

export default function BuyerOnboardingPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [companyName, setCompanyName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [location, setLocation] = useState("");
  const [businessType, setBusinessType] = useState("Brand / Retailer");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setError("Company / Brand Name is required.");
      return;
    }
    setError(null);

    startTransition(async () => {
      const res = await saveBuyerProfileAction({
        companyName,
        firstName,
        lastName,
        phone,
        country,
        location,
        businessType,
      });

      if (res?.error) {
        setError(res.error);
      } else {
        router.push("/buyer-portal");
        router.refresh();
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col font-sans relative overflow-hidden selection:bg-emerald-500/20 selection:text-emerald-900">
      {/* Background Subtle Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb0a_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb0a_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[400px] h-[400px] bg-teal-500/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Top Navigation Header */}
      <header className="w-full border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-[1px] shadow-sm">
              <div className="w-full h-full bg-white rounded-[11px] flex items-center justify-center">
                <img src="/favicon.jpeg" alt="Threadline" className="w-5 h-5 rounded-md object-contain" />
              </div>
            </div>
            <span className="text-xl font-extrabold tracking-tight text-zinc-950 group-hover:text-emerald-600 transition-colors">
              Threadline
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              Buyer Onboarding
            </span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 flex items-center justify-center relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center w-full">
          
          {/* Left Column: Feature Highlights */}
          <div className="lg:col-span-5 space-y-8 pr-0 lg:pr-4 hidden lg:block">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Buyer Account Setup</span>
              </div>

              <h1 className="text-4xl font-extrabold text-zinc-950 tracking-tight leading-[1.15]">
                Welcome to Live Production Tracking
              </h1>

              <p className="text-zinc-600 text-sm leading-relaxed">
                Complete your buyer profile once to automatically receive live order updates, milestone notifications, and production telemetry from your apparel suppliers.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white border border-zinc-200/80 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-zinc-950">Verified Supplier Access</h4>
                  <p className="text-xs text-zinc-500 mt-1 leading-normal">
                    Orders shared by factory owners will immediately map to your buyer dashboard.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white border border-zinc-200/80 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-zinc-950">Real-Time Progress Metrics</h4>
                  <p className="text-xs text-zinc-500 mt-1 leading-normal">
                    Track cutting, sewing, finishing, and packing per style and PO without back-and-forth emails.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Form Card */}
          <div className="lg:col-span-7 w-full max-w-xl mx-auto">
            <div className="bg-white border border-zinc-200/90 rounded-3xl p-8 sm:p-10 shadow-xl shadow-zinc-200/50 relative overflow-hidden">
              {/* Top Emerald Accent Line */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

              <div className="mb-6 space-y-1.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 border border-emerald-100">
                  <ShoppingBag className="h-6 w-6" />
                </div>
                <h2 className="text-2xl font-bold text-zinc-950 tracking-tight">Complete Buyer Profile</h2>
                <p className="text-xs text-zinc-500 font-mono">
                  This information will be displayed on shared order portals and shipping reports.
                </p>
              </div>

              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Company Name */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">Company / Brand Name *</label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. EcoStitch Retail Inc."
                      className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                    />
                    <Building2 className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
                  </div>
                </div>

                {/* First & Last Name Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">Contact First Name</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Jane"
                        className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                      />
                      <UserIcon className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">Contact Last Name</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Doe"
                        className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                      />
                      <UserIcon className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
                    </div>
                  </div>
                </div>

                {/* Phone & Country Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">Phone Number</label>
                    <div className="relative">
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (555) 000-0000"
                        className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                      />
                      <Phone className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">Country</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="e.g. United States"
                        className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                      />
                      <Globe className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
                    </div>
                  </div>
                </div>

                {/* City / Location */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">City / Location</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. New York, NY"
                      className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                    />
                    <MapPin className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
                  </div>
                </div>

                {/* Business Type */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">Business Type</label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full px-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 transition-all shadow-xs font-medium"
                  >
                    <option value="Brand / Retailer">Apparel Brand / Retailer</option>
                    <option value="Buying House">Buying House / Agency</option>
                    <option value="Importer / Wholesaler">Importer / Wholesaler</option>
                    <option value="Independent Designer">Independent Designer</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full py-3.5 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all text-white font-bold rounded-xl text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 disabled:opacity-50 mt-6 cursor-pointer"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving Profile...</span>
                    </>
                  ) : (
                    <>
                      <Hexagon className="h-4 w-4 fill-white/20" />
                      <span>Complete Setup &amp; Access Portal</span>
                      <ArrowRight className="h-4 w-4 ml-1" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
