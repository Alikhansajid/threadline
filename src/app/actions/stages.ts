"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const stageTemplateSchema = z.object({
  name: z.string().min(1, "Stage name is required"),
  description: z.string().optional(),
  color: z.string().default("#2563EB"),
  defaultSequence: z.number().int(),
});

export async function getStageTemplates() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) throw new Error("Unauthorized");

  const org = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!org) throw new Error("Organization not found");

  const templates = await prisma.stageTemplate.findMany({
    where: { organizationId: org.id },
    orderBy: { defaultSequence: "asc" },
  });

  return { templates, orgId: org.id };
}

export async function createStageTemplate(data: { name: string; description?: string; color: string }) {
  const { organization, role } = await getOrgContextWithRole();
  if (role !== "OWNER") {
    return { error: "Only organization owners can modify the stage library." };
  }

  const count = await prisma.stageTemplate.count({
    where: { organizationId: organization.id },
  });

  try {
    const template = await prisma.stageTemplate.create({
      data: {
        organizationId: organization.id,
        name: data.name,
        description: data.description || null,
        color: data.color,
        defaultSequence: count + 1,
        isSystemDefault: false,
      },
    });

    revalidatePath("/dashboard/settings/stages");
    return { success: true, template };
  } catch (error: any) {
    return { error: error.message || "Failed to create stage template." };
  }
}

export async function updateStageTemplate(
  id: string,
  data: { name?: string; description?: string; color?: string }
) {
  const { organization, role } = await getOrgContextWithRole();
  if (role !== "OWNER") {
    return { error: "Only organization owners can modify the stage library." };
  }

  const existing = await prisma.stageTemplate.findUnique({ where: { id } });
  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Stage template not found." };
  }

  try {
    const updated = await prisma.stageTemplate.update({
      where: { id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.color ? { color: data.color } : {}),
      },
    });

    revalidatePath("/dashboard/settings/stages");
    return { success: true, template: updated };
  } catch (error: any) {
    return { error: error.message || "Failed to update stage template." };
  }
}

export async function reorderStageTemplates(items: { id: string; defaultSequence: number }[]) {
  const { organization, role } = await getOrgContextWithRole();
  if (role !== "OWNER") {
    return { error: "Only organization owners can modify the stage library." };
  }

  try {
    await prisma.$transaction(
      items.map((item) =>
        prisma.stageTemplate.update({
          where: { id: item.id },
          data: { defaultSequence: item.defaultSequence },
        })
      )
    );

    revalidatePath("/dashboard/settings/stages");
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to reorder stage templates." };
  }
}

export async function deleteStageTemplate(id: string) {
  const { organization, role } = await getOrgContextWithRole();
  if (role !== "OWNER") {
    return { error: "Only organization owners can delete stage library items." };
  }

  const existing = await prisma.stageTemplate.findUnique({ where: { id } });
  if (!existing || existing.organizationId !== organization.id) {
    return { error: "Stage template not found." };
  }

  if (existing.isSystemDefault) {
    return { error: "System default stages cannot be deleted." };
  }

  const usedInOrders = await prisma.orderStage.count({
    where: { stageTemplateId: id },
  });

  if (usedInOrders > 0) {
    return { error: "This stage is used in existing orders and cannot be deleted." };
  }

  try {
    await prisma.stageTemplate.delete({ where: { id } });
    revalidatePath("/dashboard/settings/stages");
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to delete stage template." };
  }
}

export async function getRecentStageTemplatesOrDefaults() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) throw new Error("Unauthorized");

  const org = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!org) throw new Error("Organization not found");

  // Fetch all templates
  const allTemplates = await prisma.stageTemplate.findMany({
    where: { organizationId: org.id },
    orderBy: { defaultSequence: "asc" },
  });

  // Fetch recent orders to see stage usage patterns
  const recentOrders = await prisma.order.findMany({
    where: { organizationId: org.id },
    orderBy: { createdAt: "desc" },
    take: 3,
    include: {
      stages: {
        orderBy: { sequence: "asc" },
      },
    },
  });

  if (recentOrders.length > 0 && recentOrders[0].stages.length >= 2) {
    // Return stages from the most recent order structure mapped to selection format
    const mostRecent = recentOrders[0].stages;
    return {
      suggestedStages: mostRecent.map((s) => ({
        name: s.name,
        color: s.color,
        description: s.description || undefined,
        isCustom: s.isCustom,
        stageTemplateId: s.stageTemplateId || undefined,
      })),
      allTemplates,
    };
  }

  // Default starting suggestion: Cutting (defaultSequence 5) through Shipped (defaultSequence 12)
  const defaultSelection = allTemplates.filter(
    (t) => t.defaultSequence >= 5 && t.defaultSequence <= 12
  );

  const fallback = defaultSelection.length >= 2 ? defaultSelection : allTemplates;

  return {
    suggestedStages: fallback.map((t) => ({
      name: t.name,
      color: t.color,
      description: t.description || undefined,
      isCustom: false,
      stageTemplateId: t.id,
    })),
    allTemplates,
  };
}
