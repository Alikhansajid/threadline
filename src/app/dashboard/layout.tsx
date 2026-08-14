import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { clerkClient } from "@clerk/nextjs/server";
import { UserButton, OrganizationSwitcher, SignOutButton } from "@clerk/nextjs";
import Link from "next/link";
import { MapPin, AlertCircle, LogOut } from "lucide-react";
import SidebarNav from "@/components/SidebarNav";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { SubscriptionProvider } from "@/components/SubscriptionContext";
import { SubscriptionGate } from "@/components/SubscriptionGate";
import { MobileSidebar } from "@/components/MobileSidebar";
import dynamic from "next/dynamic";

const AIAssistant = dynamic(() => import("@/components/AIAssistant"));

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");

  // Check if user is a buyer (by BuyerProfile or OrgMembership role)
  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { clerkUserId: userId },
  });
  if (buyerProfile) {
    redirect("/buyer-portal");
  }

  if (orgId) {
    const buyerMembership = await prisma.orgMembership.findFirst({
      where: {
        clerkUserId: userId,
        organization: { clerkOrgId: orgId },
        role: "BUYER",
        deletedAt: null,
      },
    });
    if (buyerMembership) {
      redirect("/buyer-portal");
    }
  }

  // No active Clerk org → invited user who hasn't accepted yet
  if (!orgId) {
    redirect("/invite-accept");
  }

  // Find local organization, subscription status, and membership in a single query
  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    include: {
      subscription: true,
      memberships: {
        where: {
          clerkUserId: userId,
          deletedAt: null,
        },
        take: 1,
      },
    },
  });

  if (!organization) {
    redirect("/invite-accept");
  }

  let membership = organization.memberships[0] || null;

  if (!membership || membership.deletedAt) {
    const clerk = await clerkClient();
    const clerkMemberships = await clerk.users.getOrganizationMembershipList({ userId });
    const clerkMembership = clerkMemberships.data.find((m) => m.organization.id === orgId);

    if (!clerkMembership) {
      redirect("/invite-accept");
    }

    const localRole =
      clerkMembership.role === "org:admin" ? "OWNER" : "PRODUCTION_DEPARTMENT";

    const clerkUser = await clerk.users.getUser(userId);
    await prisma.user.upsert({
      where: { clerkUserId: userId },
      create: {
        clerkUserId: userId,
        email: clerkUser.emailAddresses[0]?.emailAddress ?? "",
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
        imageUrl: clerkUser.imageUrl,
      },
      update: {
        email: clerkUser.emailAddresses[0]?.emailAddress ?? "",
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
        imageUrl: clerkUser.imageUrl,
        deletedAt: null,
      },
    });

    const localUser = await prisma.user.findUnique({ where: { clerkUserId: userId } });

    membership = await prisma.orgMembership.upsert({
      where: {
        clerkUserId_organizationId: {
          clerkUserId: userId,
          organizationId: organization.id,
        },
      },
      create: {
        clerkUserId: userId,
        userId: localUser?.id,
        organizationId: organization.id,
        role: localRole,
      },
      update: {
        userId: localUser?.id,
        role: localRole,
        deletedAt: null,
      },
    });
  }

  // Subscription Gating
  const subAccess = await getSubscriptionAccess(organization.id, organization.subscription);

  return (
    <div className="flex h-screen bg-[#FAFAFA] text-zinc-900 overflow-hidden flex-col md:flex-row font-sans">
      {/* Mobile Sidebar & Header */}
      <MobileSidebar role={membership.role} />

      {/* Desktop Sidebar — Modern Industrial Precision Dark Theme */}
      <aside className="w-[240px] bg-zinc-950 border-r border-zinc-800 text-zinc-100 hidden md:flex flex-col justify-between p-5 shrink-0 z-20 h-screen max-h-screen shadow-xl">
        <div className="flex-1 flex flex-col min-h-0 space-y-6">
          {/* Logo with needle & thread icon */}
          <Link href="/dashboard" className="flex items-center gap-2.5 px-2 shrink-0">
            <img src="/favicon.jpeg" alt="Threadline" className="w-6 h-6 rounded-md object-contain" />
            <span className="text-base font-bold tracking-tight text-white">Threadline</span>
          </Link>

          {/* System status badge */}
          <div className="px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-emerald-400 font-semibold uppercase">Live Telemetry</span>
            </div>
            <span className="text-zinc-500">12ms</span>
          </div>

          {/* Nav Links */}
          <div className="flex-1 overflow-y-auto min-h-0 pr-1 custom-scrollbar">
            <SidebarNav role={membership.role} />
          </div>
        </div>

        {/* User Footer */}
        <div className="pt-4 border-t border-zinc-800 flex items-center justify-between gap-3 mt-4 shrink-0">
          <div className="flex items-center space-x-2.5 overflow-hidden">
            <UserButton />
            <div className="text-xs min-w-0">
              <p className="font-semibold text-zinc-200 truncate">
                {organization.name}
              </p>
              <p className="text-[10px] font-mono text-zinc-500 truncate">{membership.role}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col overflow-y-auto bg-[#FAFAFA]">
        {/* Top Header */}
        <header className="h-14 px-4 md:px-8 flex items-center justify-between shrink-0 border-b border-zinc-200 bg-white">
          <div className="flex items-center space-x-3">
            <SignOutButton redirectUrl="/">
              <button
                type="button"
                title="Log out and return to landing page"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-red-600 bg-zinc-50 hover:bg-red-50 border border-zinc-200 hover:border-red-200 transition-colors shadow-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Out</span>
              </button>
            </SignOutButton>
            <OrganizationSwitcher
              afterCreateOrganizationUrl="/onboarding"
              afterSelectOrganizationUrl="/dashboard"
              appearance={{
                elements: {
                  rootBox: "text-zinc-900 font-medium text-xs",
                  organizationSwitcherTrigger:
                    "text-zinc-900 border border-zinc-200 px-3 py-1 rounded-lg bg-zinc-50 hover:bg-zinc-100 transition-colors text-xs font-medium",
                },
              }}
            />
          </div>
          <div className="flex items-center space-x-2 text-xs font-mono text-zinc-500 min-w-0 max-w-[140px] sm:max-w-none">
            <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">{organization.location}</span>
          </div>
        </header>

        {/* Subscription Banners */}
        {subAccess.isTrialing && subAccess.trialDaysLeft !== null && subAccess.trialDaysLeft > 0 && (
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
              <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-emerald-900">SELECT PLAN</Link>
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
            <div className="p-4 md:p-8">
              {children}
            </div>
          </SubscriptionGate>
        </SubscriptionProvider>
      </main>

      {/* Floating AI chat assistant */}
      <AIAssistant />
    </div>
  );
}
