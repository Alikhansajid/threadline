"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";

export async function createPackingList(payload: {
  orderId: string;
  packingType?: "SOLID_SIZE_SOLID_COLOR" | "RATIO_ASSORTED";
  containerNumber?: string | null;
  sealNumber?: string | null;
  invoiceNumber?: string | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id: payload.orderId },
    });

    if (!order || order.organizationId !== organization.id) {
      return { error: "Order not found or unauthorized" };
    }

    const seq = (prisma as any).packingList
      ? (await (prisma as any).packingList.count({ where: { organizationId: organization.id } })) + 1
      : 1;
    const packingListNumber = `PKL-${new Date().getFullYear()}-${seq.toString().padStart(3, "0")}`;

    const packingList = await prisma.packingList.create({
      data: {
        organizationId: organization.id,
        orderId: payload.orderId,
        packingListNumber,
        invoiceNumber: payload.invoiceNumber || null,
        packingType: payload.packingType || "SOLID_SIZE_SOLID_COLOR",
        containerNumber: payload.containerNumber || null,
        sealNumber: payload.sealNumber || null,
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "PACKING",
      entityType: "PackingList",
      entityId: packingList.id,
      action: "PACKING_LIST_CREATED",
      newState: { packingListNumber, orderId: payload.orderId },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, packingListId: packingList.id };
  } catch (err: any) {
    return { error: err.message || "Failed to create packing list" };
  }
}

