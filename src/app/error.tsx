"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service securely
    console.error("Global Error Caught:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#081027] p-4 text-[#dbe1ff]">
      <div className="bg-[#171f36] border border-white/10 p-8 rounded-2xl max-w-md w-full text-center space-y-6 shadow-2xl">
        <div className="flex justify-center">
          <div className="p-3 bg-rose-500/10 rounded-full text-rose-500">
            <AlertTriangle className="h-10 w-10" />
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-bold mb-2">Something went wrong</h2>
          <p className="text-[#7F89AC] text-sm">
            We've encountered an unexpected error. Please try again or return to the dashboard.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4 border-t border-white/5">
          <button
            onClick={() => reset()}
            className="w-full sm:w-auto px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm font-semibold transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/dashboard"
            className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
          >
            <Home className="h-4 w-4" />
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
