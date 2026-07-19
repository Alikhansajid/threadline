"use server";

import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getPlanLimits } from "@/lib/plan-limits";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { revalidatePath } from "next/cache";
import { sendEmail } from "@/lib/send-email";
import {
  buyerInviteEmail,
  inviteResendEmail,
  progressUpdateEmail,
  orderUpdatedEmail,
} from "@/lib/email-templates";
import { STAGE_ORDER } from "@/lib/stage-order";

// ─── Token Helpers ────────────────────────────────────────────────────────────

function generateSecureToken() {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto
    .createHmac("sha256", process.env.BUYER_INVITE_SECRET || process.env.LEMONSQUEEZY_WEBHOOK_SECRET!)
    .update(rawToken)
    .digest("hex");
  return { rawToken, tokenHash };
}

function hashToken(rawToken: string) {
  return crypto
    .createHmac("sha256", process.env.BUYER_INVITE_SECRET || process.env.LEMONSQUEEZY_WEBHOOK_SECRET!)
    .update(rawToken)
    .digest("hex");
}

function buildPortalUrl(rawToken: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base}/buyer/${rawToken}`;
}

// ─── Generate Buyer Invite ────────────────────────────────────────────────────

export async function generateBuyerInvite(
  orderId: string,
  email: string,
  buyerName?: string
) {
  const { organization, role } = await getOrgContextWithRole();

  // OWNER-only per spec
  if (role !== "OWNER") {
    return { error: "Only the organization owner can invite buyers." };
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      lineItems: {
        where: { deletedAt: null },
        include: { stageProgress: true },
      },
    },
  });

  if (!order || order.organizationId !== organization.id || order.deletedAt) {
    return { error: "Order not found." };
  }

  // Plan limit check
  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing." };
  }

  const limits = getPlanLimits(subAccess.plan ?? "STARTER");

  if (limits.maxBuyerInvites !== Infinity) {
    const inviteCount = await prisma.buyerInvite.count({
      where: { organizationId: organization.id, expiresAt: { gt: new Date() } },
    });
    if (inviteCount >= limits.maxBuyerInvites) {
      return {
        error: `Buyer invite limit reached (${limits.maxBuyerInvites} active invites on Starter plan). Upgrade to Growth for unlimited buyer portals.`,
      };
    }
  }

  // Check for existing active invite for same email + order
  const existingInvite = await prisma.buyerInvite.findFirst({
    where: {
      organizationId: organization.id,
      orderId,
      email,
      expiresAt: { gt: new Date() },
    },
  });

  if (existingInvite) {
    return {
      error: `An active invite already exists for ${email}. Use 'Resend Email' to send them the link again, or 'Revoke' then regenerate to create a new one.`,
      alreadyExists: true,
    };
  }

  // Generate token
  const { rawToken, tokenHash } = generateSecureToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
  const portalUrl = buildPortalUrl(rawToken);

  const invite = await prisma.buyerInvite.create({
    data: {
      organizationId: organization.id,
      orderId,
      email,
      buyerName: buyerName ?? null,
      tokenHash,
      expiresAt,
      portalUrl,
    },
  });

  // Send invite email
  const { subject, html } = buyerInviteEmail({
    buyerName: buyerName ?? email,
    factoryName: organization.name,
    poNumber: order.poNumber ?? "Your Order",
    portalUrl,
    expiresAt: expiresAt.toLocaleDateString("en-US", { dateStyle: "long" }),
  });

  await sendEmail({
    to: email,
    subject,
    html,
    organizationId: organization.id,
    orderId,
    buyerInviteId: invite.id,
    eventType: "INVITE_SENT",
  });

  revalidatePath(`/dashboard/orders/${orderId}`);
  return { success: true, magicLink: portalUrl };
}

// ─── Resend Buyer Invite ──────────────────────────────────────────────────────

export async function resendBuyerInvite(buyerInviteId: string) {
  const { organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only the organization owner can manage buyer invites." };
  }

  const oldInvite = await prisma.buyerInvite.findUnique({
    where: { id: buyerInviteId },
  });

  if (!oldInvite || oldInvite.organizationId !== organization.id) {
    return { error: "Invite not found." };
  }

  // Generate a fresh token — cannot recover old raw token from hash
  const { rawToken, tokenHash } = generateSecureToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const portalUrl = buildPortalUrl(rawToken);

  // Update invite with new token + URL
  const updatedInvite = await prisma.buyerInvite.update({
    where: { id: buyerInviteId },
    data: { tokenHash, expiresAt, portalUrl },
  });

  // Get the order for email context
  const order = oldInvite.orderId
    ? await prisma.order.findUnique({ where: { id: oldInvite.orderId } })
    : null;

  const { subject, html } = inviteResendEmail({
    buyerName: oldInvite.buyerName ?? oldInvite.email,
    factoryName: organization.name,
    poNumber: order?.poNumber ?? "Your Order",
    portalUrl,
    expiresAt: expiresAt.toLocaleDateString("en-US", { dateStyle: "long" }),
  });

  await sendEmail({
    to: oldInvite.email,
    subject,
    html,
    organizationId: organization.id,
    orderId: oldInvite.orderId ?? undefined,
    buyerInviteId: updatedInvite.id,
    eventType: "INVITE_RESENT",
  });

  if (oldInvite.orderId) {
    revalidatePath(`/dashboard/orders/${oldInvite.orderId}`);
  }

  return { success: true, magicLink: portalUrl };
}

// ─── Revoke Buyer Invite ──────────────────────────────────────────────────────

export async function revokeBuyerInvite(buyerInviteId: string) {
  const { organization, role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only the organization owner can revoke buyer invites." };
  }

  const invite = await prisma.buyerInvite.findUnique({
    where: { id: buyerInviteId },
  });

  if (!invite || invite.organizationId !== organization.id) {
    return { error: "Invite not found." };
  }

  // Soft-expire: the portal URL immediately shows "Link expired"
  await prisma.buyerInvite.update({
    where: { id: buyerInviteId },
    data: { expiresAt: new Date() },
  });

  if (invite.orderId) {
    revalidatePath(`/dashboard/orders/${invite.orderId}`);
  }

  return { success: true };
}

// ─── Get Buyer Invites For Order ──────────────────────────────────────────────

export async function getBuyerInvitesForOrder(orderId: string) {
  const { organization } = await getOrgContextWithRole();

  const invites = await prisma.buyerInvite.findMany({
    where: { organizationId: organization.id, orderId },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();
  return invites.map((inv) => ({
    id: inv.id,
    email: inv.email,
    buyerName: inv.buyerName,
    portalUrl: inv.portalUrl,
    expiresAt: inv.expiresAt,
    lastViewedAt: inv.lastViewedAt,
    viewCount: inv.viewCount,
    createdAt: inv.createdAt,
    status: inv.expiresAt > now ? ("active" as const) : ("expired" as const),
    // Never return tokenHash to the client
  }));
}

// ─── Verify Buyer Token (used by buyer portal page) ──────────────────────────

export async function verifyBuyerToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);

  const invite = await prisma.buyerInvite.findUnique({
    where: { tokenHash },
    include: {
      order: {
        include: {
          lineItems: {
            where: { deletedAt: null },
            include: {
              stageProgress: { orderBy: { loggedAt: "asc" } },
            },
          },
          documents: { orderBy: { uploadedAt: "desc" } },
        },
      },
      organization: { include: { subscription: true } },
    },
  });

  if (!invite) return { error: "Invalid or expired link." };
  if (new Date() > invite.expiresAt) return { error: "This link has expired. Please request a new one from your supplier." };
  if (!invite.order) return { error: "Order not found." };
  if (invite.order.deletedAt) return { error: "This order is no longer available." };

  // Update view tracking — fire and forget
  prisma.buyerInvite
    .update({
      where: { id: invite.id },
      data: { viewCount: { increment: 1 }, lastViewedAt: new Date() },
    })
    .catch(console.error);

  return {
    invite: {
      id: invite.id,
      buyerName: invite.buyerName,
      expiresAt: invite.expiresAt,
    },
    order: invite.order,
    organization: invite.organization,
  };
}

// ─── Notify Buyers of Progress ────────────────────────────────────────────────

export async function notifyBuyersOfProgress(
  orderId: string,
  info: { stageName: string; lineItemName?: string }
) {
  const activeInvites = await prisma.buyerInvite.findMany({
    where: { orderId, expiresAt: { gt: new Date() } },
  });

  if (activeInvites.length === 0) return;

  // Fetch order for progress computation
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      lineItems: {
        where: { deletedAt: null },
        include: { stageProgress: true },
      },
    },
  });

  if (!order) return;

  // Compute overall progress
  let totalQty = 0;
  let totalShipped = 0;

  for (const li of order.lineItems) {
    totalQty += li.totalQty;
    const staged: Record<string, number> = {};
    for (const log of li.stageProgress) {
      staged[log.stage] = (staged[log.stage] ?? 0) + log.quantity;
    }
    totalShipped += staged["SHIPPED"] ?? 0;
  }

  const percentComplete = totalQty > 0 ? Math.round((totalShipped / totalQty) * 100) : 0;

  // Build per-stage summary for the current reported stage
  const currentStage = info.stageName;
  const stylesSummary = order.lineItems.map((li) => {
    const staged: Record<string, number> = {};
    for (const log of li.stageProgress) {
      staged[log.stage] = (staged[log.stage] ?? 0) + log.quantity;
    }
    const stageQty = staged[currentStage] ?? 0;
    return {
      styleName: li.styleName,
      totalQty: li.totalQty,
      stageQty,
      pct: li.totalQty > 0 ? Math.round((stageQty / li.totalQty) * 100) : 0,
    };
  });

  const unitsAtStage = stylesSummary.reduce((s, x) => s + x.stageQty, 0);

  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

  const org = await prisma.organization.findUnique({ where: { id: order.organizationId } });

  for (const invite of activeInvites) {
    if (!invite.portalUrl) continue;

    // Rate limit: max 1 progress update email per buyer per 2 hours
    const recentLog = await prisma.notificationLog.findFirst({
      where: {
        buyerInviteId: invite.id,
        eventType: "PROGRESS_UPDATE",
        sentAt: { gt: twoHoursAgo },
        success: true,
      },
    });

    if (recentLog) continue; // skip — sent recently

    const { subject, html } = progressUpdateEmail({
      buyerName: invite.buyerName ?? invite.email,
      factoryName: org?.name ?? "Your Supplier",
      poNumber: order.poNumber ?? "Your Order",
      stageName: currentStage,
      unitsCompleted: unitsAtStage,
      totalUnits: totalQty,
      percentComplete,
      portalUrl: invite.portalUrl,
      stylesSummary,
    });

    await sendEmail({
      to: invite.email,
      subject,
      html,
      organizationId: order.organizationId,
      orderId,
      buyerInviteId: invite.id,
      eventType: "PROGRESS_UPDATE",
    });
  }
}

// ─── Notify Buyers of Order Update ───────────────────────────────────────────

export async function notifyBuyersOfOrderUpdate(
  orderId: string,
  changedFields: Array<{ field: string; from: string; to: string }>
) {
  if (changedFields.length === 0) return;

  const activeInvites = await prisma.buyerInvite.findMany({
    where: { orderId, expiresAt: { gt: new Date() } },
  });

  if (activeInvites.length === 0) return;

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return;

  const org = await prisma.organization.findUnique({ where: { id: order.organizationId } });

  for (const invite of activeInvites) {
    if (!invite.portalUrl) continue;

    const { subject, html } = orderUpdatedEmail({
      buyerName: invite.buyerName ?? invite.email,
      factoryName: org?.name ?? "Your Supplier",
      poNumber: order.poNumber ?? "Your Order",
      changedFields,
      portalUrl: invite.portalUrl,
    });

    await sendEmail({
      to: invite.email,
      subject,
      html,
      organizationId: order.organizationId,
      orderId,
      buyerInviteId: invite.id,
      eventType: "ORDER_UPDATED",
    });
  }
}
