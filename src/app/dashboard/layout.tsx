import { dashboardAccess } from "@/lib/dashboard-access";
import { inquiryScope } from "@/lib/order-scope";
import { signOut } from "@/auth";
import { currentSession } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await currentSession();
  if (!session?.user?.id) redirect("/sign-in");
  const userId = session.user.id;

  const isFactoryMember = session.user.organizationId && session.user.role !== "BUYER";
  const [dbUser, buyerProfile, buyerMembership] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true, imageUrl: true, email: true },
    }),
    isFactoryMember ? null : prisma.buyerProfile.findUnique({
      where: { userId }, select:{userId:true},
    }),
    !isFactoryMember && session.user.organizationId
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
  if (!isFactoryMember && (buyerProfile || buyerMembership)) {
    redirect("/buyer-portal");
  }

  if (!session.user.organizationId) {
    redirect("/invite-check");
  }

  const {ctx,subAccess} = await dashboardAccess();
  const {organization} = ctx;

  // Fetch count of new submitted inquiries for WhatsApp-style notification badge
  const initialNewInquiryCount = !subAccess.canAccess ? 0 : await prisma.inquiry.count({
    where: {
      ...inquiryScope(ctx),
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
      role={ctx.role}
      displayName={displayName}
      initials={initials}
      userImage={userImage}
      organizationName={organization.name}
      organizationLocation={organization.location}
      subAccess={subAccess}
      initialNewInquiryCount={initialNewInquiryCount}
      signOutAction={handleSignOut}
    >
      {children}
    </DashboardShell>
  );
}
