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
        className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-[#dbe1ff] text-sm font-semibold hover:bg-white/10 active:scale-95 transition-all"
      >
        <PlusCircle className="h-4 w-4 text-[#CC3CFE]" />
        <span>Log Progress</span>
      </button>

      <LogProgressModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}
