"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { shipmentsReady } from "@/lib/shipments";
import { orderScope, packingScope, recordOwner } from "@/lib/order-scope";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";
import { isR2Configured, uploadBufferToR2 } from "@/lib/r2";
import path from "path";
import { writeFile, mkdir } from "fs/promises";

export interface CartonLineInput {
  id?: string;
  cartonRange: string;
  styleCode: string;
  description?: string;
  color?: string;
  size?: string;
  sizeRatio?: string;
  pcsPerCarton: number;
  cartonCount: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  netWeightPerCartonKg: number;
  grossWeightPerCartonKg: number;
}

export interface SavePackingListPayload {
  id?: string;
  orderId?: string | null;
  manualPoNumber?: string | null;
  manualBuyerName?: string | null;
  packingDate?: string | Date;
  packingType?: "SOLID_SIZE_SOLID_COLOR" | "RATIO_ASSORTED";
  shipper?: string;
  consignee?: string;
  destination?: string;
  portOfLoading?: string;
  portOfDischarge?: string;
  vesselFlightNo?: string;
  containerNumber?: string;
  sealNumber?: string;
  billOfLadingNo?: string;
  marksAndNumbers?: string;
  cartonLines: CartonLineInput[];
}

/**
 * Helper to parse a carton range string like "1-30" or "5" into start and end numbers.
 */
function parseCartonRange(rangeStr: string): { start: number; end: number } {
  const clean = (rangeStr || "").trim();
  const match = clean.match(/^(\d+)\s*[-–—]\s*(\d+)$/);
  if (match) {
    const start = parseInt(match[1], 10);
    const end = parseInt(match[2], 10);
    return { start, end };
  }
  const single = parseInt(clean, 10);
  if (!isNaN(single)) {
    return { start: single, end: single };
  }
  return { start: 1, end: 1 };
}

/**
 * Creates or updates a Packing List with complete header and carton lines.
 * Strictly checks permissions: PRODUCTION_DEPARTMENT cannot create or edit.
 * Supports both PO-linked packing lists and Standalone (manual) packing lists.
 */
