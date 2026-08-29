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
            <a href="${appUrl}/dashboard/buyer-mode" style="display: inline-block; background-color: #8BC53D; color: #011207; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 16px;">Open Buyer Portal to Accept &rarr;</a>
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

/**
 * Fetch all orders shared by other Threadline factories to the current buyer.
 * Divides into 'pending' (awaiting buyer acceptance) and 'accepted' (active tracking).
 */
export async function getSharedOrdersForBuyer() {
  const session = await auth();
  if (!session?.user?.id || !session?.user?.email) {
    return { pending: [], accepted: [] };
  }

  const userId = session.user.id;
  const email = session.user.email.toLowerCase();

  // Re-link any access granted to this email address to this userId
  await prisma.orderBuyerAccess.updateMany({
    where: { buyerEmail: email, buyerUserId: { not: userId } },
    data: { buyerUserId: userId },
  });

  const accesses = await prisma.orderBuyerAccess.findMany({
    where: {
      OR: [{ buyerUserId: userId }, { buyerEmail: email }],
      order: { deletedAt: null },
    },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          location: true,
          productType: true,
        },
      },
      order: {
        include: {
          stages: { orderBy: { sequence: "asc" } },
          lineItems: {
            where: { deletedAt: null },
            include: {
              stageProgress: {
                include: { orderStage: true },
                orderBy: { loggedAt: "asc" },
              },
            },
          },
          documents: { orderBy: { createdAt: "desc" } },
        },
      },
    },
    orderBy: { grantedAt: "desc" },
  });

  const pending = accesses.filter((a) => a.status === "PENDING");
  const accepted = accesses.filter((a) => a.status === "ACCEPTED" || !a.status);

  return { pending, accepted };
}

/**
 * Accept an incoming shared order from another factory.
 */
export async function acceptSharedOrder(accessId: string) {
  const session = await auth();
  if (!session?.user?.id || !session?.user?.email) {
    return { error: "Unauthorized" };
  }

  const access = await prisma.orderBuyerAccess.findUnique({
    where: { id: accessId },
    include: { order: true, organization: true },
  });

  if (!access) {
    return { error: "Shared order access not found" };
  }

  const userEmail = session.user.email.toLowerCase();
  if (access.buyerUserId !== session.user.id && access.buyerEmail.toLowerCase() !== userEmail) {
    return { error: "You are not authorized to accept this order" };
  }

  // Ensure buyer profile exists for user
  await prisma.buyerProfile.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      email: userEmail,
      firstName: session.user.firstName || session.user.name?.split(" ")[0] || "Buyer",
      lastName: session.user.lastName || session.user.name?.split(" ").slice(1).join(" ") || "",
      companyName: session.user.orgName || "Sourcing Buyer",
    },
    update: {},
  });

  const updated = await prisma.orderBuyerAccess.update({
    where: { id: accessId },
    data: {
      status: "ACCEPTED",
      acceptedAt: new Date(),
      buyerUserId: session.user.id,
    },
    include: {
      organization: true,
      order: {
        include: {
          stages: { orderBy: { sequence: "asc" } },
          lineItems: {
            include: { stageProgress: { include: { orderStage: true } } },
          },
          documents: true,
        },
      },
    },
  });

  revalidatePath("/dashboard/buyer-mode");
  revalidatePath("/buyer-portal");
  revalidatePath(`/buyer-portal/orders/${access.orderId}`);

  return { success: true, data: updated };
}

/**
 * Decline an incoming shared order from another factory.
 */
export async function declineSharedOrder(accessId: string) {
  const session = await auth();
  if (!session?.user?.id || !session?.user?.email) {
    return { error: "Unauthorized" };
  }

  const access = await prisma.orderBuyerAccess.findUnique({
    where: { id: accessId },
  });

  if (!access) {
    return { error: "Shared order access not found" };
  }

  const userEmail = session.user.email.toLowerCase();
  if (access.buyerUserId !== session.user.id && access.buyerEmail.toLowerCase() !== userEmail) {
    return { error: "You are not authorized to decline this order" };
  }

  await prisma.orderBuyerAccess.update({
    where: { id: accessId },
    data: {
      status: "DECLINED",
      declinedAt: new Date(),
    },
  });

  revalidatePath("/dashboard/buyer-mode");
  revalidatePath("/buyer-portal");

  return { success: true };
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
  const userEmail = session.user.email.toLowerCase();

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
        OR: [{ buyerUserId: userId }, { buyerEmail: userEmail }],
        status: "ACCEPTED",
      },
    }),
  ]);

  if (!order) {
    return { error: "Order not found" };
  }

  const isOwner = session.user.organizationId === order.organizationId;
  if (!isOwner && !buyerAccess) {
    return { error: "Access denied to this order's documentation" };
  }

  // Fetch invoices linked to this order
  const invoices = await prisma.invoiceRecord.findMany({
    where: {
      organizationId: order.organizationId,
      OR: [
        { orderId: order.id },
        ...(order.poNumber ? [{ poNumber: order.poNumber }] : []),
      ],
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

