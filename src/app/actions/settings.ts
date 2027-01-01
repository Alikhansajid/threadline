"use server";

import { staffRoles, titleNames, type StaffRole } from "@/lib/team-access";
import { operationsReady } from "@/lib/operations";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { teamInviteEmail } from "@/lib/email-templates";
import { z } from "zod";
import crypto from "crypto";

const field = z.string().trim().max(160).refine(value => !Array.from(value).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127));
const officeFields = z.object({ name: field.min(2), location: field.min(2), productType: field.min(2) }).strict();
const bankFields = z.object({
  invoicePrefix: field.max(32), bankBeneficiaryName: field, bankName: field,
  bankAccountNo: field.max(64), bankSwift: field.max(32), bankIban: field.max(64),
}).strict();

export async function updateOrganization(data: { name: string; location: string; productType: string }) {
  const { organization, role } = await getOrgContextWithRole();

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  if (role !== "OWNER") {
    return { error: "Only the organization owner can update settings" };
  }

  const parsed = officeFields.safeParse(data);
  if (!parsed.success) return { error: "Check the field lengths and remove line breaks." };
  try {
    await prisma.organization.update({
      where: { id: organization.id },
      data: parsed.data,
    });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error) {
    console.error("Update Org Error:", error);
    return { error: "Failed to update organization" };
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
  const { organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only the organization owner can update bank settings" };
  }

  const parsed = bankFields.safeParse(data);
  if (!parsed.success) return { error: "Check the field lengths and remove line breaks." };
  try {
    await prisma.organization.update({
      where: { id: organization.id },
      data: parsed.data,
    });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error) {
    console.error("Update Bank Details Error:", error);
    return { error: "Failed to update bank details" };
  }
}

export async function removeMember(membershipId: string) {
  const { userId, organization, role, teamsEnabled } = await getOrgContextWithRole();

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  if (role !== "OWNER") {
    return { error: "Only owners can remove members" };
  }

  const targetMembership = await prisma.orgMembership.findUnique({
    where: { id: membershipId },
  });

  if (!targetMembership || targetMembership.organizationId !== organization.id) {
    return { error: "Membership not found" };
  }

  if (targetMembership.userId === userId) {
    return { error: "You cannot remove yourself" };
  }

  if (targetMembership.role === "OWNER") return { error: "Owner access cannot be removed here." };
  if (teamsEnabled && targetMembership.role === "MARKETING_DEPARTMENT") {
    return { error: "Use Teams & work to transfer this employee's work and remove access." };
  }
  try {
    const clearFloor = targetMembership.role === "PRODUCTION_DEPARTMENT" && await operationsReady();
    await prisma.$transaction(async tx => {
      if (clearFloor) await tx.floorAssignment.deleteMany({ where: {
        organizationId: organization.id, userId: targetMembership.userId,
      } });
      await tx.orgMembership.update({ where: { id: membershipId, organizationId: organization.id,
        role: targetMembership.role }, data: { deletedAt: new Date() } });
    }, { isolationLevel: "Serializable" });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error) {
    console.error("Remove Member Error:", error);
    return { error: "Failed to remove member" };
  }
}

export async function inviteMember(email: string, selection: StaffRole = "PRODUCTION_DEPARTMENT", teamId = "", officeId?: string) {
  const { userId, user, organization, role: currentRole } = await getOrgContextWithRole();

  if (currentRole !== "OWNER") {
    return { error: "Only the organization owner can invite members" };
  }

  const parsed = z.string().trim().toLowerCase().email().max(254).safeParse(email);
  if (!parsed.success) return { error: "Invalid email address." };
  if (officeId !== undefined && officeId !== organization.id) return { error: "Refresh your office." };
  if (typeof selection !== "string" || !Object.hasOwn(staffRoles, selection) || typeof teamId !== "string")
    return { error: "Invalid role." };
  const title = Object.hasOwn(titleNames, selection) ? selection as keyof typeof titleNames : null;
  const role = selection === "OWNER" || selection === "PRODUCTION_DEPARTMENT" ? selection : "MARKETING_DEPARTMENT";
  const leadTeamId = teamId.trim() || null;
  if (selection === "TEAM_LEADER" && !leadTeamId) return { error: "Choose a team to lead." };
  if (leadTeamId && (role !== "MARKETING_DEPARTMENT" || title === "MANAGING_DIRECTOR" || title === "MARKETING_HEAD" ||
      !await prisma.officeTeam.findFirst({ where: { id: leadTeamId, organizationId: organization.id }, select: { id: true } })))
    return { error: "Choose a team in this office." };
  const normalizedEmail = parsed.data;

  if (normalizedEmail === user.email?.toLowerCase()) {
    return { error: "You cannot invite yourself." };
  }

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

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

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const acceptUrl = `${baseUrl}/invite-accept?token=${rawToken}`;

  try {
    await prisma.teamInvite.create({
      data: {
        organizationId: organization.id,
        invitedEmail: normalizedEmail,
        invitedByUserId: userId,
        role, title, leadTeamId,
        status: "PENDING",
        tokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const ownerName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || organization.name;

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
        const result = await resend.emails.send({
          from: process.env.RESEND_FROM_EMAIL || "Threadline <notifications@threadline.app>",
          to: normalizedEmail,
          subject,
          html,
        });
        emailSent = !result.error;
        if (!emailSent) emailError = "Email delivery failed.";
      } catch (err) {
        console.error("Resend Email Error:", err);
        emailError = "Failed to send custom email";
      }
    }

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
    if (!emailSent) return { error: "Invitation saved but delivery failed. Resend it from Settings." };
    return { success: true };
  } catch (error) {
    console.error("Invite Member Error:", error);
    return { error: "Failed to invite member" };
  }
}

export async function cancelInviteAction(inviteId: string) {
  const { role, organization } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only owners can cancel invitations" };
  }

  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId, organizationId: organization.id, status: "PENDING" },
  });

  if (!invite) {
    return { error: "Invitation not found." };
  }

  await prisma.teamInvite.update({
    where: { id: inviteId, organizationId: organization.id, status: "PENDING" },
    data: { status: "EXPIRED" },
  });

  revalidatePath("/dashboard/settings");
  return { success: true };
}

export async function resendInvitation(inviteId: string) {
  const { user, role, organization } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only owners can resend invitations" };
  }

  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId, organizationId: organization.id, status: "PENDING" },
    include: { organization: true },
  });

  if (!invite) {
    return { error: "Invitation not found." };
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const acceptUrl = `${baseUrl}/invite-accept?token=${rawToken}`;
  const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.teamInvite.update({
    where: { id: inviteId, organizationId: organization.id, status: "PENDING" },
    data: {
      status: "PENDING",
      expiresAt: newExpiresAt,
      tokenHash,
    },
  });

  const ownerName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || invite.organization.name;

  const { subject, html } = teamInviteEmail({
    ownerName,
    factoryName: invite.organization.name,
    acceptUrl,
  });

  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      const result = await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || "Threadline <notifications@threadline.app>",
        to: invite.invitedEmail,
        subject,
        html,
      });
      if (result.error) return { error: "Invitation delivery failed." };
    } catch (err) {
      console.error("Resend Email Error:", err);
      return { error: "Invitation delivery failed." };
    }
  } else {
    return { error: "Email delivery is not configured." };
  }

  revalidatePath("/dashboard/settings");
  return { success: true };
}