export async function savePackingList(payload: SavePackingListPayload) {
  const context = await getOrgContext();
  const { organization, user, role } = context;

  if (role === "PRODUCTION_DEPARTMENT") {
    return {
      error: "Permission denied. Production Managers cannot create or edit packing lists. Only Owner and Merchandising / Marketing roles have access.",
    };
  }

  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied. Unauthorized role." };
  }

  try {
    const finalOrderId = payload.orderId && payload.orderId.trim() ? payload.orderId.trim() : null;
    let order = null;
    let orderTotalPcs: number | null = null;

    if (finalOrderId) {
      order = await prisma.order.findUnique({
        where: { id: finalOrderId, ...orderScope(context) },
        include: { lineItems: { where: { deletedAt: null } } },
      });

      if (!order || order.organizationId !== organization.id || order.deletedAt !== null) {
        return { error: "Order not found or unauthorized." };
      }

      orderTotalPcs = order.lineItems.reduce((sum: number, item) => sum + item.totalQty, 0);
    }

    // If editing existing, verify it is not finalised
    let existingList = null;
    if (payload.id) {
      existingList = await prisma.packingList.findUnique({
        where: { id: payload.id, ...packingScope(context) },
      });
      if (!existingList || existingList.organizationId !== organization.id) {
        return { error: "Packing list not found or unauthorized." };
      }
      if (existingList.orderId !== finalOrderId) return { error: "The linked order cannot be changed here." };
      if (existingList.status === "FINALISED") {
        return {
          error: "This packing list is finalised and read-only. An Owner must un-finalise it before modifications.",
        };
      }
    }

    // Auto-generate packing list number: PL-[YEAR]-[SEQ]
    let packingListNumber = existingList?.packingListNumber;
    if (!packingListNumber) {
      const year = new Date().getFullYear();
      const prefix = `PL-${year}-`;
      const count = await prisma.packingList.count({
        where: {
          organizationId: organization.id,
          packingListNumber: { startsWith: prefix },
        },
      });
      packingListNumber = `${prefix}${(count + 1).toString().padStart(3, "0")}`;
    }

    // Calculate live line values and totals
    let sumCartons = 0;
    let sumPcs = 0;
    let sumNetKg = 0;
    let sumGrossKg = 0;
    let sumCbm = 0;

    const processedCartons = payload.cartonLines.map((line) => {
      const cbmPerCarton = (Number(line.lengthCm) * Number(line.widthCm) * Number(line.heightCm)) / 1000000;
      const cartonCount = Math.max(0, parseInt(String(line.cartonCount), 10) || 0);
      const pcsPerCarton = Math.max(0, parseInt(String(line.pcsPerCarton), 10) || 0);
      const totalPcs = pcsPerCarton * cartonCount;
      const netWt = Number(line.netWeightPerCartonKg) || 0;
      const grossWt = Number(line.grossWeightPerCartonKg) || 0;
      const calculatedCbm = cbmPerCarton * cartonCount;

      sumCartons += cartonCount;
      sumPcs += totalPcs;
      sumNetKg += netWt * cartonCount;
      sumGrossKg += grossWt * cartonCount;
      sumCbm += calculatedCbm;

      const { start, end } = parseCartonRange(line.cartonRange);

      return {
        cartonRange: line.cartonRange?.trim() || `${start}-${end}`,
        cartonNumberStart: start,
        cartonNumberEnd: end,
        totalCartonCount: cartonCount,
        styleCode: (line.styleCode || "").trim(),
        description: line.description ? line.description.trim() : null,
        color: line.color ? line.color.trim() : null,
        size: line.size ? line.size.trim() : null,
        sizeRatio: line.sizeRatio ? line.sizeRatio.trim() : null,
        pcsPerCarton,
        totalPcsInSlab: totalPcs,
        grossWeightPerCartonKg: grossWt,
        netWeightPerCartonKg: netWt,
        lengthCm: Number(line.lengthCm) || 0,
        widthCm: Number(line.widthCm) || 0,
        heightCm: Number(line.heightCm) || 0,
        cbmPerCarton: Math.round(cbmPerCarton * 10000) / 10000,
        calculatedCbm: Math.round(calculatedCbm * 1000) / 1000,
      };
    });

    // If linked to PO, validate against PO. If standalone, it's self-validating
    const isMatch = orderTotalPcs !== null ? sumPcs === orderTotalPcs : sumPcs > 0;
    const variance = orderTotalPcs !== null ? sumPcs - orderTotalPcs : 0;

    const savedPackingList = await prisma.$transaction(async (tx) => {
      let pl;
      const packingDate = payload.packingDate ? new Date(payload.packingDate) : new Date();

      if (payload.id) {
        pl = await tx.packingList.update({
          where: { id: payload.id, ...packingScope(context), status: "DRAFT" },
          data: {
            orderId: finalOrderId,
            manualPoNumber: payload.manualPoNumber || null,
            manualBuyerName: payload.manualBuyerName || null,
            packingDate,
            packingType: payload.packingType || "SOLID_SIZE_SOLID_COLOR",
            shipper: payload.shipper || organization.name,
            consignee: payload.consignee || payload.manualBuyerName || order?.buyerName || "N/A",
            destination: payload.destination || null,
            portOfLoading: payload.portOfLoading || order?.portOfLoading || null,
            portOfDischarge: payload.portOfDischarge || null,
            vesselFlightNo: payload.vesselFlightNo || null,
            containerNumber: payload.containerNumber || null,
            sealNumber: payload.sealNumber || null,
            billOfLadingNo: payload.billOfLadingNo || null,
            marksAndNumbers: payload.marksAndNumbers || null,
            totalCartons: sumCartons,
            totalPcsPacked: sumPcs,
            totalNetWeightKg: Math.round(sumNetKg * 100) / 100,
            totalGrossWeightKg: Math.round(sumGrossKg * 100) / 100,
            totalCbm: Math.round(sumCbm * 1000) / 1000,
            orderedVsPackedVariance: variance,
            isValidated: isMatch,
          },
        });

        // Replace carton rows
        await tx.cartonItem.deleteMany({ where: { packingListId: pl.id } });
      } else {
        pl = await tx.packingList.create({
          data: {
            ...recordOwner(context, !finalOrderId),
            organizationId: organization.id,
            orderId: finalOrderId,
            manualPoNumber: payload.manualPoNumber || null,
            manualBuyerName: payload.manualBuyerName || null,
            packingListNumber,
            packingDate,
            status: "DRAFT",
            packingType: payload.packingType || "SOLID_SIZE_SOLID_COLOR",
            shipper: payload.shipper || organization.name,
            consignee: payload.consignee || payload.manualBuyerName || order?.buyerName || "N/A",
            destination: payload.destination || null,
            portOfLoading: payload.portOfLoading || order?.portOfLoading || null,
            portOfDischarge: payload.portOfDischarge || null,
            vesselFlightNo: payload.vesselFlightNo || null,
            containerNumber: payload.containerNumber || null,
            sealNumber: payload.sealNumber || null,
            billOfLadingNo: payload.billOfLadingNo || null,
            marksAndNumbers: payload.marksAndNumbers || null,
            totalCartons: sumCartons,
            totalPcsPacked: sumPcs,
            totalNetWeightKg: Math.round(sumNetKg * 100) / 100,
            totalGrossWeightKg: Math.round(sumGrossKg * 100) / 100,
            totalCbm: Math.round(sumCbm * 1000) / 1000,
            orderedVsPackedVariance: variance,
            isValidated: isMatch,
          },
        });
      }

      for (const item of processedCartons) {
        await tx.cartonItem.create({
          data: {
            packingListId: pl.id,
            cartonRange: item.cartonRange,
            cartonNumberStart: item.cartonNumberStart,
            cartonNumberEnd: item.cartonNumberEnd,
            totalCartonCount: item.totalCartonCount,
            styleCode: item.styleCode,
            description: item.description,
            color: item.color,
            size: item.size,
            sizeRatio: item.sizeRatio,
            sizeRatioBreakdown: {},
            pcsPerCarton: item.pcsPerCarton,
            totalPcsInSlab: item.totalPcsInSlab,
            grossWeightPerCartonKg: item.grossWeightPerCartonKg,
            netWeightPerCartonKg: item.netWeightPerCartonKg,
            lengthCm: item.lengthCm,
            widthCm: item.widthCm,
            heightCm: item.heightCm,
            cbmPerCarton: item.cbmPerCarton,
            calculatedCbm: item.calculatedCbm,
          },
        });
      }

      return pl;
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "PACKING",
      entityType: "PackingList",
      entityId: savedPackingList.id,
      action: payload.id ? "PACKING_LIST_UPDATED" : "PACKING_LIST_CREATED",
      newState: {
        packingListNumber: savedPackingList.packingListNumber,
        totalCartons: sumCartons,
        totalPcsPacked: sumPcs,
        orderTotalPcs,
        isValidated: isMatch,
      },
    });

    revalidatePath("/dashboard/merchandising");
    if (finalOrderId) {
      revalidatePath(`/dashboard/orders/${finalOrderId}`);
    }
    revalidatePath(`/dashboard/merchandising/packing/${savedPackingList.id}`);

    return {
      success: true,
      packingListId: savedPackingList.id,
      packingListNumber: savedPackingList.packingListNumber,
      orderTotalPcs,
      totalPcsPacked: sumPcs,
      isValidated: isMatch,
    };
  } catch (err) {
    console.error("savePackingList error:", err);
    return { error: "Failed to save packing list." };
  }
}

