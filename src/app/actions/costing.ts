"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

// Helper to check authentication and return the organization
async function getOrgContext() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    throw new Error("Unauthorized: Must be signed in with an active organization.");
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });

  if (!organization) {
    throw new Error("Organization not found in database. Please complete onboarding.");
  }

  return { userId, orgId, organization };
}

// Get all costing sheets for the organization
export async function getCostingSheets() {
  const { organization } = await getOrgContext();

  const sheets = await prisma.costingSheet.findMany({
    where: { organizationId: organization.id },
    orderBy: { createdAt: "desc" },
  });

  return { sheets };
}

// Get costing sheet by ID
export async function getCostingSheetById(id: string) {
  const { organization } = await getOrgContext();

  const sheet = await prisma.costingSheet.findUnique({
    where: { id },
  });

  if (!sheet || sheet.organizationId !== organization.id) {
    throw new Error("Costing sheet not found");
  }

  return { sheet };
}

// Create new costing sheet
export async function createCostingSheet(data: {
  styleName: string;
  description?: string;
  quantity: number;
  targetPrice?: number;
  components: {
    fabrics: any[];
    trims: any[];
    processing: {
      cutting: number;
      stitching: number;
      printing: number;
      washing: number;
      finishing: number;
    };
    overhead: {
      packing: number;
      freight: number;
      bankChargesPercent: number;
      agentCommissionPercent: number;
    };
  };
  totalCostPerUnit: number;
  suggestedPrice?: number;
  marginPercent: number;
  profitPerUnit?: number;
}) {
  const { organization } = await getOrgContext();

  const sheet = await prisma.costingSheet.create({
    data: {
      organizationId: organization.id,
      styleName: data.styleName,
      description: data.description || null,
      quantity: data.quantity,
      targetPrice: data.targetPrice || null,
      components: data.components as any,
      totalCostPerUnit: data.totalCostPerUnit,
      suggestedPrice: data.suggestedPrice || null,
      marginPercent: data.marginPercent,
      profitPerUnit: data.profitPerUnit || null,
    },
  });

  revalidatePath("/dashboard/costing");
  return { success: true, sheetId: sheet.id };
}

// Delete costing sheet
export async function deleteCostingSheet(id: string) {
  const { organization } = await getOrgContext();

  const sheet = await prisma.costingSheet.findUnique({
    where: { id },
  });

  if (!sheet || sheet.organizationId !== organization.id) {
    throw new Error("Costing sheet not found");
  }

  await prisma.costingSheet.delete({
    where: { id },
  });

  revalidatePath("/dashboard/costing");
  return { success: true };
}
