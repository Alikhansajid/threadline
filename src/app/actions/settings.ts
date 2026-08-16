"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { teamInviteEmail } from "@/lib/email-templates";
import crypto from "crypto";

export async function updateOrganization(data: { name: string; location: string; productType: string }) {
  const { organization, role } = await getOrgContextWithRole();

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  if (role !== "OWNER") {
    return { error: "Only the organization owner can update settings" };
  }

  try {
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
  const { organization, role } = await getOrgContextWithRole();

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
  const { userId, organization, role } = await getOrgContextWithRole();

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

  try {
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
  const { userId, user, organization, role: currentRole } = await getOrgContextWithRole();

  if (currentRole !== "OWNER") {
    return { error: "Only the organization owner can invite members" };
  }

  const normalizedEmail = email.toLowerCase().trim();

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
        role: role === "OWNER" ? "OWNER" : "PRODUCTION_DEPARTMENT",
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
  const { role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only owners can cancel invitations" };
  }

  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId },
  });

  if (!invite) {
    return { error: "Invitation not found." };
  }

  await prisma.teamInvite.update({
    where: { id: inviteId },
    data: { status: "EXPIRED" },
  });

  revalidatePath("/dashboard/settings");
  return { success: true };
}

export async function resendInvitation(inviteId: string) {
  const { user, role } = await getOrgContextWithRole();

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

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const acceptUrl = `${baseUrl}/invite-accept?token=${rawToken}`;
  const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.teamInvite.update({
    where: { id: inviteId },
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
