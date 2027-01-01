import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-zinc-900 px-4 py-12">
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-xl">
        <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-zinc-950">Email Verification</h2>
        <p className="text-sm text-zinc-600 leading-relaxed">
          Your account is ready. Please proceed to sign in to access your workspace.
        </p>
        <div className="pt-2">
          <Link
            href="/sign-in"
            className="inline-block px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-md transition-colors"
          >
            Continue to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
