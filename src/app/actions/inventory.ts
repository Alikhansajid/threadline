"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getOrgContext } from "@/lib/auth-helpers";
import { z } from "zod";

// ==========================================
// FABRIC INVENTORY ACTIONS
// ==========================================

export async function getFabricItems() {
  const { organization, isOwner } = await getOrgContext();
  if (!isOwner) throw new Error("Owner role required");

  return prisma.fabricInventoryItem.findMany({
    where: { organizationId: organization.id, deletedAt: null },
    orderBy: { updatedAt: "desc" },
  });
}

export async function createFabricItem(formData: FormData) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied. Only Owner or Production Department can add fabric stock." };
  }

  const number = z.string().trim().regex(/^\d+(?:\.\d+)?$/).transform(Number).pipe(z.number().finite());
  const parsed = z.object({
    fabricType: z.string().trim().min(1).max(160),
    gsm: number.pipe(z.number().int().positive().max(2147483647)).nullable(),
    color: z.string().trim().max(160).nullable(),
    quantityMeters: number,
  }).safeParse({
    fabricType: formData.get("fabricType"), gsm: formData.get("gsm") || null,
    color: formData.get("color") || null, quantityMeters: formData.get("quantityMeters") ?? "0",
  });
  if (!parsed.success) return { error: "Check fabric name, GSM, color and nonnegative quantity." };
  const data = parsed.data;

  try {
    await prisma.fabricInventoryItem.create({
      data: {
        organizationId: organization.id,
        fabricType: data.fabricType,
        gsm: data.gsm,
        color: data.color,
        quantityMeters: data.quantityMeters,
      },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true };
  } catch {
    return { error: "Failed to create fabric item" };
  }
}

export async function updateFabricQuantity(id: string, newQuantity: number) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!Number.isFinite(newQuantity) || newQuantity < 0) return { error: "Invalid fabric quantity." };
  const existing = await prisma.fabricInventoryItem.findUnique({
    where: { id, organizationId: organization.id, deletedAt: null },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.fabricInventoryItem.update({
      where: { id, organizationId: organization.id, deletedAt: null },
      data: { quantityMeters: Math.max(0, newQuantity) },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true };
  } catch {
    return { error: "Failed to update fabric quantity" };
  }
}

export async function deleteFabricItem(id: string) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  const existing = await prisma.fabricInventoryItem.findUnique({
    where: { id, organizationId: organization.id, deletedAt: null },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.fabricInventoryItem.delete({
      where: { id, organizationId: organization.id, deletedAt: null },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true };
  } catch {
    return { error: "Failed to delete fabric item" };
  }
}


// ==========================================
// YARN INVENTORY ACTIONS
// ==========================================

const addYarnSchema = z.object({
  yarnCount: z.string().trim().max(160).min(1, "Yarn Count is required"),
  composition: z.string().trim().max(160).min(1, "Composition is required"),
  color: z.string().trim().max(160).optional().nullable(),
  lotNumber: z.string().trim().max(160).optional().nullable(),
  supplier: z.string().trim().max(160).optional().nullable(),
  pricePerBag: z.number().nonnegative("Price per bag cannot be negative").optional().nullable(),
  quantityKg: z.number().nonnegative("Quantity cannot be negative"),
  reorderLevelKg: z.number().nonnegative("Reorder level cannot be negative").default(50),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export async function addYarnItem(payload: {
  yarnCount: string;
  composition: string;
  color?: string | null;
  lotNumber?: string | null;
  supplier?: string | null;
  pricePerBag?: number | null;
  quantityKg: number;
  reorderLevelKg?: number;
  notes?: string | null;
}) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied. Only Owner or Production Department can add yarn stock." };
  }

  const parsed = addYarnSchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid yarn stock inputs" };
  }

  try {
    const item = await prisma.yarnInventoryItem.create({
      data: {
        organizationId: organization.id,
        yarnCount: parsed.data.yarnCount,
        composition: parsed.data.composition,
        color: parsed.data.color || null,
        lotNumber: parsed.data.lotNumber || null,
        supplier: parsed.data.supplier || null,
        pricePerBag: parsed.data.pricePerBag ?? null,
        quantityKg: parsed.data.quantityKg,
        reorderLevelKg: parsed.data.reorderLevelKg ?? 50,
        notes: parsed.data.notes || null,
      },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true, item };
  } catch {
    return { error: "Failed to create yarn stock item" };
  }
}

export async function updateYarnQuantity({
  itemId,
  adjustment,
  type,
}: {
  itemId: string;
  adjustment: number;
  type: "add" | "use";
}) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!Number.isFinite(adjustment) || adjustment <= 0 || (type !== "add" && type !== "use")) {
    return { error: "Adjustment amount must be greater than 0" };
  }

  const existing = await prisma.yarnInventoryItem.findUnique({
    where: { id: itemId, organizationId: organization.id },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  let newQty = existing.quantityKg;
  if (type === "add") {
    newQty += adjustment;
  } else {
    if (existing.quantityKg - adjustment < 0) {
      return { error: `Cannot use ${adjustment} kg. Current stock is only ${existing.quantityKg} kg.` };
    }
    newQty -= adjustment;
  }

  try {
    if (!Number.isFinite(newQty)) return { error: "Invalid stock total." };
    const result = await prisma.yarnInventoryItem.updateMany({
      where: { id: itemId, organizationId: organization.id, quantityKg: existing.quantityKg },
      data: { quantityKg: newQty },
    });
    if (!result.count) return { error: "Stock changed. Refresh before adjusting again." };

    revalidatePath("/dashboard/inventory");
    return { success: true, newQuantity: newQty };
  } catch {
    return { error: "Failed to update yarn stock quantity" };
  }
}

export async function updateYarnItem(payload: {
  itemId: string;
  yarnCount: string;
  composition: string;
  color?: string | null;
  lotNumber?: string | null;
  supplier?: string | null;
  pricePerBag?: number | null;
  quantityKg: number;
  reorderLevelKg?: number;
  notes?: string | null;
}) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  const parsed = addYarnSchema.extend({ itemId: z.string().trim().min(1).max(128) }).safeParse(payload);
  if (!parsed.success) return { error: "Invalid yarn stock inputs." };
  payload = parsed.data;
  const existing = await prisma.yarnInventoryItem.findUnique({
    where: { id: payload.itemId, organizationId: organization.id },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.yarnInventoryItem.update({
      where: { id: payload.itemId, organizationId: organization.id, updatedAt: existing.updatedAt },
      data: {
        yarnCount: payload.yarnCount,
        composition: payload.composition,
        color: payload.color || null,
        lotNumber: payload.lotNumber || null,
        supplier: payload.supplier || null,
        pricePerBag: payload.pricePerBag ?? null,
        quantityKg: payload.quantityKg,
        reorderLevelKg: payload.reorderLevelKg ?? 50,
        notes: payload.notes || null,
      },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true };
  } catch {
    return { error: "Failed to update yarn item" };
  }
}

export async function deleteYarnItem({ itemId }: { itemId: string }) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  const existing = await prisma.yarnInventoryItem.findUnique({
    where: { id: itemId, organizationId: organization.id },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.yarnInventoryItem.delete({
      where: { id: itemId, organizationId: organization.id },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true };
  } catch {
    return { error: "Failed to delete yarn item" };
  }
}
