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
import { DashboardShell } from "@/components/DashboardShell";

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

  // Only redirect users who are purely buyers without an active factory role
  const isFactoryMember = session.user.organizationId && session.user.role !== "BUYER";
  if (!isFactoryMember && (buyerProfile || buyerMembership)) {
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

  // Fetch count of new submitted inquiries for WhatsApp-style notification badge
  const initialNewInquiryCount = await prisma.inquiry.count({
    where: {
      organizationId: organization.id,
      status: "SUBMITTED",
    },
  });

  const firstName = dbUser?.firstName || session.user.firstName || "";
  const lastName = dbUser?.lastName || session.user.lastName || "";
  const userImage = dbUser?.imageUrl || session.user.image;
  const displayName = `${firstName} ${lastName}`.trim() || session.user.name || dbUser?.email || "User Profile";
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || displayName.charAt(0).toUpperCase() || "U";

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/sign-in" });
  }

  return (
    <DashboardShell
      role={membership.role}
      displayName={displayName}
      initials={initials}
      userImage={userImage}
      organizationLocation={organization.location}
      subAccess={subAccess}
      initialNewInquiryCount={initialNewInquiryCount}
      signOutAction={handleSignOut}
    >
      {children}
    </DashboardShell>
  );
}