/**
 * Finalises a Packing List.
 * Can only be finalised if validation passes (packed pcs === order pcs, or > 0 for standalone).
 * Restricted to OWNER or MARKETING_DEPARTMENT. PRODUCTION_DEPARTMENT cannot finalise.
 */
export async function finalisePackingListAction(packingListId: string) {
  const context = await getOrgContext();
  const { organization, user, role } = context;

  if (role === "PRODUCTION_DEPARTMENT") {
    return {
      error: "Permission denied. Production Managers cannot finalise packing lists. Only Owner and Merchandising / Marketing roles have access.",
    };
  }

  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const packingList = await prisma.packingList.findUnique({
      where: { id: packingListId, ...packingScope(context) },
      include: {
        order: { include: { lineItems: { where: { deletedAt: null } } } },
      },
    });

    if (!packingList || packingList.organizationId !== organization.id) {
      return { error: "Packing list not found or unauthorized." };
    }

    if (packingList.order) {
      const targetOrderPcs = packingList.order.lineItems.reduce((sum: number, item) => sum + item.totalQty, 0);
      const totalPackedPcs = packingList.totalPcsPacked;

      if (totalPackedPcs !== targetOrderPcs) {
        return {
          error: `Cannot finalise. Packed total (${totalPackedPcs.toLocaleString()} pcs) does not match order quantity (${targetOrderPcs.toLocaleString()} pcs). Difference: ${Math.abs(totalPackedPcs - targetOrderPcs)} pcs.`,
        };
      }
    } else {
      if (packingList.totalPcsPacked <= 0) {
        return {
          error: "Cannot finalise empty packing list. Total packed pieces must be greater than zero.",
        };
      }
    }

    const updated = await prisma.packingList.update({
      where: { id: packingListId, ...packingScope(context), updatedAt: packingList.updatedAt, status: "DRAFT" },
      data: {
        status: "FINALISED",
        finalisedAt: new Date(),
        isValidated: true,
        validatedAt: new Date(),
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "PACKING",
      entityType: "PackingList",
      entityId: packingList.id,
      action: "PACKING_LIST_FINALISED",
      newState: {
        packingListNumber: updated.packingListNumber,
        status: "FINALISED",
        finalisedAt: updated.finalisedAt,
      },
    });

    revalidatePath("/dashboard/merchandising");
    if (packingList.orderId) {
      revalidatePath(`/dashboard/orders/${packingList.orderId}`);
    }
    revalidatePath(`/dashboard/merchandising/packing/${packingList.id}`);

    return { success: true, packingList: updated };
  } catch (err) {
    console.error("finalisePackingListAction error:", err);
    return { error: "Failed to finalise packing list." };
  }
}

