"use client";

import ThreadlineImage from "next/image";
import { useState } from "react";
import Link from "next/link";
import { acceptInviteAction, declineInviteAction } from "@/app/actions/invite";
import { ChevronRight, Loader2, LogIn, ShoppingBag } from "lucide-react";

interface Props {
  inviteId: string;
  organizationName: string;
  inviterName: string;
  orderDetails: {
    poNumber?: string;
    buyerName: string;
  } | null;
}

export function BuyerInviteAcceptScreen({
  inviteId,
  organizationName,

  orderDetails,
}: Props) {
  const [acceptPending, setAcceptPending] = useState(false);
  const [declinePending, setDeclinePending] = useState(false);
  const [showDeclineConfirm, setShowDeclineConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAccept = async () => {
    setError(null);
    setAcceptPending(true);
    try {
      const res = await acceptInviteAction(inviteId);
      if (res?.error) {
        setError(res.error);
        setAcceptPending(false);
        return;
      }
      window.location.href = res?.redirectUrl || "/buyer-portal";
    } catch (e) {
      setError((e instanceof Error && e.message) || "Something went wrong.");
      setAcceptPending(false);
    }
  };

  const handleDecline = async () => {
    setError(null);
    setDeclinePending(true);
    try {
      const res = await declineInviteAction(inviteId);
      if (res?.error) {
        setError(res.error);
        setDeclinePending(false);
        return;
      }
      window.location.href = "/onboarding";
    } catch (e) {
      setError((e instanceof Error && e.message) || "Something went wrong.");
      setDeclinePending(false);
    }
  };

  const isLoading = acceptPending || declinePending;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col font-sans relative overflow-hidden selection:bg-emerald-500/20 selection:text-emerald-900">
      {/* Background Subtle Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb0a_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb0a_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Top Header Navigation */}
      <header className="w-full border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-[1px] shadow-sm">
              <div className="w-full h-full bg-white rounded-[11px] flex items-center justify-center">
                <ThreadlineImage unoptimized width={96} height={96} src="/threadline.webp" alt="Threadline" className="w-5 h-5 rounded-md object-contain" />
              </div>
            </div>
            <span className="text-xl font-extrabold tracking-tight text-zinc-950 group-hover:text-emerald-600 transition-colors">
              Threadline
            </span>
          </Link>

          <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            Order Invitation
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12 flex flex-col justify-center items-center relative z-10">
        <div className="w-full bg-white border border-zinc-200/90 rounded-3xl p-8 sm:p-10 shadow-xl shadow-zinc-200/50 relative overflow-hidden">
          {/* Top Emerald Accent Line */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

          {/* Header Banner */}
          <div className="text-center space-y-3 mb-6">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100 shadow-sm">
              <ShoppingBag className="h-7 w-7" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950 tracking-tight">
              Order Access Invitation
            </h1>
            <p className="text-sm text-zinc-500 leading-relaxed max-w-sm mx-auto">
              <span className="font-semibold text-zinc-900">{organizationName}</span> has invited you to view live production tracking.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Order Details Card */}
          {orderDetails && (
            <div className="mb-6 rounded-2xl p-5 bg-gradient-to-tr from-emerald-50/60 to-teal-50/40 border border-emerald-200/80 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider font-mono">
                  Shared Order
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold">
                  PO Access
                </span>
              </div>
              <p className="font-extrabold text-zinc-950 text-lg">
                {orderDetails.buyerName}
              </p>
              {orderDetails.poNumber && (
                <p className="text-xs text-zinc-600 font-mono font-semibold">
                  PO #{orderDetails.poNumber}
                </p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-3">
            <button
              onClick={handleAccept}
              disabled={isLoading}
              className="w-full py-3.5 px-6 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50 transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              {acceptPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Accepting Invitation...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>Accept &amp; Open Buyer Portal</span>
                  <ChevronRight className="h-4 w-4 ml-auto" />
                </>
              )}
            </button>

            {!showDeclineConfirm ? (
              <button
                onClick={() => setShowDeclineConfirm(true)}
                disabled={isLoading}
                className="w-full py-2.5 px-6 rounded-xl bg-white text-zinc-500 font-semibold text-xs border border-zinc-200 hover:bg-zinc-50 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Decline Invitation
              </button>
            ) : (
              <div className="border border-red-200 bg-red-50 rounded-xl p-4 space-y-3">
                <p className="text-xs text-red-700 font-medium">
                  Are you sure you want to decline live tracking for this order?
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowDeclineConfirm(false)}
                    disabled={declinePending}
                    className="flex-1 py-2 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDecline}
                    disabled={declinePending}
                    className="flex-1 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {declinePending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Yes, Decline"
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-zinc-400 mt-6 font-mono">
          Powered by <span className="font-semibold text-zinc-600">Threadline</span>
        </p>
      </main>
    </div>
  );
}
