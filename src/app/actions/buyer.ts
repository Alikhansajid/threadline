"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { sendEmail } from "@/lib/send-email";
import { OrgRole } from "@prisma/client";

/**
 * Invite a buyer to an order (Owner only).
 * If buyer already has a BuyerProfile account -> grant OrderBuyerAccess immediately.
 * Otherwise -> create a TeamInvite with role BUYER & orderId, then send invite email.
 */
export async function inviteBuyerToOrder(data: {
  orderId: string;
  email: string;
  buyerName?: string;
}) {
  const { orgId, organization, userId, role } = await getOrgContextWithRole();

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing." };
  }

  if (role !== "OWNER") {
    return { error: "Only the factory owner can invite buyers to orders." };
  }

  const order = await prisma.order.findFirst({
    where: { id: data.orderId, organizationId: organization.id, deletedAt: null },
  });

  if (!order) {
    return { error: "Order not found." };
  }

  const emailClean = data.email.trim().toLowerCase();

  // Step 1: Check if buyer already has an account (BuyerProfile)
  const existingProfile = await prisma.buyerProfile.findFirst({
    where: { email: emailClean },
  });

  if (existingProfile) {
    // Grant access directly
    await prisma.orderBuyerAccess.upsert({
      where: {
        orderId_buyerClerkUserId: {
          orderId: order.id,
          buyerClerkUserId: existingProfile.clerkUserId,
        },
      },
      create: {
        orderId: order.id,
        organizationId: organization.id,
        buyerClerkUserId: existingProfile.clerkUserId,
        buyerEmail: emailClean,
        grantedByUserId: userId,
      },
      update: {
        grantedByUserId: userId,
      },
    });

    // Send access notification email
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    try {
      await sendEmail({
        to: emailClean,
        subject: `${organization.name} granted you access to PO #${order.poNumber || order.buyerName}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a;">New Order Access Granted</h2>
            <p>Hi ${existingProfile.firstName || "there"},</p>
            <p><strong>${organization.name}</strong> has granted you live production access for order <strong>PO #${order.poNumber || order.buyerName}</strong>.</p>
            <p>You can view this order immediately in your Threadline Buyer Portal.</p>
            <a href="${appUrl}/buyer-portal" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 16px;">Go to Buyer Portal &rarr;</a>
          </div>
        `,
        organizationId: organization.id,
        orderId: order.id,
        eventType: "BUYER_ACCESS_GRANTED",
      });
    } catch (e) {
      console.error("Failed to send access email:", e);
    }

    return { success: true, alreadyRegistered: true };
  }

  // Step 2: Buyer doesn't have an account yet → Create TeamInvite with role BUYER
  const invite = await prisma.teamInvite.create({
    data: {
      organizationId: organization.id,
      orderId: order.id,
      invitedEmail: emailClean,
      invitedByUserId: userId,
      role: OrgRole.BUYER,
      status: "PENDING",
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const signUpUrl = `${appUrl}/sign-up`;

  try {
    await sendEmail({
      to: emailClean,
      subject: `${organization.name} shared order tracking for PO #${order.poNumber || order.buyerName} with you`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #0f172a;">Order Tracking Invitation</h2>
          <p>Hi ${data.buyerName || emailClean},</p>
          <p><strong>${organization.name}</strong> has shared live production tracking for order <strong>PO #${order.poNumber || order.buyerName}</strong> with you.</p>
          <p>Create your free Threadline account to track this order and future ones — no links needed.</p>
          <a href="${signUpUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 16px;">Create Account & View Order &rarr;</a>
        </div>
      `,
      organizationId: organization.id,
      orderId: order.id,
      eventType: "INVITE_SENT",
    });
  } catch (e) {
    console.error("Failed to send buyer invite email:", e);
  }

  return { success: true, alreadyRegistered: false };
}

/**
 * Accept a pending buyer invite when buyer registers/completes profile.
 */
export async function acceptBuyerInvite(
  inviteId: string,
  buyerClerkUserId: string,
  buyerEmail: string
) {
  const invite = await prisma.teamInvite.findUnique({
    where: { id: inviteId },
    include: { organization: true },
  });

  if (!invite || invite.status !== "PENDING") return;

  if (invite.orderId) {
    await prisma.orderBuyerAccess.upsert({
      where: {
        orderId_buyerClerkUserId: {
          orderId: invite.orderId,
          buyerClerkUserId,
        },
      },
      create: {
        orderId: invite.orderId,
        organizationId: invite.organizationId,
        buyerClerkUserId,
        buyerEmail,
        grantedByUserId: invite.invitedByUserId,
      },
      update: {},
    });
  }

  await prisma.teamInvite.update({
    where: { id: invite.id },
    data: { status: "ACCEPTED", acceptedAt: new Date() },
  });
}

/**
 * Get active buyer access grants for a specific order.
 */
export async function getBuyerAccessForOrder(orderId: string) {
  const { orgId, organization, role } = await getOrgContextWithRole();
  if (role !== "OWNER") return { activeAccesses: [], pendingInvites: [] };

  const accesses = await prisma.orderBuyerAccess.findMany({
    where: { orderId, organizationId: organization.id },
    include: {
      buyer: true,
    },
    orderBy: { grantedAt: "desc" },
  });

  const pendingInvites = await prisma.teamInvite.findMany({
    where: {
      orderId,
      organizationId: organization.id,
      role: OrgRole.BUYER,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  return {
    activeAccesses: accesses.map((a) => ({
      id: a.id,
      buyerClerkUserId: a.buyerClerkUserId,
      email: a.buyerEmail,
      companyName: a.buyer.companyName || "N/A",
      firstName: a.buyer.firstName || "",
      lastName: a.buyer.lastName || "",
      grantedAt: a.grantedAt.toISOString(),
      status: "Active" as const,
    })),
    pendingInvites: pendingInvites.map((p) => ({
      id: p.id,
      email: p.invitedEmail,
      createdAt: p.createdAt.toISOString(),
      expiresAt: p.expiresAt.toISOString(),
      status: "Pending" as const,
    })),
  };
}

/**
 * Revoke buyer access to an order.
 */
export async function revokeBuyerAccess(orderId: string, buyerClerkUserId: string) {
  const { orgId, organization, role } = await getOrgContextWithRole();
  if (role !== "OWNER") {
    return { error: "Only the factory owner can revoke buyer access." };
  }

  try {
    await prisma.orderBuyerAccess.delete({
      where: {
        orderId_buyerClerkUserId: {
          orderId,
          buyerClerkUserId,
        },
      },
    });
    return { success: true };
  } catch (e: any) {
    return { error: e.message || "Failed to revoke buyer access." };
  }
}

/**
 * Notify buyers connected to an order when progress is logged.
 * Rate limited to max 1 email per buyer per order per 2 hours.
 */
export async function notifyBuyersOfProgress(orderId: string, details?: { stageName?: string }) {
  try {
    const accessList = await prisma.orderBuyerAccess.findMany({
      where: { orderId },
      include: {
        buyer: true,
        order: { select: { poNumber: true, buyerName: true } },
        organization: { select: { name: true } },
      },
    });

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

    for (const access of accessList) {
      // Rate limit check in NotificationLog
      const recentNotif = await prisma.notificationLog.findFirst({
        where: {
          organizationId: access.organizationId,
          orderId: access.orderId,
          recipient: access.buyerEmail,
          eventType: "PROGRESS_UPDATE",
          sentAt: { gt: twoHoursAgo },
        },
      });

      if (recentNotif) continue; // Rate limited

      const po = access.order.poNumber ? `PO #${access.order.poNumber}` : access.order.buyerName;
      const stageInfo = details?.stageName ? ` in stage "${details.stageName}"` : "";

      await sendEmail({
        to: access.buyerEmail,
        subject: `${access.organization.name} updated production progress for ${po}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a;">Production Progress Update</h2>
            <p>Hi ${access.buyer.firstName || "there"},</p>
            <p><strong>${access.organization.name}</strong> just logged new progress for order <strong>${po}</strong>${stageInfo}.</p>
            <p>Log into your Buyer Portal to view updated metrics and stage progress.</p>
            <a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/buyer-portal" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 16px;">View Order Progress &rarr;</a>
          </div>
        `,
        organizationId: access.organizationId,
        orderId: access.orderId,
        eventType: "PROGRESS_UPDATE",
      });
    }
  } catch (e) {
    console.error("notifyBuyersOfProgress error:", e);
  }
}

/**
 * Notify buyers connected to an order when order details are updated.
 * Rate limited to max 1 email per buyer per order per 2 hours.
 */
export async function notifyBuyersOfOrderUpdate(orderId: string, changedFields?: string[]) {
  try {
    const accessList = await prisma.orderBuyerAccess.findMany({
      where: { orderId },
      include: {
        buyer: true,
        order: { select: { poNumber: true, buyerName: true } },
        organization: { select: { name: true } },
      },
    });

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

    for (const access of accessList) {
      const recentNotif = await prisma.notificationLog.findFirst({
        where: {
          organizationId: access.organizationId,
          orderId: access.orderId,
          recipient: access.buyerEmail,
          eventType: "ORDER_UPDATED",
          sentAt: { gt: twoHoursAgo },
        },
      });

      if (recentNotif) continue; // Rate limited

      const po = access.order.poNumber ? `PO #${access.order.poNumber}` : access.order.buyerName;
      const changesText = changedFields && changedFields.length > 0 ? ` (${changedFields.join(", ")})` : "";

      await sendEmail({
        to: access.buyerEmail,
        subject: `${access.organization.name} updated details for order ${po}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a;">Order Details Updated</h2>
            <p>Hi ${access.buyer.firstName || "there"},</p>
            <p><strong>${access.organization.name}</strong> updated order details for <strong>${po}</strong>${changesText}.</p>
            <p>Check your Buyer Portal for full updated order details.</p>
            <a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/buyer-portal" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 16px;">View Buyer Portal &rarr;</a>
          </div>
        `,
        organizationId: access.organizationId,
        orderId: access.orderId,
        eventType: "ORDER_UPDATED",
      });
    }
  } catch (e) {
    console.error("notifyBuyersOfOrderUpdate error:", e);
  }
}