/**
 * Un-finalises a Packing List.
 * OWNER ONLY requirement: Only Organization Owner can un-finalise.
 */
export async function unfinalisePackingListAction(packingListId: string) {
  const context = await getOrgContext();
  const { organization, user, role } = context;

  if (role !== "OWNER") {
    return {
      error: "Permission denied. Only the Organization Owner can un-finalise a packing list to make corrections.",
    };
  }

  try {
    const packingList = await prisma.packingList.findUnique({
      where: { id: packingListId, ...packingScope(context) },
    });

    if (!packingList || packingList.organizationId !== organization.id) {
      return { error: "Packing list not found or unauthorized." };
    }

    const updated = await prisma.packingList.update({
      where: { id: packingListId, ...packingScope(context), ...(await shipmentsReady() ? { shipment: null } : {}) },
      data: {
        status: "DRAFT",
        finalisedAt: null,
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "PACKING",
      entityType: "PackingList",
      entityId: packingList.id,
      action: "PACKING_LIST_UNFINALISED",
      newState: {
        packingListNumber: updated.packingListNumber,
        status: "DRAFT",
      },
    });

    revalidatePath("/dashboard/merchandising");
    if (packingList.orderId) {
      revalidatePath(`/dashboard/orders/${packingList.orderId}`);
    }
    revalidatePath(`/dashboard/merchandising/packing/${packingList.id}`);

    return { success: true, packingList: updated };
  } catch (err) {
    console.error("unfinalisePackingListAction error:", err);
    return { error: "Failed to un-finalise packing list." };
  }
}

/**
 * Delete a packing list (Draft only or Owner)
 */
export async function deletePackingListAction(packingListId: string) {
  const context = await getOrgContext();
  const { organization, user, role } = context;

  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const packingList = await prisma.packingList.findUnique({
      where: { id: packingListId, ...packingScope(context) },
    });

    if (!packingList || packingList.organizationId !== organization.id) {
      return { error: "Packing list not found or unauthorized." };
    }

    if (packingList.status === "FINALISED" && role !== "OWNER") {
      return { error: "Finalised packing lists can only be deleted by the Owner." };
    }

    await prisma.packingList.delete({
      where: { id: packingListId, ...packingScope(context) },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "PACKING",
      entityType: "PackingList",
      entityId: packingList.id,
      action: "PACKING_LIST_DELETED",
      newState: { packingListNumber: packingList.packingListNumber },
    });

    revalidatePath("/dashboard/merchandising");
    if (packingList.orderId) {
      revalidatePath(`/dashboard/orders/${packingList.orderId}`);
    }

    return { success: true };
  } catch (err) {
    console.error("deletePackingListAction error:", err);
    return { error: "Failed to delete packing list." };
  }
}

