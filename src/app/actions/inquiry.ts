"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { Incoterm, OrgRole } from "@prisma/client";

export type ActionResponse<T = any> = {
  success?: boolean;
  data?: T;
  error?: string;
};

// -------------------------------------------------------------
// FACTORY LOOKUP BY OWNER EMAIL (Supports multiple selections)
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
        error: "No verified manufacturing factory found for this owner email. Please check the spelling.",
      };
    }

    // Prevent selecting own organization
    if (session.user.organizationId && membership.organizationId === session.user.organizationId) {
      return {
        error: "You cannot select your own factory organization as an inquiry recipient.",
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
async function generateInquiryNumber(): Promise<string> {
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
  recipientOrgIds: string[]; // MULTIPLE SUPPLIERS SUPPORT
  organizationId?: string; // fallback single org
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
}): Promise<ActionResponse<{ id: string; inquiryNumber: string; status: string }>> {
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

  // Collect target recipient organization IDs
  const recipientIds: string[] = Array.from(
    new Set(
      [
        ...(payload.recipientOrgIds || []),
        ...(payload.organizationId ? [payload.organizationId] : []),
      ].filter(Boolean)
    )
  );

  // Prevent sending to own org
  if (session.user.organizationId) {
    const ownOrgIndex = recipientIds.indexOf(session.user.organizationId);
    if (ownOrgIndex !== -1) {
      recipientIds.splice(ownOrgIndex, 1);
    }
  }

  const primaryOrgId = recipientIds[0] || session.user.organizationId || "standalone_buyer";

  const buyerName =
    buyerUser.buyerProfile?.companyName ||
    `${buyerUser.firstName || ""} ${buyerUser.lastName || ""}`.trim() ||
    buyerUser.email ||
    "Buyer";
  const buyerEmail = buyerUser.email || "";

  try {
    if (payload.id) {
      // Update existing draft
      const existing = await prisma.inquiry.findUnique({
        where: { id: payload.id },
        include: { recipients: true },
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

        // Synchronize Recipients
        const existingRecipientOrgIds = new Set(existing.recipients.map((r) => r.supplierOrgId));
        
        // Add newly selected recipients
        for (const orgId of recipientIds) {
          if (!existingRecipientOrgIds.has(orgId)) {
            await tx.inquiryRecipient.create({
              data: {
                inquiryId: payload.id!,
                supplierOrgId: orgId,
                status: existing.status === "SUBMITTED" ? "PENDING" : "PENDING",
              },
            });
          }
        }

        // Remove unselected recipients if draft
        for (const existingRec of existing.recipients) {
          if (!recipientIds.includes(existingRec.supplierOrgId)) {
            await tx.inquiryRecipient.delete({
              where: { id: existingRec.id },
            });
          }
        }

        // Recreate styles
        if (payload.styles && payload.styles.length > 0) {
          await tx.inquiryStyle.deleteMany({ where: { inquiryId: payload.id } });
          await tx.inquiryStyle.createMany({
            data: payload.styles.map((s) => ({
              inquiryId: payload.id!,
              buyerStyleCode: s.buyerStyleCode || "STYLE-1",
              productName: s.productName || "Apparel Item",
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
          await tx.inquiryAttachment.deleteMany({ where: { inquiryId: payload.id } });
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
            details: {
              title: payload.title,
              styleCount: payload.styles?.length || 0,
              recipientCount: recipientIds.length,
            },
          },
        });
      });

      return {
        success: true,
        data: { id: existing.id, inquiryNumber: existing.inquiryNumber, status: existing.status },
      };
    } else {
      // Create new draft
      const inquiryNumber = await generateInquiryNumber();

      const created = await prisma.$transaction(async (tx) => {
        const inq = await tx.inquiry.create({
          data: {
            organizationId: primaryOrgId,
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

        // Create recipients for all selected supplier organizations
        if (recipientIds.length > 0) {
          for (const orgId of recipientIds) {
            await tx.inquiryRecipient.create({
              data: {
                inquiryId: inq.id,
                supplierOrgId: orgId,
                status: "PENDING",
              },
            });
          }
        }

        if (payload.styles && payload.styles.length > 0) {
          await tx.inquiryStyle.createMany({
            data: payload.styles.map((s) => ({
              inquiryId: inq.id,
              buyerStyleCode: s.buyerStyleCode || "STYLE-1",
              productName: s.productName || "Apparel Item",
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
            details: {
              title: payload.title,
              status: "DRAFT",
              supplierCount: recipientIds.length,
            },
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
    console.error("createOrUpdateDraftInquiry error:", err);
    return { error: err.message || "Failed to save draft inquiry." };
  }
}

export async function submitInquiry(inquiryId: string): Promise<ActionResponse<{ inquiryNumber: string; recipientCount: number }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: {
        styles: true,
        recipients: {
          include: { supplierOrg: true },
        },
      },
    });

    if (!inquiry) return { error: "Inquiry not found." };
    if (inquiry.buyerUserId !== session.user.id) {
      return { error: "You can only submit your own inquiries." };
    }
    if (inquiry.status !== "DRAFT" && inquiry.status !== "BUYER_CHANGE_REQUESTED") {
      return { error: `Inquiry is already in ${inquiry.status} status.` };
    }

    if (!inquiry.styles || inquiry.styles.length === 0) {
      return { error: "At least one product style must be added before submitting." };
    }

    if (!inquiry.recipients || inquiry.recipients.length === 0) {
      return { error: "Please select at least one factory recipient before submitting." };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const inq = await tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      });

      // Update all recipient statuses to PENDING
      await tx.inquiryRecipient.updateMany({
        where: { inquiryId },
        data: {
          status: "PENDING",
        },
      });

      // Create Activity Event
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
            recipientsCount: inquiry.recipients.length,
            recipients: inquiry.recipients.map((r) => r.supplierOrg.name),
          },
        },
      });

      // Create Notification logs for each supplier org
      for (const recipient of inquiry.recipients) {
        await tx.notificationLog.create({
          data: {
            organizationId: recipient.supplierOrgId,
            channel: "IN_APP",
            recipient: recipient.supplierOrg.name,
            eventType: "NEW_INQUIRY_RECEIVED",
            subject: `New Sourcing RFQ #${inquiry.inquiryNumber} from ${inquiry.buyerName}`,
            success: true,
          },
        });
      }

      return inq;
    });

    revalidatePath("/buyer-portal/inquiries");
    revalidatePath(`/buyer-portal/inquiries/${inquiryId}`);
    revalidatePath("/dashboard/inquiries");

    return {
      success: true,
      data: { inquiryNumber: updated.inquiryNumber, recipientCount: inquiry.recipients.length },
    };
  } catch (err: any) {
    console.error("submitInquiry error:", err);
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
        recipients: {
          include: {
            supplierOrg: {
              select: { id: true, name: true, location: true, productType: true },
            },
            responses: {
              orderBy: { version: "desc" },
              take: 1,
            },
          },
        },
        styles: true,
        attachments: {
          select: { id: true, fileName: true, fileType: true, fileSize: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const sanitized = inquiries.map((inq) => {
      const recs = inq.recipients || [];
      const respondedCount = recs.filter(
        (r: any) => r.status === "SUBMITTED" || r.status === "ACCEPTED" || r.status === "CHANGES_REQUESTED"
      ).length;
      const declinedCount = recs.filter((r: any) => r.status === "DECLINED").length;

      return {
        ...inq,
        recipients: recs,
        respondedCount,
        declinedCount,
        totalRecipientsCount: recs.length,
      };
    });

    return { success: true, data: sanitized };
  } catch (err: any) {
    console.error("getBuyerInquiries error:", err);
    return { error: err.message || "Failed to load inquiries." };
  }
}

export async function getBuyerInquiryById(inquiryId: string): Promise<ActionResponse<any>> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: {
        styles: true,
        attachments: true,
        comments: {
          orderBy: { createdAt: "asc" },
        },
        activityEvents: {
          orderBy: { createdAt: "desc" },
        },
        recipients: {
          include: {
            supplierOrg: {
              select: {
                id: true,
                name: true,
                location: true,
                productType: true,
              },
            },
            assignedUser: {
              select: { firstName: true, lastName: true, email: true },
            },
            responses: {
              orderBy: { version: "desc" },
            },
          },
        },
      },
    });

    if (!inquiry) return { error: "Inquiry not found." };

    const email = session.user.email?.toLowerCase();
    const isBuyer =
      inquiry.buyerUserId === session.user.id ||
      (email && inquiry.buyerEmail.toLowerCase() === email);

    if (!isBuyer) {
      return { error: "Unauthorized. You can only view your own inquiries." };
    }

    // -------------------------------------------------------------
    // STRICT DATA FILTERING & SANITIZATION FOR BUYER
    // Strip all internalCosting and internal comments server-side!
    // -------------------------------------------------------------
    const sanitizedComments = inquiry.comments
      .filter((c) => !c.isInternal)
      .map((c) => ({
        id: c.id,
        recipientId: c.recipientId,
        authorName: c.authorName,
        authorRole: c.authorRole,
        message: c.message,
        createdAt: c.createdAt,
      }));

    const sanitizedRecipients = inquiry.recipients.map((rec) => {
      const sanitizedResponses = (rec.responses || []).map((resp) => ({
        id: resp.id,
        recipientId: resp.recipientId,
        version: resp.version,
        status: resp.status,
        quotedPrice: resp.quotedPrice,
        currency: resp.currency,
        moq: resp.moq,
        leadTimeDays: resp.leadTimeDays,
        sampleLeadTimeDays: resp.sampleLeadTimeDays,
        paymentTerms: resp.paymentTerms,
        deliveryTerms: resp.deliveryTerms,
        validityDays: resp.validityDays,
        validUntil: resp.validUntil,
        supplierNotes: resp.supplierNotes,
        changeRequestNotes: resp.changeRequestNotes,
        styleQuotes: resp.styleQuotes,
        attachments: resp.attachments,
        submittedAt: resp.submittedAt,
        // internalCosting IS COMPLETELY OMITTED!
      }));

      return {
        id: rec.id,
        supplierOrgId: rec.supplierOrgId,
        supplierOrg: rec.supplierOrg,
        assignedUser: rec.assignedUser,
        status: rec.status,
        declineReason: rec.declineReason,
        declineNotes: rec.declineNotes,
        viewedAt: rec.viewedAt,
        submittedAt: rec.submittedAt,
        latestResponse: sanitizedResponses[0] || null,
        responses: sanitizedResponses,
      };
    });

    // Compute Quote Comparison Matrix for Buyer
    const quoteComparison = sanitizedRecipients
      .filter((r) => r.latestResponse !== null || r.status === "DECLINED")
      .map((r) => {
        const resp = r.latestResponse;
        return {
          recipientId: r.id,
          supplierName: r.supplierOrg.name,
          supplierLocation: r.supplierOrg.location,
          status: r.status,
          quotedPrice: resp?.quotedPrice ?? null,
          currency: resp?.currency || "USD",
          moq: resp?.moq ?? null,
          leadTimeDays: resp?.leadTimeDays ?? null,
          sampleLeadTimeDays: resp?.sampleLeadTimeDays ?? null,
          paymentTerms: resp?.paymentTerms ?? null,
          deliveryTerms: resp?.deliveryTerms ?? null,
          version: resp?.version ?? 1,
          styleQuotes: resp?.styleQuotes ?? [],
          declineReason: r.declineReason,
        };
      });

    return {
      success: true,
      data: {
        ...inquiry,
        comments: sanitizedComments,
        recipients: sanitizedRecipients,
        quoteComparison,
        costingSheets: [], // OMITTED
        isBuyerPerspective: true,
      },
    };
  } catch (err: any) {
    console.error("getBuyerInquiryById error:", err);
    return { error: err.message || "Failed to load inquiry details." };
  }
}

export async function buyerRequestSupplierChanges(payload: {
  recipientId: string;
  notes: string;
  requestedPrice?: number;
  requestedQuantity?: number;
  requestedDeliveryDate?: string;
}): Promise<ActionResponse> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { id: payload.recipientId },
      include: {
        inquiry: true,
        supplierOrg: true,
        responses: { orderBy: { version: "desc" }, take: 1 },
      },
    });

    if (!recipient) return { error: "Recipient inquiry not found." };
    if (recipient.inquiry.buyerUserId !== session.user.id) {
      return { error: "Unauthorized" };
    }

    const latestResponse = recipient.responses[0];
    if (!latestResponse) {
      return { error: "Cannot request changes before the supplier has submitted a response." };
    }

    await prisma.$transaction(async (tx) => {
      // 1. Update recipient status to CHANGES_REQUESTED
      await tx.inquiryRecipient.update({
        where: { id: payload.recipientId },
        data: {
          status: "CHANGES_REQUESTED",
        },
      });

      // 2. Update response record with change notes
      await tx.inquirySupplierResponse.update({
        where: { id: latestResponse.id },
        data: {
          status: "CHANGES_REQUESTED",
          changeRequestNotes: payload.notes,
        },
      });

      // 3. Post structured message
      const messageContent = [
        `Requested Revision for Quote V${latestResponse.version}:`,
        payload.notes,
        payload.requestedPrice ? `Target Price: $${payload.requestedPrice}` : null,
        payload.requestedQuantity ? `Target Quantity: ${payload.requestedQuantity.toLocaleString()} pcs` : null,
        payload.requestedDeliveryDate ? `Required Delivery: ${new Date(payload.requestedDeliveryDate).toLocaleDateString()}` : null,
      ].filter(Boolean).join("\n");

      await tx.inquiryComment.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
          authorUserId: session.user.id,
          authorName: recipient.inquiry.buyerName,
          authorRole: "BUYER",
          message: messageContent,
          isInternal: false,
        },
      });

      // 4. Log Activity Event
      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
          action: "BUYER_REQUESTED_CHANGES",
          actorUserId: session.user.id,
          actorName: recipient.inquiry.buyerName,
          actorRole: "BUYER",
          details: {
            supplierName: recipient.supplierOrg.name,
            version: latestResponse.version,
            notes: payload.notes,
          },
        },
      });
    });

    revalidatePath(`/buyer-portal/inquiries/${recipient.inquiryId}`);
    revalidatePath(`/dashboard/inquiries/${recipient.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    console.error("buyerRequestSupplierChanges error:", err);
    return { error: err.message || "Failed to submit revision request." };
  }
}

export async function buyerAcceptSupplierResponse(payload: {
  recipientId: string;
  responseId: string;
}): Promise<ActionResponse> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { id: payload.recipientId },
      include: {
        inquiry: true,
        supplierOrg: true,
        responses: { where: { id: payload.responseId } },
      },
    });

    if (!recipient) return { error: "Recipient inquiry not found." };
    if (recipient.inquiry.buyerUserId !== session.user.id) {
      return { error: "Unauthorized" };
    }

    const targetResponse = recipient.responses[0];
    if (!targetResponse) {
      return { error: "Quotation response not found." };
    }

    await prisma.$transaction(async (tx) => {
      // 1. Mark accepted recipient
      await tx.inquiryRecipient.update({
        where: { id: payload.recipientId },
        data: {
          status: "ACCEPTED",
        },
      });

      // 2. Mark response accepted
      await tx.inquirySupplierResponse.update({
        where: { id: payload.responseId },
        data: {
          status: "ACCEPTED",
        },
      });

      // 3. Mark master inquiry ACCEPTED
      await tx.inquiry.update({
        where: { id: recipient.inquiryId },
        data: {
          status: "ACCEPTED",
          buyerRespondedAt: new Date(),
        },
      });

      // 4. Post message
      await tx.inquiryComment.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
          authorUserId: session.user.id,
          authorName: recipient.inquiry.buyerName,
          authorRole: "BUYER",
          message: `Quotation V${targetResponse.version} accepted! Price: $${targetResponse.quotedPrice} ${targetResponse.currency}. Ready to proceed with production order.`,
          isInternal: false,
        },
      });

      // 5. Activity Event
      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
          action: "BUYER_ACCEPTED",
          actorUserId: session.user.id,
          actorName: recipient.inquiry.buyerName,
          actorRole: "BUYER",
          details: {
            supplierName: recipient.supplierOrg.name,
            version: targetResponse.version,
            quotedPrice: targetResponse.quotedPrice,
          },
        },
      });
    });

    revalidatePath(`/buyer-portal/inquiries/${recipient.inquiryId}`);
    revalidatePath(`/dashboard/inquiries/${recipient.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    console.error("buyerAcceptSupplierResponse error:", err);
    return { error: err.message || "Failed to accept quotation." };
  }
}

