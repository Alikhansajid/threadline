"use client";

import { useState } from "react";
import { acceptInviteAction, declineInviteAction } from "@/app/actions/invite";
import { Building2, CheckCircle2, Loader2, LogIn, ChevronRight, ShoppingBag } from "lucide-react";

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
  inviterName,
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
      window.location.href = "/buyer-portal";
    } catch (e: any) {
      setError(e?.message || "Something went wrong.");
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
    } catch (e: any) {
      setError(e?.message || "Something went wrong.");
      setDeclinePending(false);
    }
  };

  const isLoading = acceptPending || declinePending;

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: "#F8FAFC" }}
    >
      <div className="w-full max-w-[480px]">
        <div
          className="bg-white rounded-2xl shadow-lg overflow-hidden"
          style={{ border: "1px solid #E2E8F0" }}
        >
          <div className="px-10 pt-10 pb-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-5">
              <ShoppingBag className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold" style={{ color: "#0F172A" }}>
              You&apos;ve been invited to track an order
            </h1>
            <p className="text-sm text-slate-500 mt-2">
              <span className="font-semibold text-slate-700">{organizationName}</span> has shared
              live order tracking with you.
            </p>
          </div>

          <div className="px-10 pb-10 space-y-6">
            {error && (
              <div className="p-3 bg-red-50 text-red-600 border border-red-200 rounded-xl text-xs font-semibold">
                {error}
              </div>
            )}

            {orderDetails && (
              <div className="rounded-xl p-4 bg-blue-50 border border-blue-200 space-y-1">
                <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider">
                  Order Details
                </p>
                <p className="font-bold text-slate-900 text-base">
                  {orderDetails.buyerName}
                </p>
                {orderDetails.poNumber && (
                  <p className="text-xs text-slate-600 font-medium">
                    PO #{orderDetails.poNumber}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3">
              <button
                onClick={handleAccept}
                disabled={isLoading}
                className="w-full py-3 px-6 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-md flex items-center justify-center gap-2"
              >
                {acceptPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Accepting...
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    Accept &amp; View Order in Buyer Portal
                    <ChevronRight className="h-4 w-4 ml-auto" />
                  </>
                )}
              </button>

              {!showDeclineConfirm ? (
                <button
                  onClick={() => setShowDeclineConfirm(true)}
                  disabled={isLoading}
                  className="w-full py-2.5 px-6 rounded-xl bg-white text-slate-500 font-semibold text-sm border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                >
                  Decline
                </button>
              ) : (
                <div className="border border-red-200 bg-red-50 rounded-xl p-4 space-y-3">
                  <p className="text-sm text-red-700">
                    Are you sure you want to decline this order invite?
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowDeclineConfirm(false)}
                      disabled={declinePending}
                      className="flex-1 py-2 rounded-lg bg-white border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleDecline}
                      disabled={declinePending}
                      className="flex-1 py-2 rounded-lg bg-red-600 text-white text-sm font-bold hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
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
        </div>

        <p className="text-center text-xs text-slate-400 mt-5">
          Powered by <span className="font-semibold text-slate-500">Threadline</span>
        </p>
      </div>
    </div>
  );
}
