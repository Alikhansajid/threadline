"use client";

import AccountPage from "@/components/AccountPage";
import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

function SignInContent({googleEnabled}:{googleEnabled:boolean}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requested = searchParams.get("callbackUrl");
  const callbackUrl = requested && /^\/(?!\/)[a-zA-Z0-9_/-]*$/.test(requested)
    ? requested : "/invite-check";

  const urlErrorParam = searchParams.get("error");
  let urlErrorText: string | null = null;
  if (urlErrorParam === "CredentialsSignin") {
    urlErrorText = "Invalid email or password. Please verify your credentials.";
  } else if (urlErrorParam === "OAuthAccountNotLinked") {
    urlErrorText = "This email already has an account. Use your original sign-in method or reset your password.";
  } else if (urlErrorParam) {
    urlErrorText = "Authentication failed. Please check your credentials and try again.";
  }

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeError = error || urlErrorText;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        setError("Invalid email or password. Please try again.");
        setLoading(false);
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || "An unexpected error occurred.");
      setLoading(false);
    }
  };

  return (
    <AccountPage register={false}>
    {searchParams.get("registered")==="1" && <p role="status">Email verified. Sign in to continue.</p>}
    {/* Google Sign In Button */}
    {searchParams.get("reset")==="success" && <p role="status">Password updated. Sign in with your new password.</p>}
    {googleEnabled && (<div className="space-y-4 mb-6">
      <GoogleSignInButton callbackUrl={callbackUrl} buttonText="Sign in with Google" />

      <div className="relative flex items-center justify-center">
        <div className="border-t border-zinc-200 w-full" />
        <span className="bg-white px-3 text-[11px] text-zinc-400  uppercase tracking-wider shrink-0">
          or email
        </span>
        <div className="border-t border-zinc-200 w-full" />
      </div>
    </div>)}

    {/* Error Alert */}
    {activeError && (
      <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center gap-2.5 shadow-2xs">
        <div className="w-2 h-2 rounded-full bg-red-500 shrink-0 animate-pulse" />
        <span>{activeError}</span>
      </div>
    )}

    {/* Sign In Form */}
    <form onSubmit={handleSubmit} className="space-y-5">

      {/* Email Input */}
      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-sm font-semibold text-zinc-700">
          Email Address
        </label>
        <div className="relative">
          <input id="email" autoComplete="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
          />
          <Mail className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
        </div>
      </div>

      {/* Password Input */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="current-password" className="block text-sm font-semibold text-zinc-700">
            Password
          </label>
          <Link href="/forgot-password" className="text-sm text-emerald-600 hover:text-emerald-700 font-semibold">
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input id="current-password" autoComplete="current-password"
            type={showPassword ?"text" :"password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            className="w-full pl-11 pr-11 py-3 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
          />
          <Lock className="absolute left-4 top-3.5 h-4 w-4 text-zinc-400" />
          <button
            type="button"
            aria-label={showPassword?"Hide password":"Show password"} onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-3.5 text-zinc-400 hover:text-zinc-600 transition-colors"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Submit Primary CTA Button */}
      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all text-white font-bold rounded-xl text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 disabled:opacity-50 mt-2 cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Signing In...</span>
          </>
        ) : (
          <>

            <span>Sign in</span>
            <ArrowRight className="h-4 w-4 ml-0.5" />
          </>
        )}
      </button>

    </form>

    {/* Bottom Footer Switch Link */}
    <div className="mt-8 pt-6 border-t border-zinc-100 text-center text-sm text-zinc-500">
      Don&apos;t have an account?{" "}
      <Link href="/sign-up" className="text-emerald-600 hover:text-emerald-700 font-bold transition-colors">
        Create Account
      </Link>
    </div>

    </AccountPage>
  );
}

export default function SignInForm({googleEnabled}:{googleEnabled:boolean}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
        </div>
      }
    >
      <SignInContent googleEnabled={googleEnabled} />
    </Suspense>
  );
}
