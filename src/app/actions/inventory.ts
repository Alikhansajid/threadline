"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getOrgContext } from "@/lib/auth-helpers";
import { z } from "zod";

// ==========================================
// FABRIC INVENTORY ACTIONS
// ==========================================

export async function getFabricItems() {
  const { organization } = await getOrgContext();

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

  const rawGsm = formData.get("gsm");
  const data = {
    fabricType: formData.get("fabricType") as string,
    gsm: rawGsm ? parseInt(rawGsm as string) : null,
    color: (formData.get("color") as string) || null,
    quantityMeters: parseFloat(formData.get("quantityMeters") as string) || 0,
  };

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
  } catch (err: any) {
    return { error: err.message || "Failed to create fabric item" };
  }
}

export async function updateFabricQuantity(id: string, newQuantity: number) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  const existing = await prisma.fabricInventoryItem.findUnique({
    where: { id },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.fabricInventoryItem.update({
      where: { id },
      data: { quantityMeters: Math.max(0, newQuantity) },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to update fabric quantity" };
  }
}

export async function deleteFabricItem(id: string) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  const existing = await prisma.fabricInventoryItem.findUnique({
    where: { id },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.fabricInventoryItem.delete({
      where: { id },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to delete fabric item" };
  }
}


// ==========================================
// YARN INVENTORY ACTIONS
// ==========================================

const addYarnSchema = z.object({
  yarnCount: z.string().min(1, "Yarn Count is required"),
  composition: z.string().min(1, "Composition is required"),
  color: z.string().optional().nullable(),
  lotNumber: z.string().optional().nullable(),
  supplier: z.string().optional().nullable(),
  pricePerBag: z.number().nonnegative("Price per bag cannot be negative").optional().nullable(),
  quantityKg: z.number().nonnegative("Quantity cannot be negative"),
  reorderLevelKg: z.number().nonnegative("Reorder level cannot be negative").default(50),
  notes: z.string().optional().nullable(),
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
  } catch (err: any) {
    return { error: err.message || "Failed to create yarn stock item" };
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

  if (adjustment <= 0) {
    return { error: "Adjustment amount must be greater than 0" };
  }

  const existing = await prisma.yarnInventoryItem.findUnique({
    where: { id: itemId },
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
    await prisma.yarnInventoryItem.update({
      where: { id: itemId },
      data: { quantityKg: newQty },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true, newQuantity: newQty };
  } catch (err: any) {
    return { error: err.message || "Failed to update yarn stock quantity" };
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

  const existing = await prisma.yarnInventoryItem.findUnique({
    where: { id: payload.itemId },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.yarnInventoryItem.update({
      where: { id: payload.itemId },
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
  } catch (err: any) {
    return { error: err.message || "Failed to update yarn item" };
  }
}

export async function deleteYarnItem({ itemId }: { itemId: string }) {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  const existing = await prisma.yarnInventoryItem.findUnique({
    where: { id: itemId },
  });

  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.yarnInventoryItem.delete({
      where: { id: itemId },
    });

    revalidatePath("/dashboard/inventory");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to delete yarn item" };
  }
}
