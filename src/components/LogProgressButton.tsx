"use client";

import { useState } from "react";
import { LogProgressModal } from "./LogProgressModal";
import { PlusCircle } from "lucide-react";

export function LogProgressButton() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-900 text-xs font-semibold hover:bg-emerald-50/50 hover:border-emerald-300 active:scale-95 transition-all shadow-xs"
      >
        <PlusCircle className="h-3.5 w-3.5 text-emerald-600" />
        <span>Log Progress</span>
      </button>

      <LogProgressModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}
