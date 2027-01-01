"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { inquiryScope, recordOwner } from "@/lib/order-scope";
import { commercialScope } from "@/lib/commercial-scope";
import { approvesPrices } from "@/lib/team-access";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";
import { initializeConvertedOrder } from "@/lib/converted-order";

const validSlabs = z.array(z.object({
  minQuantity: z.number().int().positive(), maxQuantity: z.number().int().positive().nullish(),
  unitPriceUSD: z.number().positive(), marginPct: z.number(),
}).refine(s => s.maxQuantity == null || s.maxQuantity >= s.minQuantity)).min(1);

export async function createInquiry(payload: {
  buyerName: string;
  buyerEmail: string;
  styleCode: string;
  styleDescription: string;
  garmentCategory: string;
  targetDeliveryDate?: string | null;
  notes?: string | null;
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  const valid = z.object({
    buyerName: z.string().trim().min(1).max(250), buyerEmail: z.string().trim().email().max(250),
    styleCode: z.string().trim().min(1).max(250), styleDescription: z.string().trim().min(1).max(250),
    garmentCategory: z.string().trim().min(1).max(250),
  }).safeParse(payload);
  if (!valid.success) return { error: "Enter the buyer, email, style and garment details." };
  try {
    const inquiryNumber = "MAN-" + randomUUID().slice(0, 13).toUpperCase();

    const inquiry = await prisma.inquiry.create({
      data: {
        organizationId: organization.id,
        inquiryNumber,
        assignedUserId: context.userId,
        buyerName: payload.buyerName.trim(),
        buyerEmail: payload.buyerEmail.trim(),
        styleCode: payload.styleCode.trim(),
        styleDescription: payload.styleDescription.trim(),
        garmentCategory: payload.garmentCategory.trim(),
        targetDeliveryDate: payload.targetDeliveryDate ? new Date(payload.targetDeliveryDate) : null,
        notes: payload.notes || null,
        status: "OPEN",
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "QUOTATION",
      entityType: "Inquiry",
      entityId: inquiry.id,
      action: "INQUIRY_CREATED",
      newState: { inquiryNumber, buyerName: payload.buyerName },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, inquiryId: inquiry.id };
  } catch {
    return { error: "Failed to create inquiry" };
  }
}

export async function createQuotation(payload: {
  inquiryId?: string | null;
  costingSheetId?: string | null;
  validUntil: string;
  incoterm?: "FOB" | "CIF" | "EXW" | "CFR" | "DDP" | "LDP";
  currency?: string;
  buyerName?: string | null;
  buyerEmail?: string | null;
  season?: string | null;
  styleCode?: string | null;
  styleDescription?: string | null;
  targetExFactoryDate?: string | null;
  slabs: {
    minQuantity: number;
    maxQuantity?: number | null;
    unitPriceUSD: number;
    marginPct: number;
  }[];
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!validSlabs.safeParse(payload.slabs).success) {
    return { error: "Check the quantities and prices in each tier." };
  }

  try {
    if (payload.costingSheetId && !await prisma.costingSheet.findFirst({
      where: { id: payload.costingSheetId, ...(await commercialScope(context)).costing }, select: { id: true },
    })) return { error: "Costing sheet unavailable." };
    const seq = prisma.quotation
      ? (await prisma.quotation.count({ where: { organizationId: organization.id } })) + 1
      : 1;
    const quotationNumber = `QT-${new Date().getFullYear()}-${seq.toString().padStart(3, "0")}`;

    const quote = await prisma.$transaction(async (tx) => {
      const q = await tx.quotation.create({
        data: {
          organizationId: organization.id,
          ...recordOwner(context, !payload.inquiryId && !payload.costingSheetId),
          inquiryId: payload.inquiryId || null,
          quotationNumber,
          costingSheetId: payload.costingSheetId || null,
          incoterm: payload.incoterm || "FOB",
          currency: payload.currency || "USD",
          validUntil: new Date(payload.validUntil),
          status: "DRAFT",
          activeRevisionNumber: 1,
          buyerName: payload.buyerName || null,
          buyerEmail: payload.buyerEmail || null,
          season: payload.season || null,
          styleCode: payload.styleCode || null,
          styleDescription: payload.styleDescription || null,
          targetExFactoryDate: payload.targetExFactoryDate ? new Date(payload.targetExFactoryDate) : null,
        },
      });

      const rev = await tx.quotationRevision.create({
        data: {
          quotationId: q.id,
          organizationId: organization.id,
          revisionNumber: 1,
          incoterm: payload.incoterm || "FOB",
          currency: payload.currency || "USD",
        },
      });

      const slabsData = payload.slabs.map((s) => ({
        quotationRevisionId: rev.id,
        minQuantity: s.minQuantity,
        maxQuantity: s.maxQuantity || null,
        unitPriceUSD: s.unitPriceUSD,
        marginPct: s.marginPct,
        fobPrice: s.unitPriceUSD,
        cifPrice: s.unitPriceUSD * 1.05,
        ddpPrice: s.unitPriceUSD * 1.12,
        ldpPrice: s.unitPriceUSD * 1.10,
      }));

      await tx.quotationSlab.createMany({
        data: slabsData,
      });

      if (payload.inquiryId) {
        await tx.inquiry.update({
          where: { id: payload.inquiryId, organizationId: organization.id, ...inquiryScope(context), convertedOrderId: null, buyerUserId: null },
          data: { status: "QUOTED" },
        });
      }

      return q;
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "QUOTATION",
      entityType: "Quotation",
      entityId: quote.id,
      action: "QUOTATION_CREATED",
      newState: { quotationNumber, incoterm: payload.incoterm },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, quotationId: quote.id };
  } catch {
    return { error: "Failed to create quotation" };
  }
}

export async function updateQuotationStatus(
  quotationId: string,
  expectedRevision: number,
  status: "DRAFT" | "SENT_TO_BUYER" | "NEGOTIATING" | "ACCEPTED" | "REVISED" | "REJECTED" | "EXPIRED" | "CONVERTED_TO_ORDER"
) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") return { error: "Permission denied." };
  if (typeof quotationId !== "string" || typeof status !== "string") return { error: "Invalid quotation status." };
  if (status === "CONVERTED_TO_ORDER") return { error: "Use order conversion." };
  if ((status === "SENT_TO_BUYER" || status === "ACCEPTED") && !approvesPrices(context)) {
    return { error: "A managing director or marketing head must approve this price." };
  }

  try {
    const scope = (await commercialScope(context)).quotation;
    const quotation = await prisma.quotation.findUnique({
      where: { id: quotationId, ...scope },
    });

    if (!quotation || quotation.organizationId !== organization.id) {
      return { error: "Quotation not found or unauthorized" };
    }

    const transitions: Record<string, string[]> = {
      DRAFT: ["SENT_TO_BUYER","REJECTED"], REVISED: ["SENT_TO_BUYER","REJECTED"],
      SENT_TO_BUYER: ["NEGOTIATING","REJECTED","EXPIRED"], NEGOTIATING: ["ACCEPTED","REJECTED","EXPIRED"],
    };
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== quotation.activeRevisionNumber ||
        !transitions[quotation.status]?.includes(status)) return { error: "Refresh and review the current revision." };
    const previousState = { status: quotation.status, revision: expectedRevision };

    await prisma.$transaction(async tx => {
      await tx.quotation.update({
        where: { id: quotationId, ...scope, status: quotation.status, convertedOrderId: null, activeRevisionNumber: expectedRevision },
        data: { status },
      });

      await tx.auditLog.create({ data: {
        organizationId: organization.id, userId: user.id, userEmail: user.email,
        module: "QUOTATION", entityType: "Quotation", entityId: quotationId, action: "STATUS_CHANGE",
        previousState, newState: { status, revision: expectedRevision },
      } });
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to update quotation status" };
  }
}

export async function addQuotationRevision(payload: {
  quotationId: string;
  expectedRevision: number;
  incoterm?: "FOB" | "CIF" | "EXW" | "CFR" | "DDP" | "LDP";
  currency?: string;
  notes?: string | null;
  slabs: {
    minQuantity: number;
    maxQuantity?: number | null;
    unitPriceUSD: number;
    marginPct: number;
  }[];
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const scope = (await commercialScope(context)).quotation;
    const quotation = await prisma.quotation.findUnique({
      where: { id: payload.quotationId, ...scope },
    });

    if (!quotation || quotation.organizationId !== organization.id) {
      return { error: "Quotation not found or unauthorized" };
    }

    if (!validSlabs.safeParse(payload.slabs).success || payload.expectedRevision !== quotation.activeRevisionNumber)
      return { error: "Check pricing tiers and refresh the active revision." };
    const nextRevNum = quotation.activeRevisionNumber + 1;

    await prisma.$transaction(async (tx) => {
      const rev = await tx.quotationRevision.create({
        data: {
          quotationId: quotation.id,
          organizationId: organization.id,
          revisionNumber: nextRevNum,
          incoterm: payload.incoterm || quotation.incoterm,
          currency: payload.currency || quotation.currency,
          notes: payload.notes || null,
        },
      });

      const slabsData = payload.slabs.map((s) => ({
        quotationRevisionId: rev.id,
        minQuantity: s.minQuantity,
        maxQuantity: s.maxQuantity || null,
        unitPriceUSD: s.unitPriceUSD,
        marginPct: s.marginPct,
        fobPrice: s.unitPriceUSD,
        cifPrice: s.unitPriceUSD * 1.05,
        ddpPrice: s.unitPriceUSD * 1.12,
        ldpPrice: s.unitPriceUSD * 1.10,
      }));

      await tx.quotationSlab.createMany({
        data: slabsData,
      });

      await tx.quotation.update({
        where: { id: quotation.id, ...scope, convertedOrderId: null, activeRevisionNumber: payload.expectedRevision },
        data: {
          activeRevisionNumber: nextRevNum,
          currency: rev.currency, incoterm: rev.incoterm,
          status: "REVISED",
        },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "QUOTATION",
      entityType: "Quotation",
      entityId: quotation.id,
      action: "REVISION_SPAWNED",
      previousState: { activeRevisionNumber: quotation.activeRevisionNumber },
      newState: { activeRevisionNumber: nextRevNum },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to add quotation revision" };
  }
}

export async function duplicateQuotation(quotationId: string) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sourceQuote = await prisma.quotation.findUnique({
      where: { id: quotationId, ...(await commercialScope(context)).quotation },
      include: {
        revisions: {
          orderBy: { revisionNumber: "desc" },
          take: 1,
          include: { slabs: true },
        },
      },
    });

    if (!sourceQuote || sourceQuote.organizationId !== organization.id) {
      return { error: "Quotation not found or unauthorized" };
    }

    const seq = (await prisma.quotation.count({
      where: { organizationId: organization.id },
    })) + 1;
    const quotationNumber = `QT-${new Date().getFullYear()}-${seq.toString().padStart(3, "0")}`;

    const newQuote = await prisma.$transaction(async (tx) => {
      const q = await tx.quotation.create({
        data: {
          organizationId: organization.id,
          quotationNumber,
          ...recordOwner(context, !sourceQuote.inquiryId && !sourceQuote.costingSheetId),
          inquiryId: sourceQuote.inquiryId,
          costingSheetId: sourceQuote.costingSheetId,
          incoterm: sourceQuote.incoterm,
          currency: sourceQuote.currency,
          validUntil: new Date(Date.now() + 30 * 86400000), // 30 days valid
          status: "DRAFT",
          buyerName: sourceQuote.buyerName,
          buyerEmail: sourceQuote.buyerEmail,
          season: sourceQuote.season,
          styleCode: sourceQuote.styleCode,
          styleDescription: sourceQuote.styleDescription,
          targetExFactoryDate: sourceQuote.targetExFactoryDate,
          activeRevisionNumber: 1,
        },
      });

      const sourceRev = sourceQuote.revisions[0];
      const rev = await tx.quotationRevision.create({
        data: {
          quotationId: q.id,
          organizationId: organization.id,
          revisionNumber: 1,
          incoterm: sourceRev?.incoterm || sourceQuote.incoterm,
          currency: sourceRev?.currency || sourceQuote.currency,
          notes: `Cloned from ${sourceQuote.quotationNumber}`,
        },
      });

      if (sourceRev?.slabs) {
        const slabsData = sourceRev.slabs.map((s) => ({
          quotationRevisionId: rev.id,
          minQuantity: s.minQuantity,
          maxQuantity: s.maxQuantity,
          unitPriceUSD: s.unitPriceUSD,
          marginPct: s.marginPct,
          fobPrice: s.fobPrice,
          cifPrice: s.cifPrice,
          ddpPrice: s.ddpPrice,
          ldpPrice: s.ldpPrice,
        }));

        await tx.quotationSlab.createMany({
          data: slabsData,
        });
      }

      return q;
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "QUOTATION",
      entityType: "Quotation",
      entityId: newQuote.id,
      action: "QUOTATION_CREATED",
      newState: { quotationNumber, clonedFrom: sourceQuote.quotationNumber },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, quotationId: newQuote.id };
  } catch {
    return { error: "Failed to duplicate quotation" };
  }
}



export async function acceptQuotationAndConvertToOrder(payload: {
  quotationId: string;
  expectedRevision: number;
  selectedSlabId: string;
  targetExFactoryDate: string;
  buyerPoNumber: string;
  sizeBreakdown?: Record<string, number>;
  paymentTerms?: string | null;
  shipmentMode?: string | null;
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!payload.buyerPoNumber || !payload.buyerPoNumber.trim()) {
    return { error: "Buyer PO number is required to convert a quotation to an order." };
  }

  try {
    const scope = (await commercialScope(context)).quotation;
    const quote = await prisma.quotation.findUnique({
      where: { id: payload.quotationId, ...scope },
      include: {
        inquiry: true,
        costingSheet: true,
        revisions: {
          orderBy: { revisionNumber: "desc" },
          take: 1,
          include: { slabs: true },
        },
      },
    });

    if (!quote || quote.organizationId !== organization.id) {
      return { error: "Quotation not found or unauthorized" };
    }

    if (quote.status !== "ACCEPTED") {
      return { error: "Only accepted quotations can be converted to bulk orders." };
    }

    const latestRev = quote.revisions[0];
    const selectedSlab = latestRev?.slabs.find((s) => s.id === payload.selectedSlabId);
    if (!selectedSlab) {
      return { error: "Selected quantity slab not found" };
    }

    const exFactory = new Date(payload.targetExFactoryDate);
    if (isNaN(exFactory.getTime())) {
      return { error: "Invalid Ex-Factory Date" };
    }

    if (quote.activeRevisionNumber !== payload.expectedRevision || latestRev.revisionNumber !== payload.expectedRevision)
      return { error: "Refresh the approved revision." };
    const sizes = payload.sizeBreakdown ?? {};
    const quantities = Object.values(sizes);
    const orderPcs = quantities.reduce((sum, qty) => sum + qty, 0);
    if (quantities.some(q => !Number.isSafeInteger(q) || q < 0) || !Number.isSafeInteger(orderPcs) ||
        orderPcs < selectedSlab.minQuantity || (selectedSlab.maxQuantity != null && orderPcs > selectedSlab.maxQuantity))
      return { error: "Enter actual size quantities within the selected pricing tier." };
    const buyerName = quote.buyerName || quote.inquiry?.buyerName;
    const styleCode = quote.styleCode || quote.inquiry?.styleCode;
    const styleName = quote.styleDescription || quote.inquiry?.styleDescription || styleCode;
    if (!buyerName || !styleCode || !styleName) return { error: "Buyer and style code are required for production." };
    const buyerEmail = quote.buyerEmail || quote.inquiry?.buyerEmail || null;

    const newOrder = await prisma.$transaction(async (tx) => {
      const responsible = context.ownershipEnabled && !quote.inquiryId
        ? await tx.commercialOwner.findFirst({
            where: { organizationId: organization.id, ...(quote.costingSheetId
              ? { costingSheetId: quote.costingSheetId } : { quotationId: quote.id }) },
            select: { userId: true },
          }) : null;
      const assigned = quote.inquiry?.assignedUserId ?? responsible?.userId ?? context.userId;
      const desk = context.inquiryTeams && quote.inquiryId ? await tx.inquiryDesk.findFirst({
        where: { inquiryId: quote.inquiryId, organizationId: organization.id },
      }) : null;
      if (!await tx.orgMembership.findFirst({ where: { organizationId: organization.id, userId: assigned,
        role: { in: ["OWNER","MARKETING_DEPARTMENT"] }, deletedAt: null, user: { deletedAt: null },
        ...(desk ? { teamSeats: { some: { teamId: desk.teamId } } } : {}) } }))
        throw new Error("Choose an active inquiry assignee.");
      // 1. Create Production Order with buyer's PO number
      const order = await tx.order.create({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          merchandiserUserId: assigned,
          buyerName,
          buyerRepresentative: buyerEmail,
          poNumber: payload.buyerPoNumber.trim(),
          paymentTerms: payload.paymentTerms || null,
          incoterms: quote.incoterm,
          deadline: exFactory,
          lineItems: {
            create: [
              {
                organizationId: organization.id,
                itemCode: styleCode,
                styleName,
                totalQty: orderPcs,
                unitPrice: selectedSlab.unitPriceUSD,
                sizeBreakdown: sizes,
              },
            ],
          },
        },
      });

      if (desk) await tx.teamAllocation.create({ data: { orderId: order.id, organizationId: organization.id, teamId: desk.teamId } });
      if (quote.inquiryId) await tx.inquiry.update({
        where: { id: quote.inquiryId, organizationId: organization.id, buyerUserId: null,
          updatedAt: quote.inquiry?.updatedAt, convertedOrderId: null, ...inquiryScope(context) },
        data: { convertedOrderId: order.id, status: "CLOSED" },
      });
      // 2. Mark Quotation as CONVERTED_TO_ORDER
      await tx.quotation.update({
        where: { id: quote.id, ...scope, status: "ACCEPTED", convertedOrderId: null, activeRevisionNumber: quote.activeRevisionNumber },
        data: {
          status: "CONVERTED_TO_ORDER",
          convertedOrderId: order.id,
        },
      });

      // Keep an existing link when a costing sheet is reused across quotations.
      if (quote.costingSheetId) await tx.costingSheet.updateMany({
        where: { id: quote.costingSheetId, organizationId: organization.id, linkedOrderId: null },
        data: { linkedOrderId: order.id },
      });

      // 3. Initialize BOM — pull consumption from costing sheet if available
      const fabricConsumption = 0.25; // Existing default consumption per piece

      const dyeingWastage = quote.costingSheet?.dyeingWastage ?? 0.07;
      const cuttingWastage = quote.costingSheet?.mainBodyWastage ?? 0.05;
      const combinedWastage = dyeingWastage + cuttingWastage;

      const fabricKg = (fabricConsumption * orderPcs * (1 + combinedWastage)) / 1000;

      await tx.styleBOM.create({
        data: {
          organizationId: organization.id,
          orderId: order.id,
          styleCode,
          styleName,
          totalOrderPcs: orderPcs,
          totalCalculatedFabricKg: Math.round(fabricKg * 100) / 100,
          items: {
            create: [
              {
                organizationId: organization.id,
                category: "FABRIC",
                itemName: "Single Jersey 100% Cotton 180 GSM",
                consumptionPerPc: fabricConsumption,
                wastageAllowancePct: combinedWastage,
                calculatedRequirementQty: Math.round(fabricKg * 100) / 100,
                unitOfMeasure: "grams",
              },
              {
                organizationId: organization.id,
                category: "TRIMS_ACCESSORIES",
                itemName: "Buttons (24 Ligne)",
                consumptionPerPc: 4,
                wastageAllowancePct: 0.02,
                calculatedRequirementQty: orderPcs * 4 * 1.02,
                unitOfMeasure: "pcs",
              },
              {
                organizationId: organization.id,
                category: "PACKAGING",
                itemName: "Polybag 12x15 inch",
                consumptionPerPc: 1,
                wastageAllowancePct: 0.03,
                calculatedRequirementQty: orderPcs * 1.03,
                unitOfMeasure: "pcs",
              },
            ],
          },
        },
      });

      await initializeConvertedOrder(tx, order, quote.inquiryId);
      return order;
    }, { isolationLevel: "Serializable" });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "QUOTATION",
      entityType: "Quotation",
      entityId: quote.id,
      action: "CONVERTED_TO_ORDER",
      newState: {
        orderId: newOrder.id,
        buyerPoNumber: payload.buyerPoNumber,
        quotationNumber: quote.quotationNumber,
        pcs: orderPcs,
      },
    });

    revalidatePath("/dashboard/merchandising");
    revalidatePath("/dashboard/orders");
    return { success: true, orderId: newOrder.id };
  } catch {
    return { error: "Failed to convert quotation to order" };
  }
}

export async function getQuotationsForOrganization() {
  const context = await getOrgContext();
  const { organization } = context;

  try {
    const inquiries = await prisma.inquiry.findMany({
      where: { organizationId: organization.id, ...inquiryScope(context) },
      orderBy: { createdAt: "desc" },
    });

    const quotations = await prisma.quotation.findMany({
      where: (await commercialScope(context)).quotation,
      include: {
        inquiry: true,
        revisions: {
          orderBy: { revisionNumber: "desc" },
          include: { slabs: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return { inquiries, quotations };
  } catch {
    return { error: "Failed to fetch quotations" };
  }
}