/**
 * Fetch complete packing list detail by ID.
 */
export async function getPackingListById(id: string) {
  const context = await getOrgContext();
  const { organization } = context;

  try {
    const packingList = await prisma.packingList.findUnique({
      where: { id, ...packingScope(context) },
      include: {
        cartons: {
          orderBy: { cartonNumberStart: "asc" },
        },
        order: {
          include: {
            lineItems: true,
          },
        },
        organization: {
          select: {
            id: true,
            name: true,
            location: true,
          },
        },
      },
    });

    if (!packingList || packingList.organizationId !== organization.id) {
      return { error: "Packing list not found or unauthorized." };
    }

    return { packingList };
  } catch (err) {
    console.error("getPackingListById error:", err);
    return { error: "Failed to fetch packing list." };
  }
}

/**
 * Fetch active orders with line items for packing list creation.
 */
export async function getOrdersForPackingAction() {
  const context = await getOrgContext();

  try {
    const orders = await prisma.order.findMany({
      where: orderScope(context),
      include: {
        lineItems: true,
        stages: { orderBy: { sequence: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });

    return { orders };
  } catch (err) {
    console.error("getOrdersForPackingAction error:", err);
    return { error: "Failed to fetch orders." };
  }
}

/**
 * Saves a generated Packing List PDF report to Cloudflare R2 and links it
 * as an OrderDocument under the Order Detail page documents section.
 */
export async function savePackingListToOrderDocumentsAction({
  orderId,
  fileName,
  pdfBase64,
}: {
  orderId: string;
  fileName: string;
  pdfBase64: string;
}) {
  const context = await getOrgContext();
  const { organization, user } = context;

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId, ...orderScope(context) },
      select: { id: true, organizationId: true, poNumber: true, buyerName: true },
    });

    if (!order || order.organizationId !== organization.id) {
      return { error: "Order not found in your organization." };
    }

    const cleanBaseName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const finalFileName = cleanBaseName.endsWith(".pdf") ? cleanBaseName : `${cleanBaseName}.pdf`;
    const uniqueKey = `orders/${orderId}/${Date.now()}-${finalFileName}`;

    const buffer = Buffer.from(pdfBase64, "base64");

    let r2Key = uniqueKey;

    if (isR2Configured()) {
      try {
        const uploadRes = await uploadBufferToR2({
          buffer,
          key: uniqueKey,
          contentType: "application/pdf",
          metadata: {
            uploadedByUserId: user.id,
            orderId,
            originalName: finalFileName,
          },
        });
        r2Key = uploadRes.key;
      } catch (r2Err) {
        console.warn("Cloudflare R2 upload error, falling back to local file storage:", r2Err);
        const folderPath = path.join(process.cwd(), "public", "uploads", "orders", orderId);
        await mkdir(folderPath, { recursive: true });
        const filePath = path.join(folderPath, `${Date.now()}-${finalFileName}`);
        await writeFile(filePath, buffer);
        r2Key = `orders/${orderId}/${Date.now()}-${finalFileName}`;
      }
    } else {
      const folderPath = path.join(process.cwd(), "public", "uploads", "orders", orderId);
      await mkdir(folderPath, { recursive: true });
      const filePath = path.join(folderPath, `${Date.now()}-${finalFileName}`);
      await writeFile(filePath, buffer);
      r2Key = `orders/${orderId}/${Date.now()}-${finalFileName}`;
    }

    const document = await prisma.orderDocument.create({
      data: {
        orderId,
        organizationId: organization.id,
        fileName: finalFileName,
        r2Key,
      },
    });

    revalidatePath(`/dashboard/orders/${orderId}`);
    revalidatePath(`/buyer-portal/orders/${orderId}`);

    return {
      success: true,
      documentId: document.id,
      fileName: document.fileName,
      poNumber: order.poNumber || "Order",
    };
  } catch (err) {
    console.error("savePackingListToOrderDocumentsAction error:", err);
    return { error: "Failed to save PDF to order documents." };
  }
}

// ── Backward-compatible legacy exports ──

