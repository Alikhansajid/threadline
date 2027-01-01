"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { invitationFilter } from "@/lib/invitation";

type Result = {
  error?: string;
  success?: boolean;
  organizationId?: string;
  redirectUrl?: string;
};

async function decideInvitation(inviteId: string, accept: boolean): Promise<Result> {
  const account = (await auth())?.user;
  if (!account?.id || !account.email) return { error: "Please sign in." };
  const userId = account.id;
  const filter = await invitationFilter(account.email);
  const invalid = { error: "Open your latest invitation email and sign in with the invited account." };
  if (!filter || typeof inviteId !== "string" || !inviteId) return invalid;

  return prisma.$transaction(async tx => {
    const where = { id: inviteId, ...filter };
    const invite = await tx.teamInvite.findFirst({ where });
    if (!invite) return invalid;
    const { organizationId, orderId, role, invitedByUserId } = invite;
    const user = await tx.user.findFirst({
      where: { id: userId, email: filter.invitedEmail, deletedAt: null },
      select: { email: true, firstName: true, lastName: true },
    });
    if (!user) return invalid;
    if (accept && role === "BUYER") {
      if (!orderId || !await tx.order.findFirst({
        where: { id: orderId, organizationId, deletedAt: null }, select: { id: true },
      })) return invalid;
    } else if (accept && (orderId || await tx.orgMembership.findFirst({
      where: { userId, organizationId, deletedAt: null }, select: { id: true },
    }))) {
      return { error: "This invitation cannot replace an existing membership." };
    }

    if (accept && (invite.title || invite.leadTeamId)) {
      if (role !== "MARKETING_DEPARTMENT" || !await tx.orgMembership.findFirst({
        where: { userId: invitedByUserId, organizationId, role: "OWNER", deletedAt: null, user: { deletedAt: null } },
        select: { id: true },
      })) return invalid;
      if (invite.leadTeamId && !await tx.officeTeam.findFirst({
        where: { id: invite.leadTeamId, organizationId }, select: { id: true },
      })) return invalid;
    }
    const now = new Date();
    const claim = await tx.teamInvite.updateMany({
      where: { ...where, expiresAt: { gt: now } },
      data: accept ? { status: "ACCEPTED", acceptedAt: now } : { status: "DECLINED", declinedAt: now },
    });
    if (claim.count !== 1) return invalid;
    if (!accept) return { success: true };

    if (role === "BUYER" && orderId) {
      const profile = await tx.buyerProfile.upsert({
        where: { userId }, create: { userId, ...user }, update: { email: user.email },
        select: { companyName: true },
      });
      const grant = {
        grantedByUserId: invitedByUserId, buyerEmail: user.email,
        status: "ACCEPTED", acceptedAt: now, declinedAt: null,
      };
      await tx.orderBuyerAccess.upsert({
        where: { orderId_buyerUserId: { orderId, buyerUserId: userId } },
        create: { orderId, buyerUserId: userId, organizationId, ...grant },
        update: grant,
      });
      return { success: true, redirectUrl: profile.companyName ? "/buyer-portal" : "/buyer/onboarding" };
    }

    await tx.orgMembership.upsert({
      where: { userId_organizationId: { userId, organizationId } },
      create: { userId, organizationId, role },
      update: { role, deletedAt: null },
    });
    if (invite.title) await tx.officePosition.upsert({
      where: { userId_organizationId: { userId, organizationId } },
      create: { userId, organizationId, title: invite.title }, update: { title: invite.title },
    });
    if (invite.leadTeamId) await tx.teamSeat.upsert({
      where: { teamId_userId: { teamId: invite.leadTeamId, userId } },
      create: { teamId: invite.leadTeamId, organizationId, userId, leads: true }, update: { leads: true },
    });
    return { success: true, organizationId };
  }, { isolationLevel: "Serializable" });
}

export async function acceptInviteAction(inviteId: string) {
  return decideInvitation(inviteId, true);
}

export async function declineInviteAction(inviteId: string) {
  return decideInvitation(inviteId, false);
}
