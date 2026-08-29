import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { InviteAcceptScreen } from "@/components/InviteAcceptScreen";
import { BuyerInviteAcceptScreen } from "@/components/BuyerInviteAcceptScreen";
import { OrgRole } from "@prisma/client";

export default async function InviteCheckPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const userEmail = session.user.email?.toLowerCase();
  if (!userEmail) redirect("/onboarding");

  // If user is already a factory owner or team member, always direct them to /dashboard!
  const existingFactoryMembership = await prisma.orgMembership.findFirst({
    where: {
      userId: session.user.id,
      deletedAt: null,
      role: { not: "BUYER" },
    },
  });

  if (existingFactoryMembership) {
    redirect("/dashboard");
  }

  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (buyerProfile) {
    if (!buyerProfile.companyName) {
      redirect("/buyer/onboarding");
    }
    redirect("/buyer-portal");
  }

  const pendingInvite = await prisma.teamInvite.findFirst({
    where: {
      invitedEmail: userEmail,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    include: { organization: true, invitedBy: true },
    orderBy: { createdAt: "desc" },
  });

  if (!pendingInvite) {
    const existingMembership = await prisma.orgMembership.findFirst({
      where: { userId: session.user.id, deletedAt: null },
    });
    if (existingMembership) {
      redirect("/dashboard");
    }
    redirect("/onboarding");
  }

  let inviterName = pendingInvite.organization.name;
  if (pendingInvite.invitedBy) {
    const name = `${pendingInvite.invitedBy.firstName ?? ""} ${pendingInvite.invitedBy.lastName ?? ""}`.trim();
    if (name) inviterName = name;
  }

  if (pendingInvite.role === OrgRole.BUYER) {
    let orderInfo: { poNumber?: string; buyerName: string } | null = null;
    if (pendingInvite.orderId) {
      const order = await prisma.order.findUnique({
        where: { id: pendingInvite.orderId },
      });
      if (order) {
        orderInfo = {
          poNumber: order.poNumber || undefined,
          buyerName: order.buyerName,
        };
      }
    }

    return (
      <BuyerInviteAcceptScreen
        inviteId={pendingInvite.id}
        organizationName={pendingInvite.organization.name}
        inviterName={inviterName}
        orderDetails={orderInfo}
      />
    );
  }

  return (
    <InviteAcceptScreen
      inviteId={pendingInvite.id}
      organizationName={pendingInvite.organization.name}
      organizationLocation={pendingInvite.organization.location ?? ""}
      productType={pendingInvite.organization.productType ?? ""}
      inviterName={inviterName}
      role={pendingInvite.role}
      expiresAt={pendingInvite.expiresAt.toISOString()}
    />
  );
}
