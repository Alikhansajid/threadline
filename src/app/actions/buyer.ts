"use server";

// Re-compiled Prisma Client for BuyerProfile schema updates
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { sendEmail } from "@/lib/send-email";
import { OrgRole } from "@prisma/client";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export async function inviteBuyerToOrder(data: {
  orderId: string;
  email: string;
  buyerName?: string;
}) {
  const { organization, userId, role } = await getOrgContextWithRole();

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

  const existingProfile = await prisma.buyerProfile.findFirst({
    where: { email: emailClean },
  });

  if (existingProfile) {
    await prisma.orderBuyerAccess.upsert({
      where: {
        orderId_buyerUserId: {
          orderId: order.id,
          buyerUserId: existingProfile.userId,
        },
      },
      create: {
        orderId: order.id,
        organizationId: organization.id,
        buyerUserId: existingProfile.userId,
        buyerEmail: emailClean,
        grantedByUserId: userId,
      },
      update: {
        grantedByUserId: userId,
      },
    });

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

  await prisma.teamInvite.create({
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

export async function acceptBuyerInvite(
  inviteId: string,
  buyerUserId: string,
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
        orderId_buyerUserId: {
          orderId: invite.orderId,
          buyerUserId,
        },
      },
      create: {
        orderId: invite.orderId,
        organizationId: invite.organizationId,
        buyerUserId,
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

export async function getBuyerAccessForOrder(orderId: string) {
  const { organization, role } = await getOrgContextWithRole();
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
      buyerUserId: a.buyerUserId,
      email: a.buyerEmail,
      companyName: a.buyer.companyName || "N/A",
      firstName: a.buyer.firstName || "",
      lastName: a.buyer.lastName || "",
      phone: a.buyer.phone || "",
      location: a.buyer.location || a.buyer.country || "",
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

export async function revokeBuyerAccess(orderId: string, buyerUserId: string) {
  const { role } = await getOrgContextWithRole();
  if (role !== "OWNER") {
    return { error: "Only the factory owner can revoke buyer access." };
  }

  try {
    await prisma.orderBuyerAccess.delete({
      where: {
        orderId_buyerUserId: {
          orderId,
          buyerUserId,
        },
      },
    });
    return { success: true };
  } catch (e: any) {
    return { error: e.message || "Failed to revoke buyer access." };
  }
}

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
      const recentNotif = await prisma.notificationLog.findFirst({
        where: {
          organizationId: access.organizationId,
          orderId: access.orderId,
          recipient: access.buyerEmail,
          eventType: "PROGRESS_UPDATE",
          sentAt: { gt: twoHoursAgo },
        },
      });

      if (recentNotif) continue;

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

      if (recentNotif) continue;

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

export async function saveBuyerProfileAction(data: {
  companyName: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  country?: string;
  location?: string;
  businessType?: string;
}) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated" };

  const userId = session.user.id;
  const userEmail = session.user.email?.toLowerCase();
  if (!userEmail) return { error: "No email associated with session." };

  if (!data.companyName || !data.companyName.trim()) {
    return { error: "Company name is required." };
  }

  try {
    const profile = await prisma.buyerProfile.upsert({
      where: { userId },
      create: {
        userId,
        email: userEmail,
        companyName: data.companyName.trim(),
        firstName: data.firstName?.trim() || session.user.firstName || null,
        lastName: data.lastName?.trim() || session.user.lastName || null,
        phone: data.phone?.trim() || null,
        country: data.country?.trim() || null,
        location: data.location?.trim() || null,
        businessType: data.businessType?.trim() || null,
      },
      update: {
        email: userEmail,
        companyName: data.companyName.trim(),
        firstName: data.firstName?.trim() || session.user.firstName || null,
        lastName: data.lastName?.trim() || session.user.lastName || null,
        phone: data.phone?.trim() || null,
        country: data.country?.trim() || null,
        location: data.location?.trim() || null,
        businessType: data.businessType?.trim() || null,
      },
    });

    if (data.firstName || data.lastName) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          firstName: data.firstName?.trim() || session.user.firstName || undefined,
          lastName: data.lastName?.trim() || session.user.lastName || undefined,
        },
      });
    }

    revalidatePath("/buyer-portal");
    return { success: true, profile };
  } catch (error: any) {
    console.error("Save Buyer Profile Error:", error);
    return { error: error?.message || "Failed to save buyer profile." };
  }
}

export async function getBuyerProfileAction() {
  const session = await auth();
  if (!session?.user?.id) return null;

  return await prisma.buyerProfile.findUnique({
    where: { userId: session.user.id },
  });
}

