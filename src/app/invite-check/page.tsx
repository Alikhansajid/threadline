import { auth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { InviteAcceptScreen } from "@/components/InviteAcceptScreen";
import { BuyerInviteAcceptScreen } from "@/components/BuyerInviteAcceptScreen";
import { OrgRole } from "@prisma/client";

export default async function InviteCheckPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const clerk = await clerkClient();
  const clerkUser = await clerk.users.getUser(userId);
  const userEmail = clerkUser.emailAddresses[0]?.emailAddress?.toLowerCase();

  if (!userEmail) redirect("/onboarding");

  // Check if user already has a BuyerProfile
  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { clerkUserId: userId },
  });
  if (buyerProfile) {
    redirect("/buyer-portal");
  }

  // Look for a pending TeamInvite by email
  const pendingInvite = await prisma.teamInvite.findFirst({
    where: {
      invitedEmail: userEmail,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    include: { organization: true },
    orderBy: { createdAt: "desc" },
  });

  if (!pendingInvite) {
    // No pending invite for this email → normal onboarding flow
    redirect("/onboarding");
  }

  let inviterName = pendingInvite.organization.name;
  try {
    const inviterUser = await clerk.users.getUser(pendingInvite.invitedByUserId);
    const name = `${inviterUser.firstName ?? ""} ${inviterUser.lastName ?? ""}`.trim();
    if (name) inviterName = name;
  } catch {
    // fallback
  }

  // Handle BUYER role invite specifically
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

  // OWNER or PRODUCTION_DEPARTMENT — standard accept screen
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
