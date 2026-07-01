"use server";

import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getPlanLimits } from "@/lib/plan-limits";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { revalidatePath } from "next/cache";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

function generateSecureToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto
    .createHmac("sha256", process.env.BUYER_INVITE_SECRET || process.env.LEMONSQUEEZY_WEBHOOK_SECRET!)
    .update(rawToken)
    .digest("hex");
  return { rawToken, tokenHash };
}

export async function generateBuyerInvite(orderId: string, email: string) {
  const { organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER" && role !== "PRODUCTION_MANAGER") {
    return { error: "You don't have permission to invite buyers." };
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order || order.organizationId !== organization.id) {
    return { error: "Order not found." };
  }

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  const limits = getPlanLimits(subAccess.plan || "STARTER");

  if (limits.maxBuyerInvites !== Infinity) {
    const inviteCount = await prisma.buyerInvite.count({
      where: {
        organizationId: organization.id,
        expiresAt: { gt: new Date() },
      },
    });

    if (inviteCount >= limits.maxBuyerInvites) {
      if (subAccess.plan === "STARTER") {
        return { error: `Buyer invite limit reached (${limits.maxBuyerInvites} active invites on Starter plan). Upgrade to Growth for unlimited buyer portals.` };
      }
      return { error: "Buyer invite limit reached. Upgrade to Growth for unlimited buyer portals." };
    }
  }

  const existingInvite = await prisma.buyerInvite.findFirst({
    where: {
      organizationId: organization.id,
      orderId,
      email,
      expiresAt: { gt: new Date() },
    },
  });

  if (existingInvite) {
    return { error: "An active invite already exists for this buyer. Resend the existing link instead." };
  }

  const { rawToken, tokenHash } = generateSecureToken();

  await prisma.buyerInvite.create({
    data: {
      organizationId: organization.id,
      orderId,
      email,
      tokenHash,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
    },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const magicLink = `${baseUrl}/buyer/${rawToken}`;

  try {
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: email,
      subject: `${organization.name} has shared order tracking access with you`,
      html: `
        <h2>Your order is in production</h2>
        <p>${organization.name} has given you live access to track your order status.</p>
        <p>Click the link below to view your order progress in real time:</p>
        <a href="${magicLink}">View Order Status &rarr;</a>
        <p>This link expires in 14 days.</p>
        <p>You do not need to create an account.</p>
      `,
    });
  } catch (err) {
    console.error("Failed to send email:", err);
    // Continue even if email fails, so they can copy the link manually
  }

  revalidatePath(`/dashboard/orders/${orderId}`);
  return { success: true, magicLink };
}

export async function resendBuyerInvite(buyerInviteId: string) {
  const { organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER" && role !== "PRODUCTION_MANAGER") {
    return { error: "You don't have permission to manage buyer invites." };
  }

  const oldInvite = await prisma.buyerInvite.findUnique({
    where: { id: buyerInviteId },
  });

  if (!oldInvite || oldInvite.organizationId !== organization.id) {
    return { error: "Invite not found." };
  }

  // Delete old and create new to issue a fresh token
  await prisma.buyerInvite.delete({ where: { id: buyerInviteId } });

  const { rawToken, tokenHash } = generateSecureToken();

  await prisma.buyerInvite.create({
    data: {
      organizationId: organization.id,
      orderId: oldInvite.orderId,
      email: oldInvite.email,
      tokenHash,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
    },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const magicLink = `${baseUrl}/buyer/${rawToken}`;

  try {
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev",
      to: oldInvite.email,
      subject: `${organization.name} has shared order tracking access with you`,
      html: `
        <h2>Your order is in production</h2>
        <p>${organization.name} has given you live access to track your order status.</p>
        <p>Click the link below to view your order progress in real time:</p>
        <a href="${magicLink}">View Order Status &rarr;</a>
        <p>This link expires in 14 days.</p>
        <p>You do not need to create an account.</p>
      `,
    });
  } catch (err) {
    console.error("Failed to resend email:", err);
  }

  if (oldInvite.orderId) {
    revalidatePath(`/dashboard/orders/${oldInvite.orderId}`);
  }
  return { success: true, magicLink };
}

export async function revokeBuyerInvite(buyerInviteId: string) {
  const { organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER" && role !== "PRODUCTION_MANAGER") {
    return { error: "You don't have permission to revoke buyer invites." };
  }

  const invite = await prisma.buyerInvite.findUnique({
    where: { id: buyerInviteId },
  });

  if (!invite || invite.organizationId !== organization.id) {
    return { error: "Invite not found." };
  }

  await prisma.buyerInvite.delete({ where: { id: buyerInviteId } });

  if (invite.orderId) {
    revalidatePath(`/dashboard/orders/${invite.orderId}`);
  }
  return { success: true };
}

export async function getBuyerInvitesForOrder(orderId: string) {
  const { organization } = await getOrgContextWithRole();
  const invites = await prisma.buyerInvite.findMany({
    where: { organizationId: organization.id, orderId },
    orderBy: { createdAt: "desc" },
  });
  return invites;
}

export async function verifyBuyerToken(rawToken: string) {
  const hash = crypto.createHmac("sha256", process.env.BUYER_INVITE_SECRET || process.env.LEMONSQUEEZY_WEBHOOK_SECRET!).update(rawToken).digest("hex");

  const invite = await prisma.buyerInvite.findUnique({
    where: { tokenHash: hash },
    include: {
      order: {
        include: {
          lineItems: {
            include: {
              stageProgress: {
                orderBy: { loggedAt: "desc" },
              },
            },
          },
          documents: {
            orderBy: { uploadedAt: "desc" },
          },
        },
      },
      organization: {
        include: {
          subscription: true
        }
      },
    },
  });

  if (!invite) {
    return { error: "Invalid or expired link." };
  }

  if (new Date() > invite.expiresAt) {
    return { error: "This link has expired. Please request a new one from your supplier." };
  }

  if (!invite.order) {
    return { error: "Order not found." };
  }

  return {
    order: invite.order,
    organization: invite.organization,
  };
}
