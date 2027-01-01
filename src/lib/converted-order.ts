import type { Order, Prisma } from "@prisma/client";
import { MASTER_STAGE_LIBRARY } from "./default-stages";

export const STANDARD_TA_MILESTONES = [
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

// Both conversion paths must establish operational work in the same transaction.
export async function initializeConvertedOrder(tx: Prisma.TransactionClient, order: Order, inquiryId?: string | null) {
  const { organizationId, id: orderId, merchandiserUserId, deadline } = order;
  const templates = await tx.stageTemplate.findMany({
    where: { organizationId }, orderBy: [{ defaultSequence: "asc" }, { id: "asc" }],
  });
  const standard = templates.filter(s => s.defaultSequence >= 5 && s.defaultSequence <= 12);
  const stages = standard.length >= 2 ? standard : templates.length >= 2 ? templates :
    MASTER_STAGE_LIBRARY.filter(s => s.defaultSequence >= 5 && s.defaultSequence <= 12);
  await tx.orderStage.createMany({ data: stages.map((s, index) => ({
    organizationId, orderId, name: s.name, description: s.description, color: s.color,
    stageTemplateId: "id" in s ? s.id : null, sequence: index + 1, isFinal: index === stages.length - 1,
  })) });
  await tx.orderTaSchedule.create({ data: {
    organizationId, orderId, targetExFactoryDate: deadline,
    executions: { create: STANDARD_TA_MILESTONES.map(m => ({
      ...m, organizationId, responsibleUserId: merchandiserUserId,
      plannedDate: new Date(deadline.getTime() + m.daysOffset * 86400000),
    })) },
  } });
  if (inquiryId) {
    await tx.sampleRequest.updateMany({ where: { organizationId, inquiryId, orderId: null },
      data: { orderId, assignedUserId: merchandiserUserId } });
    await tx.costingSheet.updateMany({ where: { organizationId, inquiryId, linkedOrderId: null },
      data: { linkedOrderId: orderId } });
  }
}
