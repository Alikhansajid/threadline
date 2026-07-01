"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const fabricSchema = z.object({
  fabricType: z.string().min(2, "Fabric type is too short"),
  gsm: z.number().int().positive().nullable().optional(),
  color: z.string().min(1, "Color is required").nullable().optional(),
  quantityMeters: z.number().nonnegative("Quantity cannot be negative"),
});

// Since we are using Zod, let's write actions.
export async function getFabricItems() {
  const { orgId } = await auth();
  if (!orgId) throw new Error("Unauthorized");

  const org = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!org) throw new Error("Organization not found");

  return prisma.fabricInventoryItem.findMany({
    where: { organizationId: org.id },
    orderBy: { updatedAt: "desc" },
  });
}

export async function createFabricItem(formData: FormData) {
  const { orgId } = await auth();
  if (!orgId) return { error: "Unauthorized" };

  const org = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!org) return { error: "Organization not found" };

  const rawGsm = formData.get("gsm");
  const data = {
    fabricType: formData.get("fabricType") as string,
    gsm: rawGsm ? parseInt(rawGsm as string) : null,
    color: formData.get("color") as string || null,
    quantityMeters: parseFloat(formData.get("quantityMeters") as string) || 0,
  };

  try {
    await prisma.fabricInventoryItem.create({
      data: {
        organizationId: org.id,
        fabricType: data.fabricType,
        gsm: data.gsm,
        color: data.color,
        quantityMeters: data.quantityMeters,
      },
    });

    revalidatePath("/dashboard/fabric");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to create fabric item" };
  }
}

export async function updateFabricQuantity(id: string, newQuantity: number) {
  const { orgId } = await auth();
  if (!orgId) return { error: "Unauthorized" };

  const org = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!org) return { error: "Organization not found" };

  // Tenant check
  const existing = await prisma.fabricInventoryItem.findUnique({
    where: { id },
  });

  if (!existing || existing.organizationId !== org.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.fabricInventoryItem.update({
      where: { id },
      data: { quantityMeters: Math.max(0, newQuantity) },
    });

    revalidatePath("/dashboard/fabric");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to update fabric quantity" };
  }
}

export async function deleteFabricItem(id: string) {
  const { orgId } = await auth();
  if (!orgId) return { error: "Unauthorized" };

  const org = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!org) return { error: "Organization not found" };

  const existing = await prisma.fabricInventoryItem.findUnique({
    where: { id },
  });

  if (!existing || existing.organizationId !== org.id) {
    return { error: "Not found or unauthorized" };
  }

  try {
    await prisma.fabricInventoryItem.delete({
      where: { id },
    });

    revalidatePath("/dashboard/fabric");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to delete fabric item" };
  }
}
