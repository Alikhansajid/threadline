import { auth, signOut } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { MapPin, AlertCircle, LogOut, Building2 } from "lucide-react";
import SidebarNav from "@/components/SidebarNav";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { SubscriptionProvider } from "@/components/SubscriptionContext";
import { SubscriptionGate } from "@/components/SubscriptionGate";
import { MobileSidebar } from "@/components/MobileSidebar";
import { WorkspaceSwitcher } from "@/components/WorkspaceSwitcher";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  const userId = session.user.id;

  const [dbUser, buyerProfile, buyerMembership] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true, imageUrl: true, email: true },
    }),
    prisma.buyerProfile.findUnique({
      where: { userId },
    }),
    session.user.organizationId
      ? prisma.orgMembership.findFirst({
          where: {
            userId,
            organizationId: session.user.organizationId,
            role: "BUYER",
            deletedAt: null,
          },
        })
      : Promise.resolve(null),
  ]);

  if (buyerProfile || buyerMembership) {
    redirect("/buyer-portal");
  }

  if (!session.user.organizationId) {
    redirect("/invite-check");
  }

  const userEmail = session.user.email?.toLowerCase();
  if (userEmail) {
    const pendingInvite = await prisma.teamInvite.findFirst({
      where: {
        invitedEmail: userEmail,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
    });

    if (pendingInvite) {
      redirect("/invite-check");
    }
  }

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
    include: {
      memberships: {
        where: {
          userId,
          deletedAt: null,
        },
        take: 1,
      },
    },
  });

  if (!organization || !organization.memberships[0]) {
    redirect("/invite-check");
  }

  const membership = organization.memberships[0];

  const subAccess = await getSubscriptionAccess(organization.id);

  const firstName = dbUser?.firstName || session.user.firstName || "";
  const lastName = dbUser?.lastName || session.user.lastName || "";
  const userImage = dbUser?.imageUrl || session.user.image;
  const displayName = `${firstName} ${lastName}`.trim() || session.user.name || dbUser?.email || "User Profile";
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || displayName.charAt(0).toUpperCase() || "U";

  return (
    <div className="flex h-screen bg-[#F8FBF4] text-[#011207] overflow-hidden flex-col md:flex-row font-sans">
      {/* Mobile Sidebar & Header */}
      <MobileSidebar role={membership.role} />

      {/* Desktop Sidebar */}
      <aside className="w-[240px] bg-[#011207] border-r border-[#0A3D1A] text-[#E2F0CC] hidden md:flex flex-col justify-between p-5 shrink-0 z-20 h-screen max-h-screen shadow-xl">
        <div className="flex-1 flex flex-col min-h-0 space-y-6">
          <Link href="/dashboard" className="flex items-center gap-2.5 px-2 shrink-0">
            <img src="/favicon.jpeg" alt="Threadline" className="w-6 h-6 rounded-md object-contain" />
            <span className="text-base font-bold tracking-tight text-white">Threadline</span>
          </Link>

          <div className="px-2 py-1 rounded-md bg-[#012F13]/50 border border-[#0A3D1A]/50 flex items-center justify-between text-xs font-mono text-[#8BB87A]">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500/80 shrink-0" />
              <span className="text-[#8BB87A] text-xs font-medium">System Telemetry</span>
            </div>
            <span className="text-[#5A7A4A] text-xs">12ms</span>
          </div>

          <div className="flex-1 overflow-y-auto min-h-0 pr-1 custom-scrollbar">
            <SidebarNav role={membership.role} />
          </div>
        </div>

        {/* User Footer */}
        <div className="pt-4 border-t border-[#0A3D1A] flex items-center justify-between gap-3 mt-4 shrink-0">
          <div className="flex items-center space-x-2.5 overflow-hidden">
            {userImage ? (
              <img src={userImage} alt="Avatar" className="w-8 h-8 rounded-full object-cover shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#8BC53D] text-[#011207] text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="text-xs min-w-0">
              <p className="font-semibold text-[#E2F0CC] truncate">
                {displayName}
              </p>
              <p className="text-xs font-mono text-[#5A7A4A] truncate">{membership.role}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 flex flex-col overflow-y-auto bg-[#F8FBF4]">
        {/* Top Header */}
        <header className="h-14 px-4 md:px-8 flex items-center justify-between shrink-0 border-b border-[#D4E4C1] bg-white">
          <div className="flex items-center space-x-3">
            <WorkspaceSwitcher />
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 text-xs font-mono text-[#3D5A2B] min-w-0 max-w-[140px] sm:max-w-none">
              <MapPin className="h-3.5 w-3.5 text-[#8BC53D] shrink-0" />
              <span className="truncate">{organization.location}</span>
            </div>

            <form action={async () => {
              "use server";
              await signOut({ redirectTo: "/sign-in" });
            }}>
              <button
                type="submit"
                title="Log out and return to sign in"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#3D5A2B] hover:text-red-600 bg-[#F8FBF4] hover:bg-red-50 border border-[#D4E4C1] hover:border-red-200 transition-colors shadow-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Out</span>
              </button>
            </form>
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
            <div className="p-4 md:p-8">
              {children}
            </div>
          </SubscriptionGate>
        </SubscriptionProvider>
      </main>
    </div>
  );
}
