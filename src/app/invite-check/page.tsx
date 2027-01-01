import { invitationFilter } from "@/lib/invitation";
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

  const filter = await invitationFilter(userEmail);
  const pendingInvite = filter && await prisma.teamInvite.findFirst({
    where: filter,
    include: {
      organization: { select: { name: true, location: true, productType: true } },
      leadTeam: { select: { name: true } },
      invitedBy: { select: { firstName: true, lastName: true } },
    },
  });

  if (!pendingInvite) {
    if (session.user.organizationId && session.user.role !== "BUYER") redirect("/dashboard");
    const profile = await prisma.buyerProfile.findUnique({
      where: { userId: session.user.id }, select: { companyName: true },
    });
    if (profile) redirect(profile.companyName ? "/buyer-portal" : "/buyer/onboarding");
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
        where: { id: pendingInvite.orderId, organizationId: pendingInvite.organizationId, deletedAt: null },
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
      title={pendingInvite.title}
      team={pendingInvite.leadTeam?.name}
      expiresAt={pendingInvite.expiresAt.toISOString()}
    />
  );
}
