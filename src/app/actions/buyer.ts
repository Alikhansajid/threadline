"use server";

// Re-compiled Prisma Client for BuyerProfile schema updates
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { sendEmail } from "@/lib/send-email";
import { OrgRole } from "@prisma/client";
import { managesOffice } from "@/lib/team-access";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

async function buyerManager(context: Awaited<ReturnType<typeof getOrgContextWithRole>>, orderId: string) {
  if (typeof orderId !== "string" || !orderId) return false;
  if (managesOffice(context)) return true;
  if (!context.ledTeamIds.length) return false;
  return !!await prisma.teamAllocation.findFirst({
    where: { organizationId: context.organization.id, orderId, teamId: { in: context.ledTeamIds },
      order: { deletedAt: null } },
  });
}

export async function inviteBuyerToOrder(data: {
  orderId: string;
  email: string;
  buyerName?: string;
}) {
  const context = await getOrgContextWithRole();
  const { organization, userId } = context;

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing." };
  }

  if (!await buyerManager(context, data.orderId)) {
    return { error: "Only management or the responsible team leader can invite buyers." };
  }

  const order = await prisma.order.findFirst({
    where: { id: data.orderId, organizationId: organization.id, deletedAt: null },
  });

  if (!order) {
    return { error: "Order not found." };
  }

  const parsed = z.string().trim().toLowerCase().email().max(254).safeParse(data.email);
  if (!parsed.success) return { error: "Invalid buyer email." };
  const emailClean = parsed.data;

  let existingProfile = await prisma.buyerProfile.findFirst({
    where: { email: emailClean },
  });

  if (!existingProfile) {
    const userWithEmail = await prisma.user.findUnique({
      where: { email: emailClean },
    });
    if (userWithEmail) {
      existingProfile = await prisma.buyerProfile.create({
        data: {
          userId: userWithEmail.id,
          email: emailClean,
          firstName: userWithEmail.firstName,
          lastName: userWithEmail.lastName,
          companyName: "Partner Buyer",
        },
      });
    }
  }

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
        status: "PENDING",
      },
      update: {
        grantedByUserId: userId,
        status: "PENDING",
      },
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    try {
      await sendEmail({
        to: emailClean,
        subject: `${organization.name} shared PO #${order.poNumber || order.buyerName} with you`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a;">New Order Shared With You</h2>
            <p>Hi ${existingProfile.firstName || "there"},</p>
            <p><strong>${organization.name}</strong> has shared production order <strong>PO #${order.poNumber || order.buyerName}</strong> with your account.</p>
            <p>Review the order details and click <strong>Accept Order</strong> in your Buyer Portal dashboard to begin tracking production milestones and documentation.</p>
            <a href="${appUrl}/buyer-portal" style="display: inline-block; background-color: #8BC53D; color: #011207; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 16px;">Open Buyer Portal to Accept &rarr;</a>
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

  const token = crypto.randomBytes(32).toString("hex");
  await prisma.teamInvite.create({
    data: {
      organizationId: organization.id,
      orderId: order.id,
      invitedEmail: emailClean,
      invitedByUserId: userId,
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      role: OrgRole.BUYER,
      status: "PENDING",
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const signUpUrl = `${appUrl}/invite-accept?token=${token}`;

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

export async function getBuyerAccessForOrder(orderId: string) {
  const context = await getOrgContextWithRole();
  const { organization } = context;
  if (!await buyerManager(context, orderId)) return { activeAccesses: [], pendingInvites: [] };

  const accesses = await prisma.orderBuyerAccess.findMany({
    where: { orderId, organizationId: organization.id, status: { in: ["PENDING", "ACCEPTED"] } },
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
      status: a.status === "PENDING" ? "Pending" as const : "Active" as const,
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
  const context = await getOrgContextWithRole();
  const { organization } = context;
  if (!await buyerManager(context, orderId)) {
    return { error: "Only management or the responsible team leader can revoke buyer access." };
  }

  try {
    const removed = await prisma.orderBuyerAccess.deleteMany({
      where: { orderId, buyerUserId, organizationId: organization.id },
    });
    if (!removed.count) return { error: "Buyer share not found." };
    return { success: true };
  } catch {
    return { error: "Failed to revoke buyer access." };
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
  } catch (error) {
    console.error("Save Buyer Profile Error:", error);
    return { error: "Failed to save buyer profile." };
  }
}

export async function getBuyerProfileAction() {
  const session = await auth();
  if (!session?.user?.id) return null;

  return await prisma.buyerProfile.findUnique({
    where: { userId: session.user.id },
  });
}

async function decideShare(accessId: string, accept: boolean) {
  const userId = (await auth())?.user?.id;
  if (!userId) return { error: "Unauthorized" };
  if (!accessId || typeof accessId !== "string") return { error: "Invalid share." };
  const result = await prisma.orderBuyerAccess.updateMany({
    where: {
      id: accessId, buyerUserId: userId, status: "PENDING", order: { deletedAt: null },
    },
    data: accept
      ? { status: "ACCEPTED", acceptedAt: new Date(), declinedAt: null }
      : { status: "DECLINED", declinedAt: new Date(), acceptedAt: null },
  });
  if (result.count !== 1) return { error: "This share is no longer pending." };
  revalidatePath("/buyer-portal");
  return { success: true };
}

export async function acceptSharedOrder(accessId: string) {
  return decideShare(accessId, true);
}

export async function declineSharedOrder(accessId: string) {
  return decideShare(accessId, false);
}

/**
 * Retrieve complete documentation (Invoices, Order Documents, Packing Lists, Export Packages)
 * for an order that the buyer has accepted.
 */
export async function getOrderInvoicesAndDocs(orderId: string) {
  const session = await auth();
  if (!session?.user?.id || !session?.user?.email) {
    return { error: "Unauthorized" };
  }

  const userId = session.user.id;
  const [order, buyerAccess] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      include: {
        organization: true,
        documents: { orderBy: { createdAt: "desc" } },
        packingLists: {
          include: { cartons: true },
          orderBy: { createdAt: "desc" },
        },
        exportPackages: { orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.orderBuyerAccess.findFirst({
      where: {
        orderId,
        buyerUserId: userId,
        status: "ACCEPTED",
      },
    }),
  ]);

  if (!order || order.deletedAt) {
    return { error: "Order not found" };
  }

  const isOwner = session.user.organizationId === order.organizationId && session.user.role === "OWNER" &&
    (await getOrgContextWithRole()).isOwner;
  if (!isOwner && buyerAccess?.organizationId !== order.organizationId) {
    return { error: "Access denied to this order's documentation" };
  }

  // Fetch invoices linked to this order
  const invoices = await prisma.invoiceRecord.findMany({
    where: {
      organizationId: order.organizationId,
      orderId: order.id,
    },
    orderBy: { createdAt: "desc" },
  });

  return {
    success: true,
    data: {
      order: {
        id: order.id,
        buyerName: order.buyerName,
        poNumber: order.poNumber,
        deadline: order.deadline,
        organizationName: order.organization.name,
      },
      invoices,
      documents: order.documents,
      packingLists: order.packingLists,
      exportPackages: order.exportPackages,
    },
  };
}

