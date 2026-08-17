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
    unitOfMeasure: string;
    consumptionPerPc: number;
    wastageAllowancePct?: number; // e.g. 0.05 for 5%
    supplierName?: string | null;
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
      const wastage = item.wastageAllowancePct ?? (item.category === "FABRIC" ? 0.05 : 0.03);
      let calculatedQty = 0;

      if (item.category === "FABRIC" || item.unitOfMeasure.toLowerCase() === "kg") {
        // Formula: Fabric Kg = (Consumption/pc * Total Pcs * (1 + Wastage %)) / 1000
        calculatedQty = (item.consumptionPerPc * payload.totalOrderPcs * (1 + wastage)) / 1000;
        totalFabricKg += calculatedQty;
      } else {
        // Formula: Trims/Acc = Consumption/pc * Total Pcs * (1 + Scrap %)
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

    const year = new Date().getFullYear();
    const createdReqs: string[] = [];

    await prisma.$transaction(async (tx) => {
      for (const [catKey, items] of Object.entries(categoriesMap)) {
        if (items.length === 0) continue;

        const catCode = catKey.split("_")[0].substring(0, 3);
        const count = (tx as any).materialRequisition
          ? await (tx as any).materialRequisition.count({ where: { organizationId: organization.id } })
          : 0;
        const reqNum = `IND-${catCode}-${year}-${(count + 1).toString().padStart(3, "0")}`;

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
