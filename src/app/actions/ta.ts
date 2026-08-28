"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";

const STANDARD_TA_MILESTONES = [
  { milestoneType: "YARN_BOOKING", name: "Yarn Booking / Indent", daysOffset: -45, prerequisiteType: null },
  { milestoneType: "FABRIC_KNITTING_WEAVING", name: "Fabric Knitting / Weaving", daysOffset: -35, prerequisiteType: "YARN_BOOKING" },
  { milestoneType: "LAB_DIP_SUBMISSION", name: "Lab Dip Approval", daysOffset: -40, prerequisiteType: null },
  { milestoneType: "PROTO_SAMPLE", name: "Proto Sample Approval", daysOffset: -50, prerequisiteType: null },
  { milestoneType: "TRIM_SOURCING", name: "Trims & Accessories Sourcing", daysOffset: -30, prerequisiteType: null },
  { milestoneType: "FIT_SAMPLE", name: "Fit Sample Approval", daysOffset: -25, prerequisiteType: "PROTO_SAMPLE" },
  { milestoneType: "SIZE_SET", name: "Size Set Approval", daysOffset: -20, prerequisiteType: "FIT_SAMPLE" },
  { milestoneType: "PP_MEETING", name: "Pre-Production (PP) Meeting", daysOffset: -15, prerequisiteType: "SIZE_SET" },
  { milestoneType: "PLANNED_CUTTING_DATE", name: "Planned Cutting Date (PCD)", daysOffset: -12, prerequisiteType: "PP_MEETING" },
  { milestoneType: "BULK_SEWING", name: "Bulk Sewing Start", daysOffset: -10, prerequisiteType: "PLANNED_CUTTING_DATE" },
  { milestoneType: "TOP_SAMPLE", name: "Top of Production (TOP) Sample", daysOffset: -7, prerequisiteType: "BULK_SEWING" },
  { milestoneType: "FINAL_INSPECTION", name: "Final Quality Inspection", daysOffset: -2, prerequisiteType: "TOP_SAMPLE" },
  { milestoneType: "EX_FACTORY_DATE", name: "Ex-Factory Handover", daysOffset: 0, prerequisiteType: "FINAL_INSPECTION" },
] as const;

export async function generateOrderTaSchedule(payload: {
  orderId: string;
  targetExFactoryDate: string; // ISO String
  targetPcd?: string;
  templateId?: string;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied. Merchandising access required." };
  }

  const exFactory = new Date(payload.targetExFactoryDate);
  if (isNaN(exFactory.getTime())) {
    return { error: "Invalid Target Ex-Factory Date" };
  }

  try {
    const existing = await prisma.orderTaSchedule.findUnique({
      where: { orderId: payload.orderId },
    });

    let templateMilestones: any[] = [];
    if (payload.templateId) {
      const template = await prisma.taTemplate.findUnique({
        where: { id: payload.templateId },
        include: { milestones: true },
      });
      if (template && template.organizationId === organization.id) {
        templateMilestones = template.milestones.map((m) => ({
          milestoneType: m.milestoneType,
          name: m.name,
          daysOffset: m.daysOffsetFromTarget,
          prerequisiteType: m.prerequisiteType,
        }));
      }
    }

    if (templateMilestones.length === 0) {
      templateMilestones = [...STANDARD_TA_MILESTONES];
    }

    const schedule = await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.milestoneExecution.deleteMany({ where: { scheduleId: existing.id } });
        await tx.orderTaSchedule.delete({ where: { id: existing.id } });
      }

      const newSchedule = await tx.orderTaSchedule.create({
        data: {
          organizationId: organization.id,
          orderId: payload.orderId,
          templateId: payload.templateId || null,
          targetExFactoryDate: exFactory,
          targetPcd: payload.targetPcd ? new Date(payload.targetPcd) : null,
          overallStatus: "ON_TRACK",
        },
      });

      const executionsData = templateMilestones.map((m) => {
        const plannedDate = new Date(exFactory);
        plannedDate.setDate(plannedDate.getDate() + m.daysOffset);

        return {
          scheduleId: newSchedule.id,
          organizationId: organization.id,
          milestoneType: m.milestoneType,
          name: m.name,
          plannedDate,
          daysOffset: m.daysOffset,
          prerequisiteType: m.prerequisiteType || null,
          varianceDays: 0,
          status: "ON_TRACK" as const,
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
      action: "SCHEDULE_GENERATED",
      newState: { orderId: payload.orderId, targetExFactoryDate: payload.targetExFactoryDate },
    });

    revalidatePath("/dashboard/merchandising");
    revalidatePath("/dashboard/orders");
    return { success: true, scheduleId: schedule.id };
  } catch (err: any) {
    return { error: err.message || "Failed to generate T&A Schedule" };
  }
}

