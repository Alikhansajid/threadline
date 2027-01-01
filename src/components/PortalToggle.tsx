"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export function PortalToggle({ role }: { role?: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const mode = pathname.startsWith("/buyer-portal") || pathname.startsWith("/dashboard/buyer-mode") ? "buyer" : "factory";
  useEffect(() => { localStorage.setItem("portalMode", mode); }, [mode]);

  // Only OWNER can see this toggle (unless role is not provided, in which case it is rendered in buyer portal if user is factory owner)
  if (role && role !== "OWNER") {
    return null;
  }

  const handleSwitch = (newMode: "factory" | "buyer") => {
    if (newMode === mode) return;
    localStorage.setItem("portalMode", newMode);
    if (newMode === "buyer") {
      router.push("/buyer-portal");
    } else {
      router.push("/dashboard");
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Switch portal view"
      className="inline-flex items-center gap-1 bg-[#eef1e9] p-1 rounded-full border border-[#D4E4C1] shadow-xs text-xs font-semibold transition-all"
    >

      <button
        type="button"
        role="radio"
        aria-checked={mode === "factory"}
        onClick={() => handleSwitch("factory")}
        className={`flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-full transition-all cursor-pointer ${
          mode === "factory"
            ? "bg-[#112720] text-white font-semibold"
            : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
        }`}
        title="Factory Mode: Manage factory operations, orders, and production"
      >
        <span>Factory</span>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={mode === "buyer"}
        onClick={() => handleSwitch("buyer")}
        className={`flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-full transition-all cursor-pointer ${
          mode === "buyer"
            ? "bg-[#112720] text-white font-semibold"
            : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
        }`}
        title="Buyer Mode: Track orders placed with external factories"
      >
        <span>Buyer</span>
      </button>
    </div>
  );
}
