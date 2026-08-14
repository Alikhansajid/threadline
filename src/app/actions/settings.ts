"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { teamInviteEmail } from "@/lib/email-templates";

export async function updateOrganization(data: { name: string; location: string; productType: string }) {
  const { orgId, organization, role } = await getOrgContextWithRole();

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  if (role !== "OWNER") {
    return { error: "Only the organization owner can update settings" };
  }

  try {
    const clerk = await clerkClient();
    
    // Update Clerk org name
    await clerk.organizations.updateOrganization(orgId, {
      name: data.name,
    });

    // Update DB
    await prisma.organization.update({
      where: { id: organization.id },
      data: {
        name: data.name,
        location: data.location,
        productType: data.productType,
      },
    });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error: any) {
    console.error("Update Org Error:", error);
    return { error: error.message || "Failed to update organization" };
  }
}

export async function updateOrgBankDetails(data: {
  invoicePrefix: string;
  bankBeneficiaryName: string;
  bankName: string;
  bankAccountNo: string;
  bankSwift: string;
  bankIban: string;
}) {
  const { orgId, organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only the organization owner can update bank settings" };
  }

  try {
    await prisma.organization.update({
      where: { id: organization.id },
      data: {
        invoicePrefix: data.invoicePrefix,
        bankBeneficiaryName: data.bankBeneficiaryName,
        bankName: data.bankName,
        bankAccountNo: data.bankAccountNo,
        bankSwift: data.bankSwift,
        bankIban: data.bankIban,
      },
    });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error: any) {
    console.error("Update Bank Details Error:", error);
    return { error: error.message || "Failed to update bank details" };
  }
}

export async function removeMember(membershipId: string) {
  const { userId, orgId, organization, role } = await getOrgContextWithRole();

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  if (role !== "OWNER") {
    return { error: "Only owners can remove members" };
  }

  // Find the target membership
  const targetMembership = await prisma.orgMembership.findUnique({
    where: { id: membershipId },
  });

  if (!targetMembership || targetMembership.organizationId !== organization.id) {
    return { error: "Membership not found" };
  }

  if (targetMembership.clerkUserId === userId) {
    return { error: "You cannot remove yourself" };
  }

  try {
    const clerk = await clerkClient();
    
    // Remove from Clerk
    await clerk.organizations.deleteOrganizationMembership({
      organizationId: orgId,
      userId: targetMembership.clerkUserId,
    });

    // Mark as deleted in DB
    await prisma.orgMembership.update({
      where: { id: membershipId },
      data: { deletedAt: new Date() },
    });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error: any) {
    console.error("Remove Member Error:", error);
    return { error: error.message || "Failed to remove member" };
  }
}

