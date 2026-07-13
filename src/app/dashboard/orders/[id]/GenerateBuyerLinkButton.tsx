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
      <div className="bg-[#081027] border border-[#0A1330] rounded-xl p-4 space-y-3">
        <p className="text-sm font-medium text-white">Buyer Portal Link Generated!</p>
        <div className="flex items-center space-x-2">
          <input
            type="text"
            readOnly
            value={generatedUrl}
            className="flex-1 px-3 py-2 bg-[#0A1739] border border-[#0A1330] rounded-lg text-xs text-[#D9E0FA] font-mono truncate"
          />
          <button
            onClick={handleCopy}
            className="shrink-0 px-3 py-2 rounded-lg bg-[#CC3CFE]/20 text-[#CC3CFE] hover:bg-[#CC3CFE]/30 transition-colors"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
        <p className="text-xs text-[#7F89AC]">Share this link with the buyer. It expires in 30 days.</p>
        <button
          onClick={() => { setGeneratedUrl(null); setEmail(""); setShowForm(false); }}
          className="text-xs text-[#CC3CFE] hover:text-white transition-colors"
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
        className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg border border-[#0A1330] text-[#D9E0FA] text-sm font-medium hover:bg-[#0A1330] transition-colors"
      >
        <Link2 className="h-4 w-4" />
        <span>Generate Buyer Link</span>
      </button>
    );
  }

  return (
    <div className="bg-[#081027] border border-[#0A1330] rounded-xl p-4 space-y-3">
      <p className="text-sm font-medium text-white">Generate Buyer Portal Link</p>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="buyer@example.com"
        className="w-full px-3 py-2 bg-[#0A1739] border border-[#0A1330] rounded-lg text-sm text-[#D9E0FA] placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
      />
      {error && <p className="text-xs text-rose-400">{error}</p>}
      <div className="flex items-center space-x-2">
        <button
          onClick={handleGenerate}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white text-sm font-medium hover:opacity-95 disabled:opacity-50 transition-all"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Generate Link"}
        </button>
        <button
          onClick={() => setShowForm(false)}
          className="px-4 py-2 rounded-lg text-[#7F89AC] text-sm hover:text-white transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
