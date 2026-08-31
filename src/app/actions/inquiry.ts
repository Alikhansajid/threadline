"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { InquiryStatus, Incoterm, OrgRole } from "@prisma/client";

// Valid State Transitions
const VALID_TRANSITIONS: Record<InquiryStatus, InquiryStatus[]> = {
  DRAFT: ["SUBMITTED", "CANCELLED"],
  SUBMITTED: ["UNDER_REVIEW", "ASSIGNED", "REJECTED", "CANCELLED"],
  UNDER_REVIEW: ["ASSIGNED", "IN_PROGRESS", "REJECTED", "CANCELLED"],
  ASSIGNED: ["IN_PROGRESS", "AWAITING_APPROVAL", "CANCELLED"],
  IN_PROGRESS: ["AWAITING_APPROVAL", "ASSIGNED", "CANCELLED"],
  AWAITING_APPROVAL: ["APPROVED", "CHANGES_REQUESTED", "CANCELLED"],
  CHANGES_REQUESTED: ["IN_PROGRESS", "AWAITING_APPROVAL", "CANCELLED"],
  APPROVED: ["SENT_TO_BUYER", "CANCELLED"],
  SENT_TO_BUYER: ["ACCEPTED", "BUYER_CHANGE_REQUESTED", "REJECTED", "CLOSED"],
  BUYER_CHANGE_REQUESTED: ["IN_PROGRESS", "ASSIGNED", "AWAITING_APPROVAL", "CANCELLED"],
  ACCEPTED: ["CLOSED"],
  REJECTED: ["CLOSED"],
  CLOSED: [],
  CANCELLED: [],
  OPEN: ["SUBMITTED", "IN_PROGRESS", "QUOTED", "DECLINED"],
  QUOTED: ["ACCEPTED", "DECLINED"],
  DECLINED: ["CLOSED"],
  EXPIRED: ["CLOSED"],
};

export type ActionResponse<T = any> = {
  success?: boolean;
  data?: T;
  error?: string;
};

// -------------------------------------------------------------
// FACTORY LOOKUP BY OWNER EMAIL
// -------------------------------------------------------------

export async function lookupFactoryByOwnerEmail(ownerEmail: string): Promise<
  ActionResponse<{
    id: string;
    name: string;
    location: string;
    productType: string;
    ownerName: string;
    ownerEmail: string;
  }>
> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const normalized = (ownerEmail || "").trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { error: "Please provide a valid email address." };
  }

  try {
    const membership = await prisma.orgMembership.findFirst({
      where: {
        user: {
          email: {
            equals: normalized,
            mode: "insensitive",
          },
        },
        role: OrgRole.OWNER,
        deletedAt: null,
      },
      include: {
        organization: true,
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!membership || !membership.organization) {
      return {
        error: "This factory does not exist on our systems. Please verify the owner's email.",
      };
    }

    // Prevent selecting own organization
    if (session.user.organizationId && membership.organizationId === session.user.organizationId) {
      return {
        error: "You cannot select your own organization as an inquiry recipient.",
      };
    }

    const org = membership.organization;
    const user = membership.user;
    const ownerName =
      `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email;

    return {
      success: true,
      data: {
        id: org.id,
        name: org.name,
        location: org.location || "Export Factory",
        productType: org.productType || "Apparel & Garments",
        ownerName,
        ownerEmail: user.email,
      },
    };
  } catch (err: any) {
    console.error("lookupFactoryByOwnerEmail error:", err);
    return { error: "Failed to search for factory. Please try again." };
  }
}

// Helper to generate sequential Inquiry Number (e.g. INQ-2026-0001)
async function generateInquiryNumber(organizationId: string): Promise<string> {
  const currentYear = new Date().getFullYear();
  const prefix = `INQ-${currentYear}-`;
  const count = await prisma.inquiry.count({
    where: {
      inquiryNumber: { startsWith: prefix },
    },
  });
  return `${prefix}${(count + 1).toString().padStart(4, "0")}`;
}

// -------------------------------------------------------------
// 1. BUYER ACTIONS
// -------------------------------------------------------------

export async function createOrUpdateDraftInquiry(payload: {
  id?: string;
  organizationId: string;
  title: string;
  referenceNumber?: string;
  inquiryType?: string;
  productCategory?: string;
  targetTotalQty?: number;
  targetDeliveryDate?: string;
  requiredExFactoryDate?: string;
  destinationCountry?: string;
  destinationPort?: string;
  currency?: string;
  priority?: "NORMAL" | "HIGH" | "URGENT";
  incoterm?: Incoterm;
  paymentTerms?: string;
  notes?: string;
  technicalSpecs?: any;
  commercialRequirements?: any;
  styles?: Array<{
    id?: string;
    buyerStyleCode: string;
    productName: string;
    productCategory?: string;
    garmentDescription?: string;
    fabricComposition?: string;
    fabricType?: string;
    gsm?: number;
    color?: string;
    colorReferences?: string;
    sizeRange?: string;
    quantity: number;
    targetPrice?: number;
    requestedMoq?: number;
    sizeBreakdown?: any;
    colorBreakdown?: any;
    packagingRequirements?: string;
    labelRequirements?: string;
    specialInstructions?: string;
    technicalSpecs?: any;
  }>;
  attachments?: Array<{
    fileName: string;
    fileType: string;
    fileSize: number;
    r2Key: string;
    visibility?: string;
  }>;
}): Promise<ActionResponse<{ id: string; inquiryNumber: string; status: InquiryStatus }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Authentication required to create an inquiry." };
  }

  const buyerUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { buyerProfile: true },
  });

  if (!buyerUser) {
    return { error: "User profile not found." };
  }

  // Prevent submitting an inquiry to one's own factory organization
  if (session.user.organizationId && payload.organizationId === session.user.organizationId) {
    return { error: "You cannot create or send an inquiry to your own organization." };
  }

  const buyerName = buyerUser.buyerProfile?.companyName ||
    `${buyerUser.firstName || ""} ${buyerUser.lastName || ""}`.trim() ||
    buyerUser.email || "Buyer";
  const buyerEmail = buyerUser.email || "";

  try {
    if (payload.id) {
      // Update existing draft
      const existing = await prisma.inquiry.findUnique({
        where: { id: payload.id },
      });

      if (!existing) return { error: "Inquiry not found." };
      if (existing.buyerUserId !== session.user.id) {
        return { error: "You can only edit your own inquiries." };
      }
      if (existing.status !== "DRAFT" && existing.status !== "BUYER_CHANGE_REQUESTED") {
        return { error: `Cannot modify inquiry in ${existing.status} status directly.` };
      }

      await prisma.$transaction(async (tx) => {
        await tx.inquiry.update({
          where: { id: payload.id },
          data: {
            title: payload.title,
            referenceNumber: payload.referenceNumber,
            inquiryType: payload.inquiryType,
            productCategory: payload.productCategory,
            targetTotalQty: payload.targetTotalQty || 0,
            targetDeliveryDate: payload.targetDeliveryDate ? new Date(payload.targetDeliveryDate) : null,
            requiredExFactoryDate: payload.requiredExFactoryDate ? new Date(payload.requiredExFactoryDate) : null,
            destinationCountry: payload.destinationCountry,
            destinationPort: payload.destinationPort,
            currency: payload.currency || "USD",
            priority: payload.priority || "NORMAL",
            incoterm: payload.incoterm,
            paymentTerms: payload.paymentTerms,
            notes: payload.notes,
            technicalSpecs: payload.technicalSpecs || {},
            commercialRequirements: payload.commercialRequirements || {},
          },
        });

        // Recreate styles
        if (payload.styles && payload.styles.length > 0) {
          await tx.inquiryStyle.deleteMany({ where: { inquiryId: payload.id } });
          await tx.inquiryStyle.createMany({
            data: payload.styles.map((s) => ({
              inquiryId: payload.id!,
              buyerStyleCode: s.buyerStyleCode || "STYLE-1",
              productName: s.productName,
              productCategory: s.productCategory || payload.productCategory,
              garmentDescription: s.garmentDescription,
              fabricComposition: s.fabricComposition,
              fabricType: s.fabricType,
              gsm: s.gsm ? Number(s.gsm) : null,
              color: s.color,
              colorReferences: s.colorReferences,
              sizeRange: s.sizeRange,
              quantity: Number(s.quantity) || 0,
              targetPrice: s.targetPrice ? Number(s.targetPrice) : null,
              requestedMoq: s.requestedMoq ? Number(s.requestedMoq) : null,
              sizeBreakdown: s.sizeBreakdown || {},
              colorBreakdown: s.colorBreakdown || {},
              packagingRequirements: s.packagingRequirements,
              labelRequirements: s.labelRequirements,
              specialInstructions: s.specialInstructions,
              technicalSpecs: s.technicalSpecs || {},
            })),
          });
        }

        // Add any new attachments
        if (payload.attachments && payload.attachments.length > 0) {
          await tx.inquiryAttachment.createMany({
            data: payload.attachments.map((a) => ({
              inquiryId: payload.id!,
              fileName: a.fileName,
              fileType: a.fileType,
              fileSize: a.fileSize,
              r2Key: a.r2Key,
              uploadedByUserId: session.user.id,
              visibility: a.visibility || "BUYER_VISIBLE",
            })),
          });
        }

        await tx.inquiryActivityEvent.create({
          data: {
            inquiryId: payload.id!,
            action: "DRAFT_UPDATED",
            actorUserId: session.user.id,
            actorName: buyerName,
            actorRole: "BUYER",
            details: { title: payload.title, styleCount: payload.styles?.length || 0 },
          },
        });
      });

      return {
        success: true,
        data: { id: existing.id, inquiryNumber: existing.inquiryNumber, status: existing.status },
      };
    } else {
      // Create new draft
      const inquiryNumber = await generateInquiryNumber(payload.organizationId);

      const created = await prisma.$transaction(async (tx) => {
        const inq = await tx.inquiry.create({
          data: {
            organizationId: payload.organizationId,
            buyerUserId: session.user.id,
            buyerProfileId: buyerUser.buyerProfile?.id || null,
            inquiryNumber,
            buyerName,
            buyerEmail,
            title: payload.title || `Inquiry ${inquiryNumber}`,
            referenceNumber: payload.referenceNumber,
            inquiryType: payload.inquiryType || "NEW_INQUIRY",
            productCategory: payload.productCategory,
            targetTotalQty: payload.targetTotalQty || 0,
            targetDeliveryDate: payload.targetDeliveryDate ? new Date(payload.targetDeliveryDate) : null,
            requiredExFactoryDate: payload.requiredExFactoryDate ? new Date(payload.requiredExFactoryDate) : null,
            destinationCountry: payload.destinationCountry,
            destinationPort: payload.destinationPort,
            currency: payload.currency || "USD",
            priority: payload.priority || "NORMAL",
            incoterm: payload.incoterm,
            paymentTerms: payload.paymentTerms,
            notes: payload.notes,
            status: "DRAFT",
            technicalSpecs: payload.technicalSpecs || {},
            commercialRequirements: payload.commercialRequirements || {},
          },
        });

        if (payload.styles && payload.styles.length > 0) {
          await tx.inquiryStyle.createMany({
            data: payload.styles.map((s) => ({
              inquiryId: inq.id,
              buyerStyleCode: s.buyerStyleCode || "STYLE-1",
              productName: s.productName,
              productCategory: s.productCategory || payload.productCategory,
              garmentDescription: s.garmentDescription,
              fabricComposition: s.fabricComposition,
              fabricType: s.fabricType,
              gsm: s.gsm ? Number(s.gsm) : null,
              color: s.color,
              colorReferences: s.colorReferences,
              sizeRange: s.sizeRange,
              quantity: Number(s.quantity) || 0,
              targetPrice: s.targetPrice ? Number(s.targetPrice) : null,
              requestedMoq: s.requestedMoq ? Number(s.requestedMoq) : null,
              sizeBreakdown: s.sizeBreakdown || {},
              colorBreakdown: s.colorBreakdown || {},
              packagingRequirements: s.packagingRequirements,
              labelRequirements: s.labelRequirements,
              specialInstructions: s.specialInstructions,
              technicalSpecs: s.technicalSpecs || {},
            })),
          });
        }

        if (payload.attachments && payload.attachments.length > 0) {
          await tx.inquiryAttachment.createMany({
            data: payload.attachments.map((a) => ({
              inquiryId: inq.id,
              fileName: a.fileName,
              fileType: a.fileType,
              fileSize: a.fileSize,
              r2Key: a.r2Key,
              uploadedByUserId: session.user.id,
              visibility: a.visibility || "BUYER_VISIBLE",
            })),
          });
        }

        await tx.inquiryActivityEvent.create({
          data: {
            inquiryId: inq.id,
            action: "INQUIRY_CREATED",
            actorUserId: session.user.id,
            actorName: buyerName,
            actorRole: "BUYER",
            details: { title: payload.title, status: "DRAFT" },
          },
        });

        return inq;
      });

      return {
        success: true,
        data: { id: created.id, inquiryNumber: created.inquiryNumber, status: created.status },
      };
    }
  } catch (err: any) {
    return { error: err.message || "Failed to save draft inquiry." };
  }
}

export async function submitInquiry(inquiryId: string): Promise<ActionResponse<{ inquiryNumber: string }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: { styles: true, organization: true },
    });

    if (!inquiry) return { error: "Inquiry not found." };
    if (inquiry.buyerUserId !== session.user.id) {
      return { error: "You can only submit your own inquiries." };
    }
    if (session.user.organizationId && inquiry.organizationId === session.user.organizationId) {
      return { error: "You cannot submit an inquiry to your own organization." };
    }
    if (inquiry.status !== "DRAFT" && inquiry.status !== "BUYER_CHANGE_REQUESTED") {
      return { error: `Inquiry is already in ${inquiry.status} status.` };
    }

    if (!inquiry.styles || inquiry.styles.length === 0) {
      return { error: "At least one product / style must be added before submitting." };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const inq = await tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId,
          action: "INQUIRY_SUBMITTED",
          actorUserId: session.user.id,
          actorName: inquiry.buyerName,
          actorRole: "BUYER",
          details: {
            totalQuantity: inquiry.targetTotalQty,
            stylesCount: inquiry.styles.length,
          },
        },
      });

      return inq;
    });

    revalidatePath("/buyer-portal/inquiries");
    revalidatePath("/dashboard/inquiries");

    return { success: true, data: { inquiryNumber: updated.inquiryNumber } };
  } catch (err: any) {
    return { error: err.message || "Failed to submit inquiry." };
  }
}

export async function getBuyerInquiries(): Promise<ActionResponse<any[]>> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const email = session.user.email?.toLowerCase();
    const inquiries = await prisma.inquiry.findMany({
      where: {
        OR: [
          { buyerUserId: session.user.id },
          ...(email ? [{ buyerEmail: email }] : []),
        ],
      },
      include: {
        organization: {
          select: { id: true, name: true, location: true },
        },
        styles: true,
        approvalSnapshots: {
          orderBy: { approvedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, data: inquiries };
  } catch (err: any) {
    return { error: err.message || "Failed to load inquiries." };
  }
}

export async function buyerAcceptInquiry(inquiryId: string): Promise<ActionResponse> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
    });

    if (!inquiry) return { error: "Inquiry not found." };
    if (inquiry.buyerUserId !== session.user.id) {
      return { error: "Unauthorized" };
    }
    if (inquiry.status !== "SENT_TO_BUYER" && inquiry.status !== "APPROVED") {
      return { error: "Can only accept an approved quotation sent by the factory." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          status: "ACCEPTED",
          buyerRespondedAt: new Date(),
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId,
          action: "BUYER_ACCEPTED",
          actorUserId: session.user.id,
          actorName: inquiry.buyerName,
          actorRole: "BUYER",
          details: { message: "Buyer formally accepted the factory quotation." },
        },
      });

      await tx.inquiryComment.create({
        data: {
          inquiryId,
          authorUserId: session.user.id,
          authorName: inquiry.buyerName,
          authorRole: "BUYER",
          message: "Quotation accepted. Ready to proceed with production order.",
          isInternal: false,
        },
      });
    });

    revalidatePath("/buyer-portal/inquiries");
    revalidatePath(`/buyer-portal/inquiries/${inquiryId}`);
    revalidatePath(`/dashboard/inquiries/${inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    return { error: err.message || "Failed to accept quotation." };
  }
}

export async function buyerRequestChanges(payload: {
  inquiryId: string;
  notes: string;
  requestedPrice?: number;
  requestedQuantity?: number;
  requestedDeliveryDate?: string;
}): Promise<ActionResponse> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: payload.inquiryId },
    });

    if (!inquiry) return { error: "Inquiry not found." };
    if (inquiry.buyerUserId !== session.user.id) {
      return { error: "Unauthorized" };
    }
    if (inquiry.status !== "SENT_TO_BUYER" && inquiry.status !== "APPROVED") {
      return { error: "Can only request changes on quotations sent by the factory." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.inquiry.update({
        where: { id: payload.inquiryId },
        data: {
          status: "BUYER_CHANGE_REQUESTED",
          buyerRespondedAt: new Date(),
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: payload.inquiryId,
          action: "BUYER_REQUESTED_CHANGES",
          actorUserId: session.user.id,
          actorName: inquiry.buyerName,
          actorRole: "BUYER",
          details: {
            notes: payload.notes,
            requestedPrice: payload.requestedPrice,
            requestedQuantity: payload.requestedQuantity,
            requestedDeliveryDate: payload.requestedDeliveryDate,
          },
        },
      });

      const messageContent = [
        payload.notes,
        payload.requestedPrice ? `Requested Price: $${payload.requestedPrice}` : null,
        payload.requestedQuantity ? `Requested Quantity: ${payload.requestedQuantity.toLocaleString()} pcs` : null,
        payload.requestedDeliveryDate ? `Requested Delivery: ${new Date(payload.requestedDeliveryDate).toLocaleDateString()}` : null,
      ].filter(Boolean).join(" | ");

      await tx.inquiryComment.create({
        data: {
          inquiryId: payload.inquiryId,
          authorUserId: session.user.id,
          authorName: inquiry.buyerName,
          authorRole: "BUYER",
          message: messageContent,
          isInternal: false,
        },
      });
    });

    revalidatePath("/buyer-portal/inquiries");
    revalidatePath(`/buyer-portal/inquiries/${payload.inquiryId}`);
    revalidatePath(`/dashboard/inquiries/${payload.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    return { error: err.message || "Failed to submit change request." };
  }
}

// -------------------------------------------------------------
// 2. FACTORY OWNER & EMPLOYEE ACTIONS
// -------------------------------------------------------------

export async function getFactoryInquiries(params?: {
  status?: string;
  assignedUserId?: string;
  search?: string;
}): Promise<ActionResponse<any[]>> {
  const { organization } = await getOrgContext();

  try {
    const where: any = {
      organizationId: organization.id,
    };

    if (params?.status && params.status !== "ALL") {
      where.status = params.status;
    }

    if (params?.assignedUserId && params.assignedUserId !== "ALL") {
      where.assignedUserId = params.assignedUserId === "UNASSIGNED" ? null : params.assignedUserId;
    }

    if (params?.search) {
      where.OR = [
        { inquiryNumber: { contains: params.search, mode: "insensitive" } },
        { title: { contains: params.search, mode: "insensitive" } },
        { buyerName: { contains: params.search, mode: "insensitive" } },
      ];
    }

    const inquiries = await prisma.inquiry.findMany({
      where,
      include: {
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        styles: true,
        approvalSnapshots: {
          orderBy: { approvedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const activeInquiries = inquiries.filter((inq: any) => inq.status !== "DRAFT");

    return { success: true, data: activeInquiries };
  } catch (err: any) {
    return { error: err.message || "Failed to load factory inquiries." };
  }
}

export async function assignInquiry(payload: {
  inquiryId: string;
  assignedUserId: string;
}): Promise<ActionResponse> {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied. Only Owner or Marketing can assign inquiries." };
  }

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: payload.inquiryId },
    });

    if (!inquiry || inquiry.organizationId !== organization.id) {
      return { error: "Inquiry not found." };
    }

    const assignee = await prisma.user.findUnique({
      where: { id: payload.assignedUserId },
    });

    if (!assignee) return { error: "Assignee not found." };

    const newStatus: InquiryStatus =
      inquiry.status === "SUBMITTED" || inquiry.status === "UNDER_REVIEW"
        ? "ASSIGNED"
        : inquiry.status;

    await prisma.$transaction(async (tx) => {
      await tx.inquiry.update({
        where: { id: payload.inquiryId },
        data: {
          assignedUserId: assignee.id,
          assignedAt: new Date(),
          assignedByUserId: user.id,
          status: newStatus,
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: payload.inquiryId,
          action: "INQUIRY_ASSIGNED",
          actorUserId: user.id,
          actorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
          actorRole: role,
          details: {
            assignedTo: `${assignee.firstName || ""} ${assignee.lastName || ""}`.trim() || assignee.email,
          },
        },
      });
    });

    revalidatePath(`/dashboard/inquiries`);
    revalidatePath(`/dashboard/inquiries/${payload.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    return { error: err.message || "Failed to assign inquiry." };
  }
}

