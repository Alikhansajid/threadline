"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

export function PortalToggle({ role }: { role?: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  // Derive mode from current pathname first, fallback to state
  const isBuyerPath = pathname.startsWith("/buyer-portal") || pathname.startsWith("/dashboard/buyer-mode");
  const [mode, setMode] = useState<"factory" | "buyer">(isBuyerPath ? "buyer" : "factory");

  useEffect(() => {
    setMounted(true);
    if (isBuyerPath) {
      setMode("buyer");
      localStorage.setItem("portalMode", "buyer");
    } else {
      setMode("factory");
      localStorage.setItem("portalMode", "factory");
    }
  }, [isBuyerPath]);

  // Only OWNER can see this toggle (unless role is not provided, in which case it is rendered in buyer portal if user is factory owner)
  if (role && role !== "OWNER") {
    return null;
  }

  const handleSwitch = (newMode: "factory" | "buyer") => {
    if (newMode === mode) return;
    setMode(newMode);
    localStorage.setItem("portalMode", newMode);
    if (newMode === "buyer") {
      router.push("/buyer-portal");
    } else {
      router.push("/dashboard");
    }
  };

  if (!mounted) {
    return (
      <div className="inline-flex items-center bg-[#F1F6EA] p-1 rounded-xl border border-[#D4E4C1] text-xs opacity-50">
        <span className="px-3 py-1.5 font-bold">🏭 Factory</span>
        <span className="px-3 py-1.5 text-slate-500">🛍️ Buyer</span>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Switch portal view"
      className="inline-flex items-center gap-1 bg-[#F1F6EA] p-1 rounded-xl border border-[#D4E4C1] shadow-xs text-xs font-semibold transition-all"
    >
      <span className="text-[11px] font-bold text-slate-500 px-1.5 uppercase tracking-wider select-none hidden sm:inline">
        Mode:
      </span>
      <button
        type="button"
        role="radio"
        aria-checked={mode === "factory"}
        onClick={() => handleSwitch("factory")}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
          mode === "factory"
            ? "bg-[#8BC53D] text-white shadow-xs font-bold ring-1 ring-[#76a834]"
            : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
        }`}
        title="Factory Mode: Manage factory operations, orders, and production"
      >
        <span>🏭</span>
        <span>Factory</span>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={mode === "buyer"}
        onClick={() => handleSwitch("buyer")}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
          mode === "buyer"
            ? "bg-[#8BC53D] text-white shadow-xs font-bold ring-1 ring-[#76a834]"
            : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
        }`}
        title="Buyer Mode: Track orders placed with external factories"
      >
        <span>🛍️</span>
        <span>Buyer</span>
      </button>
    </div>
  );
}
