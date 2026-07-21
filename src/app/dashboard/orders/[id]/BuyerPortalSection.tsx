"use client";

import { useState, useTransition } from "react";
import {
  generateBuyerInvite,
  resendBuyerInvite,
  revokeBuyerInvite,
} from "@/app/actions/buyer";
import {
  Link2, Copy, Check, Loader2, Send, Trash2, Mail,
  Eye, EyeOff, AlertTriangle, X, UserPlus, Info,
} from "lucide-react";

type Invite = {
  id: string;
  email: string;
  buyerName: string | null;
  portalUrl: string | null;
  expiresAt: Date;
  lastViewedAt: Date | null;
  viewCount: number;
  createdAt: Date;
  status: "active" | "expired";
};

function timeAgo(d: Date): string {
  const sec = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

export function BuyerPortalSection({
  orderId,
  invites,
}: {
  orderId: string;
  invites: Invite[];
}) {
  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [email, setEmail] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [generating, startGenerating] = useTransition();
  const [modalError, setModalError] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [generatedFor, setGeneratedFor] = useState<string | null>(null);

  // Per-row action states
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeConfirmId, setRevokeConfirmId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const resetModal = () => {
    setEmail("");
    setBuyerName("");
    setModalError(null);
    setGeneratedLink(null);
    setGeneratedFor(null);
    setShowModal(false);
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // fallback — select + copy
    }
  };

  const handleGenerate = () => {
    if (!email.trim()) { setModalError("Please enter a valid buyer email."); return; }
    setModalError(null);

    startGenerating(async () => {
      const result = await generateBuyerInvite(orderId, email.trim(), buyerName.trim() || undefined);
      if (result?.error) {
        setModalError(result.error);
      } else if (result?.magicLink) {
        setGeneratedLink(result.magicLink);
        setGeneratedFor(email.trim());
      }
    });
  };

  const handleResend = async (id: string) => {
    setRowError(null);
    setResendSuccess(null);
    setResendingId(id);
    const result = await resendBuyerInvite(id);
    setResendingId(null);
    if (result?.error) { setRowError(result.error); }
    else { setResendSuccess(id); setTimeout(() => setResendSuccess(null), 3000); }
  };

  const handleRevoke = async (id: string) => {
    setRowError(null);
    setRevokingId(id);
    const result = await revokeBuyerInvite(id);
    setRevokingId(null);
    setRevokeConfirmId(null);
    if (result?.error) setRowError(result.error);
  };

  const hasActive = invites.some((i) => i.status === "active");

  return (
    <>
      {/* ── Section Card ── */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        {/* Header */}
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Buyer Portal Access</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Share a live tracking link with your buyer — they'll receive email updates automatically.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
          >
            <UserPlus className="h-4 w-4" />
            Generate Buyer Link
          </button>
        </div>

        <div className="p-6">
          {rowError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              {rowError}
            </div>
          )}

          {invites.length === 0 ? (
            /* Empty state */
            <div className="py-12 flex flex-col items-center justify-center text-center">
              <div className="h-14 w-14 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center mb-4 text-blue-600">
                <Link2 className="h-7 w-7" />
              </div>
              <p className="font-semibold text-slate-900 mb-1">No buyer portal links yet</p>
              <p className="text-sm text-slate-500 max-w-sm">
                Generate a link to give your buyer live visibility into this order. They'll also receive automatic email updates.
              </p>
            </div>
          ) : (
            /* Invites table */
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold border-b border-slate-100">
                    <th className="text-left pb-3 pr-4">Buyer Email</th>
                    <th className="text-left pb-3 pr-4">Name</th>
                    <th className="text-left pb-3 pr-4">Status</th>
                    <th className="text-left pb-3 pr-4">Views</th>
                    <th className="text-left pb-3 pr-4">Last Viewed</th>
                    <th className="text-left pb-3 pr-4">Expires</th>
                    <th className="text-right pb-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invites.map((invite) => (
                    <tr key={invite.id} className="group hover:bg-slate-50 transition-colors">
                      <td className="py-3 pr-4 font-medium text-slate-900 max-w-[200px] truncate">
                        {invite.email}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">
                        {invite.buyerName ?? <span className="text-slate-400">—</span>}
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          invite.status === "active"
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                            : "bg-red-50 text-red-600 border border-red-100"
                        }`}>
                          {invite.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <Eye className="h-3.5 w-3.5 text-slate-400" />
                          {invite.viewCount} {invite.viewCount === 1 ? "view" : "views"}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-500 text-xs">
                        {invite.lastViewedAt
                          ? timeAgo(invite.lastViewedAt)
                          : <span className="text-slate-400">Never</span>}
                      </td>
                      <td className="py-3 pr-4 text-slate-500 text-xs">
                        {new Date(invite.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2 justify-end">
                          {/* Revoke confirm */}
                          {revokeConfirmId === invite.id ? (
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-red-600 font-medium">Revoke?</span>
                              <button
                                onClick={() => handleRevoke(invite.id)}
                                disabled={revokingId === invite.id}
                                className="text-xs px-2 py-1 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                              >
                                {revokingId === invite.id ? <Loader2 className="h-3 w-3 animate-spin" /> : "Yes"}
                              </button>
                              <button
                                onClick={() => setRevokeConfirmId(null)}
                                className="text-xs px-2 py-1 bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <>
                              {/* Copy Link */}
                              {invite.portalUrl && (
                                <button
                                  onClick={() => handleCopy(invite.portalUrl!, invite.id)}
                                  title="Copy portal link"
                                  className="p-2 rounded-lg bg-slate-50 text-slate-500 hover:bg-blue-50 hover:text-blue-600 transition-colors border border-slate-200"
                                >
                                  {copiedId === invite.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                                </button>
                              )}

                              {/* Resend Email */}
                              <button
                                onClick={() => handleResend(invite.id)}
                                disabled={resendingId !== null}
                                title="Resend invite email"
                                className="p-2 rounded-lg bg-slate-50 text-slate-500 hover:bg-blue-50 hover:text-blue-600 transition-colors border border-slate-200 disabled:opacity-50"
                              >
                                {resendingId === invite.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : resendSuccess === invite.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                                ) : (
                                  <Send className="h-3.5 w-3.5" />
                                )}
                              </button>

                              {/* Revoke */}
                              {invite.status === "active" && (
                                <button
                                  onClick={() => setRevokeConfirmId(invite.id)}
                                  title="Revoke access"
                                  className="p-2 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 border border-red-200 transition-colors"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── Generate Link Modal ── */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl">
            {/* Modal header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div>
                <h4 className="font-bold text-slate-900 text-lg">Generate Buyer Portal Link</h4>
                <p className="text-xs text-slate-500 mt-0.5">Invite expires in 30 days</p>
              </div>
              <button onClick={resetModal} className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="p-6 space-y-4">
              {/* Success state */}
              {generatedLink ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <Check className="h-5 w-5 text-emerald-500 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Invite sent to {generatedFor}</p>
                      <p className="text-xs text-slate-600 mt-0.5">Share this link if they don't receive the email.</p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">Portal URL</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        readOnly
                        value={generatedLink}
                        className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono truncate focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      />
                      <button
                        onClick={() => handleCopy(generatedLink, "modal")}
                        className="shrink-0 px-3 py-2.5 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 transition-colors"
                      >
                        {copiedId === "modal" ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={resetModal}
                    className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 text-sm font-semibold transition-colors shadow-sm"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <>
                  {modalError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      {modalError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                      Buyer Email <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="buyer@example.com"
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-sm"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                      Buyer Name <span className="text-slate-400 font-normal lowercase tracking-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="e.g. Umar Farooq"
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-sm"
                    />
                  </div>

                  {/* Info box */}
                  <div className="flex gap-3 p-3 bg-blue-50 border border-blue-100 rounded-xl">
                    <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-blue-800 leading-relaxed">
                      We'll send an email invite and automatically notify this buyer whenever production progress is updated.
                    </p>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => { setShowModal(false); setEmail(""); setBuyerName(""); setModalError(null); }}
                      className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200 text-sm font-semibold transition-colors shadow-sm"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleGenerate}
                      disabled={generating}
                      className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      {generating ? (
                        <><Loader2 className="h-4 w-4 animate-spin" /> Sending...</>
                      ) : (
                        <><Mail className="h-4 w-4" /> Generate &amp; Send Invite</>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
