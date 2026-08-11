"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

// ─── Accept Invite Action ──────────────────────────────────────────────────────

export async function acceptInviteAction(inviteId: string) {
  const { userId } = await auth();
  if (!userId) return { error: "Not authenticated" };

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

  const clerk = await clerkClient();
  const clerkUser = await clerk.users.getUser(userId);
  const userEmail = clerkUser.emailAddresses[0]?.emailAddress?.toLowerCase();

  if (!userEmail || userEmail !== invite.invitedEmail.toLowerCase()) {
    return { error: `This invitation was sent to ${invite.invitedEmail}, but you are signed in as ${userEmail || "another account"}.` };
  }

  // ── Handle BUYER role invite ──────────────────────────────────────────────────
  if (invite.role === "BUYER") {
    // 1. Upsert BuyerProfile
    const buyerProfile = await prisma.buyerProfile.upsert({
      where: { clerkUserId: userId },
      create: {
        clerkUserId: userId,
        email: userEmail,
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
      },
      update: {
        email: userEmail,
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
      },
    });

    // 2. Grant access to order if orderId exists
    if (invite.orderId) {
      await prisma.orderBuyerAccess.upsert({
        where: {
          orderId_buyerClerkUserId: {
            orderId: invite.orderId,
            buyerClerkUserId: userId,
          },
        },
        create: {
          orderId: invite.orderId,
          organizationId: invite.organizationId,
          buyerClerkUserId: userId,
          buyerEmail: userEmail,
          grantedByUserId: invite.invitedByUserId,
        },
        update: {
          grantedByUserId: invite.invitedByUserId,
        },
      });
    }

    // 3. Mark TeamInvite as ACCEPTED
    await prisma.teamInvite.update({
      where: { id: inviteId },
      data: {
        status: "ACCEPTED",
        acceptedAt: new Date(),
      },
    });

    return { success: true, isBuyer: true };
  }

  // ── Handle OWNER / PRODUCTION_DEPARTMENT role invite ──────────────────────────────
  // Add to Clerk organization if not already a member
  try {
    await clerk.organizations.createOrganizationMembership({
      organizationId: invite.organization.clerkOrgId,
      userId,
      role: invite.role === "OWNER" ? "org:admin" : "org:member",
    });
  } catch (e: any) {
    if (!e.message?.includes("already")) {
      console.error("Clerk Add Member Error:", e);
    }
  }

  // Upsert User record
  const localUser = await prisma.user.upsert({
    where: { clerkUserId: userId },
    create: {
      clerkUserId: userId,
      email: userEmail,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      imageUrl: clerkUser.imageUrl,
    },
    update: {
      email: userEmail,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      imageUrl: clerkUser.imageUrl,
      deletedAt: null,
    },
  });

  // Create local OrgMembership
  await prisma.orgMembership.upsert({
    where: {
      clerkUserId_organizationId: {
        clerkUserId: userId,
        organizationId: invite.organizationId,
      },
    },
    create: {
      clerkUserId: userId,
      userId: localUser.id,
      organizationId: invite.organizationId,
      role: invite.role,
    },
    update: {
      userId: localUser.id,
      role: invite.role,
      deletedAt: null,
    },
  });

  // Mark invite as ACCEPTED
  await prisma.teamInvite.update({
    where: { id: inviteId },
    data: {
      status: "ACCEPTED",
      acceptedAt: new Date(),
    },
  });

  return { success: true, clerkOrgId: invite.organization.clerkOrgId };
}

// ─── Decline Invite Action ──────────────────────────────────────────────────────

export async function declineInviteAction(inviteId: string) {
  const { userId } = await auth();
  if (!userId) return { error: "Not authenticated" };

  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId },
    include: { organization: true },
  });

  if (!invite) return { error: "Invitation not found." };

  // Mark as DECLINED
  await prisma.teamInvite.update({
    where: { id: inviteId },
    data: {
      status: "DECLINED",
      declinedAt: new Date(),
    },
  });

  // Remove from Clerk org if added
  const clerk = await clerkClient();
  try {
    await clerk.organizations.deleteOrganizationMembership({
      organizationId: invite.organization.clerkOrgId,
      userId,
    });
  } catch {
    // ignore
  }

  // Soft-delete local OrgMembership if any
  await prisma.orgMembership.deleteMany({
    where: {
      clerkUserId: userId,
      organizationId: invite.organizationId,
    },
  });

  return { success: true };
}
