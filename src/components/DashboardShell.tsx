"use client";

import ThreadlineImage from "next/image";
import React from "react";
import Wordmark from "./Wordmark";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, AlertCircle, LogOut, ShoppingBag } from "lucide-react";
import SidebarNav from "@/components/SidebarNav";
import { MobileSidebar } from "@/components/MobileSidebar";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";
import { PortalToggle } from "@/components/PortalToggle";
import { SubscriptionProvider } from "@/components/SubscriptionContext";
import { SubscriptionGate } from "@/components/SubscriptionGate";
import { AccessResult } from "@/lib/subscription-gate";

interface DashboardShellProps {
  role: string;
  displayName: string;
  initials: string;
  userImage?: string | null;
  organizationName: string;
  organizationLocation?: string | null;
  subAccess: AccessResult;
  initialNewInquiryCount?: number;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}

function UserAvatar({
  src,
  initials,
  alt = "User Avatar",
  className = "w-8 h-8",
}: {
  src?: string | null;
  initials: string;
  alt?: string;
  className?: string;
}) {
  const [failedSource, setFailedSource] = React.useState<string>();

  if (!src || src === failedSource) {
    return (
      <div
        className={`${className} rounded-full bg-[#8BC53D] text-[#011207] text-xs font-bold flex items-center justify-center shrink-0 select-none shadow-xs`}
      >
        {initials}
      </div>
    );
  }

  return (
    <ThreadlineImage loading="lazy" unoptimized width={96} height={96} src={src}
      alt={alt}
      onError={() => setFailedSource(src)}
      className={`${className} rounded-full object-cover border border-slate-200 shrink-0 shadow-xs`}
    />
  );
}