export async function submitInquiryForApproval(inquiryId: string): Promise<ActionResponse> {
  const { organization, user, role } = await getOrgContext();

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: { quotations: true, costingSheets: true },
    });

    if (!inquiry || inquiry.organizationId !== organization.id) {
      return { error: "Inquiry not found." };
    }

    if (!inquiry.quotations || inquiry.quotations.length === 0) {
      return { error: "Please generate a quotation before submitting for owner approval." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          status: "AWAITING_APPROVAL",
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId,
          action: "SUBMITTED_FOR_APPROVAL",
          actorUserId: user.id,
          actorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
          actorRole: role,
          details: { message: "Employee submitted costing & quotation for owner review." },
        },
      });
    });

    revalidatePath(`/dashboard/inquiries`);
    revalidatePath(`/dashboard/inquiries/${inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    return { error: err.message || "Failed to submit for approval." };
  }
}

export async function requestInquiryChanges(payload: {
  inquiryId: string;
  notes: string;
}): Promise<ActionResponse> {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER") {
    return { error: "Only factory owners can review and request changes on submissions." };
  }

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: payload.inquiryId },
    });

    if (!inquiry || inquiry.organizationId !== organization.id) {
      return { error: "Inquiry not found." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.inquiry.update({
        where: { id: payload.inquiryId },
        data: {
          status: "CHANGES_REQUESTED",
        },
      });

      await tx.inquiryComment.create({
        data: {
          inquiryId: payload.inquiryId,
          authorUserId: user.id,
          authorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Owner",
          authorRole: "OWNER",
          message: `Owner requested changes: ${payload.notes}`,
          isInternal: true, // Internal only — not sent to buyer
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: payload.inquiryId,
          action: "CHANGES_REQUESTED",
          actorUserId: user.id,
          actorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Owner",
          actorRole: "OWNER",
          details: { notes: payload.notes },
        },
      });
    });

    revalidatePath(`/dashboard/inquiries`);
    revalidatePath(`/dashboard/inquiries/${payload.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    return { error: err.message || "Failed to request changes." };
  }
}

