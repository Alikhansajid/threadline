"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";

export async function generateStyleBOM(payload: {
  orderId?: string | null;
  styleCode: string;
  styleName: string;
  totalOrderPcs: number;
  items: {
    category: "FABRIC" | "YARN" | "TRIMS_ACCESSORIES" | "PACKAGING" | "LABEL_HANGTAG";
    itemName: string;
    specification?: string | null;
    unitOfMeasure: string; // "grams", "kg", "meters", "pcs", "yards"
    consumptionPerPc: number;
    wastageAllowancePct?: number;
    supplierName?: string | null;
    fabricWidthMeters?: number; // Required for meters-based fabric calc
    fabricGsm?: number; // Required for meters-based fabric calc
  }[];
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (payload.totalOrderPcs <= 0) {
    return { error: "Total order pcs must be greater than 0" };
  }

  if (!payload.items || payload.items.length === 0) {
    return { error: "At least one BOM line item is required" };
  }

  try {
    let totalFabricKg = 0;

    const itemsData = payload.items.map((item) => {
      const uomLower = item.unitOfMeasure.toLowerCase();

      // Separate wastage handling for fabric vs trims
      let wastage: number;
      if (item.wastageAllowancePct !== undefined) {
        wastage = item.wastageAllowancePct;
      } else if (item.category === "FABRIC") {
        wastage = 0.07; // 7% dyeing wastage default for fabric
      } else if (item.category === "YARN") {
        wastage = 0.05; // 5% knitting wastage default
      } else {
        wastage = 0.03; // 3% scrap default for trims/packaging
      }

      let calculatedQty = 0;

      if (item.category === "FABRIC" || item.category === "YARN") {
        if (uomLower === "grams" || uomLower === "g") {
          // Consumption in grams → convert to kg
          // Formula: (grams/pc × Total Pcs × (1 + Wastage%)) / 1000
          calculatedQty = (item.consumptionPerPc * payload.totalOrderPcs * (1 + wastage)) / 1000;
        } else if (uomLower === "kg") {
          // Consumption already in kg → use directly
          // Formula: kg/pc × Total Pcs × (1 + Wastage%)
          calculatedQty = item.consumptionPerPc * payload.totalOrderPcs * (1 + wastage);
        } else if (uomLower === "meters" || uomLower === "m") {
          // Consumption in meters → convert using width and GSM
          // Formula: meters/pc × fabric_width_m × GSM / 1000 × Total Pcs × (1 + Wastage%)
          const width = item.fabricWidthMeters || 1.5; // Default 60 inch = 1.5m
          const gsm = item.fabricGsm || 180; // Default GSM
          const kgPerMeter = (width * gsm) / 1000;
          calculatedQty = item.consumptionPerPc * kgPerMeter * payload.totalOrderPcs * (1 + wastage);
        } else {
          // Fallback: treat as direct quantity
          calculatedQty = item.consumptionPerPc * payload.totalOrderPcs * (1 + wastage);
        }
        totalFabricKg += calculatedQty;
      } else {
        // Trims, packaging, labels — direct pcs/unit calculation
        // Formula: Consumption/pc × Total Pcs × (1 + Scrap%)
        calculatedQty = item.consumptionPerPc * payload.totalOrderPcs * (1 + wastage);
      }

      return {
        organizationId: organization.id,
        category: item.category,
        itemName: item.itemName.trim(),
        specification: item.specification || null,
        unitOfMeasure: item.unitOfMeasure,
        consumptionPerPc: item.consumptionPerPc,
        wastageAllowancePct: wastage,
        calculatedRequirementQty: Math.ceil(calculatedQty * 100) / 100,
        supplierName: item.supplierName || null,
      };
    });

    const bom = await prisma.styleBOM.create({
      data: {
        organizationId: organization.id,
        orderId: payload.orderId || null,
        styleCode: payload.styleCode.trim(),
        styleName: payload.styleName.trim(),
        totalOrderPcs: payload.totalOrderPcs,
        totalCalculatedFabricKg: Math.round(totalFabricKg * 100) / 100,
        status: "ACTIVE",
        items: {
          create: itemsData,
        },
      },
      include: { items: true },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "BOM",
      entityType: "StyleBOM",
      entityId: bom.id,
      action: "BOM_GENERATED",
      newState: { styleCode: payload.styleCode, totalFabricKg, totalItems: itemsData.length },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, bomId: bom.id };
  } catch (err: any) {
    return { error: err.message || "Failed to generate Style BOM" };
  }
}

export async function generateMaterialRequisitions(payload: { bomId: string }) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const bom = await prisma.styleBOM.findUnique({
      where: { id: payload.bomId },
      include: { items: true },
    });

    if (!bom || bom.organizationId !== organization.id) {
      return { error: "BOM not found or unauthorized" };
    }

    // Group items into 4 split categories
    const categoriesMap: Record<string, typeof bom.items> = {
      YARN_INDENT: bom.items.filter((i) => i.category === "YARN"),
      FABRIC_DYEING_INDENT: bom.items.filter((i) => i.category === "FABRIC"),
      ACCESSORIES_TRIMS_INDENT: bom.items.filter(
        (i) => i.category === "TRIMS_ACCESSORIES" || i.category === "LABEL_HANGTAG"
      ),
      PACKAGING_INDENT: bom.items.filter((i) => i.category === "PACKAGING"),
    };

    const createdReqs: string[] = [];

    // Use timestamp-based numbering to avoid concurrent duplicates
    const timestamp = Date.now().toString(36).toUpperCase();
    let seqCounter = 0;

    await prisma.$transaction(async (tx) => {
      for (const [catKey, items] of Object.entries(categoriesMap)) {
        if (items.length === 0) continue;

        seqCounter++;
        const catCode = catKey.split("_")[0].substring(0, 3);
        const reqNum = `IND-${catCode}-${new Date().getFullYear()}-${timestamp}-${seqCounter}`;

        const req = await tx.materialRequisition.create({
          data: {
            organizationId: organization.id,
            bomId: bom.id,
            orderId: bom.orderId,
            requisitionNumber: reqNum,
            category: catKey as any,
            status: "SUBMITTED_TO_PURCHASE",
            requestedByUserId: user.id,
            items: {
              create: items.map((i) => ({
                itemName: i.itemName,
                specification: i.specification,
                uom: i.unitOfMeasure,
                requiredQty: i.calculatedRequirementQty,
              })),
            },
          },
        });

        createdReqs.push(req.requisitionNumber);
      }
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "BOM",
      entityType: "StyleBOM",
      entityId: bom.id,
      action: "INDENTS_GENERATED",
      newState: { requisitionNumbers: createdReqs },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, requisitionNumbers: createdReqs };
  } catch (err: any) {
    return { error: err.message || "Failed to generate material requisitions" };
  }
}

export async function updateRequisitionStatus(payload: {
  requisitionId: string;
  status: "DRAFT" | "SUBMITTED_TO_PURCHASE" | "PO_ISSUED" | "PARTIALLY_RECEIVED" | "FULFILLED";
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const req = await prisma.materialRequisition.update({
      where: { id: payload.requisitionId },
      data: { status: payload.status },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "BOM",
      entityType: "MaterialRequisition",
      entityId: req.id,
      action: "REQUISITION_STATUS_UPDATED",
      newState: { status: payload.status },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to update requisition status" };
  }
}

export async function getBOMsForOrganization() {
  const { organization } = await getOrgContext();

  try {
    const boms = await prisma.styleBOM.findMany({
      where: { organizationId: organization.id },
      include: {
        items: true,
        requisitions: { include: { items: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const requisitions = await prisma.materialRequisition.findMany({
      where: { organizationId: organization.id },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    return { boms, requisitions };
  } catch (err: any) {
    return { error: err.message || "Failed to fetch BOMs" };
  }
}

export async function updateRequisitionItemReceipt(payload: {
  itemId: string;
  receivedQty: number;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (payload.receivedQty < 0) {
    return { error: "Received quantity cannot be negative." };
  }

  try {
    const item = await prisma.requisitionItem.findUnique({
      where: { id: payload.itemId },
      include: { requisition: { include: { items: true } } },
    });

    if (!item) {
      return { error: "Requisition item not found." };
    }

    if (item.requisition.organizationId !== organization.id) {
      return { error: "Unauthorized." };
    }

    const previousReceivedQty = item.receivedQty;

    await prisma.$transaction(async (tx) => {
      // 1. Update the item's receivedQty
      await tx.requisitionItem.update({
        where: { id: payload.itemId },
        data: { receivedQty: payload.receivedQty },
      });

      // 2. Re-check all sibling items to determine parent requisition status
      const allItems = item.requisition.items.map((i) =>
        i.id === payload.itemId
          ? { ...i, receivedQty: payload.receivedQty }
          : i
      );

      const allFulfilled = allItems.every((i) => i.receivedQty >= i.requiredQty);
      const anyReceived = allItems.some((i) => i.receivedQty > 0);

      let newStatus: "DRAFT" | "SUBMITTED_TO_PURCHASE" | "PO_ISSUED" | "PARTIALLY_RECEIVED" | "FULFILLED";
      if (allFulfilled) {
        newStatus = "FULFILLED";
      } else if (anyReceived) {
        newStatus = "PARTIALLY_RECEIVED";
      } else {
        // Keep existing status if nothing received yet
        newStatus = item.requisition.status as any;
      }

      await tx.materialRequisition.update({
        where: { id: item.requisitionId },
        data: { status: newStatus },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "BOM",
      entityType: "RequisitionItem",
      entityId: item.id,
      action: "RECEIPT_UPDATED",
      previousState: { receivedQty: previousReceivedQty },
      newState: { receivedQty: payload.receivedQty },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to update requisition item receipt" };
  }
}
