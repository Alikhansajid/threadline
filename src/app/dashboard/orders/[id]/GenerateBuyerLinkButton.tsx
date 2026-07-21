"use client";

import { useState } from "react";
import { generateBuyerInvite } from "@/app/actions/buyer";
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

    const result = await generateBuyerInvite(orderId, email);

    if (result?.error) {
      setError(result.error);
    } else if (result?.magicLink) {
      setGeneratedUrl(result.magicLink);
    }
    setLoading(false);
  };

  const handleCopy = async () => {
    if (generatedUrl) {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (generatedUrl) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm">
        <p className="text-sm font-medium text-slate-900">Buyer Portal Link Generated!</p>
        <div className="flex items-center space-x-2">
          <input
            type="text"
            readOnly
            value={generatedUrl}
            className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 font-mono truncate"
          />
          <button
            onClick={handleCopy}
            className="shrink-0 px-3 py-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
        <p className="text-xs text-slate-500">Share this link with the buyer. It expires in 30 days.</p>
        <button
          onClick={() => { setGeneratedUrl(null); setEmail(""); setShowForm(false); }}
          className="text-xs text-blue-600 hover:text-blue-800 transition-colors"
        >
          Generate another link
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
          className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-all"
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