// -------------------------------------------------------------
// 2. SUPPLIER / FACTORY ACTIONS & WORKSPACE
// -------------------------------------------------------------

export async function getFactoryInquiries(params?: {
  status?: string;
  assignedUserId?: string;
  search?: string;
}): Promise<ActionResponse<any[]>> {
  const { organization } = await getOrgContext();

  try {
    // 1. Fetch recipient records for this factory
    const recipientWhere: any = {
      supplierOrgId: organization.id,
      inquiry: {
        status: { not: "DRAFT" },
      },
    };

    if (params?.status && params.status !== "ALL") {
      recipientWhere.status = params.status;
    }

    if (params?.assignedUserId && params.assignedUserId !== "ALL") {
      recipientWhere.assignedUserId =
        params.assignedUserId === "UNASSIGNED" ? null : params.assignedUserId;
    }

    const recipients = await prisma.inquiryRecipient.findMany({
      where: recipientWhere,
      include: {
        inquiry: {
          include: {
            styles: true,
          },
        },
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        responses: {
          orderBy: { version: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Also include legacy inquiries where organizationId matches and has no recipient row
    const legacyInquiries = await prisma.inquiry.findMany({
      where: {
        organizationId: organization.id,
        status: { not: "DRAFT" },
        recipients: { none: {} },
        ...(params?.status && params.status !== "ALL" ? { status: params.status as any } : {}),
      },
      include: {
        styles: true,
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formattedRecipients = recipients.map((r) => ({
      recipientId: r.id,
      inquiryId: r.inquiry.id,
      inquiryNumber: r.inquiry.inquiryNumber,
      buyerName: r.inquiry.buyerName,
      buyerEmail: r.inquiry.buyerEmail,
      title: r.inquiry.title,
      productCategory: r.inquiry.productCategory,
      targetTotalQty: r.inquiry.targetTotalQty,
      targetDeliveryDate: r.inquiry.targetDeliveryDate,
      requiredExFactoryDate: r.inquiry.requiredExFactoryDate,
      priority: r.inquiry.priority,
      recipientStatus: r.status,
      assignedUser: r.assignedUser,
      assignedUserId: r.assignedUserId,
      receivedDate: r.createdAt,
      viewedAt: r.viewedAt,
      stylesCount: r.inquiry.styles?.length || 0,
      latestResponse: r.responses[0] || null,
      declineReason: r.declineReason,
    }));

    const formattedLegacy = legacyInquiries.map((inq) => ({
      recipientId: inq.id,
      inquiryId: inq.id,
      inquiryNumber: inq.inquiryNumber,
      buyerName: inq.buyerName,
      buyerEmail: inq.buyerEmail,
      title: inq.title,
      productCategory: inq.garmentCategory || inq.productCategory,
      targetTotalQty: inq.targetTotalQty,
      targetDeliveryDate: inq.targetDeliveryDate,
      requiredExFactoryDate: inq.requiredExFactoryDate,
      priority: inq.priority,
      recipientStatus: inq.status,
      assignedUser: inq.assignedUser,
      assignedUserId: inq.assignedUserId,
      receivedDate: inq.createdAt,
      viewedAt: inq.createdAt,
      stylesCount: inq.styles?.length || 0,
      latestResponse: null,
      declineReason: null,
    }));

    let allItems = [...formattedRecipients, ...formattedLegacy];

    if (params?.search) {
      const q = params.search.toLowerCase();
      allItems = allItems.filter(
        (item) =>
          item.inquiryNumber.toLowerCase().includes(q) ||
          (item.title && item.title.toLowerCase().includes(q)) ||
          item.buyerName.toLowerCase().includes(q)
      );
    }

    return { success: true, data: allItems };
  } catch (err: any) {
    console.error("getFactoryInquiries error:", err);
    return { error: err.message || "Failed to load factory inquiries." };
  }
}

export async function getFactoryInquiryWorkspace(inquiryId: string): Promise<ActionResponse<any>> {
  const { organization, role, user } = await getOrgContext();

  try {
    // 1. Find recipient record for this factory
    let recipient = await prisma.inquiryRecipient.findFirst({
      where: {
        inquiryId,
        supplierOrgId: organization.id,
      },
      include: {
        inquiry: {
          include: {
            styles: true,
            attachments: true,
          },
        },
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        responses: {
          orderBy: { version: "desc" },
        },
        comments: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    // Fallback: If legacy inquiry linked by organizationId directly, ensure recipient exists
    if (!recipient) {
      const directInquiry = await prisma.inquiry.findUnique({
        where: { id: inquiryId },
        include: {
          styles: true,
          attachments: true,
          comments: { orderBy: { createdAt: "asc" } },
        },
      });

      if (!directInquiry || directInquiry.organizationId !== organization.id) {
        return { error: "Unauthorized access to this inquiry." };
      }

      // Create recipient record on the fly for seamless migration
      recipient = await prisma.inquiryRecipient.create({
        data: {
          inquiryId: directInquiry.id,
          supplierOrgId: organization.id,
          assignedUserId: directInquiry.assignedUserId,
          status: directInquiry.status === "DRAFT" ? "PENDING" : (directInquiry.status as string),
        },
        include: {
          inquiry: {
            include: {
              styles: true,
              attachments: true,
            },
          },
          assignedUser: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          responses: {
            orderBy: { version: "desc" },
          },
          comments: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    }

    // Mark as viewed if first view
    if (!recipient.viewedAt) {
      await prisma.inquiryRecipient.update({
        where: { id: recipient.id },
        data: {
          viewedAt: new Date(),
          status: recipient.status === "PENDING" ? "VIEWED" : recipient.status,
        },
      });
    }

    // Get supplier activity events
    const activityEvents = await prisma.inquiryActivityEvent.findMany({
      where: {
        inquiryId,
        OR: [{ recipientId: recipient.id }, { recipientId: null }],
      },
      orderBy: { createdAt: "desc" },
    });

    // Fetch existing costing sheets and quotations belonging to this factory organization
    const costingSheets = await prisma.costingSheet.findMany({
      where: { organizationId: organization.id },
      select: {
        id: true,
        sheetNumber: true,
        customerName: true,
        styleCode: true,
        styleDescription: true,
        totalCost: true,
        salePriceUSD: true,
        profitPct: true,
        status: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    const quotations = await prisma.quotation.findMany({
      where: { organizationId: organization.id },
      include: {
        revisions: {
          include: { slabs: true },
          orderBy: { revisionNumber: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return {
      success: true,
      data: {
        recipientId: recipient.id,
        inquiry: recipient.inquiry,
        recipient: {
          id: recipient.id,
          status: recipient.status,
          assignedUser: recipient.assignedUser,
          assignedUserId: recipient.assignedUserId,
          declineReason: recipient.declineReason,
          declineNotes: recipient.declineNotes,
          viewedAt: recipient.viewedAt,
          submittedAt: recipient.submittedAt,
          internalNotes: recipient.internalNotes,
        },
        responses: recipient.responses,
        comments: recipient.comments,
        activityEvents,
        costingSheets,
        quotations,
        userRole: role,
        currentUser: { id: user.id, name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email, role },
      },
    };
  } catch (err: any) {
    console.error("getFactoryInquiryWorkspace error:", err);
    return { error: err.message || "Failed to load supplier workspace." };
  }
}

export async function assignInquiryRecipient(payload: {
  recipientId: string;
  assignedUserId: string;
}): Promise<ActionResponse> {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied. Only Owner or Marketing can assign inquiries." };
  }

  try {
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { id: payload.recipientId },
      include: { inquiry: true },
    });

    if (!recipient || recipient.supplierOrgId !== organization.id) {
      return { error: "Recipient inquiry not found." };
    }

    const assignee = await prisma.user.findUnique({
      where: { id: payload.assignedUserId },
    });

    if (!assignee) return { error: "Assignee not found." };

    const newStatus =
      recipient.status === "PENDING" || recipient.status === "VIEWED"
        ? "IN_PROGRESS"
        : recipient.status;

    await prisma.$transaction(async (tx) => {
      await tx.inquiryRecipient.update({
        where: { id: payload.recipientId },
        data: {
          assignedUserId: assignee.id,
          assignedAt: new Date(),
          assignedByUserId: user.id,
          status: newStatus,
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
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

    revalidatePath("/dashboard/inquiries");
    revalidatePath(`/dashboard/inquiries/${recipient.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    console.error("assignInquiryRecipient error:", err);
    return { error: err.message || "Failed to assign inquiry." };
  }
}

export async function saveSupplierResponseDraft(payload: {
  recipientId: string;
  quotedPrice: number;
  currency?: string;
  moq?: number;
  leadTimeDays?: number;
  sampleLeadTimeDays?: number;
  paymentTerms?: string;
  deliveryTerms?: string;
  validityDays?: number;
  supplierNotes?: string;
  styleQuotes?: any[];
  internalCosting?: any;
  internalNotes?: string;
}): Promise<ActionResponse> {
  const { organization, user } = await getOrgContext();

  try {
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { id: payload.recipientId },
      include: {
        responses: { orderBy: { version: "desc" }, take: 1 },
      },
    });

    if (!recipient || recipient.supplierOrgId !== organization.id) {
      return { error: "Recipient inquiry not found." };
    }

    const latest = recipient.responses[0];
    const isNewVersionNeeded = latest && latest.status === "SUBMITTED";
    const nextVersion = isNewVersionNeeded ? latest.version + 1 : latest?.version || 1;

    await prisma.$transaction(async (tx) => {
      if (payload.internalNotes !== undefined) {
        await tx.inquiryRecipient.update({
          where: { id: payload.recipientId },
          data: { internalNotes: payload.internalNotes },
        });
      }

      if (latest && !isNewVersionNeeded) {
        // Update existing draft
        await tx.inquirySupplierResponse.update({
          where: { id: latest.id },
          data: {
            quotedPrice: payload.quotedPrice,
            currency: payload.currency || "USD",
            moq: payload.moq,
            leadTimeDays: payload.leadTimeDays,
            sampleLeadTimeDays: payload.sampleLeadTimeDays,
            paymentTerms: payload.paymentTerms,
            deliveryTerms: payload.deliveryTerms,
            validityDays: payload.validityDays || 30,
            supplierNotes: payload.supplierNotes,
            styleQuotes: payload.styleQuotes || [],
            internalCosting: payload.internalCosting || {},
          },
        });
      } else {
        // Create new draft response version
        await tx.inquirySupplierResponse.create({
          data: {
            recipientId: recipient.id,
            inquiryId: recipient.inquiryId,
            supplierOrgId: organization.id,
            version: nextVersion,
            status: "DRAFT",
            quotedPrice: payload.quotedPrice,
            currency: payload.currency || "USD",
            moq: payload.moq,
            leadTimeDays: payload.leadTimeDays,
            sampleLeadTimeDays: payload.sampleLeadTimeDays,
            paymentTerms: payload.paymentTerms,
            deliveryTerms: payload.deliveryTerms,
            validityDays: payload.validityDays || 30,
            supplierNotes: payload.supplierNotes,
            styleQuotes: payload.styleQuotes || [],
            internalCosting: payload.internalCosting || {},
          },
        });
      }
    });

    revalidatePath(`/dashboard/inquiries/${recipient.inquiryId}`);
    return { success: true, data: true };
  } catch (err: any) {
    console.error("saveSupplierResponseDraft error:", err);
    return { error: err.message || "Failed to save response draft." };
  }
}

export async function submitSupplierResponseForApproval(payload: {
  recipientId: string;
}): Promise<ActionResponse> {
  const { organization, user, role } = await getOrgContext();

  try {
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { id: payload.recipientId },
      include: {
        responses: { orderBy: { version: "desc" }, take: 1 },
      },
    });

    if (!recipient || recipient.supplierOrgId !== organization.id) {
      return { error: "Recipient inquiry not found." };
    }

    const latest = recipient.responses[0];
    if (!latest || !latest.quotedPrice) {
      return { error: "Please enter quotation details before submitting for owner approval." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.inquiryRecipient.update({
        where: { id: payload.recipientId },
        data: {
          status: "AWAITING_APPROVAL",
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
          action: "SUBMITTED_FOR_APPROVAL",
          actorUserId: user.id,
          actorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
          actorRole: role,
          details: {
            version: latest.version,
            quotedPrice: latest.quotedPrice,
          },
        },
      });
    });

    revalidatePath(`/dashboard/inquiries/${recipient.inquiryId}`);
    return { success: true, data: true };
  } catch (err: any) {
    console.error("submitSupplierResponseForApproval error:", err);
    return { error: err.message || "Failed to submit for approval." };
  }
}

export async function approveAndSubmitSupplierResponse(payload: {
  recipientId: string;
  ownerNotes?: string;
}): Promise<ActionResponse> {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER") {
    return { error: "Only factory owners can approve and submit quotations to buyers." };
  }

  try {
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { id: payload.recipientId },
      include: {
        inquiry: true,
        responses: { orderBy: { version: "desc" }, take: 1 },
      },
    });

    if (!recipient || recipient.supplierOrgId !== organization.id) {
      return { error: "Recipient inquiry not found." };
    }

    const latest = recipient.responses[0];
    if (!latest || !latest.quotedPrice) {
      return { error: "No quotation response prepared to submit." };
    }

    await prisma.$transaction(async (tx) => {
      // 1. Update response status
      await tx.inquirySupplierResponse.update({
        where: { id: latest.id },
        data: {
          status: "SUBMITTED",
          submittedAt: new Date(),
          approvedAt: new Date(),
          approvedByUserId: user.id,
          supplierNotes: payload.ownerNotes || latest.supplierNotes,
        },
      });

      // 2. Update recipient status
      await tx.inquiryRecipient.update({
        where: { id: payload.recipientId },
        data: {
          status: "SUBMITTED",
          submittedAt: new Date(),
          ownerApprovedAt: new Date(),
          ownerApprovedByUserId: user.id,
        },
      });

      // 3. Update master inquiry status if needed
      await tx.inquiry.update({
        where: { id: recipient.inquiryId },
        data: {
          status: "SENT_TO_BUYER",
        },
      });

      // 4. Create Activity Event
      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
          action: "RESPONSE_SUBMITTED_TO_BUYER",
          actorUserId: user.id,
          actorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
          actorRole: "OWNER",
          details: {
            supplierName: organization.name,
            version: latest.version,
            quotedPrice: latest.quotedPrice,
            currency: latest.currency,
            leadTimeDays: latest.leadTimeDays,
            moq: latest.moq,
          },
        },
      });

      // 5. Create buyer notification
      if (recipient.inquiry.buyerUserId) {
        await tx.notificationLog.create({
          data: {
            organizationId: organization.id,
            channel: "IN_APP",
            recipient: recipient.inquiry.buyerEmail,
            eventType: "SUPPLIER_QUOTATION_RECEIVED",
            subject: `${organization.name} submitted quotation for RFQ #${recipient.inquiry.inquiryNumber}`,
            success: true,
          },
        });
      }
    });

    revalidatePath(`/dashboard/inquiries`);
    revalidatePath(`/dashboard/inquiries/${recipient.inquiryId}`);
    revalidatePath(`/buyer-portal/inquiries/${recipient.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    console.error("approveAndSubmitSupplierResponse error:", err);
    return { error: err.message || "Failed to approve and submit response." };
  }
}

export async function declineInquiryRecipient(payload: {
  recipientId: string;
  declineReason: string;
  declineNotes?: string;
}): Promise<ActionResponse> {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Only Owner or Marketing can decline an inquiry." };
  }

  try {
    const recipient = await prisma.inquiryRecipient.findUnique({
      where: { id: payload.recipientId },
      include: { inquiry: true },
    });

    if (!recipient || recipient.supplierOrgId !== organization.id) {
      return { error: "Recipient inquiry not found." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.inquiryRecipient.update({
        where: { id: payload.recipientId },
        data: {
          status: "DECLINED",
          declineReason: payload.declineReason,
          declineNotes: payload.declineNotes,
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
          action: "SUPPLIER_DECLINED_INQUIRY",
          actorUserId: user.id,
          actorName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
          actorRole: role,
          details: {
            supplierName: organization.name,
            reason: payload.declineReason,
            notes: payload.declineNotes,
          },
        },
      });

      await tx.inquiryComment.create({
        data: {
          inquiryId: recipient.inquiryId,
          recipientId: recipient.id,
          authorUserId: user.id,
          authorName: organization.name,
          authorRole: "SUPPLIER",
          message: `Factory declined RFQ: ${payload.declineReason}${payload.declineNotes ? ` (${payload.declineNotes})` : ""}`,
          isInternal: false,
        },
      });
    });

    revalidatePath(`/dashboard/inquiries`);
    revalidatePath(`/dashboard/inquiries/${recipient.inquiryId}`);
    revalidatePath(`/buyer-portal/inquiries/${recipient.inquiryId}`);

    return { success: true, data: true };
  } catch (err: any) {
    console.error("declineInquiryRecipient error:", err);
    return { error: err.message || "Failed to decline inquiry." };
  }
}

export async function addInquiryComment(payload: {
  inquiryId: string;
  recipientId?: string;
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
      isInternal = false; // Buyers cannot post private factory notes
    } else {
      const { user, role } = await getOrgContext();
      authorRole = role;
      authorName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email;
    }

    await prisma.inquiryComment.create({
      data: {
        inquiryId: payload.inquiryId,
        recipientId: payload.recipientId || null,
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

export async function convertInquiryToOrder(inquiryId: string, recipientId?: string): Promise<ActionResponse<{ orderId: string }>> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: {
        styles: true,
        recipients: {
          include: {
            supplierOrg: true,
            responses: { where: { status: "ACCEPTED" }, orderBy: { version: "desc" }, take: 1 },
          },
        },
      },
    });

    if (!inquiry) {
      return { error: "Inquiry not found." };
    }

    // Find the accepted recipient response
    const acceptedRecipient = recipientId
      ? inquiry.recipients.find((r) => r.id === recipientId)
      : inquiry.recipients.find((r) => r.status === "ACCEPTED" || r.responses.length > 0) || inquiry.recipients[0];

    if (!acceptedRecipient) {
      return { error: "No accepted supplier response found for this inquiry." };
    }

    const supplierOrgId = acceptedRecipient.supplierOrgId;
    const acceptedResponse = acceptedRecipient.responses[0];
    const unitPrice = acceptedResponse?.quotedPrice || 0;

    const count = await prisma.order.count({ where: { organizationId: supplierOrgId } });
    const orderNumber = `PO-${new Date().getFullYear()}-${(count + 1).toString().padStart(4, "0")}`;

    const order = await prisma.$transaction(async (tx) => {
      const delivery =
        inquiry.requiredExFactoryDate ||
        inquiry.targetDeliveryDate ||
        new Date(Date.now() + 60 * 86400000);

      const newOrder = await tx.order.create({
        data: {
          organizationId: supplierOrgId,
          poNumber: orderNumber,
          buyerName: inquiry.buyerName,
          deadline: delivery,
          incoterms: acceptedResponse?.deliveryTerms || inquiry.incoterm || "FOB",
          portOfLoading: inquiry.destinationPort || "Standard Port",
          paymentTerms: acceptedResponse?.paymentTerms || inquiry.paymentTerms || "Standard Terms",
        },
      });

      if (inquiry.styles && inquiry.styles.length > 0) {
        for (let idx = 0; idx < inquiry.styles.length; idx++) {
          const style = inquiry.styles[idx];
          await tx.orderLineItem.create({
            data: {
              orderId: newOrder.id,
              organizationId: supplierOrgId,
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
            organizationId: supplierOrgId,
            buyerUserId: inquiry.buyerUserId,
            buyerEmail: inquiry.buyerEmail,
            grantedByUserId: session.user.id,
            status: "ACCEPTED",
          },
          update: {},
        });
      }

      await tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          convertedOrderId: newOrder.id,
          status: "CLOSED",
        },
      });

      await tx.inquiryActivityEvent.create({
        data: {
          inquiryId,
          recipientId: acceptedRecipient.id,
          action: "CONVERTED_TO_ORDER",
          actorUserId: session.user.id,
          actorName: inquiry.buyerName,
          actorRole: "BUYER",
          details: { orderId: newOrder.id, orderNumber: newOrder.poNumber },
        },
      });

      return newOrder;
    });

    revalidatePath("/dashboard/orders");
    revalidatePath(`/dashboard/orders/${order.id}`);
    revalidatePath(`/buyer-portal/orders/${order.id}`);
    revalidatePath(`/buyer-portal/inquiries/${inquiryId}`);
    revalidatePath(`/dashboard/inquiries/${inquiryId}`);

    return { success: true, data: { orderId: order.id } };
  } catch (err: any) {
    console.error("convertInquiryToOrder error:", err);
    return { error: err.message || "Failed to convert inquiry to order." };
  }
}
