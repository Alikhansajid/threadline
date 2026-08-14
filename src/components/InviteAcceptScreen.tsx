"use client";

import { useState, useTransition } from "react";
import { useOrganizationList, useSession } from "@clerk/nextjs";
import { acceptInviteAction, declineInviteAction } from "@/app/actions/invite";
import {
  Building2,
  MapPin,
  Package,
  CheckCircle2,
  XCircle,
  Loader2,
  LogIn,
  ChevronRight,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { OrgRole } from "@prisma/client";

interface Props {
  inviteId: string;
  organizationName: string;
  organizationLocation: string;
  productType: string;
  inviterName: string;
  role: OrgRole;
  expiresAt: string;
}

export function InviteAcceptScreen({
  inviteId,
  organizationName,
  organizationLocation,
  productType,
  inviterName,
  role,
  expiresAt,
}: Props) {
  const { setActive } = useOrganizationList();
  const { session } = useSession();
  const [acceptPending, startAccept] = useTransition();
  const [declinePending, startDecline] = useTransition();
  const [showDeclineConfirm, setShowDeclineConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expiryDate = new Date(expiresAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const handleAccept = () => {
    setError(null);
    startAccept(async () => {
      try {
        const res = await acceptInviteAction(inviteId);
        if (res?.error) {
          setError(res.error);
          return;
        }
        if (res?.clerkOrgId && setActive) {
          try {
            await setActive({ organization: res.clerkOrgId, ...(session ? { session: session.id } : {}) });
          } catch (e) {
            console.error("setActive failed:", e);
          }
        }
        window.location.href = "/dashboard";
      } catch (e: any) {
        setError(e?.message || "Something went wrong. Please try again.");
      }
    });
  };

  const handleDecline = () => {
    setError(null);
    startDecline(async () => {
      try {
        const res = await declineInviteAction(inviteId);
        if (res?.error) {
          setError(res.error);
          return;
        }
        window.location.href = "/onboarding";
      } catch (e: any) {
        setError(e?.message || "Something went wrong. Please try again.");
      }
    });
  };

  const isLoading = acceptPending || declinePending;
  const roleLabel = role === "OWNER" ? "Owner" : "Production Manager";

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: "#F8FAFC" }}
    >
      <div className="w-full max-w-[480px]">
        {/* Card */}
        <div
          className="bg-white rounded-2xl shadow-lg overflow-hidden"
          style={{ border: "1px solid #E2E8F0" }}
        >
          {/* Header */}
          <div className="px-10 pt-10 pb-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center mx-auto mb-5">
              <Building2 className="h-7 w-7 text-blue-600" />
            </div>
            <h1 className="text-2xl font-bold" style={{ color: "#0F172A" }}>
              You&apos;ve been invited
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              <span className="font-semibold text-slate-700">{inviterName}</span> has invited you
              to join
            </p>
          </div>

          <div className="px-10 pb-10 space-y-5">
            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 p-4 bg-red-50 rounded-xl text-sm text-red-700 border border-red-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-500" />
                {error}
              </div>
            )}

            {/* Organization Card */}
            <div
              className="rounded-xl p-4 space-y-1.5"
              style={{ backgroundColor: "#EFF6FF", border: "1px solid #BFDBFE" }}
            >
              <p className="font-bold text-lg" style={{ color: "#1E40AF" }}>
                {organizationName}
              </p>
              {organizationLocation && (
                <div className="flex items-center gap-1.5 text-sm text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {organizationLocation}
                </div>
              )}
              {productType && (
                <div className="flex items-center gap-1.5 text-sm text-slate-500">
                  <Package className="h-3.5 w-3.5 text-slate-400" />
                  {productType}
                </div>
              )}
            </div>

            {/* Role Badge */}
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-slate-500">Your role</span>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-blue-600 text-white">
                {roleLabel}
              </span>
            </div>

            {/* Permissions */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                As a {roleLabel} you can
              </p>
              <ul className="space-y-2">
                {[
                  "Create and manage export orders",
                  "Log production progress by stage and quantity",
                  "Manage fabric inventory",
                ].map((perm) => (
                  <li key={perm} className="flex items-center gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    {perm}
                  </li>
                ))}
                <li className="flex items-center gap-2.5 text-sm text-slate-400">
                  <XCircle className="h-4 w-4 text-red-400 shrink-0" />
                  Access billing or subscription settings
                </li>
              </ul>
            </div>

            {/* Expiry */}
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              Invitation expires {expiryDate}
            </div>

            {/* Buttons */}
            <div className="space-y-3 pt-1">
              <button
                onClick={handleAccept}
                disabled={isLoading}
                className="w-full py-3 px-6 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
              >
                {acceptPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Joining...
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    Accept &amp; Join Dashboard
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
                    Are you sure? You&apos;ll be redirected to create your own workspace.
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
          Powered by{" "}
          <span className="font-semibold text-slate-500">Threadline</span>
        </p>
      </div>
    </div>
  );
}
