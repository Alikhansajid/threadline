"use client";

import { useState, useEffect } from "react";
import { Menu, X, LogOut } from "lucide-react";
import Wordmark from "./Wordmark";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import SidebarNav from "@/components/SidebarNav";

export function MobileSidebar(props: React.ComponentProps<typeof SidebarContents>) {
  return <SidebarContents key={usePathname()} {...props} />;
}

function SidebarContents({
  role,
  initialNewInquiryCount,
}: {
  role: string;
  initialNewInquiryCount?: number;
}) {
  const [isOpen, setIsOpen] = useState(false);


  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  return (
    <div className="md:hidden flex shrink-0 items-center justify-between px-4 h-16 border-b border-[#D4E4C1] bg-white">
      <div className="flex items-center gap-3">
        <button
          onClick={() => setIsOpen(true)}
          className="p-2 -ml-2 text-[#3D5A2B] hover:text-[#011207] rounded-lg hover:bg-[#E2F0CC] transition-colors"
          aria-label="Open Menu"
        >
          <Menu className="h-6 w-6" />
        </button>
        <Wordmark href="/dashboard"/>
      </div>

      <button
        onClick={() => signOut({ callbackUrl: "/sign-in" })}
        className="p-2 text-[#3D5A2B] hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
        title="Sign Out"
      >
        <LogOut className="h-5 w-5" />
      </button>

      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-[#011207]/50 backdrop-blur-sm z-40 transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Slide-out Drawer */}
      <div
        onClick={event=>{if(event.target instanceof Element && event.target.closest("a"))setIsOpen(false)}}
        inert={!isOpen}
        onKeyDown={e => { if(e.key==="Escape") setIsOpen(false); }}
        className={`fixed inset-y-0 left-0 w-72 bg-[#F8FBF4] border-r border-[#D4E4C1] z-50 transform transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 flex items-center justify-between px-6 border-b border-[#D4E4C1] bg-white">
          <Wordmark href="/dashboard"/>
          <button
            aria-label="Close menu" onClick={() => setIsOpen(false)}
            className="p-2 -mr-2 text-[#5A7A4A] hover:text-[#011207] rounded-lg hover:bg-[#E2F0CC] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="bg-[#112720] p-4 overflow-y-auto h-[calc(100dvh-4rem)]">
          <SidebarNav role={role} initialNewInquiryCount={initialNewInquiryCount} />
        </div>
      </div>
    </div>
  );
}
