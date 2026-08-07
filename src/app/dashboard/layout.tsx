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

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");

  // No active Clerk org → invited user who hasn't accepted yet
  if (!orgId) {
    redirect("/invite-accept");
  }

  // Find local organization
  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });

  if (!organization) {
    // Clerk has orgId but no local record → owner abandoned onboarding OR
    // invited user whose owner hasn't finished onboarding
    redirect("/invite-accept");
  }

  // Check local OrgMembership — sync immediately if missing (webhook delay)
  let membership = await prisma.orgMembership.findUnique({
    where: {
      clerkUserId_organizationId: {
        clerkUserId: userId,
        organizationId: organization.id,
      },
    },
  });

  if (!membership || membership.deletedAt) {
    // Membership missing locally — sync from Clerk right now instead of looping
    const clerk = await clerkClient();
    const clerkMemberships = await clerk.users.getOrganizationMembershipList({ userId });
    const clerkMembership = clerkMemberships.data.find((m) => m.organization.id === orgId);

    if (!clerkMembership) {
      // Clerk doesn't have this user in this org either — send to invite-accept to sort out
      redirect("/invite-accept");
    }

    const localRole =
      clerkMembership.role === "org:admin" ? "OWNER" : "PRODUCTION_MANAGER";

    // Upsert local User first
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
  const subAccess = await getSubscriptionAccess(organization.id);

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden flex-col md:flex-row">
      {/* Mobile Sidebar & Header */}
      <MobileSidebar />

      {/* Desktop Sidebar */}
      <aside className="w-[var(--spacing-sidebar-width)] bg-slate-50 border-r border-slate-200 hidden md:flex flex-col justify-between p-6 shrink-0 z-10">
        <div className="space-y-8">
          {/* Logo */}
          <Link href="/dashboard" className="block px-4">
            <h1 className="text-xl font-bold text-blue-800">Threadline</h1>
          </Link>

          {/* Nav Links */}
          <SidebarNav />
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-3 mt-4">
          <div className="flex items-center space-x-3 overflow-hidden">
            <UserButton />
            <div className="text-xs min-w-0">
              <p className="font-bold text-slate-900 truncate">
                {organization.name}
              </p>
              <p className="text-slate-500 truncate">Factory Admin</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col overflow-y-auto bg-white">
        {/* Top Header */}
        <header className="h-16 px-4 md:px-8 flex items-center justify-between shrink-0 border-b border-slate-200 bg-white">
          <div className="flex items-center space-x-3">
            <SignOutButton redirectUrl="/">
              <button
                type="button"
                title="Log out and return to landing page"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-600 bg-slate-50 hover:bg-red-50 border border-slate-200 hover:border-red-200 transition-colors shadow-sm"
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
                  rootBox: "text-slate-900",
                  organizationSwitcherTrigger:
                    "text-slate-900 border border-transparent px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors",
                },
              }}
            />
          </div>
          <div className="flex items-center space-x-2 text-sm text-slate-500">
            <MapPin className="h-4 w-4 text-blue-500" />
            <span>{organization.location}</span>
          </div>
        </header>

        {/* Subscription Banners */}
        {subAccess.isTrialing && subAccess.trialDaysLeft !== null && subAccess.trialDaysLeft > 0 && (
          subAccess.trialDaysLeft <= 5 ? (
            <div className="bg-amber-50 border-b border-amber-200 px-8 py-3 flex items-center justify-center gap-2 text-amber-600 text-sm font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Free trial: {subAccess.trialDaysLeft} days remaining. Choose a plan to keep access.
              <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-amber-800">Choose Plan</Link>
            </div>
          ) : (
            <div className="bg-blue-50 border-b border-blue-100 px-8 py-3 flex items-center justify-center gap-2 text-blue-600 text-sm font-medium">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Free trial: {subAccess.trialDaysLeft} days remaining. Choose a plan to keep access.
              <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-blue-800">Choose Plan</Link>
            </div>
          )
        )}
        {subAccess.isPastDue && (
          <div className="bg-red-50 border-b border-red-200 px-8 py-3 flex items-center justify-center gap-2 text-red-600 text-sm font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Your subscription payment is past due. 
            <Link href="/dashboard/billing" className="underline font-bold ml-1 hover:text-red-800">Update payment method</Link>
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
    </div>
  );
}

