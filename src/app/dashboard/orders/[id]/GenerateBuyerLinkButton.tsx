"use client";

import { useState } from "react";
import { inviteBuyerToOrder } from "@/app/actions/buyer";
import { Link2, Copy, Check, Loader2 } from "lucide-react";

export function GenerateBuyerLinkButton({ orderId }: { orderId: string }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const handleGenerate = async () => {
    if (!email.trim()) {
      setError("Please enter a valid buyer email.");
      return;
    }
    setLoading(true);
    setError(null);

    const result = await inviteBuyerToOrder({ orderId, email });

    if (result?.error) {
      setError(result.error);
    } else if (result?.success) {
      setGeneratedUrl(
        result.alreadyRegistered
          ? `Access granted! An email has been sent to ${email} to view this order in their Buyer Portal.`
          : `Invitation sent! An email has been sent to ${email} with instructions to sign up and view this order.`
      );
    }
    setLoading(false);
  };

  if (generatedUrl) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm">
        <p className="text-sm font-medium text-slate-900">Buyer Invitation Sent</p>
        <p className="text-xs text-slate-600 leading-relaxed">{generatedUrl}</p>
        <button
          onClick={() => { setGeneratedUrl(null); setEmail(""); setShowForm(false); }}
          className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
        >
          Invite another buyer
        </button>
      </div>
    );
  }

  if (!showForm) {
    return (
      <button
        onClick={() => setShowForm(true)}
        className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
      >
        <Link2 className="h-4 w-4" />
        <span>Generate Buyer Link</span>
      </button>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm">
      <p className="text-sm font-medium text-slate-900">Generate Buyer Portal Link</p>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="buyer@example.com"
        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
      />
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex items-center space-x-2">
        <button
          onClick={handleGenerate}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-sm"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Generate Link"}
        </button>
        <button
          onClick={() => setShowForm(false)}
          className="px-4 py-2 rounded-lg text-slate-500 text-sm hover:text-slate-900 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
