"use client";

import { usePathname } from "next/navigation";
import { Lock, CreditCard, ArrowRight, ShieldAlert, Sparkles } from "lucide-react";
import Link from "next/link";

export function SubscriptionGate({
  canAccess,
  reason,
  children,
}: {
  canAccess: boolean;
  reason: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // On the billing page, always render children so the user can upgrade or manage billing
  if (pathname === "/dashboard/billing") {
    return <>{children}</>;
  }

  if (!canAccess) {
    let title = "Subscription Expired";
    let message = "Your subscription has ended or was canceled. Upgrade to Threadline Pro to regain access to your workspace.";

    if (reason === "trial_expired") {
      title = "Free Trial Expired";
      message = "Your 14-day free trial has ended. Upgrade your plan to continue managing export orders, stage progress, and buyer portals.";
    } else if (reason === "payment_failed") {
      title = "Payment Action Required";
      message = "We were unable to process your subscription payment. Please update your payment method on the billing page.";
    }

    return (
      <div className="relative h-full w-full min-h-[calc(100vh-12rem)] overflow-hidden rounded-3xl font-sans">
        {/* Full-Screen Glassmorphic Lock Overlay */}
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/85 backdrop-blur-md border border-zinc-200/90 rounded-3xl p-6 sm:p-8">
          <div className="bg-white border border-zinc-200/90 p-8 sm:p-10 rounded-3xl max-w-md w-full text-center space-y-6 shadow-xl shadow-zinc-200/50 relative overflow-hidden">
            {/* Top Accent Bar */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent" />

            {/* Lock Badge */}
            <div className="relative mx-auto w-16 h-16 rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center shadow-2xs">
              <Lock className="h-8 w-8" />
            </div>

            {/* Text & Message */}
            <div className="space-y-2">
              <span className="px-3 py-1 rounded-full bg-red-50 text-red-700 text-[11px] font-mono font-bold uppercase tracking-wider border border-red-200 inline-block">
                Workspace Gated
              </span>
              <h2 className="text-2xl font-extrabold tracking-tight text-zinc-950">
                {title}
              </h2>
              <p className="text-xs text-zinc-600 font-medium leading-relaxed">
                {message}
              </p>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-2">
              <Link
                href={`/dashboard/billing?reason=${reason || "trial_expired"}`}
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-sm py-3 px-6 rounded-xl shadow-md shadow-emerald-600/20 transition-all cursor-pointer group"
              >
                <CreditCard className="w-4 h-4" />
                <span>Go to Billing &amp; Upgrade</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            <p className="text-[11px] text-zinc-400 font-mono pt-1">
              You can also switch to another active workspace from the top dropdown bar.
            </p>
          </div>
        </div>

        {/* Backdrop Content (Blurred & Disabled) */}
        <div className="opacity-20 pointer-events-none select-none h-full filter blur-[2px]">
          {children}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