/**
 * Recursively cascades delay through the full milestone dependency chain.
 * When YARN_BOOKING delays → FABRIC_KNITTING → PP_MEETING → PCD → ... all recalculate.
 */
async function cascadeDelayRecursively(
  tx: any,
  allExecutions: any[],
  delayedMilestoneType: string,
  varianceDays: number,
  visited: Set<string> = new Set()
) {
  // Prevent infinite loops in circular dependencies
  if (visited.has(delayedMilestoneType)) return;
  visited.add(delayedMilestoneType);

  // Find all milestones that depend on the delayed milestone
  const dependents = allExecutions.filter(
    (m) => m.prerequisiteType === delayedMilestoneType && m.status !== "COMPLETED"
  );

  for (const dep of dependents) {
    const newRevised = new Date(dep.revisedDate || dep.plannedDate);
    newRevised.setDate(newRevised.getDate() + varianceDays);

    const depDiff = newRevised.getTime() - dep.plannedDate.getTime();
    const depVariance = Math.round(depDiff / (1000 * 3600 * 24));

    await tx.milestoneExecution.update({
      where: { id: dep.id },
      data: {
        revisedDate: newRevised,
        varianceDays: depVariance,
        status: depVariance > 7 ? "DELAYED" : "AT_RISK",
      },
    });

    // Update the in-memory object for downstream cascading
    dep.revisedDate = newRevised;
    dep.varianceDays = depVariance;

    // Recursively cascade to this milestone's dependents
    await cascadeDelayRecursively(tx, allExecutions, dep.milestoneType, varianceDays, visited);
  }
}

