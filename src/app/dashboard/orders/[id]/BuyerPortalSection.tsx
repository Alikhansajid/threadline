"use client";

import { useState } from "react";
import { generateBuyerInvite, resendBuyerInvite, revokeBuyerInvite } from "@/app/actions/buyer";
import { Link2, Copy, Check, Loader2, Send, Trash2, Mail } from "lucide-react";

export function BuyerPortalSection({ orderId, invites }: { orderId: string, invites: any[] }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  const handleCopyLink = async (link: string, id: string = "main") => {
    await navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleGenerate = async () => {
    if (!email.trim()) {
      setError("Please enter a valid buyer email.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    const result = await generateBuyerInvite(orderId, email);

    if (result?.error) {
      setError(result.error);
    } else {
      setSuccessMsg("Invite successfully processed.");
      setGeneratedLink(result?.magicLink || null);
      setEmail("");
      setShowForm(false);
    }
    setLoading(false);
  };

  const handleResend = async (id: string) => {
    setActionLoading(`resend-${id}`);
    setError(null);
    setSuccessMsg(null);
    setGeneratedLink(null);
    const result = await resendBuyerInvite(id);
    if (result?.error) setError(result.error);
    else {
      setSuccessMsg("Invite refreshed successfully.");
      setGeneratedLink(result?.magicLink || null);
    }
    setActionLoading(null);
  };

  const handleRevoke = async (id: string) => {
    setActionLoading(`revoke-${id}`);
    setError(null);
    setSuccessMsg(null);
    setGeneratedLink(null);
    const result = await revokeBuyerInvite(id);
    if (result?.error) setError(result.error);
    else setSuccessMsg("Invite revoked.");
    setActionLoading(null);
  };

  return (
    <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-xl font-bold text-[#dbe1ff] flex items-center gap-2">
            <Link2 className="h-5 w-5 text-[#CC3CFE]" />
            Buyer Portal Access
          </h3>
          <p className="text-sm text-[#d5c0d6] mt-1">Share live production progress with your buyer.</p>
        </div>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="px-4 py-2 rounded-lg bg-[#CC3CFE]/10 text-[#CC3CFE] hover:bg-[#CC3CFE]/20 transition-colors text-sm font-semibold flex items-center gap-2"
          >
            <Mail className="h-4 w-4" /> Invite Buyer
          </button>
        )}
      </div>

      {error && <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg text-sm">{error}</div>}
      
      {successMsg && (
        <div className="p-4 bg-[#0A1739] border border-[#0A1330] rounded-xl space-y-3">
          <p className="text-sm font-medium text-white">{successMsg}</p>
          {generatedLink && (
            <>
              <p className="text-xs text-[#7F89AC]">If the email is delayed or you are testing, you can copy the link below manually:</p>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={generatedLink}
                  className="flex-1 px-3 py-2 bg-[#081027] border border-[#0A1330] rounded-lg text-xs text-[#D9E0FA] font-mono truncate"
                />
                <button
                  onClick={() => handleCopyLink(generatedLink, "generated")}
                  className="shrink-0 px-3 py-2 rounded-lg bg-[#CC3CFE]/20 text-[#CC3CFE] hover:bg-[#CC3CFE]/30 transition-colors"
                >
                  {copiedId === "generated" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {showForm && (
        <div className="bg-[#0A1330] p-4 rounded-xl border border-white/5 space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="buyer@example.com"
            className="w-full px-3 py-2 bg-[#171f36] border border-white/5 rounded-lg text-sm text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
          />
          <div className="flex items-center space-x-2">
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white text-sm font-medium hover:opacity-95 disabled:opacity-50 flex items-center gap-2"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send Invite"}
            </button>
            <button
              onClick={() => { setShowForm(false); setEmail(""); setError(null); setSuccessMsg(null); }}
              className="px-4 py-2 rounded-lg text-[#7F89AC] text-sm hover:text-white transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {invites.length > 0 && (
        <div className="space-y-2 mt-4">
          <h4 className="text-xs font-semibold text-[#7F89AC] uppercase tracking-wider">Active Invites</h4>
          {invites.map((invite) => (
            <div key={invite.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-[#0A1330] rounded-xl border border-white/5 gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#dbe1ff] truncate">{invite.email}</p>
                <p className="text-[10px] text-[#7F89AC]">Expires: {new Date(invite.expiresAt).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleResend(invite.id)}
                  disabled={actionLoading !== null}
                  title="Resend Email"
                  className="p-2 rounded-lg bg-white/5 text-[#d5c0d6] hover:bg-white/10 transition-colors disabled:opacity-50"
                >
                  {actionLoading === `resend-${invite.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => handleRevoke(invite.id)}
                  disabled={actionLoading !== null}
                  title="Revoke Access"
                  className="p-2 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition-colors disabled:opacity-50"
                >
                  {actionLoading === `revoke-${invite.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
