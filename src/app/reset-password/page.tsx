"use client";

import Wordmark from "@/components/Wordmark";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { resetPassword } from "@/app/actions/user";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("Invalid or missing reset token.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await resetPassword({ token, newPassword });
      if (res.error) {
        setError(res.error);
        setLoading(false);
      } else {
        router.push("/sign-in?reset=success");
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || "Failed to reset password.");
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-zinc-900 px-4 py-12">
        <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl p-6 text-center space-y-4 shadow-xl">
          <h2 className="text-lg font-bold text-red-600">Invalid Link</h2>
          <p className="text-sm text-zinc-600 leading-relaxed">This password reset link is invalid or expired.</p>
          <Link href="/forgot-password" className="inline-block px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold">
            Request New Link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-zinc-900 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-6 flex flex-col items-center relative z-10">
        <Wordmark/>

        <div className="w-full bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-zinc-950 tracking-tight">Set new password</h2>
            <p className="text-sm text-zinc-600 leading-relaxed mt-1">Use at least 8 characters, one uppercase letter and one number.</p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reset-new" className="block text-sm font-semibold text-zinc-700 mb-1">New Password *</label>
              <div className="relative">
                <input id="reset-new" autoComplete="new-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2 text-base bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900"
                />
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <button
                  type="button" aria-label={showPassword?"Hide password":"Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1 top-0.5 grid size-9 place-items-center text-zinc-600 hover:text-zinc-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reset-confirm" className="block text-sm font-semibold text-zinc-700 mb-1">Confirm New Password *</label>
              <div className="relative">
                <input id="reset-confirm" autoComplete="new-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 text-base bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900"
                />
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all text-white font-bold rounded-lg text-sm shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Resetting Password...</span>
                </>
              ) : (
                <span>Reset Password</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA]">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
