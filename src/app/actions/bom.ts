"use server";

import { orderScope } from "@/lib/order-scope";
import { managesOffice } from "@/lib/team-access";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import type { RequisitionCategory } from "@prisma/client";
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
  const ctx = await getOrgContext();
  const { organization, user, role } = ctx;
  if (!(await getSubscriptionAccess(organization.id, ctx.subscription)).canAccess) return { error: "Subscription inactive." };
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (payload.orderId && (typeof payload.orderId !== "string" || !await prisma.order.findFirst({
    where: { id: payload.orderId, ...orderScope(ctx) }, select: { id: true },
  }))) return { error: "Order unavailable." };
  if (!Number.isSafeInteger(payload.totalOrderPcs) || payload.totalOrderPcs <= 0) {
    return { error: "Total order pcs must be greater than 0" };
  }

  if (!Array.isArray(payload.items) || !payload.items.length || payload.items.some(i => !Number.isFinite(i.consumptionPerPc) || i.consumptionPerPc <= 0)) {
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
        unitOfMeasure: ["FABRIC","YARN"].includes(item.category) && ["grams","g","meters","m"].includes(uomLower) ? "kg" : item.unitOfMeasure,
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
  } catch {
    return { error: "Failed to generate Style BOM" };
  }
}

export async function generateMaterialRequisitions(payload: { bomId: string }) {
  const ctx = await getOrgContext();
  const { organization, user, role } = ctx;
  if (!(await getSubscriptionAccess(organization.id, ctx.subscription)).canAccess) return { error: "Subscription inactive." };
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const bom = await prisma.styleBOM.findUnique({
      where: { id: payload.bomId, organizationId: organization.id,
        OR: [{ order: orderScope(ctx) }, ...(managesOffice(ctx) ? [{ orderId: null }] : [])] },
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
      const claim = await tx.styleBOM.updateMany({
        where: { id: bom.id, organizationId: organization.id, requisitions: { none: {} },
          OR: [{ order: orderScope(ctx) }, ...(managesOffice(ctx) ? [{ orderId: null }] : [])] },
        data: { updatedAt: new Date() },
      });
      if (!claim.count) throw new Error("Already submitted or unavailable.");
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
            category: catKey as RequisitionCategory,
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
    }, { isolationLevel: "Serializable" });
    revalidatePath("/dashboard/operations");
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
  } catch {
    return { error: "Requisitions already generated or unavailable" };
  }
}

export async function getBOMsForOrganization() {
  const ctx = await getOrgContext();
  const filter = { organizationId: ctx.organization.id, OR: [{ order: orderScope(ctx) }, ...(managesOffice(ctx) ? [{ orderId: null }] : [])] };

  try {
    const boms = await prisma.styleBOM.findMany({
      where: filter,
      include: {
        items: true,
        requisitions: { where: filter, include: { items: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const requisitions = await prisma.materialRequisition.findMany({
      where: filter,
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    return { boms, requisitions };
  } catch {
    return { error: "Failed to fetch BOMs" };
  }
}
