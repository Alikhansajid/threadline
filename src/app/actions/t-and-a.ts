"use server";

import { prisma } from "@/lib/prisma";
import { orderScope } from "@/lib/order-scope";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";
import { revalidatePath } from "next/cache";
import { TaMilestoneType, TaStatus, OrderTaSchedule, MilestoneExecution, TaTemplate } from "@prisma/client";

export type ActionResponse<T> = { success: true; data: T } | { error: string };

// Helper to serialize anchor reference in MilestoneExecution notes
function serializeNotes(anchor: "EX_FACTORY" | "PCD", text?: string | null) {
  return JSON.stringify({ anchor, text: text || "" });
}

function deserializeNotes(notesStr?: string | null) {
  try {
    if (notesStr && notesStr.startsWith("{")) {
      const parsed = JSON.parse(notesStr);
      return {
        anchor: (parsed.anchor || "EX_FACTORY") as "EX_FACTORY" | "PCD",
        text: (parsed.text || "") as string,
      };
    }
  } catch {}
  return { anchor: "EX_FACTORY" as const, text: notesStr || "" };
}

// 1. Template Management
export async function createTaTemplate(input: {
  name: string;
  productCategory: string;
  milestones: Array<{
    name: string;
    milestoneType: TaMilestoneType;
    daysOffsetFromTarget: number;
    leadTimeDays: number;
    prerequisiteType?: TaMilestoneType;
    isMandatory: boolean;
  }>;
}): Promise<ActionResponse<TaTemplate>> {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!input.name || !input.productCategory) {
    return { error: "Template name and product category are required." };
  }

  try {
    const template = await prisma.taTemplate.create({
      data: {
        organizationId: organization.id,
        name: input.name,
        productCategory: input.productCategory,
        milestones: {
          create: input.milestones.map((m) => ({
            name: m.name,
            milestoneType: m.milestoneType,
            daysOffsetFromTarget: m.daysOffsetFromTarget,
            leadTimeDays: m.leadTimeDays,
            prerequisiteType: m.prerequisiteType || null,
            isMandatory: m.isMandatory,
          })),
        },
      },
      include: { milestones: true },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "T_AND_A",
      entityType: "TaTemplate",
      entityId: template.id,
      action: "TEMPLATE_CREATED",
      newState: { name: template.name },
    });

    return { success: true, data: template };
  } catch {
    return { error: "Failed to create T&A template" };
  }
}

// 2. Schedule Initialization with Custom Offsets
export async function initializeOrderTaSchedule(input: {
  orderId: string;
  templateId?: string;
  targetExFactoryDate: Date;
  targetPcd?: Date;
  customMilestones: Array<{
    name: string;
    milestoneType: TaMilestoneType;
    daysOffset: number;
    anchorReference: "EX_FACTORY" | "PCD";
  }>;
}): Promise<ActionResponse<OrderTaSchedule>> {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  const exFactory = new Date(input.targetExFactoryDate);
  if (isNaN(exFactory.getTime())) {
    return { error: "Invalid Ex-Factory Date." };
  }

  // Validate PCD if referenced
  const pcd = input.targetPcd ? new Date(input.targetPcd) : null;
  const referencesPcd = input.customMilestones.some((m) => m.anchorReference === "PCD");
  if (referencesPcd && (!pcd || isNaN(pcd.getTime()))) {
    return { error: "Planned Cut Date (PCD) is required for milestones that reference it." };
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id: input.orderId, ...orderScope(context) },
    });
    if (!order || order.organizationId !== organization.id) {
      return { error: "Order not found or unauthorized." };
    }

    if (input.templateId && !await prisma.taTemplate.findFirst({ where: { id: input.templateId, organizationId: organization.id } })) return { error: "Template unavailable." };
    const existing = await prisma.orderTaSchedule.findUnique({
      where: { orderId: input.orderId, organizationId: organization.id },
    });

    const schedule = await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.milestoneExecution.deleteMany({ where: { scheduleId: existing.id } });
        await tx.orderTaSchedule.delete({ where: { id: existing.id } });
      }

      const newSchedule = await tx.orderTaSchedule.create({
        data: {
          organizationId: organization.id,
          orderId: input.orderId,
          templateId: input.templateId || null,
          targetExFactoryDate: exFactory,
          targetPcd: pcd,
          overallStatus: "ON_TRACK",
        },
      });

      const executionsData = input.customMilestones.map((m) => {
        const anchorDate = m.anchorReference === "PCD" && pcd ? pcd : exFactory;
        const plannedDate = new Date(anchorDate.getTime() + m.daysOffset * 24 * 60 * 60 * 1000);

        return {
          scheduleId: newSchedule.id,
          responsibleUserId: order.merchandiserUserId,
          organizationId: organization.id,
          milestoneType: m.milestoneType,
          name: m.name,
          plannedDate,
          daysOffset: m.daysOffset,
          status: "ON_TRACK" as TaStatus,
          notes: serializeNotes(m.anchorReference),
        };
      });

      await tx.milestoneExecution.createMany({
        data: executionsData,
      });

      return newSchedule;
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "T_AND_A",
      entityType: "OrderTaSchedule",
      entityId: schedule.id,
      action: "SCHEDULE_INITIALIZED",
      newState: { orderId: input.orderId, milestoneCount: input.customMilestones.length },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, data: schedule };
  } catch {
    return { error: "Failed to initialize schedule." };
  }
}