export async function updateMilestoneProgress(payload: {
  executionId: string;
  actualDate?: string | null;
  revisedDate?: string | null;
  status: "ON_TRACK" | "AT_RISK" | "DELAYED" | "COMPLETED";
  notes?: string | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const milestone = await prisma.milestoneExecution.findUnique({
      where: { id: payload.executionId },
      include: { schedule: { include: { executions: true } } },
    });

    if (!milestone || milestone.organizationId !== organization.id) {
      return { error: "Milestone execution not found or unauthorized" };
    }

    const actual = payload.actualDate ? new Date(payload.actualDate) : null;
    const revised = payload.revisedDate ? new Date(payload.revisedDate) : null;

    // Calculate variance in days against planned date
    const targetRefDate = actual || revised || milestone.plannedDate;
    const diffTime = targetRefDate.getTime() - milestone.plannedDate.getTime();
    const varianceDays = Math.round(diffTime / (1000 * 3600 * 24));

    let finalStatus = payload.status;
    if (payload.status !== "COMPLETED") {
      if (varianceDays > 7) {
        finalStatus = "DELAYED";
      } else if (varianceDays > 0) {
        finalStatus = "AT_RISK";
      }
    }

    await prisma.$transaction(async (tx) => {
      // 1. Update current milestone
      await tx.milestoneExecution.update({
        where: { id: payload.executionId },
        data: {
          actualDate: actual,
          revisedDate: revised,
          varianceDays,
          status: finalStatus,
          notes: payload.notes || null,
          completedByUserId: finalStatus === "COMPLETED" ? user.id : null,
        },
      });

      // 2. Recursive cascading recalculation for ALL downstream dependent milestones
      if (varianceDays > 0 && finalStatus !== "COMPLETED") {
        await cascadeDelayRecursively(
          tx,
          milestone.schedule.executions,
          milestone.milestoneType,
          varianceDays
        );
      }

      // 3. Recalculate Overall Schedule Status
      const allExecs = await tx.milestoneExecution.findMany({
        where: { scheduleId: milestone.scheduleId },
      });

      let overall: "ON_TRACK" | "AT_RISK" | "DELAYED" | "COMPLETED" = "ON_TRACK";
      if (allExecs.every((e) => e.status === "COMPLETED")) {
        overall = "COMPLETED";
      } else if (allExecs.some((e) => e.status === "DELAYED")) {
        overall = "DELAYED";
      } else if (allExecs.some((e) => e.status === "AT_RISK")) {
        overall = "AT_RISK";
      }

      await tx.orderTaSchedule.update({
        where: { id: milestone.scheduleId },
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
      entityType: "MilestoneExecution",
      entityId: milestone.id,
      action: "MILESTONE_UPDATED",
      previousState: { status: milestone.status, varianceDays: milestone.varianceDays },
      newState: { status: finalStatus, varianceDays, actualDate: payload.actualDate },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to update milestone" };
  }
}

export async function getTaScheduleForOrder(orderId: string) {
  const { organization } = await getOrgContext();

  try {
    const schedule = await prisma.orderTaSchedule.findUnique({
      where: { orderId },
      include: {
        executions: {
          orderBy: { plannedDate: "asc" },
        },
      },
    });

    if (!schedule || schedule.organizationId !== organization.id) {
      return { schedule: null };
    }

    return { schedule };
  } catch (err: any) {
    return { error: err.message || "Failed to fetch T&A schedule" };
  }
}

/**
 * User-triggered cascade: shift all downstream milestone planned dates
 * by +N days starting from a specific milestone. Logs the cascade to AuditLog.
 */
export async function executeMilestoneCascade(payload: {
  scheduleId: string;
  fromMilestoneId: string;
  shiftDays: number;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (payload.shiftDays <= 0) {
    return { error: "Shift days must be a positive number." };
  }

  try {
    const schedule = await prisma.orderTaSchedule.findUnique({
      where: { id: payload.scheduleId },
      include: { executions: true },
    });

    if (!schedule || schedule.organizationId !== organization.id) {
      return { error: "T&A schedule not found or unauthorized." };
    }

    const sourceMilestone = schedule.executions.find((e) => e.id === payload.fromMilestoneId);
    if (!sourceMilestone) {
      return { error: "Source milestone not found in this schedule." };
    }

    const cascadedIds: string[] = [];

    await prisma.$transaction(async (tx) => {
      // Use the recursive cascade helper
      await cascadeDelayRecursively(
        tx,
        schedule.executions,
        sourceMilestone.milestoneType,
        payload.shiftDays
      );

      // Collect all affected milestone IDs for audit
      const visited = new Set<string>();
      const collectDownstream = (type: string) => {
        const deps = schedule.executions.filter(
          (m) => m.prerequisiteType === type && !visited.has(m.id)
        );
        for (const dep of deps) {
          visited.add(dep.id);
          cascadedIds.push(dep.id);
          collectDownstream(dep.milestoneType);
        }
      };
      collectDownstream(sourceMilestone.milestoneType);

      // Update overall schedule status
      const updatedExecs = await tx.milestoneExecution.findMany({
        where: { scheduleId: schedule.id },
      });

      let overall: "ON_TRACK" | "AT_RISK" | "DELAYED" | "COMPLETED" = "ON_TRACK";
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
      action: "MILESTONE_CASCADE_EXECUTED",
      previousState: { fromMilestoneId: payload.fromMilestoneId, milestoneName: sourceMilestone.name },
      newState: { shiftDays: payload.shiftDays, cascadedMilestoneCount: cascadedIds.length },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, cascadedCount: cascadedIds.length };
  } catch (err: any) {
    return { error: err.message || "Failed to execute milestone cascade" };
  }
}
