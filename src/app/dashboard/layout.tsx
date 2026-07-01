import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { UserButton, OrganizationSwitcher } from "@clerk/nextjs";
import Link from "next/link";
import { MapPin, AlertCircle } from "lucide-react";
import SidebarNav from "@/components/SidebarNav";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { SubscriptionProvider } from "@/components/SubscriptionContext";
import { SubscriptionGate } from "@/components/SubscriptionGate";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/onboarding");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!organization) redirect("/onboarding");

  // Subscription Gating
  const subAccess = await getSubscriptionAccess(organization.id);

  return (
    <div className="flex h-screen bg-[#081027] text-[#dbe1ff] overflow-hidden">
      {/* Sidebar - Stitch style */}
      <aside className="w-[var(--spacing-sidebar-width)] bg-[#171f36] flex flex-col justify-between p-6 shrink-0 shadow-[10px_0_20px_rgba(0,0,0,0.4)] z-10">
        <div className="space-y-8">
          {/* Logo */}
          <Link href="/dashboard" className="block px-4">
            <h1 className="text-xl font-bold text-[#dbe1ff]">Threadline</h1>
            <p className="text-[10px] text-[#d5c0d6] uppercase tracking-widest opacity-60 font-semibold">
              Enterprise SaaS
            </p>
          </Link>

          {/* Nav Links */}
          <SidebarNav />
        </div>

        {/* User Footer */}
        <div className="glass-panel p-4 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 overflow-hidden">
            <UserButton />
            <div className="text-xs min-w-0">
              <p className="font-bold text-[#dbe1ff] truncate">
                {organization.name}
              </p>
              <p className="text-[#d5c0d6] truncate">Factory Admin</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col overflow-y-auto bg-[#081027]">
        {/* Top Header */}
        <header className="h-16 px-8 flex items-center justify-between shrink-0 border-b border-[rgba(255,255,255,0.05)] bg-[#081027]">
          <div className="flex items-center space-x-4">
            <OrganizationSwitcher
              afterCreateOrganizationUrl="/onboarding"
              afterSelectOrganizationUrl="/dashboard"
              appearance={{
                elements: {
                  rootBox: "text-[#dbe1ff]",
                  organizationSwitcherTrigger:
                    "bg-[#171f36] text-[#dbe1ff] border border-transparent px-3 py-1.5 rounded-lg hover:bg-[#2c344c] transition-colors",
                },
              }}
            />
          </div>
          <div className="flex items-center space-x-2 text-sm text-[#d5c0d6]">
            <MapPin className="h-4 w-4 text-[#CC3CFE]" />
            <span>{organization.location}</span>
          </div>
        </header>

        {/* Subscription Banners */}
        {subAccess.isTrialing && subAccess.trialDaysLeft !== null && subAccess.trialDaysLeft > 0 && (
          subAccess.trialDaysLeft <= 5 ? (
            <div className="bg-[#FDB62A]/10 border-b border-[#FDB62A]/20 px-8 py-3 flex items-center justify-center gap-2 text-[#FDB62A] text-sm font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Free trial: {subAccess.trialDaysLeft} days remaining. Choose a plan to keep access.
              <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-[#FFC759]">Choose Plan</Link>
            </div>
          ) : (
            <div className="bg-white/5 border-b border-white/10 px-8 py-3 flex items-center justify-center gap-2 text-[#d5c0d6] text-sm font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Free trial: {subAccess.trialDaysLeft} days remaining. Choose a plan to keep access.
              <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-white">Choose Plan</Link>
            </div>
          )
        )}
        {subAccess.isPastDue && (
          <div className="bg-rose-500/10 border-b border-rose-500/20 px-8 py-3 flex items-center justify-center gap-2 text-rose-400 text-sm font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Your subscription payment is past due. 
            <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-rose-300">Update payment method</Link>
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
            <div className="p-8">
              {children}
            </div>
          </SubscriptionGate>
        </SubscriptionProvider>
      </main>
    </div>
  );
}