// 3. Update Milestone & Check Cascading Needs
export async function logMilestoneProgress(input: {
  milestoneId: string;
  actualDate?: Date;
  manualDelayDays?: number;
  notes?: string;
}): Promise<
  ActionResponse<{
    milestone: MilestoneExecution;
    downstreamMilestones: Array<{
      id: string;
      name: string;
      currentPlannedDate: Date;
      projectedDate: Date;
      varianceDays: number;
    }>;
    requiresCascadePrompt: boolean;
  }>
> {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const milestone = await prisma.milestoneExecution.findUnique({
      where: { id: input.milestoneId, organizationId: organization.id, schedule: { order: orderScope(context) } },
      include: { schedule: { include: { executions: true } } },
    });

    if (!milestone || milestone.organizationId !== organization.id) {
      return { error: "Milestone execution not found." };
    }

    const deserialized = deserializeNotes(milestone.notes);
    const updatedNotes = serializeNotes(deserialized.anchor, input.notes);

    const actual = input.actualDate ? new Date(input.actualDate) : null;
    let varianceDays = 0;

    if (actual) {
      const diffTime = actual.getTime() - milestone.plannedDate.getTime();
      varianceDays = Math.round(diffTime / (1000 * 3600 * 24));
    } else if (input.manualDelayDays !== undefined) {
      varianceDays = input.manualDelayDays;
    }

    // Determine final status
    let finalStatus: TaStatus = "ON_TRACK";
    if (actual) {
      finalStatus = "COMPLETED";
    } else if (varianceDays >= 4) {
      finalStatus = "DELAYED";
    } else if (varianceDays > 0) {
      finalStatus = "AT_RISK";
    }

    // Save changes to current milestone
    const updatedMilestone = await prisma.milestoneExecution.update({
      where: { id: input.milestoneId, organizationId: organization.id, schedule: { order: orderScope(context) } },
      data: {
        actualDate: actual,
        varianceDays,
        status: finalStatus,
        notes: updatedNotes,
        completedByUserId: actual ? user.id : null,
      },
    });

    // Check if we need to prompt for a cascade
    const downstreamMilestones: Array<{
      id: string;
      name: string;
      currentPlannedDate: Date;
      projectedDate: Date;
      varianceDays: number;
    }> = [];

    let requiresCascadePrompt = false;

    if (varianceDays > 0 && finalStatus !== "COMPLETED") {
      const visited = new Set<string>();

      const findDownstream = (type: TaMilestoneType) => {
        const dependents = milestone.schedule.executions.filter(
          (e) => e.prerequisiteType === type && e.status !== "COMPLETED" && !visited.has(e.id)
        );

        for (const dep of dependents) {
          visited.add(dep.id);
          const currentRefDate = dep.revisedDate || dep.plannedDate;
          const projectedDate = new Date(currentRefDate.getTime() + varianceDays * 24 * 60 * 60 * 1000);

          const totalDiff = projectedDate.getTime() - dep.plannedDate.getTime();
          const newVariance = Math.round(totalDiff / (1000 * 3600 * 24));

          downstreamMilestones.push({
            id: dep.id,
            name: dep.name,
            currentPlannedDate: currentRefDate,
            projectedDate,
            varianceDays: newVariance,
          });

          findDownstream(dep.milestoneType);
        }
      };

      findDownstream(milestone.milestoneType);

      if (downstreamMilestones.length > 0) {
        requiresCascadePrompt = true;
      }
    }

    // Recalculate schedule overall status if we did not trigger a cascade prompt or completed the milestone
    if (!requiresCascadePrompt) {
      const allExecs = await prisma.milestoneExecution.findMany({
        where: { scheduleId: milestone.scheduleId },
      });

      let overall: TaStatus = "ON_TRACK";
      if (allExecs.every((e) => e.status === "COMPLETED")) {
        overall = "COMPLETED";
      } else if (allExecs.some((e) => e.status === "DELAYED")) {
        overall = "DELAYED";
      } else if (allExecs.some((e) => e.status === "AT_RISK")) {
        overall = "AT_RISK";
      }

      await prisma.orderTaSchedule.update({
        where: { id: milestone.scheduleId },
        data: {
          overallStatus: overall,
          lastRecalculatedAt: new Date(),
        },
      });
    }

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "T_AND_A",
      entityType: "MilestoneExecution",
      entityId: milestone.id,
      action: "MILESTONE_PROGRESS_LOGGED",
      newState: { status: finalStatus, varianceDays, actualDate: actual },
    });

    revalidatePath("/dashboard/merchandising");
    return {
      success: true,
      data: {
        milestone: updatedMilestone,
        downstreamMilestones,
        requiresCascadePrompt,
      },
    };
  } catch {
    return { error: "Failed to log milestone progress." };
  }
}