export function DashboardShell({
  role,
  displayName,
  initials,
  userImage,
  organizationName,
  organizationLocation,
  subAccess,
  initialNewInquiryCount,
  signOutAction,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const isBuyerMode = pathname.startsWith("/dashboard/buyer-mode");

  // ───────────────────────────────────────────────────────────────────────────
  // BUYER MODE LAYOUT: No factory sidebar, clean buyer-centric header
  // ───────────────────────────────────────────────────────────────────────────
  if (isBuyerMode) {
    return (
      <div className="min-h-screen bg-[#F8FBF4] text-[#011207] flex flex-col font-sans">
        {/* Buyer Mode Top Header */}
        <header className="h-16 px-4 md:px-8 flex items-center justify-between shrink-0 border-b border-[#D4E4C1] bg-white sticky top-0 z-30 shadow-xs">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <ThreadlineImage unoptimized width={96} height={96} src="/threadline.webp" alt="Threadline" className="w-7 h-7 rounded-md object-contain" />
              <span className="text-base font-extrabold tracking-tight text-[#011207]">Threadline</span>
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E2F0CC] text-[#547F24] border border-[#D4E4C1]">
              <ShoppingBag className="w-3 h-3 text-[#547F24]" />
              Buyer Mode
            </span>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-4">
            <PortalToggle role={role} />

            {/* Owner badge & info */}
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#5A7A4A] border-l border-[#D4E4C1] pl-4">
              <span>{role.replace(/_/g, " ")}</span>
            </div>

            {/* User Profile avatar */}
            <div className="flex items-center gap-2.5 pl-2">
              <UserAvatar src={userImage} initials={initials} alt={displayName} />
              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-semibold text-[#011207] leading-tight truncate max-w-[120px]">
                  {displayName}
                </span>
                {organizationLocation && (
                  <span className="text-[10px] text-[#5A7A4A] flex items-center gap-0.5">
                    <MapPin className="w-2.5 h-2.5" />
                    {organizationLocation}
                  </span>
                )}
              </div>
            </div>

            {/* Sign out */}
            <form action={signOutAction}>
              <button
                type="submit"
                className="p-1.5 text-[#5A7A4A] hover:text-[#011207] rounded-md hover:bg-[#E2F0CC] transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </form>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto px-4 md:px-8 py-8 w-full max-w-7xl mx-auto">
          {children}
        </main>
      </div>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // FACTORY MODE LAYOUT: Full factory dashboard with sidebar & tools
  // ───────────────────────────────────────────────────────────────────────────
  return (
    <div className="tl-shell flex h-dvh bg-[#F8FBF4] text-[#011207] overflow-hidden flex-col md:flex-row font-sans">
      {/* Mobile Sidebar & Header */}
      <MobileSidebar role={role} initialNewInquiryCount={initialNewInquiryCount} />

      {/* Desktop Sidebar */}
      <aside className="w-[244px] bg-[#112720] border-r border-[#0A3D1A] text-[#E2F0CC] hidden md:flex flex-col justify-between p-5 shrink-0 z-20 h-full">
        <div className="flex-1 flex flex-col min-h-0 space-y-6">
          <Wordmark href="/dashboard"/>


          <div className="flex-1 overflow-y-auto min-h-0 pr-1 custom-scrollbar">
            <SidebarNav role={role} initialNewInquiryCount={initialNewInquiryCount} />
          </div>
        </div>

        {/* User Footer */}
        <div className="pt-4 border-t border-[#0A3D1A] flex items-center justify-between gap-3 mt-4 shrink-0">
          <div className="flex items-center space-x-2.5 overflow-hidden">
            <UserAvatar src={userImage} initials={initials} alt={displayName} className="w-8 h-8" />
            <div className="text-xs min-w-0">
              <p className="font-semibold text-[#E2F0CC] truncate">{displayName}</p>
              <p className="text-xs font-mono text-[#a7c595] truncate">{role.replaceAll("_"," ")}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="min-w-0 flex-1 flex flex-col overflow-y-auto bg-[#F8FBF4]">
        {/* Top Header */}
        <header className="tl-toolbar min-h-14 py-2 px-4 md:px-8 flex flex-wrap gap-2 items-center justify-between shrink-0 border-b border-[#D4E4C1] bg-white">
          <div className="flex items-center space-x-3">
            <WorkspaceSwitcher currentName={organizationName} />
          </div>

          <div className="flex items-center space-x-4">
            {organizationLocation && (
              <div className="hidden xl:flex items-center space-x-2 text-xs text-[#3D5A2B] min-w-0 max-w-[160px]">
                <MapPin className="h-3.5 w-3.5 text-[#8BC53D] shrink-0" />
                <span className="truncate">{organizationLocation}</span>
              </div>
            )}

            {/* Portal Toggle: Only visible to OWNER */}
            {role === "OWNER" && <PortalToggle role={role} />}

            <form className="hidden md:block" action={signOutAction}>
              <button
                type="submit"
                title="Log out and return to sign in"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#3D5A2B] hover:text-red-600 bg-[#F8FBF4] hover:bg-red-50 border border-[#D4E4C1] hover:border-red-200 transition-colors shadow-xs cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Out</span>
              </button>
            </form>
          </div>
        </header>

        {/* Subscription Banners */}
        {subAccess.isTrialing && subAccess.trialDaysLeft != null && subAccess.trialDaysLeft > 0 && (
          subAccess.trialDaysLeft <= 5 ? (
            <div className="bg-amber-500/10 border-b border-amber-500/20 px-8 py-2.5 flex items-center justify-center gap-2 text-amber-700 text-xs font-mono">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              TRIAL CADENCE: {subAccess.trialDaysLeft} DAYS REMAINING.
              <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-amber-900">UPGRADE PLAN</Link>
            </div>
          ) : (
            <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-8 py-2.5 flex items-center justify-center gap-2 text-emerald-700 text-xs font-mono">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              FREE TRIAL: {subAccess.trialDaysLeft} DAYS REMAINING.
              <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-emerald-900">UPGRADE TO PRO</Link>
            </div>
          )
        )}
        {subAccess.isPastDue && (
          <div className="bg-red-500/10 border-b border-red-500/20 px-8 py-2.5 flex items-center justify-center gap-2 text-red-700 text-xs font-mono">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            PAYMENT OVERDUE.
            <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-red-900">UPDATE PAYMENT METHOD</Link>
          </div>
        )}

        {/* Page Content */}
        <SubscriptionProvider value={{
          plan: subAccess.plan,
          status: subAccess.status,
          trialDaysLeft: subAccess.trialDaysLeft,
          isPastDue: subAccess.isPastDue,
          isTrialing: subAccess.isTrialing,
        }}>
          <SubscriptionGate canAccess={subAccess.canAccess} reason={subAccess.reason}>
            <div className="tl-content">
              {pathname.split("/").length>3 && !pathname.startsWith("/dashboard/orders/") && (
                <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                  <Link href="/dashboard" className="font-semibold text-emerald-800 hover:underline">My work</Link>
                  <span aria-hidden>/</span>
                  <Link href={"/dashboard/"+pathname.split("/")[2]} className="capitalize hover:underline">{pathname.split("/")[2].replaceAll("-"," ")}</Link>
                </nav>
              )}
              {children}
            </div>
          </SubscriptionGate>
        </SubscriptionProvider>
      </main>
    </div>
  );
}
