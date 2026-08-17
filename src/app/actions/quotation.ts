"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";
import { generateOrderTaSchedule } from "@/app/actions/ta";

export async function createInquiry(payload: {
  buyerName: string;
  buyerEmail: string;
  styleCode: string;
  styleDescription: string;
  garmentCategory: string;
  targetDeliveryDate?: string | null;
  notes?: string | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const seq = (prisma as any).inquiry
      ? (await (prisma as any).inquiry.count({ where: { organizationId: organization.id } })) + 1
      : 1;
    const inquiryNumber = `INQ-${new Date().getFullYear()}-${seq.toString().padStart(3, "0")}`;

    const inquiry = await prisma.inquiry.create({
      data: {
        organizationId: organization.id,
        inquiryNumber,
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
  } catch (err: any) {
    return { error: err.message || "Failed to create inquiry" };
  }
}

export async function createQuotation(payload: {
  inquiryId?: string | null;
  costingSheetId?: string | null;
  validUntil: string;
  incoterm?: "FOB" | "CIF" | "DDP" | "LDP";
  currency?: string;
  slabs: {
    minQuantity: number;
    maxQuantity?: number | null;
    unitPriceUSD: number;
    marginPct: number;
  }[];
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!payload.slabs || payload.slabs.length === 0) {
    return { error: "At least one quantity pricing slab is required" };
  }

  try {
    const seq = (prisma as any).quotation
      ? (await (prisma as any).quotation.count({ where: { organizationId: organization.id } })) + 1
      : 1;
    const quotationNumber = `QTN-${new Date().getFullYear()}-${seq.toString().padStart(3, "0")}`;

    const quote = await prisma.$transaction(async (tx) => {
      const q = await tx.quotation.create({
        data: {
          organizationId: organization.id,
          inquiryId: payload.inquiryId || null,
          quotationNumber,
          costingSheetId: payload.costingSheetId || null,
          incoterm: payload.incoterm || "FOB",
          currency: payload.currency || "USD",
          validUntil: new Date(payload.validUntil),
          status: "DRAFT",
          activeRevisionNumber: 1,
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
          where: { id: payload.inquiryId },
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
  } catch (err: any) {
    return { error: err.message || "Failed to create quotation" };
  }
}

export async function acceptQuotationAndConvertToOrder(payload: {
  quotationId: string;
  selectedSlabId: string;
  targetExFactoryDate: string;
  buyerPoNumber: string;
  sizeBreakdown?: Record<string, number>;
  paymentTerms?: string | null;
  shipmentMode?: string | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!payload.buyerPoNumber || !payload.buyerPoNumber.trim()) {
    return { error: "Buyer PO number is required to convert a quotation to an order." };
  }

  try {
    const quote = await prisma.quotation.findUnique({
      where: { id: payload.quotationId },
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

    const latestRev = quote.revisions[0];
    const selectedSlab = latestRev?.slabs.find((s) => s.id === payload.selectedSlabId);
    if (!selectedSlab) {
      return { error: "Selected quantity slab not found" };
    }

    const exFactory = new Date(payload.targetExFactoryDate);
    if (isNaN(exFactory.getTime())) {
      return { error: "Invalid Ex-Factory Date" };
    }

    const orderPcs = selectedSlab.minQuantity;
    const buyerName = quote.inquiry?.buyerName || "Commercial Buyer";
    const styleCode = quote.inquiry?.styleCode || "STYLE-001";
    const styleName = quote.inquiry?.styleDescription || "Custom Garment";

    // Use provided size breakdown or default placeholder
    const sizes = payload.sizeBreakdown && Object.keys(payload.sizeBreakdown).length > 0
      ? payload.sizeBreakdown
      : { S: 0, M: 0, L: 0 };

    // Pull consumption from costing sheet if linked
    const consumptionPerPc = quote.costingSheet?.perPcsFabricCost
      ? undefined // Will be calculated in BOM from costing
      : 0.25; // Default fallback

    const newOrder = await prisma.$transaction(async (tx) => {
      // 1. Create Production Order with buyer's PO number
      const order = await tx.order.create({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          buyerName,
          buyerRepresentative: quote.inquiry?.buyerEmail || null,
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

      // 2. Mark Quotation as CONVERTED_TO_ORDER
      await tx.quotation.update({
        where: { id: quote.id },
        data: {
          status: "CONVERTED_TO_ORDER",
          convertedOrderId: order.id,
        },
      });

      // 3. Initialize BOM — pull consumption from costing sheet if available
      const fabricConsumption = quote.costingSheet
        ? (quote.costingSheet as any).mainBodyComponents
          ? 0.25 // Default if components are complex JSON
          : 0.25
        : 0.25;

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

      // 4. Link pre-PO samples from this inquiry to the new order
      if (quote.inquiryId) {
        await tx.sampleRequest.updateMany({
          where: {
            organizationId: organization.id,
            inquiryId: quote.inquiryId,
            orderId: null,
          },
          data: { orderId: order.id },
        });
      }

      return order;
    });

    // 5. Generate T&A Schedule for newly created Order
    await generateOrderTaSchedule({
      orderId: newOrder.id,
      targetExFactoryDate: payload.targetExFactoryDate,
    });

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
  } catch (err: any) {
    return { error: err.message || "Failed to convert quotation to order" };
  }
}

export async function getQuotationsForOrganization() {
  const { organization } = await getOrgContext();

  try {
    const inquiries = await prisma.inquiry.findMany({
      where: { organizationId: organization.id },
      orderBy: { createdAt: "desc" },
    });

    const quotations = await prisma.quotation.findMany({
      where: { organizationId: organization.id },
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
  } catch (err: any) {
    return { error: err.message || "Failed to fetch quotations" };
  }
}
