"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ExternalLink, Hexagon, Loader2, Mail } from "lucide-react";
import { sendPasswordReset } from "@/app/actions/user";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await sendPasswordReset({ email });
      if (res.error) {
        setError(res.error);
      } else {
        if (res.devResetUrl) {
          setDevResetUrl(res.devResetUrl);
        }
        setSubmitted(true);
      }
    } catch (err: any) {
      setError(err.message || "Failed to send reset link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col font-sans relative overflow-hidden selection:bg-emerald-500/20 selection:text-emerald-900 justify-center items-center px-4 py-12">
      {/* Background Subtle Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb0a_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb0a_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-emerald-500/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Main Container */}
      <div className="w-full max-w-md space-y-6 flex flex-col items-center relative z-10">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-[1px] shadow-sm">
            <div className="w-full h-full bg-white rounded-[11px] flex items-center justify-center">
              <img src="/favicon.jpeg" alt="Threadline" className="w-5 h-5 rounded-md object-contain" />
            </div>
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-zinc-950 group-hover:text-emerald-600 transition-colors">
            Threadline
          </span>
        </Link>

        <div className="w-full bg-white border border-zinc-200/90 rounded-3xl p-8 sm:p-10 shadow-xl shadow-zinc-200/50 relative overflow-hidden">
          {/* Top Accent Line */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

          {submitted ? (
            <div className="text-center py-4 space-y-5">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-zinc-950">Password Reset Generated</h3>
                <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed font-mono">
                  Instructions for <span className="font-semibold text-emerald-700">{email}</span> have been generated.
                </p>
              </div>

              {/* Development Mode Quick Link */}
              {devResetUrl && (
                <div className="p-4 bg-emerald-50 border border-emerald-200/80 rounded-2xl text-left space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    <span>Local Dev Quick Link</span>
                  </div>
                  <p className="text-[11px] text-emerald-900 leading-snug">
                    No email service API key is set in <code className="bg-emerald-100 px-1 py-0.5 rounded font-mono">.env</code>. You can click below to test setting a new password immediately:
                  </p>
                  <Link
                    href={devResetUrl}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all"
                  >
                    <span>Open Reset Password Page</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}

              <div className="pt-4 border-t border-zinc-100">
                <Link
                  href="/sign-in"
                  className="inline-flex items-center gap-2 text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors font-mono"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Return to Sign In</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6 space-y-1.5">
                <h2 className="text-2xl font-bold text-zinc-950 tracking-tight">Forgot password?</h2>
                <p className="text-xs text-zinc-500 font-mono">
                  Enter your email address and we'll send you a link to reset your password.
                </p>
              </div>

              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">Email Address *</label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alikhan@smksons.com"
                      className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
                    />
                    <Mail className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all text-white font-bold rounded-xl text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Sending Link...</span>
                    </>
                  ) : (
                    <>
                      <Hexagon className="h-4 w-4 fill-white/20" />
                      <span>Send Reset Link</span>
                    </>
                  )}
                </button>
              </form>

              <div className="mt-8 pt-6 border-t border-zinc-100 text-center">
                <Link
                  href="/sign-in"
                  className="inline-flex items-center gap-2 text-xs font-bold text-zinc-500 hover:text-zinc-950 transition-colors font-mono"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
