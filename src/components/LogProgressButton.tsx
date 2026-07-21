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
        className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 text-sm font-semibold hover:bg-slate-50 active:scale-95 transition-all shadow-sm"
      >
        <PlusCircle className="h-4 w-4 text-blue-600" />
        <span>Log Progress</span>
      </button>

      <LogProgressModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}
