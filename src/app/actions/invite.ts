"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function acceptInviteAction(inviteId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated" };
  const userId = session.user.id;
  const userEmail = session.user.email?.toLowerCase();

  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId },
    include: { organization: true },
  });

  if (!invite) return { error: "Invitation not found." };
  if (invite.status !== "PENDING") return { error: "This invitation is no longer valid." };

  if (invite.expiresAt < new Date()) {
    await prisma.teamInvite.update({
      where: { id: inviteId },
      data: { status: "EXPIRED" },
    });
    return { error: "This invitation has expired. Ask the factory owner to resend it." };
  }

  if (!userEmail || userEmail !== invite.invitedEmail.toLowerCase()) {
    return { error: `This invitation was sent to ${invite.invitedEmail}, but you are signed in as ${userEmail || "another account"}.` };
  }

  if (invite.role === "BUYER") {
    await prisma.buyerProfile.upsert({
      where: { userId },
      create: {
        userId,
        email: userEmail,
        firstName: session.user.firstName,
        lastName: session.user.lastName,
      },
      update: {
        email: userEmail,
        firstName: session.user.firstName,
        lastName: session.user.lastName,
      },
    });

    if (invite.orderId) {
      await prisma.orderBuyerAccess.upsert({
        where: {
          orderId_buyerUserId: {
            orderId: invite.orderId,
            buyerUserId: userId,
          },
        },
        create: {
          orderId: invite.orderId,
          organizationId: invite.organizationId,
          buyerUserId: userId,
          buyerEmail: userEmail,
          grantedByUserId: invite.invitedByUserId,
        },
        update: {
          grantedByUserId: invite.invitedByUserId,
        },
      });
    }

    await prisma.teamInvite.update({
      where: { id: inviteId },
      data: {
        status: "ACCEPTED",
        acceptedAt: new Date(),
      },
    });

    const profile = await prisma.buyerProfile.findUnique({ where: { userId } });
    const hasCompany = !!profile?.companyName;

    return { success: true, isBuyer: true, redirectUrl: hasCompany ? "/buyer-portal" : "/buyer/onboarding" };
  }

  await prisma.orgMembership.upsert({
    where: {
      userId_organizationId: {
        userId,
        organizationId: invite.organizationId,
      },
    },
    create: {
      userId,
      organizationId: invite.organizationId,
      role: invite.role,
    },
    update: {
      role: invite.role,
      deletedAt: null,
    },
  });

  await prisma.teamInvite.update({
    where: { id: inviteId },
    data: {
      status: "ACCEPTED",
      acceptedAt: new Date(),
    },
  });

  return { success: true, organizationId: invite.organizationId };
}

export async function declineInviteAction(inviteId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated" };
  const userId = session.user.id;

  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId },
    include: { organization: true },
  });

  if (!invite) return { error: "Invitation not found." };

  await prisma.teamInvite.update({
    where: { id: inviteId },
    data: {
      status: "DECLINED",
      declinedAt: new Date(),
    },
  });

  await prisma.orgMembership.deleteMany({
    where: {
      userId,
      organizationId: invite.organizationId,
    },
  });

  return { success: true };
}