export async function approveInquiry(payload: {
  inquiryId: string;
  quotationId: string;
  ownerNotes?: string;
}): Promise<ActionResponse> {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER") {
    return { error: "Only factory owners can approve and send quotations to buyers." };
  }

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: payload.inquiryId },
    });

    if (!inquiry || inquiry.organizationId !== organization.id) {
      return { error: "Inquiry not found." };
    }

    const quotation = await prisma.quotation.findUnique({
      where: { id: payload.quotationId },
      include: {
        revisions: {
          orderBy: { revisionNumber: "desc" },
          include: { slabs: true },
        },
      },
    });

    if (!quotation || quotation.organizationId !== organization.id) {
      return { error: "Quotation not found." };
    }

    const latestRevision = quotation.revisions[0];
    if (!latestRevision || !latestRevision.slabs || latestRevision.slabs.length === 0) {
      return { error: "Quotation revision has no pricing slabs defined." };
    }

    const primarySlab = latestRevision.slabs[0];

    await prisma.$transaction(async (tx) => {
      // 1. Create immutable Approval Snapshot
      await tx.inquiryApprovalSnapshot.create({
        data: {
          inquiryId: payload.inquiryId,
          quotationId: quotation.id,
          quotationNumber: quotation.quotationNumber,
          quotationVersion: latestRevision.revisionNumber,
          approvedPrice: primarySlab.unitPriceUSD,
          currency: latestRevision.currency || "USD",
          approvedQuantities: latestRevision.slabs,
          approvedDeliveryTerms: quotation.incoterm || "FOB",
          approvedDocuments: {},
          ownerNotes: payload.ownerNotes,
          approvedByUserId: user.id,
          approvedByName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Owner",
        },
      });

      // 2. Transition Inquiry status to SENT_TO_BUYER
      await tx.inquiry.update({
        where: { id: payload.inquiryId },
        data: {
          status: "SENT_TO_BUYER",
          ownerApprovedAt: new Date(),
          ownerApprovedByUserId: user.id,
        },
      });

      // 3. Update Quotation status to SENT_TO_BUYER
      await tx.quotation.update({
        where: { id: quotation.id },
        data: {
          status: "SENT_TO_BUYER",
        },
      });

      // 4. Record Activity Event
      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: payload.inquiryId,
          action: "INQUIRY_APPROVED_AND_SENT",
          actorUserId: user.id,
          actorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Owner",
          actorRole: "OWNER",
          details: {
            quotationNumber: quotation.quotationNumber,
            unitPrice: primarySlab.unitPriceUSD,
            currency: latestRevision.currency,
          },
        },
      });
    });

    revalidatePath(`/dashboard/inquiries`);
    revalidatePath(`/dashboard/inquiries/${payload.inquiryId}`);
    revalidatePath(`/buyer-portal/inquiries`);
    revalidatePath(`/buyer-portal/inquiries/${payload.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    return { error: err.message || "Failed to approve inquiry." };
  }
}

// -------------------------------------------------------------
// 3. SHARED OPERATIONS (Strict Data Segregation)
// -------------------------------------------------------------

export async function getInquiryById(inquiryId: string): Promise<ActionResponse<any>> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: {
        organization: {
          select: { id: true, name: true, location: true, productType: true },
        },
        styles: true,
        attachments: true,
        comments: {
          orderBy: { createdAt: "asc" },
        },
        activityEvents: {
          orderBy: { createdAt: "desc" },
        },
        approvalSnapshots: {
          orderBy: { approvedAt: "desc" },
        },
        quotations: {
          include: {
            revisions: {
              include: { slabs: true },
              orderBy: { revisionNumber: "desc" },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        costingSheets: {
          select: {
            id: true,
            sheetNumber: true,
            styleCode: true,
            styleDescription: true,
            totalCost: true,
            salePriceUSD: true,
            profitPct: true,
            status: true,
          },
        },
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    if (!inquiry) return { error: "Inquiry not found." };

    const email = session.user.email?.toLowerCase();
    const isBuyer =
      inquiry.buyerUserId === session.user.id ||
      (email && inquiry.buyerEmail.toLowerCase() === email);

    if (isBuyer) {
      // -----------------------------------------------------------------
      // STRICT PRIVACY & DATA FILTERING FOR BUYER:
      // Internal costing, factory margins, internal notes, and discussions
      // are completely omitted on the server before sending to client!
      // -----------------------------------------------------------------
      const sanitizedComments = inquiry.comments.filter((c) => !c.isInternal);

      // Only expose quotation if owner has approved it
      const isApprovedOrSent =
        inquiry.status === "APPROVED" ||
        inquiry.status === "SENT_TO_BUYER" ||
        inquiry.status === "BUYER_CHANGE_REQUESTED" ||
        inquiry.status === "ACCEPTED" ||
        inquiry.status === "CLOSED";

      const visibleQuotations = isApprovedOrSent
        ? inquiry.quotations.map((q) => ({
            id: q.id,
            quotationNumber: q.quotationNumber,
            incoterm: q.incoterm,
            currency: q.currency,
            validUntil: q.validUntil,
            status: q.status,
            revisions: q.revisions.map((r) => ({
              revisionNumber: r.revisionNumber,
              slabs: r.slabs.map((s) => ({
                minQuantity: s.minQuantity,
                maxQuantity: s.maxQuantity,
                unitPriceUSD: s.unitPriceUSD,
              })),
            })),
          }))
        : [];

      return {
        success: true,
        data: {
          ...inquiry,
          costingSheets: [], // OMITTED FROM BUYER
          comments: sanitizedComments,
          quotations: visibleQuotations,
          isBuyerPerspective: true,
        },
      };
    }

    // Factory Staff Verification
    const { organization, role } = await getOrgContext();
    if (inquiry.organizationId !== organization.id) {
      return { error: "Unauthorized access to this organization's inquiries." };
    }

    return {
      success: true,
      data: {
        ...inquiry,
        userRole: role,
        isBuyerPerspective: false,
      },
    };
  } catch (err: any) {
    return { error: err.message || "Failed to load inquiry details." };
  }
}

export async function addInquiryComment(payload: {
  inquiryId: string;
  message: string;
  isInternal?: boolean;
}): Promise<ActionResponse> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: payload.inquiryId },
    });

    if (!inquiry) return { error: "Inquiry not found." };

    const email = session.user.email?.toLowerCase();
    const isBuyer =
      inquiry.buyerUserId === session.user.id ||
      (email && inquiry.buyerEmail.toLowerCase() === email);

    let authorRole = "EMPLOYEE";
    let authorName = session.user.name || session.user.email || "User";
    let isInternal = payload.isInternal ?? false;

    if (isBuyer) {
      authorRole = "BUYER";
      authorName = inquiry.buyerName;
      isInternal = false; // Buyers cannot post internal notes
    } else {
      const { user, role } = await getOrgContext();
      authorRole = role;
      authorName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email;
    }

    await prisma.inquiryComment.create({
      data: {
        inquiryId: payload.inquiryId,
        authorUserId: session.user.id,
        authorName,
        authorRole,
        message: payload.message,
        isInternal,
      },
    });

    revalidatePath(`/dashboard/inquiries/${payload.inquiryId}`);
    revalidatePath(`/buyer-portal/inquiries/${payload.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    return { error: err.message || "Failed to post comment." };
  }
}