export async function createPackingList(payload: {
  orderId: string;
  packingType?: "SOLID_SIZE_SOLID_COLOR" | "RATIO_ASSORTED";
  containerNumber?: string | null;
  sealNumber?: string | null;
  invoiceNumber?: string | null;
}) {
  return savePackingList({
    orderId: payload.orderId,
    packingType: payload.packingType,
    containerNumber: payload.containerNumber || undefined,
    sealNumber: payload.sealNumber || undefined,
    cartonLines: [],
  });
}

export async function addCartonSlabs(payload: {
  packingListId: string;
  cartonSlabs: Array<{
    cartonNumberStart: number;
    cartonNumberEnd: number;
    styleCode: string;
    color?: string | null;
    sizeRatioBreakdown: Record<string, number>;
    grossWeightPerCartonKg: number;
    netWeightPerCartonKg: number;
    lengthCm: number;
    widthCm: number;
    heightCm: number;
  }>;
}) {
  const cartonLines: CartonLineInput[] = payload.cartonSlabs.map((slab) => {
    const pcsPerCarton = Object.values(slab.sizeRatioBreakdown || {}).reduce((a, b) => a + Number(b), 0) || 1;
    const cartonCount = slab.cartonNumberEnd - slab.cartonNumberStart + 1;
    return {
      cartonRange: `${slab.cartonNumberStart}-${slab.cartonNumberEnd}`,
      styleCode: slab.styleCode,
      color: slab.color || undefined,
      pcsPerCarton,
      cartonCount,
      lengthCm: slab.lengthCm,
      widthCm: slab.widthCm,
      heightCm: slab.heightCm,
      netWeightPerCartonKg: slab.netWeightPerCartonKg,
      grossWeightPerCartonKg: slab.grossWeightPerCartonKg,
    };
  });

  const context = await getOrgContext();
  const packingList = await prisma.packingList.findUnique({ where: { id: payload.packingListId, ...packingScope(context) } });
  if (!packingList) return { error: "Packing list not found" };

  return savePackingList({
    id: packingList.id,
    orderId: packingList.orderId,
    cartonLines,
  });
}

export async function validatePackingList(payload: { packingListId: string }) {
  return finalisePackingListAction(payload.packingListId);
}

export async function generateExportPackage(payload: {
  packingListId: string;
  commercialInvoiceNo: string;
  billOfLadingNo?: string | null;
  certificateOfOriginNo?: string | null;
  customsDocNo?: string | null;
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const packingList = await prisma.packingList.findUnique({
      where: { id: payload.packingListId, ...packingScope(context) },
    });

    if (!packingList || packingList.organizationId !== organization.id) {
      return { error: "Packing list not found or unauthorized" };
    }

    if (!packingList.isValidated || packingList.status !== "FINALISED") {
      return { error: "Packing list must be finalised before generating export documentation package." };
    }

    if (!packingList.orderId) {
      return { error: "Export documentation packages require a packing list linked to a Purchase Order." };
    }

    const seq = (await prisma.exportDocumentPackage.count({ where: { organizationId: organization.id } })) + 1;
    const packageNumber = `EXP-${new Date().getFullYear()}-${seq.toString().padStart(3, "0")}`;

    const pkg = await prisma.exportDocumentPackage.create({
      data: {
        organizationId: organization.id,
        packingListId: packingList.id,
        orderId: packingList.orderId,
        packageNumber,
        commercialInvoiceNo: payload.commercialInvoiceNo.trim(),
        billOfLadingNo: payload.billOfLadingNo || null,
        certificateOfOriginNo: payload.certificateOfOriginNo || null,
        customsDocNo: payload.customsDocNo || null,
        status: "DOCUMENTS_GENERATED",
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "PACKING",
      entityType: "ExportDocumentPackage",
      entityId: pkg.id,
      action: "EXPORT_PACKAGE_GENERATED",
      newState: { packageNumber, commercialInvoiceNo: payload.commercialInvoiceNo },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, packageNumber };
  } catch {
    return { error: "Failed to generate export package" };
  }
}

export async function getPackingListsForOrganization() {
  const context = await getOrgContext();

  try {
    const packingLists = await prisma.packingList.findMany({
      where: packingScope(context),
      include: {
        order: { select: { poNumber: true, buyerName: true, lineItems: true } },
        cartons: { orderBy: { cartonNumberStart: "asc" } },
        exportPackages: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return { packingLists };
  } catch {
    return { error: "Failed to fetch packing lists" };
  }
}
