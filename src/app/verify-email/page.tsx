import Link from "next/link";
import { Mail } from "lucide-react";

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-zinc-900 px-4 py-12">
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-xl">
        <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
          <Mail className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-zinc-950">Verify your email</h1>
        <p className="text-sm text-zinc-600 leading-relaxed">
          Enter the 8-digit code in the signup tab within 10 minutes. If you closed that tab, start signup again to receive a new code.
        </p>
        <div className="pt-2">
          <Link
            href="/sign-up"
            className="inline-block px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-md transition-colors"
          >
            Return to signup
          </Link>
        </div>
      </div>
    </div>
  );
}