export async function convertInquiryToOrder(inquiryId: string): Promise<ActionResponse<{ orderId: string }>> {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied. Only Owner or Marketing can convert inquiries to orders." };
  }

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: {
        styles: true,
        approvalSnapshots: {
          orderBy: { approvedAt: "desc" },
          take: 1,
        },
      },
    });

    if (!inquiry || inquiry.organizationId !== organization.id) {
      return { error: "Inquiry not found." };
    }

    if (inquiry.status !== "ACCEPTED") {
      return { error: "Only accepted inquiries can be converted into active production orders." };
    }

    if (inquiry.convertedOrderId) {
      return { success: true, data: { orderId: inquiry.convertedOrderId } };
    }

    const latestApproval = inquiry.approvalSnapshots[0];
    const unitPrice = latestApproval?.approvedPrice || 0;

    const count = await prisma.order.count({ where: { organizationId: organization.id } });
    const orderNumber = `PO-${new Date().getFullYear()}-${(count + 1).toString().padStart(4, "0")}`;

    const order = await prisma.$transaction(async (tx) => {
      // 1. Create Order
      const delivery = inquiry.requiredExFactoryDate || inquiry.targetDeliveryDate || new Date(Date.now() + 60 * 86400000);
      const newOrder = await tx.order.create({
        data: {
          organizationId: organization.id,
          poNumber: orderNumber,
          buyerName: inquiry.buyerName,
          deadline: delivery,
          incoterms: inquiry.incoterm || "FOB",
          portOfLoading: inquiry.destinationPort || "Standard Port",
          paymentTerms: inquiry.paymentTerms || "Standard Terms",
        },
      });

      // 2. Create Order Line Items from Inquiry Styles
      if (inquiry.styles && inquiry.styles.length > 0) {
        for (let idx = 0; idx < inquiry.styles.length; idx++) {
          const style = inquiry.styles[idx];
          await tx.orderLineItem.create({
            data: {
              orderId: newOrder.id,
              organizationId: organization.id,
              itemCode: style.buyerStyleCode || `ITEM-${idx + 1}`,
              styleName: style.productName,
              fabricType: style.fabricType || "Cotton",
              fabricGsm: style.gsm || 180,
              color: style.color || "Standard",
              unitPrice: style.targetPrice || unitPrice,
              sizeBreakdown: style.sizeBreakdown || { S: 200, M: 400, L: 300, XL: 100 },
              totalQty: style.quantity || 1000,
            },
          });
        }
      }

      // 3. Grant Buyer Access if Buyer User exists
      if (inquiry.buyerUserId) {
        await tx.orderBuyerAccess.upsert({
          where: {
            orderId_buyerUserId: {
              orderId: newOrder.id,
              buyerUserId: inquiry.buyerUserId,
            },
          },
          create: {
            orderId: newOrder.id,
            organizationId: organization.id,
            buyerUserId: inquiry.buyerUserId,
            buyerEmail: inquiry.buyerEmail,
            grantedByUserId: user.id,
            status: "ACCEPTED",
          },
          update: {},
        });
      }

      // 4. Mark Inquiry as CLOSED and link converted order
      await tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          convertedOrderId: newOrder.id,
          status: "CLOSED",
        },
      });

      // 5. Activity Event
      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId,
          action: "CONVERTED_TO_ORDER",
          actorUserId: user.id,
          actorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
          actorRole: role,
          details: { orderId: newOrder.id, orderNumber: newOrder.poNumber },
        },
      });

      return newOrder;
    });

    revalidatePath("/dashboard/orders");
    revalidatePath(`/dashboard/orders/${order.id}`);
    revalidatePath(`/dashboard/inquiries/${inquiryId}`);

    return { success: true, data: { orderId: order.id } };
  } catch (err: any) {
    return { error: err.message || "Failed to convert inquiry to order." };
  }
}