export async function inviteMember(email: string, role: "OWNER" | "PRODUCTION_DEPARTMENT" = "PRODUCTION_DEPARTMENT") {
  const { userId, orgId, organization, role: currentRole } = await getOrgContextWithRole();

  if (currentRole !== "OWNER") {
    return { error: "Only the organization owner can invite members" };
  }

  const normalizedEmail = email.toLowerCase().trim();

  const clerk = await clerkClient();
  const currentUser = await clerk.users.getUser(userId);
  const currentUserEmail = currentUser.emailAddresses[0]?.emailAddress?.toLowerCase();
  if (normalizedEmail === currentUserEmail) {
    return { error: "You cannot invite yourself." };
  }

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  // Step 1: Check not already a member in local DB
  const existingMember = await prisma.orgMembership.findFirst({
    where: {
      organizationId: organization.id,
      deletedAt: null,
      user: { email: { equals: normalizedEmail, mode: "insensitive" } },
    },
  });
  if (existingMember) {
    return { error: "This person is already an active member of your organization." };
  }

  // Step 2: Check not already pending in DB
  const pendingInvite = await prisma.teamInvite.findFirst({
    where: {
      organizationId: organization.id,
      invitedEmail: normalizedEmail,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
  });

  if (pendingInvite) {
    return { error: `A pending invitation already exists for ${email}.` };
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  try {
    // Step 3: Send Clerk invitation
    const invitation = await clerk.organizations.createOrganizationInvitation({
      organizationId: orgId,
      emailAddress: normalizedEmail,
      role: role === "OWNER" ? "org:admin" : "org:member",
      inviterUserId: userId,
      redirectUrl: `${baseUrl}/invite-accept`,
    });

    // Step 4: Save to DB as PENDING
    await prisma.teamInvite.create({
      data: {
        organizationId: organization.id,
        invitedEmail: normalizedEmail,
        invitedByUserId: userId,
        role: role === "OWNER" ? "OWNER" : "PRODUCTION_DEPARTMENT",
        status: "PENDING",
        clerkInviteId: invitation.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });

    // Step 5: Send branded email via Resend
    const ownerName = `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim() || organization.name;
    const acceptUrl = invitation.url || `${baseUrl}/invite-accept`;

    const { subject, html } = teamInviteEmail({
      ownerName,
      factoryName: organization.name,
      acceptUrl,
    });

    let emailSent = false;
    let emailError: string | null = null;

    if (process.env.RESEND_API_KEY) {
      try {
        const { Resend } = await import("resend");
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: process.env.RESEND_FROM_EMAIL || "Threadline <notifications@threadline.app>",
          to: normalizedEmail,
          subject,
          html,
        });
        emailSent = true;
      } catch (err: any) {
        console.error("Resend Email Error:", err);
        emailError = err.message || "Failed to send custom email";
      }
    }

    // Log to NotificationLog
    await prisma.notificationLog.create({
      data: {
        organizationId: organization.id,
        channel: "email",
        recipient: normalizedEmail,
        eventType: "TEAM_INVITE_SENT",
        subject,
        success: emailSent,
        errorMessage: emailError,
      },
    });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error: any) {
    console.error("Invite Member Error:", error);
    return { error: error.message || "Failed to invite member" };
  }
}

export async function cancelInviteAction(inviteId: string) {
  const { orgId, role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only owners can cancel invitations" };
  }

  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId },
  });

  if (!invite) {
    return { error: "Invitation not found." };
  }

  try {
    if (invite.clerkInviteId) {
      const clerk = await clerkClient();
      await clerk.organizations.revokeOrganizationInvitation({
        organizationId: orgId,
        invitationId: invite.clerkInviteId,
        requestingUserId: (await auth()).userId!,
      });
    }
  } catch (e) {
    console.error("Error revoking Clerk invitation:", e);
  }

  await prisma.teamInvite.update({
    where: { id: inviteId },
    data: { status: "EXPIRED" },
  });

  revalidatePath("/dashboard/settings");
  return { success: true };
}

export async function resendInvitation(inviteId: string) {
  const { orgId, role, userId } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only owners can resend invitations" };
  }

  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId },
    include: { organization: true },
  });

  if (!invite) {
    return { error: "Invitation not found." };
  }

  const clerk = await clerkClient();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // Revoke old Clerk invitation if exists
  if (invite.clerkInviteId) {
    try {
      await clerk.organizations.revokeOrganizationInvitation({
        organizationId: orgId,
        invitationId: invite.clerkInviteId,
        requestingUserId: userId,
      });
    } catch (e) {
      console.error("Error revoking old Clerk invite:", e);
    }
  }

  // Create new Clerk invitation
  let newClerkInviteId = invite.clerkInviteId;
  let acceptUrl = `${baseUrl}/invite-accept`;

  try {
    const newInvitation = await clerk.organizations.createOrganizationInvitation({
      organizationId: orgId,
      emailAddress: invite.invitedEmail,
      role: invite.role === "OWNER" ? "org:admin" : "org:member",
      inviterUserId: userId,
      redirectUrl: `${baseUrl}/invite-accept`,
    });
    newClerkInviteId = newInvitation.id;
    if (newInvitation.url) acceptUrl = newInvitation.url;
  } catch (e) {
    console.error("Error creating new Clerk invitation:", e);
  }

  const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // Update DB record
  await prisma.teamInvite.update({
    where: { id: inviteId },
    data: {
      status: "PENDING",
      expiresAt: newExpiresAt,
      clerkInviteId: newClerkInviteId,
    },
  });

  // Resend branded email
  const currentUser = await clerk.users.getUser(userId);
  const ownerName = `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim() || invite.organization.name;

  const { subject, html } = teamInviteEmail({
    ownerName,
    factoryName: invite.organization.name,
    acceptUrl,
  });

  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || "Threadline <notifications@threadline.app>",
        to: invite.invitedEmail,
        subject,
        html,
      });
    } catch (err) {
      console.error("Resend Email Error:", err);
    }
  }

  revalidatePath("/dashboard/settings");
  return { success: true };
}
