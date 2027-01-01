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
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 text-slate-900">
      <div className="bg-white border border-slate-200 p-8 rounded-2xl max-w-md w-full text-center space-y-6 shadow-lg">
        <div className="flex justify-center">
          <div className="p-3 bg-red-50 rounded-full text-red-500">
            <AlertTriangle className="h-10 w-10" />
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-bold mb-2">Something went wrong</h2>
          <p className="text-slate-500 text-sm">
            We&apos;ve encountered an unexpected error. Please try again or return to the dashboard.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4 border-t border-slate-100">
          <button
            onClick={() => reset()}
            className="w-full sm:w-auto px-6 py-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-sm font-semibold transition-colors text-slate-700"
          >
            Try Again
          </button>
          <Link
            href="/dashboard"
            className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
          >
            <Home className="h-4 w-4" />
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