// 4. Apply User-Specified Cascade Shift
export async function applyCascadeShift(input: {
  scheduleId: string;
  fromMilestoneId: string;
  shiftDays: number;
  affectedMilestoneIds: string[];
  reason: string;
}): Promise<ActionResponse<{ updatedCount: number }>> {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (input.shiftDays <= 0) {
    return { error: "Shift days must be a positive integer." };
  }

  try {
    const schedule = await prisma.orderTaSchedule.findUnique({
      where: { id: input.scheduleId, organizationId: organization.id, order: orderScope(context) },
      include: { executions: true },
    });

    if (!schedule || schedule.organizationId !== organization.id) {
      return { error: "T&A schedule not found." };
    }

    const fromMilestone = schedule.executions.find((e) => e.id === input.fromMilestoneId);
    if (!fromMilestone) {
      return { error: "Source milestone not found." };
    }

    await prisma.$transaction(async (tx) => {
      // Loop over all affected milestone IDs and shift them
      for (const id of input.affectedMilestoneIds) {
        const milestone = schedule.executions.find((e) => e.id === id);
        if (!milestone) continue;

        const currentRefDate = milestone.revisedDate || milestone.plannedDate;
        const newRevisedDate = new Date(currentRefDate.getTime() + input.shiftDays * 24 * 60 * 60 * 1000);

        const diffTime = newRevisedDate.getTime() - milestone.plannedDate.getTime();
        const newVariance = Math.round(diffTime / (1000 * 3600 * 24));

        let newStatus: TaStatus = "ON_TRACK";
        if (newVariance >= 4) {
          newStatus = "DELAYED";
        } else if (newVariance > 0) {
          newStatus = "AT_RISK";
        }

        await tx.milestoneExecution.update({
          where: { id },
          data: {
            revisedDate: newRevisedDate,
            varianceDays: newVariance,
            status: newStatus,
          },
        });
      }

      // Recalculate schedule overall status
      const updatedExecs = await tx.milestoneExecution.findMany({
        where: { scheduleId: schedule.id },
      });

      let overall: TaStatus = "ON_TRACK";
      if (updatedExecs.every((e) => e.status === "COMPLETED")) {
        overall = "COMPLETED";
      } else if (updatedExecs.some((e) => e.status === "DELAYED")) {
        overall = "DELAYED";
      } else if (updatedExecs.some((e) => e.status === "AT_RISK")) {
        overall = "AT_RISK";
      }

      await tx.orderTaSchedule.update({
        where: { id: schedule.id },
        data: {
          overallStatus: overall,
          lastRecalculatedAt: new Date(),
        },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "T_AND_A",
      entityType: "OrderTaSchedule",
      entityId: schedule.id,
      action: "CASCADE_SHIFT_APPLIED",
      newState: { shiftDays: input.shiftDays, affectedCount: input.affectedMilestoneIds.length, reason: input.reason },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, data: { updatedCount: input.affectedMilestoneIds.length } };
  } catch {
    return { error: "Failed to apply cascade shift." };
  }
}

export async function updateMilestoneOffset(payload: {
  milestoneId: string;
  daysOffset: number;
}) {
  const context = await getOrgContext();
  const { organization, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const milestone = await prisma.milestoneExecution.findUnique({
      where: { id: payload.milestoneId, organizationId: organization.id, schedule: { order: orderScope(context) } },
      include: { schedule: true },
    });

    if (!milestone || milestone.organizationId !== organization.id) {
      return { error: "Milestone execution not found." };
    }

    const deserialized = deserializeNotes(milestone.notes);
    const anchorDate =
      deserialized.anchor === "PCD" && milestone.schedule.targetPcd
        ? milestone.schedule.targetPcd
        : milestone.schedule.targetExFactoryDate;

    // Calculate new planned date relative to anchor date
    const newPlannedDate = new Date(anchorDate.getTime() + payload.daysOffset * 24 * 60 * 60 * 1000);

    const updated = await prisma.milestoneExecution.update({
      where: { id: payload.milestoneId, organizationId: organization.id, schedule: { order: orderScope(context) } },
      data: {
        daysOffset: payload.daysOffset,
        plannedDate: newPlannedDate,
      },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, data: updated };
  } catch {
    return { error: "Failed to update milestone offset." };
  }
}

