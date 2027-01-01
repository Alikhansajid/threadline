"use client";

import AccountPage from "@/components/AccountPage";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, Eye, EyeOff, Loader2, Lock, Mail, User as UserIcon } from "lucide-react";
import { registerUser, requestSignupCode } from "@/app/actions/user";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export default function SignUpForm({googleEnabled}:{googleEnabled:boolean}) {
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [verifying, setVerifying] = useState(false);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");

  const isMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  async function sendCode() {
    setLoading(true); setError(null); setNotice("");
    try {
      const result = await requestSignupCode({firstName,lastName,email,password,confirmPassword});
      if (result.error) return setError(result.error);
      setNotice("Sent to " + email.trim() + ". The code expires in 10 minutes.");
      setCode(""); setVerifying(true);
    } catch { setError("Could not send your code. Please try again."); }
    finally { setLoading(false); }
  }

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
      if (!verifying) return await sendCode();
      const res = await registerUser({
        code,
        firstName,
        lastName,
        email,
        password,
        confirmPassword,
      });

      if ("error" in res) {
        setError(res.error);
        setLoading(false);
      } else {
        const signInRes = await signIn("credentials", {
          email,
          password,
          redirect: false,
        });

        if (signInRes?.error) {
          router.replace("/sign-in?registered=1");
        } else {
          router.push("/invite-check");
          router.refresh();
        }
      }
    } catch (err) {
      setError((err instanceof Error && err.message) || "An unexpected error occurred.");
      setLoading(false);
    }
  };

  return (
    <AccountPage register={true}>
    {/* Google Sign Up Button */}
    {googleEnabled && !verifying && (<div className="space-y-4 mb-5">
      <GoogleSignInButton callbackUrl="/invite-check" buttonText="Sign up with Google" />

      <div className="relative flex items-center justify-center">
        <div className="border-t border-zinc-200 w-full" />
        <span className="bg-white px-3 text-[11px] text-zinc-400  uppercase tracking-wider shrink-0">
          or email
        </span>
        <div className="border-t border-zinc-200 w-full" />
      </div>
    </div>)}

    {/* Error Alert */}
    {error && (
      <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center gap-2.5 shadow-2xs">
        <div className="w-2 h-2 rounded-full bg-red-500 shrink-0 animate-pulse" />
        <span>{error}</span>
      </div>
    )}

    {/* Sign Up Form */}
    <form onSubmit={handleSubmit} className="space-y-4">

      {verifying ? <div className="space-y-4">
        <h2 className="text-xl font-semibold">Check your email</h2>
        <p role="status" className="break-words text-sm text-zinc-600">{notice || "Enter the latest code sent to " + email.trim()}</p>
        <label htmlFor="signup-code" className="block text-sm font-medium">8-digit verification code</label>
        <input id="signup-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" required autoFocus
          className="w-full rounded-xl border border-zinc-300 px-4 py-3 text-center text-xl tracking-widest" value={code}
          onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,8))} />
        <div className="flex justify-between text-sm font-medium text-emerald-800">
          <button type="button" disabled={loading} onClick={sendCode}>Resend code</button>
          <button type="button" disabled={loading} onClick={()=>{setVerifying(false);setError(null);setCode("");}}>Edit details</button>
        </div>
      </div> : <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="given-name" className="block text-sm font-semibold text-zinc-700">
            First Name *
          </label>
          <div className="relative">
            <input id="given-name" autoComplete="given-name"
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
          <label htmlFor="family-name" className="block text-sm font-semibold text-zinc-700">
            Last Name *
          </label>
          <div className="relative">
            <input id="family-name" autoComplete="family-name"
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
        <label htmlFor="email" className="block text-sm font-semibold text-zinc-700">
          Email Address *
        </label>
        <div className="relative">
          <input id="email" autoComplete="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
          />
          <Mail className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
        </div>
      </div>

      {/* Password Input */}
      <div className="space-y-1.5">
        <label htmlFor="new-password" className="block text-sm font-semibold text-zinc-700">
          Password *
        </label>
        <div className="relative">
          <input id="new-password" autoComplete="new-password"
            type={showPassword ?"text" :"password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#FAFAFA] border border-zinc-300 rounded-xl focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-zinc-900 placeholder-zinc-400 transition-all shadow-xs"
          />
          <Lock className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
          <button
            type="button"
            aria-label={showPassword?"Hide password":"Show password"} onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3.5 top-3 text-zinc-400 hover:text-zinc-600 transition-colors"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Confirm Password Input */}
      <div className="space-y-1.5">
        <label htmlFor="confirm-password" className="block text-sm font-semibold text-zinc-700">
          Confirm Password *
        </label>
        <div className="relative">
          <input id="confirm-password" autoComplete="new-password"
            type={showPassword ?"text" :"password"}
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
      <div className="p-3 bg-zinc-50 border border-zinc-200/90 rounded-xl space-y-1.5 text-sm">
        <div className={`flex items-center gap-2 ${isMinLength ?"text-emerald-700 font-bold" :"text-zinc-500"}`}>
          <Check className={`h-3.5 w-3.5 ${isMinLength ?"text-emerald-600" :"text-zinc-300"}`} />
          <span>At least 8 characters</span>
        </div>
        <div className={`flex items-center gap-2 ${hasUppercase ?"text-emerald-700 font-bold" :"text-zinc-500"}`}>
          <Check className={`h-3.5 w-3.5 ${hasUppercase ?"text-emerald-600" :"text-zinc-300"}`} />
          <span>Contains uppercase letter</span>
        </div>
        <div className={`flex items-center gap-2 ${hasNumber ?"text-emerald-700 font-bold" :"text-zinc-500"}`}>
          <Check className={`h-3.5 w-3.5 ${hasNumber ?"text-emerald-600" :"text-zinc-300"}`} />
          <span>Contains a number</span>
        </div>
      </div>

      </>}
      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all text-white font-bold rounded-xl text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 disabled:opacity-50 mt-3 cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{verifying ? "Creating account..." : "Sending code..."}</span>
          </>
        ) : (
          <>

            <span>{verifying ? "Verify and create account" : "Send verification code"}</span>
            <ArrowRight className="h-4 w-4 ml-0.5" />
          </>
        )}
      </button>

    </form>

    {/* Bottom Footer Switch Link */}
    <div className="mt-6 pt-5 border-t border-zinc-100 text-center text-sm text-zinc-500">
      Already have an account?{" "}
      <Link href="/sign-in" className="text-emerald-600 hover:text-emerald-700 font-bold transition-colors">
        Login
      </Link>
    </div>

    </AccountPage>
  );
}
