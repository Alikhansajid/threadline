"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Eye, EyeOff, Hexagon, Loader2, Lock, Mail, ShieldCheck, User as UserIcon, Zap } from "lucide-react";
import { registerUser } from "@/app/actions/user";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export default function SignUpPage() {
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    if (!isMinLength || !hasUppercase || !hasNumber) {
      setError("Please meet all password requirements.");
      setLoading(false);
      return;
    }

    try {
      const res = await registerUser({
        firstName,
        lastName,
        email,
        password,
        confirmPassword,
      });

      if (res.error) {
        setError(res.error);
        setLoading(false);
      } else {
        const signInRes = await signIn("credentials", {
          email,
          password,
          redirect: false,
        });

        if (signInRes?.error) {
          router.push("/sign-in");
        } else {
          router.push("/invite-check");
          router.refresh();
        }
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col font-sans relative overflow-hidden selection:bg-emerald-500/20 selection:text-emerald-900">
      {/* Background Subtle Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb0a_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb0a_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Top Navigation Header */}
      <header className="w-full border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          {/* Brand Logo */}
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

          {/* Center Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-zinc-600">
            <Link href="/" className="hover:text-zinc-950 transition-colors">Home</Link>
            <Link href="/dashboard" className="hover:text-zinc-950 transition-colors">Dashboard</Link>
            <Link href="/#features" className="hover:text-zinc-950 transition-colors">Features</Link>
            <Link href="/#pricing" className="hover:text-zinc-950 transition-colors">Pricing</Link>
            <Link href="/#guides" className="hover:text-zinc-950 transition-colors">Guides</Link>
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className="text-xs font-semibold px-4 py-2 text-zinc-600 hover:text-zinc-950 transition-colors"
            >
              Login
            </Link>
            <Link
              href="/sign-up"
              className="text-xs font-bold px-4.5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-md shadow-emerald-600/20 flex items-center gap-1.5"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </header>

      {/* Main Split-Screen Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 flex items-center justify-center relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center w-full">

          {/* Left Column: Hero Branding Showcase */}
          <div className="lg:col-span-6 space-y-8 pr-0 lg:pr-6">

            {/* Glowing Icon Badge */}
            <div className="relative inline-block">
              <div className="absolute inset-0 bg-emerald-400/20 blur-xl rounded-2xl" />
              <div className="relative w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200/80 p-3.5 shadow-md flex items-center justify-center text-emerald-600">
                <Hexagon className="w-9 h-9 fill-emerald-100/60 stroke-[1.75]" />
              </div>
            </div>

            {/* Main Headline */}
            <div className="space-y-3">
              <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-zinc-950 leading-[1.15]">
                Join the <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500">
                  Revolution
                </span>
              </h1>
              <p className="text-lg italic text-zinc-500 font-serif">
                "The future of garment manufacturing is waiting for you."
              </p>
            </div>

            {/* Feature Bullets */}
            <div className="space-y-4.5 pt-2">
              <div className="flex items-start gap-3.5 text-sm text-zinc-700">
                <div className="p-1 rounded-lg bg-emerald-100/80 text-emerald-700 border border-emerald-200/60 mt-0.5 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-zinc-900">Unlimited access to production tools</span>
                  <p className="text-xs text-zinc-500 mt-0.5">Manage styles, line items, size breakdowns & stage logs.</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 text-sm text-zinc-700">
                <div className="p-1 rounded-lg bg-emerald-100/80 text-emerald-700 border border-emerald-200/60 mt-0.5 shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-zinc-900">Join a community of 10,000+ creators</span>
                  <p className="text-xs text-zinc-500 mt-0.5">Connect apparel brands with trusted factories seamlessly.</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 text-sm text-zinc-700">
                <div className="p-1 rounded-lg bg-emerald-100/80 text-emerald-700 border border-emerald-200/60 mt-0.5 shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-zinc-900">Early access to intelligent analytics</span>
                  <p className="text-xs text-zinc-500 mt-0.5">Automated fabric costing, variance tracking & delivery forecasting.</p>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: Auth Form Card */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div className="w-full max-w-md bg-white border border-zinc-200/90 rounded-3xl p-8 sm:p-10 shadow-xl shadow-zinc-200/50 relative overflow-hidden">

              {/* Top Accent Line */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

              {/* Form Title */}
              <div className="mb-6 space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-zinc-950">
                  Begin Your <span className="text-emerald-600">Odyssey</span>
                </h2>
                <p className="text-xs text-zinc-500 font-mono">
                  Create your account to unlock the full potential of your factory.
                </p>
              </div>

              {/* Google Sign Up Button */}
              <div className="space-y-4 mb-5">
                <GoogleSignInButton callbackUrl="/invite-check" buttonText="Sign up with Google" />

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-zinc-200 w-full" />
                  <span className="bg-white px-3 text-[11px] text-zinc-400 font-mono uppercase tracking-wider shrink-0">
                    or email
                  </span>
                  <div className="border-t border-zinc-200 w-full" />
                </div>
              </div>

              {/* Error Alert */}
              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2.5 shadow-2xs">
                  <div className="w-2 h-2 rounded-full bg-red-500 shrink-0 animate-pulse" />
                  <span>{error}</span>
                </div>
              )}

              {/* Sign Up Form */}
              <form onSubmit={handleSubmit} className="space-y-4">

                {/* First Name & Last Name Grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">
                      First Name *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Jane"
                        className="w-full pl-10 pr-3 py-2.5 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                      />
                      <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">
                      Last Name *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Doe"
                        className="w-full pl-10 pr-3 py-2.5 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                      />
                      <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                    </div>
                  </div>
                </div>

                {/* Email Input */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Email Address *
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alikhan@smksons.com"
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                    />
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                  </div>
                </div>

                {/* Password Input */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                    />
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3 text-zinc-400 hover:text-zinc-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password Input */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-10 pr-3 py-2.5 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                    />
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                  </div>
                </div>

                {/* Password Requirements Indicator */}
                <div className="p-3 bg-zinc-50 border border-zinc-200/90 rounded-xl space-y-1.5 text-xs font-mono">
                  <div className={`flex items-center gap-2 ${isMinLength ? "text-emerald-700 font-bold" : "text-zinc-500"}`}>
                    <Check className={`h-3.5 w-3.5 ${isMinLength ? "text-emerald-600" : "text-zinc-300"}`} />
                    <span>At least 8 characters</span>
                  </div>
                  <div className={`flex items-center gap-2 ${hasUppercase ? "text-emerald-700 font-bold" : "text-zinc-500"}`}>
                    <Check className={`h-3.5 w-3.5 ${hasUppercase ? "text-emerald-600" : "text-zinc-300"}`} />
                    <span>Contains uppercase letter</span>
                  </div>
                  <div className={`flex items-center gap-2 ${hasNumber ? "text-emerald-700 font-bold" : "text-zinc-500"}`}>
                    <Check className={`h-3.5 w-3.5 ${hasNumber ? "text-emerald-600" : "text-zinc-300"}`} />
                    <span>Contains a number</span>
                  </div>
                </div>

                {/* Submit Primary CTA Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all text-white font-bold rounded-xl text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 disabled:opacity-50 mt-3 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <Hexagon className="h-4 w-4 fill-white/20" />
                      <span>Start Your Journey</span>
                      <ArrowRight className="h-4 w-4 ml-0.5" />
                    </>
                  )}
                </button>

              </form>

              {/* Bottom Footer Switch Link */}
              <div className="mt-6 pt-5 border-t border-zinc-100 text-center text-xs text-zinc-500 font-mono">
                Already have an account?{" "}
                <Link href="/sign-in" className="text-emerald-600 hover:text-emerald-700 font-bold transition-colors">
                  Login
                </Link>
              </div>

            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
