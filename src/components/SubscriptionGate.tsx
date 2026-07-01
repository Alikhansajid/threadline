"use client";

import { usePathname } from "next/navigation";
import { Lock, CreditCard } from "lucide-react";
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

  // If on the billing page, always render children so they can update billing
  if (pathname === "/dashboard/billing") {
    return <>{children}</>;
  }

  if (!canAccess) {
    let title = "Subscription Inactive";
    let message = "Your subscription has expired or was canceled. Please update your billing to regain access.";

    if (reason === "trial_expired") {
      title = "Free Trial Expired";
      message = "Your 14-day free trial has ended. Please choose a plan to keep using Threadline.";
    } else if (reason === "payment_failed") {
      title = "Payment Failed";
      message = "We were unable to process your recent payment. Please update your payment method.";
    }

    return (
      <div className="relative h-full w-full min-h-[calc(100vh-10rem)] overflow-hidden rounded-2xl">
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#081027]/70 backdrop-blur-[3px] border border-white/5 rounded-2xl">
          <div className="bg-[#171f36] border border-white/10 p-8 rounded-2xl max-w-md text-center space-y-4 shadow-2xl">
            <div className="flex justify-center mb-2">
              <div className="p-3 bg-rose-500/10 rounded-full text-rose-500">
                <Lock className="h-8 w-8" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-white">{title}</h2>
            <p className="text-[#7F89AC] text-sm leading-relaxed">{message}</p>
            <div className="pt-2">
              <Link
                href={`/dashboard/billing?reason=${reason || 'trial_expired'}`}
                className="inline-flex items-center gap-2 bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white font-semibold px-6 py-2.5 rounded-lg shadow-lg hover:opacity-90 transition-opacity"
              >
                <CreditCard className="w-4 h-4" />
                Go to Billing
              </Link>
            </div>
          </div>
        </div>
        <div className="opacity-30 pointer-events-none select-none h-full">
           {children}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