export async function addCartonSlabs(payload: {
  packingListId: string;
  cartonSlabs: {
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
  }[];
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const packingList = await prisma.packingList.findUnique({
      where: { id: payload.packingListId },
    });

    if (!packingList || packingList.organizationId !== organization.id) {
      return { error: "Packing list not found or unauthorized" };
    }

    await prisma.$transaction(async (tx) => {
      // Clear existing cartons for fresh matrix calculation
      await tx.cartonItem.deleteMany({ where: { packingListId: packingList.id } });

      let sumCartons = 0;
      let sumPcs = 0;
      let sumGrossKg = 0;
      let sumNetKg = 0;
      let sumCbm = 0;

      for (const slab of payload.cartonSlabs) {
        const cartonCount = slab.cartonNumberEnd - slab.cartonNumberStart + 1;
        if (cartonCount <= 0) continue;

        // Calculate pcs per carton from ratio breakdown
        const pcsPerCarton = Object.values(slab.sizeRatioBreakdown).reduce((a, b) => a + Number(b), 0);
        const totalPcsInSlab = cartonCount * pcsPerCarton;

        // Formula: CBM per slab = (Length * Width * Height / 1,000,000) * Carton Count
        const cbmSlab = (slab.lengthCm * slab.widthCm * slab.heightCm / 1000000) * cartonCount;

        sumCartons += cartonCount;
        sumPcs += totalPcsInSlab;
        sumGrossKg += slab.grossWeightPerCartonKg * cartonCount;
        sumNetKg += slab.netWeightPerCartonKg * cartonCount;
        sumCbm += cbmSlab;

        await tx.cartonItem.create({
          data: {
            packingListId: packingList.id,
            cartonNumberStart: slab.cartonNumberStart,
            cartonNumberEnd: slab.cartonNumberEnd,
            totalCartonCount: cartonCount,
            styleCode: slab.styleCode.trim(),
            color: slab.color || null,
            sizeRatioBreakdown: slab.sizeRatioBreakdown as any,
            pcsPerCarton,
            totalPcsInSlab,
            grossWeightPerCartonKg: slab.grossWeightPerCartonKg,
            netWeightPerCartonKg: slab.netWeightPerCartonKg,
            lengthCm: slab.lengthCm,
            widthCm: slab.widthCm,
            heightCm: slab.heightCm,
            calculatedCbm: Math.round(cbmSlab * 1000) / 1000,
          },
        });
      }

      await tx.packingList.update({
        where: { id: packingList.id },
        data: {
          totalCartons: sumCartons,
          totalPcsPacked: sumPcs,
          totalGrossWeightKg: Math.round(sumGrossKg * 100) / 100,
          totalNetWeightKg: Math.round(sumNetKg * 100) / 100,
          totalCbm: Math.round(sumCbm * 1000) / 1000,
          isValidated: false,
        },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "PACKING",
      entityType: "PackingList",
      entityId: packingList.id,
      action: "CARTON_SLABS_UPDATED",
      newState: { packingListId: packingList.id },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to add carton slabs" };
  }
}

export async function validatePackingList(payload: { packingListId: string }) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const packingList = await prisma.packingList.findUnique({
      where: { id: payload.packingListId },
      include: {
        cartons: true,
        order: { include: { lineItems: true } },
      },
    });

    if (!packingList || packingList.organizationId !== organization.id) {
      return { error: "Packing list not found or unauthorized" };
    }

    // 1. Validate total quantity matches
    const targetOrderPcs = packingList.order.lineItems.reduce((sum, item) => sum + item.totalQty, 0);
    const totalPackedPcs = packingList.totalPcsPacked;

    if (totalPackedPcs !== targetOrderPcs) {
      return {
        error: `Validation Failed! Total packed units (${totalPackedPcs.toLocaleString()} pcs) does not match target order quantity (${targetOrderPcs.toLocaleString()} pcs).`,
      };
    }

    // 2. Validate per-size breakdown for ratio packing
    if (packingList.packingType === "RATIO_ASSORTED" && packingList.cartons.length > 0) {
      const packedPerSize: Record<string, number> = {};

      for (const carton of packingList.cartons) {
        const breakdown = carton.sizeRatioBreakdown as Record<string, number>;
        for (const [size, qtyPerCarton] of Object.entries(breakdown)) {
          packedPerSize[size] = (packedPerSize[size] || 0) + (Number(qtyPerCarton) * carton.totalCartonCount);
        }
      }

      // Compare against PO size breakdown from line items
      for (const lineItem of packingList.order.lineItems) {
        const poBreakdown = lineItem.sizeBreakdown as Record<string, number>;
        for (const [size, poQty] of Object.entries(poBreakdown)) {
          const packedQty = packedPerSize[size] || 0;
          if (Number(poQty) > 0 && packedQty !== Number(poQty)) {
            return {
              error: `Size mismatch! Size ${size}: PO requires ${Number(poQty).toLocaleString()} pcs but packed ${packedQty.toLocaleString()} pcs.`,
            };
          }
        }
      }
    }

    await prisma.packingList.update({
      where: { id: packingList.id },
      data: {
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
      action: "PACKING_VALIDATED",
      newState: { targetOrderPcs, totalPackedPcs, totalCbm: packingList.totalCbm },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, targetOrderPcs, totalPackedPcs };
  } catch (err: any) {
    return { error: err.message || "Failed to validate packing list" };
  }
}

export async function generateExportPackage(payload: {
  packingListId: string;
  commercialInvoiceNo: string;
  billOfLadingNo?: string | null;
  certificateOfOriginNo?: string | null;
  customsDocNo?: string | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const packingList = await prisma.packingList.findUnique({
      where: { id: payload.packingListId },
    });

    if (!packingList || packingList.organizationId !== organization.id) {
      return { error: "Packing list not found or unauthorized" };
    }

    if (!packingList.isValidated) {
      return { error: "Packing list must be validated before generating export documentation package." };
    }

    const seq = (prisma as any).exportDocumentPackage
      ? (await (prisma as any).exportDocumentPackage.count({ where: { organizationId: organization.id } })) + 1
      : 1;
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
  } catch (err: any) {
    return { error: err.message || "Failed to generate export package" };
  }
}

export async function getPackingListsForOrganization() {
  const { organization } = await getOrgContext();

  try {
    const packingLists = await prisma.packingList.findMany({
      where: { organizationId: organization.id },
      include: {
        order: { select: { poNumber: true, buyerName: true, lineItems: true } },
        cartons: true,
        exportPackages: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return { packingLists };
  } catch (err: any) {
    return { error: err.message || "Failed to fetch packing lists" };
  }
}
