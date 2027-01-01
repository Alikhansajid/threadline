"use server";

import { comments, fields, points, tasks } from "@/lib/workflow-data";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { pendingGate } from "@/lib/operations";
import { orderScope, sampleScope, inquiryScope } from "@/lib/order-scope";
import { managesOffice, supervises } from "@/lib/team-access";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";

// ============================================================================
// 1. CREATE SAMPLE REQUEST (Master Initialization)
// ============================================================================

export async function createSampleRequest(payload: {
  orderId?: string | null;
  inquiryId?: string | null;
  styleCode: string;
  styleName: string;
  sampleType:
    | "DEVELOPMENT_SAMPLE"
    | "PROTO"
    | "FIT"
    | "SIZE_SET"
    | "PP_SAMPLE"
    | "TOP"
    | "SHIPPING_SAMPLE"
    | "SALESMAN"
    | "PHOTO"
    | "WASH_SAMPLE"
    | "LAB_DIP"
    | "STRIKE_OFF"
    | "TRIM_APPROVAL"
    | "CUSTOM";
  customType?: string | null;
  priority?: "NORMAL" | "HIGH" | "URGENT" | "CRITICAL";
  season?: string | null;
  colorway?: string | null;
  size?: string | null;
  targetDate?: string | null;
  dispatchDeadline?: string | null;
  approvalDeadline?: string | null;
  techPackUrl?: string | null;
  assignedUserId?: string | null;
  responsibleDepartment?: string | null;
  buyerName?: string | null;
  buyerEmail?: string | null;
  notes?: string | null;
  sampleCostUSD?: number | null;
  isProductionGate?: boolean;
  measurementSpecs?: import("@prisma/client").Prisma.InputJsonObject[];
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!payload.styleCode || !payload.styleName) {
    return { error: "Style code and style name are required." };
  }

  try {
    const linked = payload.orderId ? await prisma.order.findFirst({ where: { id: payload.orderId, ...orderScope(context) } }) : null;
    if (payload.orderId && !linked) return { error: "Order unavailable." };
    if (payload.inquiryId && !await prisma.inquiry.findFirst({ where: { id: payload.inquiryId, ...inquiryScope(context) } }))
      return { error: "Inquiry unavailable." };
    const assignedUserId = payload.assignedUserId || linked?.merchandiserUserId || user.id;
    if (assignedUserId !== user.id && ((!linked && !managesOffice(context)) ||
        (linked && assignedUserId !== linked.merchandiserUserId) ||
        !await prisma.orgMembership.findFirst({ where: { organizationId: organization.id, userId: assignedUserId,
          deletedAt: null, user: { deletedAt: null }, role: { in: ["OWNER","MARKETING_DEPARTMENT"] } } })))
      return { error: "Choose the responsible employee." };
    const isPP = payload.sampleType === "PP_SAMPLE" || payload.isProductionGate === true;
    const count = await prisma.sampleRequest.count({ where: { organizationId: organization.id } });
    const sampleNumber = `SMP-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`;

    const sample = await prisma.$transaction(async (tx) => {
      const request = await tx.sampleRequest.create({
        data: {
          organizationId: organization.id,
          orderId: payload.orderId || null,
          inquiryId: payload.inquiryId || null,
          sampleNumber,
          styleCode: payload.styleCode.trim(),
          styleName: payload.styleName.trim(),
          sampleType: payload.sampleType,
          customType: payload.customType || null,
          currentRevision: 1,
          status: "REQUESTED",
          priority: payload.priority || "NORMAL",
          isProductionGate: isPP,
          targetDate: payload.targetDate ? new Date(payload.targetDate) : null,
          dispatchDeadline: payload.dispatchDeadline ? new Date(payload.dispatchDeadline) : null,
          approvalDeadline: payload.approvalDeadline ? new Date(payload.approvalDeadline) : null,
          assignedUserId,
          responsibleDepartment: payload.responsibleDepartment || "Sampling",
          buyerName: payload.buyerName || null,
          buyerEmail: payload.buyerEmail || null,
          season: payload.season || null,
          colorway: payload.colorway || null,
          size: payload.size || null,
          notes: payload.notes || null,
          sampleCostUSD: payload.sampleCostUSD || 0,
          measurementSpecs: payload.measurementSpecs || [],
          measurementVersion: "V1",
        },
      });

      await tx.sampleRevision.create({
        data: {
          sampleRequestId: request.id,
          organizationId: organization.id,
          revisionNumber: 1,
          status: "REQUESTED",
          techPackUrl: payload.techPackUrl || null,
          measurementSpecs: payload.measurementSpecs || [],
          internalCost: payload.sampleCostUSD || 0,
          developmentNotes: payload.notes || "Initial Sample Development Created",
        },
      });

      return request;
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_REQUESTED",
      newState: {
        sampleNumber,
        sampleType: payload.sampleType,
        styleCode: payload.styleCode,
        orderId: payload.orderId || null,
      },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, sampleId: sample.id };
  } catch {
    return { error: "Failed to create sample request." };
  }
}

// ============================================================================
// 2. LIFECYCLE TRANSITIONS: Development, Internal Review, Ready
// ============================================================================

export async function startSampleDevelopment(sampleId: string, notes?: string) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized." };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) return { error: "No sample revision found." };

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: "IN_DEVELOPMENT",
          developmentNotes: notes ? `${currentRev.developmentNotes || ""}\n[Started]: ${notes}` : currentRev.developmentNotes,
        },
      });

      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context) },
        data: { status: "IN_DEVELOPMENT" },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_DEVELOPMENT_STARTED",
      newState: { status: "IN_DEVELOPMENT", revision: currentRev.revisionNumber },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to start sample development." };
  }
}

export async function performInternalReview(
  sampleId: string,
  payload: {
    checklist: {
      fitVerified: boolean;
      measurementsVerified: boolean;
      fabricVerified: boolean;
      colorVerified: boolean;
      constructionVerified: boolean;
      trimsVerified: boolean;
      packagingVerified: boolean;
      notes?: string;
    };
    decision: "PASS" | "FAIL";
  }
) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) return { error: "No revision found." };

    const reviewData = {
      ...payload.checklist,
      decision: payload.decision,
      reviewedBy: user.email,
      reviewedAt: new Date().toISOString(),
    };

    const nextStatus = payload.decision === "PASS" ? "READY_FOR_DISPATCH" : "REVISION_INTERNAL";

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: nextStatus,
          internalReviewChecklist: reviewData,
        },
      });

      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context) },
        data: {
          status: nextStatus,
          internalReviewChecklist: reviewData,
        },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_INTERNAL_REVIEW",
      newState: { decision: payload.decision, status: nextStatus },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, status: nextStatus };
  } catch {
    return { error: "Failed to log internal review." };
  }
}

export async function markSampleReadyForDispatch(sampleId: string) {
  const context = await getOrgContext();
  const { organization, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) return { error: "No revision found." };

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: { status: "READY_FOR_DISPATCH" },
      });
      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context) },
        data: { status: "READY_FOR_DISPATCH" },
      });
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to mark ready for dispatch." };
  }
}

// ============================================================================
// 3. DISPATCH & COURIER AWB TRACKING
// ============================================================================

export async function dispatchSampleWithTracking(
  sampleId: string,
  payload: {
    courierCarrier: string;
    courierAwb: string;
    dispatchDate?: string;
    expectedDeliveryDate?: string;
    destination?: string;
    recipient?: string;
    shippingNotes?: string;
  }
) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!payload.courierCarrier || !payload.courierAwb) {
    return { error: "Courier carrier and AWB tracking number are required." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized." };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) return { error: "No sample revision found to dispatch." };

    const dispatchTime = payload.dispatchDate ? new Date(payload.dispatchDate) : new Date();
    const expectedDelivery = payload.expectedDeliveryDate ? new Date(payload.expectedDeliveryDate) : null;

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: "DISPATCHED",
          courierCarrier: payload.courierCarrier.trim(),
          courierAwb: payload.courierAwb.trim(),
          trackingStatus: "IN_TRANSIT",
          dispatchedAt: dispatchTime,
          expectedDeliveryAt: expectedDelivery,
          deliveryRecipient: payload.recipient || sample.buyerName,
        },
      });

      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context) },
        data: { status: "DISPATCHED" },
      });

      // Automated T&A submission sync
      if (sample.orderId) {
        const subType =
          sample.sampleType === "PROTO" ? "PROTO_SAMPLE"
          : sample.sampleType === "FIT" ? "FIT_SAMPLE"
          : sample.sampleType === "SIZE_SET" ? "SIZE_SET"
          : sample.sampleType === "PP_SAMPLE" ? "PP_MEETING"
          : sample.sampleType === "TOP" ? "TOP_SAMPLE"
          : sample.sampleType === "LAB_DIP" ? "LAB_DIP_SUBMISSION"
          : null;

        if (subType) {
          const m = await tx.milestoneExecution.findFirst({
            where: {
              organizationId: organization.id,
              milestoneType: subType,
              schedule: { orderId: sample.orderId },
            },
          });
          if (m && m.status !== "COMPLETED") {
            await tx.milestoneExecution.update({
              where: { id: m.id },
              data: {
                notes: `Dispatched via ${payload.courierCarrier} (${payload.courierAwb})`,
              },
            });
          }
        }
      }
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_DISPATCHED",
      newState: {
        status: "DISPATCHED",
        courierCarrier: payload.courierCarrier,
        courierAwb: payload.courierAwb,
        revisionNumber: currentRev.revisionNumber,
      },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to dispatch sample." };
  }
}

// Backward compatible alias
export async function dispatchSample(
  sampleId: string,
  payload: { courierCarrier: string; courierAwb: string }
) {
  return dispatchSampleWithTracking(sampleId, payload);
}

// ============================================================================
// 4. DELIVERY & BUYER RECEIPT
// ============================================================================

export async function logSampleDelivery(
  sampleId: string,
  payload?: {
    deliveredAt?: string;
    deliveryRecipient?: string;
    proofOfDeliveryUrl?: string;
    comments?: string;
  }
) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT" && role !== "BUYER") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized." };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) return { error: "No sample revision found." };

    const delDate = payload?.deliveredAt ? new Date(payload.deliveredAt) : new Date();

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: "BUYER_REVIEW",
          deliveredAt: delDate,
          trackingStatus: "DELIVERED",
          deliveryRecipient: payload?.deliveryRecipient || sample.buyerName,
          proofOfDeliveryUrl: payload?.proofOfDeliveryUrl || null,
        },
      });

      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context) },
        data: { status: "BUYER_REVIEW" },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_DELIVERED",
      newState: { status: "BUYER_REVIEW", deliveredAt: delDate },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to log delivery." };
  }
}

// Backward compatible alias
export async function logBuyerReceipt(sampleId: string, receivedAt: Date) {
  return logSampleDelivery(sampleId, { deliveredAt: receivedAt.toISOString() });
}

// ============================================================================
// 5. BUYER REVIEW: Approve, Approve with Comments, Reject, Revision Required
// ============================================================================

export async function reviewSampleByBuyer(
  sampleId: string,
  payload: {
    decision: "APPROVE" | "APPROVE_WITH_COMMENTS" | "REVISION_REQUIRED" | "REJECT";
    comments: string;
    rejectionTags?: string[];
    requestedChanges?: import("@prisma/client").Prisma.InputJsonValue;
    rejectionAttachments?: string[];
    reviewerName?: string;
    reviewerEmail?: string;
    taMilestoneId?: string;
  }
) {
  const context = await getOrgContext();
  const { organization, user } = context;

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized." };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) return { error: "No sample revision found." };

    if (sample.isHold || !["DISPATCHED","IN_TRANSIT","DELIVERED","UNDER_BUYER_REVIEW","BUYER_REVIEW"].includes(sample.status))
      return { error: "Only dispatched samples without a hold can be reviewed." };
    const reviewer = user.email;

    if (payload.decision === "APPROVE" || payload.decision === "APPROVE_WITH_COMMENTS") {
      const finalStatus = payload.decision === "APPROVE_WITH_COMMENTS" ? "APPROVED_WITH_COMMENTS" : "APPROVED";

      await prisma.$transaction(async (tx) => {
        await tx.sampleRevision.update({
          where: { id: currentRev.id },
          data: {
            status: finalStatus,
            reviewedAt: new Date(),
            reviewedByEmail: reviewer,
            feedbackComments: payload.comments || "Sample officially approved by buyer.",
          },
        });

        await tx.sampleRequest.update({
          where: { id: sample.id, ...sampleScope(context), updatedAt: sample.updatedAt, isHold: false },
          data: {
            status: finalStatus,
            buyerFeedback: payload.comments,
          },
        });

        // Auto-complete T&A Milestone
        const targetType =
          sample.sampleType === "PP_SAMPLE" ? "PP_APPROVAL"
          : sample.sampleType === "FIT" ? "FIT_SAMPLE"
          : sample.sampleType === "SIZE_SET" ? "SIZE_SET"
          : sample.sampleType === "TOP" ? "TOP_SAMPLE"
          : sample.sampleType === "PROTO" ? "PROTO_SAMPLE"
          : sample.sampleType === "LAB_DIP" ? "LAB_DIP_SUBMISSION"
          : sample.sampleType === "WASH_SAMPLE" ? "WASH_APPROVAL"
          : null;

        if (payload.taMilestoneId) {
          if (!targetType || !sample.orderId) throw new Error("No matching milestone.");
          await tx.milestoneExecution.update({
            where: { id: payload.taMilestoneId, organizationId: organization.id, milestoneType: targetType, schedule: { orderId: sample.orderId } },
            data: {
              status: "COMPLETED",
              actualDate: new Date(),
              notes: `Completed via ${sample.sampleType} approval (${reviewer})`,
              completedByUserId: user.id,
            },
          });
        } else if (targetType && sample.orderId) {
          const m = await tx.milestoneExecution.findFirst({
            where: {
              organizationId: organization.id,
              milestoneType: targetType,
              schedule: { orderId: sample.orderId },
            },
          });
          if (m) {
            await tx.milestoneExecution.update({
              where: { id: m.id },
              data: {
                status: "COMPLETED",
                actualDate: new Date(),
                notes: `Auto-completed via ${sample.sampleType} approval (${reviewer})`,
                completedByUserId: user.id,
              },
            });
          }
        }
      });

      await recordAuditEvent({
        organizationId: organization.id,
        userId: user.id,
        userEmail: user.email,
        module: "SAMPLE",
        entityType: "SampleRequest",
        entityId: sample.id,
        action: "SAMPLE_APPROVED",
        newState: { status: finalStatus, reviewer, comments: payload.comments },
      });

      revalidatePath("/dashboard/merchandising");
      return { success: true, status: finalStatus };
    }

    // Otherwise: REVISION_REQUIRED or REJECT
    const nextRevNum = sample.currentRevision + 1;
    const revReasonCategory = payload.rejectionTags?.[0] || "BUYER_MODIFICATION";

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: "REVISION_REQUIRED",
          feedbackComments: payload.comments,
          rejectionTags: payload.rejectionTags || [],
          rejectionAttachments: payload.rejectionAttachments || [],
          reviewedAt: new Date(),
          reviewedByEmail: reviewer,
        },
      });

      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context), currentRevision: sample.currentRevision, updatedAt: sample.updatedAt },
        data: {
          isProductionReleased: false, productionReleasedAt: null, productionReleasedByUserId: null,
          currentRevision: nextRevNum,
          status: "REVISION_REQUIRED",
          buyerFeedback: payload.comments,
        },
      });

      // Spawn next revision snapshot in development
      await tx.sampleRevision.create({
        data: {
          sampleRequestId: sample.id,
          organizationId: organization.id,
          revisionNumber: nextRevNum,
          status: "IN_DEVELOPMENT",
          techPackUrl: currentRev.techPackUrl,
          measurementSpecs: (currentRev.measurementSpecs) || [],
          specDetails: (currentRev.specDetails) || {},
          revisionReasonCategory: revReasonCategory,
          revisionReasonText: payload.comments,
          requestedChangesSummary: JSON.stringify(payload.requestedChanges || {}),
          developmentNotes: `Spawned from V${currentRev.revisionNumber} rejection: ${payload.comments}`,
        },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_REJECTED_REVISION_SPAWNED",
      newState: {
        status: "REVISION_REQUIRED",
        nextRevisionNumber: nextRevNum,
        defectTags: payload.rejectionTags,
        comments: payload.comments,
      },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, nextRevisionNumber: nextRevNum };
  } catch {
    return { error: "Failed to process buyer review." };
  }
}

// Backward compatible aliases
export async function approveSample(sampleId: string, taMilestoneId?: string) {
  return reviewSampleByBuyer(sampleId, { decision: "APPROVE", comments: "Approved", taMilestoneId });
}

export async function rejectSample(
  sampleId: string,
  payload: { rejectionTags: string[]; feedbackComments: string; rejectionAttachments?: string[] }
) {
  return reviewSampleByBuyer(sampleId, {
    decision: "REVISION_REQUIRED",
    comments: payload.feedbackComments,
    rejectionTags: payload.rejectionTags,
    rejectionAttachments: payload.rejectionAttachments,
  });
}

// ============================================================================
// 6. CREATE MANUAL REVISION
// ============================================================================

export async function createSampleRevision(
  sampleId: string,
  payload: {
    revisionReasonCategory: string;
    revisionReasonText: string;
    requestedChangesSummary?: string;
    developmentNotes?: string;
    measurementSpecs?: import("@prisma/client").Prisma.InputJsonObject[];
    techPackUrl?: string | null;
    internalCost?: number;
  }
) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    const nextRevNum = sample.currentRevision + 1;
    const latestRev = sample.revisions[0];

    const newRev = await prisma.$transaction(async (tx) => {
      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context) },
        data: {
          currentRevision: nextRevNum,
          status: "IN_DEVELOPMENT",
        },
      });

      return await tx.sampleRevision.create({
        data: {
          sampleRequestId: sample.id,
          organizationId: organization.id,
          revisionNumber: nextRevNum,
          status: "IN_DEVELOPMENT",
          revisionReasonCategory: payload.revisionReasonCategory,
          revisionReasonText: payload.revisionReasonText,
          requestedChangesSummary: payload.requestedChangesSummary || null,
          developmentNotes: payload.developmentNotes || `Revision V${nextRevNum} manually initiated`,
          measurementSpecs: payload.measurementSpecs || (latestRev?.measurementSpecs) || [],
          techPackUrl: payload.techPackUrl !== undefined ? payload.techPackUrl : latestRev?.techPackUrl,
          internalCost: payload.internalCost || 0,
        },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_REVISION_CREATED",
      newState: { revisionNumber: nextRevNum, reason: payload.revisionReasonCategory },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, revisionId: newRev.id, revisionNumber: nextRevNum };
  } catch {
    return { error: "Failed to create new revision." };
  }
}

// ============================================================================
// 7. POINT OF MEASURE (POM) MEASUREMENT SPECIFICATIONS
// ============================================================================

export async function updateSampleMeasurements(
  sampleId: string,
  payload: {
    measurementSpecs: Array<{
      pointOfMeasure: string;
      requiredValue: number;
      tolerancePlus: number;
      toleranceMinus: number;
      actualValue: number;
      uom: string;
      passFail: "PASS" | "FAIL";
    }>;
    versionNotes?: string;
  }
) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    const currentRev = sample.revisions[0];
    const newVersionTag = `V${(sample.revisions.length || 1)}`;

    await prisma.$transaction(async (tx) => {
      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context) },
        data: {
          measurementSpecs: payload.measurementSpecs,
          measurementVersion: newVersionTag,
        },
      });

      if (currentRev) {
        await tx.sampleRevision.update({
          where: { id: currentRev.id },
          data: {
            measurementSpecs: payload.measurementSpecs,
          },
        });
      }
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "MEASUREMENTS_UPDATED",
      newState: { version: newVersionTag, pointsCount: payload.measurementSpecs.length },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to update measurements." };
  }
}

// ============================================================================
// 8. SAMPLE SUB-TASKS & CHANGE REQUESTS
// ============================================================================

export async function addSampleTaskRequest(
  sampleId: string,
  payload: {
    description: string;
    assigneeName?: string;
    dueDate?: string;
    priority?: string;
  }
) {
  const context = await getOrgContext();
  const { organization, user } = context;

  try {
    const sample = await prisma.sampleRequest.findUnique({ where: { id: sampleId, ...sampleScope(context) } });
    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    const existingTasks = tasks(sample.requestsTasks);
    const newTask = {
      id: `TSK-${Date.now()}`,
      description: payload.description.trim(),
      requester: user.email,
      assigneeName: payload.assigneeName || "Sampling Team",
      dueDate: payload.dueDate || null,
      priority: payload.priority || "NORMAL",
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };

    const updatedTasks = [...existingTasks, newTask];

    await prisma.sampleRequest.update({
      where: { id: sampleId, ...sampleScope(context) },
      data: { requestsTasks: updatedTasks },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, task: newTask };
  } catch {
    return { error: "Failed to add sample task." };
  }
}

export async function toggleSampleTaskStatus(sampleId: string, taskId: string, completed: boolean) {
  const context = await getOrgContext();
  const { organization } = context;

  try {
    const sample = await prisma.sampleRequest.findUnique({ where: { id: sampleId, ...sampleScope(context) } });
    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    const existingTasks = tasks(sample.requestsTasks);
    const updatedTasks = existingTasks.map((t) => {
      if (t.id === taskId) {
        return {
          ...t,
          status: completed ? "COMPLETED" : "PENDING",
          completedAt: completed ? new Date().toISOString() : null,
        };
      }
      return t;
    });

    await prisma.sampleRequest.update({
      where: { id: sampleId, ...sampleScope(context) },
      data: { requestsTasks: updatedTasks },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to update task." };
  }
}

// ============================================================================
// 9. THREADED CONTEXTUAL COMMENTS
// ============================================================================

export async function addSampleComment(
  sampleId: string,
  payload: { text: string; isInternal: boolean; attachments?: string[] }
) {
  const context = await getOrgContext();
  const { organization, user, role } = context;

  if (!payload.text.trim()) return { error: "Comment text cannot be empty." };

  try {
    const sample = await prisma.sampleRequest.findUnique({ where: { id: sampleId, ...sampleScope(context) } });
    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    const existingComments = comments(sample.commentsThread);
    const newComment = {
      id: `CMT-${Date.now()}`,
      authorName: user.email?.split("@")[0] || "Team Member",
      authorEmail: user.email,
      authorRole: role,
      isInternal: payload.isInternal,
      text: payload.text.trim(),
      attachments: payload.attachments || [],
      createdAt: new Date().toISOString(),
    };

    const updatedComments = [...existingComments, newComment];

    await prisma.sampleRequest.update({
      where: { id: sampleId, ...sampleScope(context) },
      data: { commentsThread: updatedComments },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, comment: newComment };
  } catch {
    return { error: "Failed to add comment." };
  }
}

// ============================================================================
// 10. PRODUCTION RELEASE GATE
// ============================================================================

export async function releaseSampleToProduction(sampleId: string, payload?: { comments?: string }) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: { order: true },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    if (sample.status !== "APPROVED" && sample.status !== "APPROVED_WITH_COMMENTS") {
      return { error: "Sample must be approved by buyer before production release." };
    }

    if (!sample.isProductionGate || sample.isHold || sample.isProductionReleased || !sample.orderId ||
        !await mayRelease(context, sample.orderId)) return { error: "An unblocked gate requires management or the responsible leader." };
    const releaseTime = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.sampleRequest.update({
        where: { id: sample.id, ...sampleScope(context), updatedAt: sample.updatedAt, isHold: false, isProductionReleased: false },
        data: {
          isProductionReleased: true,
          productionReleasedAt: releaseTime,
          productionReleasedByUserId: user.id,
          status: "PRODUCTION_RELEASED",
        },
      });

      // Advance linked order status if in sampling / pre-production
      if (sample.orderId && sample.order && !await tx.sampleRequest.findFirst({ where: {
        organizationId: organization.id, orderId: sample.orderId, ...pendingGate,
      } })) {
        if (sample.order.orderStatus === "IN_SAMPLING" || sample.order.orderStatus === "CONFIRMED") {
          await tx.order.update({
            where: { id: sample.orderId, ...orderScope(context), orderStatus: sample.order.orderStatus },
            data: { orderStatus: "IN_PRODUCTION" },
          });
        }
      }
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "PRODUCTION_RELEASE_AUTHORIZED",
      newState: {
        isProductionReleased: true,
        releasedBy: user.email,
        comments: payload?.comments || "PP Sample released to bulk production.",
      },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to release sample to production." };
  }
}

// ============================================================================
// 11. SAMPLE HOLD & CANCELLATION
// ============================================================================

export async function toggleSampleHold(sampleId: string, payload: { isHold: boolean; holdReason?: string }) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({ where: { id: sampleId, ...sampleScope(context) } });
    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    if (sample.isProductionGate && (!sample.orderId ? !managesOffice(context) : !await mayRelease(context, sample.orderId))) return { error: "Management or the responsible leader must change a production hold." };
    const nextStatus = sample.status === "ON_HOLD" ? (sample.isProductionReleased ? "PRODUCTION_RELEASED" : "IN_DEVELOPMENT") : sample.status;

    await prisma.sampleRequest.update({
      where: { id: sampleId, ...sampleScope(context) },
      data: {
        isHold: payload.isHold,
        holdReason: payload.isHold ? payload.holdReason || "Operational Hold" : null,
        status: nextStatus,
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: payload.isHold ? "SAMPLE_PUT_ON_HOLD" : "SAMPLE_RESUMED",
      newState: { isHold: payload.isHold, reason: payload.holdReason },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, isHold: payload.isHold };
  } catch {
    return { error: "Failed to update hold status." };
  }
}

export async function cancelSampleRequest(sampleId: string, payload: { cancelReason: string }) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({ where: { id: sampleId, ...sampleScope(context) } });
    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    if (sample.isProductionGate && (!sample.orderId ? !managesOffice(context) : !await mayRelease(context, sample.orderId)))
      return { error: "Only management or the responsible leader can cancel a required gate." };
    await prisma.sampleRequest.update({
      where: { id: sampleId, ...sampleScope(context), updatedAt: sample.updatedAt },
      data: {
        status: "CANCELLED",
        notes: `${sample.notes || ""}\n[Cancelled]: ${payload.cancelReason}`,
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_CANCELLED",
      newState: { reason: payload.cancelReason },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to cancel sample request." };
  }
}

// ============================================================================
// 12. GET SAMPLE DETAIL (360 Detail View)
// ============================================================================

export async function getSampleDetail(sampleId: string) {
  const context = await getOrgContext();
  const { organization, role } = context;

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: {
        order: {
          select: {
            id: true,
            poNumber: true,
            buyerName: true,
            brand: true,
            season: true,
            deadline: true,
            orderStatus: true,
            lineItems: true,
          },
        },
        inquiry: {
          select: {
            id: true,
            inquiryNumber: true,
            buyerName: true,
            styleCode: true,
          },
        },
        revisions: {
          orderBy: { revisionNumber: "desc" },
        },
      },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized." };
    }

    // Filter internal notes/costing if accessed by buyer
    const isBuyer = role === "BUYER";
    const sanitizedComments = (comments(sample.commentsThread)).filter((c) => {
      if (isBuyer && c.isInternal) return false;
      return true;
    });

    return {
      success: true,
      data: {
        ...sample,
        canRelease: sample.orderId ? await mayRelease(context, sample.orderId) : managesOffice(context),
        sampleCostUSD: isBuyer ? undefined : sample.sampleCostUSD,
        commentsThread: sanitizedComments,
        internalReviewChecklist: fields(sample.internalReviewChecklist),
        measurementSpecs: points(sample.measurementSpecs),
        requestsTasks: tasks(sample.requestsTasks),
      },
    };
  } catch {
    return { error: "Failed to fetch sample detail." };
  }
}

// ============================================================================
// 13. COMPARE SAMPLE REVISIONS (Diff Analysis)
// ============================================================================

export async function compareSampleRevisions(sampleId: string, revNumA: number, revNumB: number) {
  const context = await getOrgContext();
  const { organization } = context;

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId, ...sampleScope(context) },
      include: {
        revisions: {
          where: { revisionNumber: { in: [revNumA, revNumB] } },
          orderBy: { revisionNumber: "asc" },
        },
      },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample not found or unauthorized." };
    }

    const revA = sample.revisions.find((r) => r.revisionNumber === revNumA);
    const revB = sample.revisions.find((r) => r.revisionNumber === revNumB);

    if (!revA || !revB) {
      return { error: "One or both sample revisions were not found." };
    }

    // Compute POM Measurement comparisons
    const pomsA = points(revA.measurementSpecs);
    const pomsB = points(revB.measurementSpecs);

    const pomMap: Record<string, { pointOfMeasure: string; requiredA?: number; actualA?: number; requiredB?: number; actualB?: number; delta?: number }> = {};

    pomsA.forEach((p) => {
      pomMap[p.pointOfMeasure] = {
        pointOfMeasure: p.pointOfMeasure,
        requiredA: p.requiredValue,
        actualA: p.actualValue,
      };
    });

    pomsB.forEach((p) => {
      if (!pomMap[p.pointOfMeasure]) {
        pomMap[p.pointOfMeasure] = { pointOfMeasure: p.pointOfMeasure };
      }
      pomMap[p.pointOfMeasure].requiredB = p.requiredValue;
      pomMap[p.pointOfMeasure].actualB = p.actualValue;
      if (pomMap[p.pointOfMeasure].actualA !== undefined && p.actualValue !== undefined) {
        pomMap[p.pointOfMeasure].delta = Number((p.actualValue - (pomMap[p.pointOfMeasure].actualA || 0)).toFixed(2));
      }
    });

    return {
      success: true,
      comparison: {
        sampleNumber: sample.sampleNumber,
        styleCode: sample.styleCode,
        styleName: sample.styleName,
        revA: {
          revisionNumber: revA.revisionNumber,
          status: revA.status,
          createdAt: revA.createdAt,
          feedbackComments: revA.feedbackComments,
          rejectionTags: revA.rejectionTags,
          courierCarrier: revA.courierCarrier,
          courierAwb: revA.courierAwb,
          dispatchedAt: revA.dispatchedAt,
          deliveredAt: revA.deliveredAt,
          reviewedAt: revA.reviewedAt,
          reasonCategory: revA.revisionReasonCategory,
        },
        revB: {
          revisionNumber: revB.revisionNumber,
          status: revB.status,
          createdAt: revB.createdAt,
          feedbackComments: revB.feedbackComments,
          rejectionTags: revB.rejectionTags,
          courierCarrier: revB.courierCarrier,
          courierAwb: revB.courierAwb,
          dispatchedAt: revB.dispatchedAt,
          deliveredAt: revB.deliveredAt,
          reviewedAt: revB.reviewedAt,
          reasonCategory: revB.revisionReasonCategory,
        },
        pomComparison: Object.values(pomMap),
      },
    };
  } catch {
    return { error: "Failed to compare sample revisions." };
  }
}

// ============================================================================
// 14. SAMPLE PERFORMANCE ANALYTICS
// ============================================================================

export async function getSampleAnalytics() {
  const context = await getOrgContext();

  try {
    const samples = await prisma.sampleRequest.findMany({
      where: sampleScope(context),
      select: {
        status:true, targetDate:true, currentRevision:true,
        revisions: { orderBy: { revisionNumber: "asc" }, select:{createdAt:true,reviewedAt:true,status:true} },
      },
    });

    const now = Date.now();
    const totalSamples = samples.length;
    let active = 0;
    let inDevelopment = 0;
    let internalReview = 0;
    let readyOrDispatched = 0;
    let awaitingBuyer = 0;
    let revisionRequired = 0;
    let approved = 0;
    let overdue = 0;
    let totalRevisions = 0;

    let totalApprovalDays = 0;
    let approvedCount = 0;

    samples.forEach((s) => {
      totalRevisions += s.currentRevision;

      if (s.status === "APPROVED" || s.status === "APPROVED_WITH_COMMENTS" || s.status === "PRODUCTION_RELEASED") {
        approved++;
      } else if (s.status !== "CANCELLED" && s.status !== "SUPERSEDED") {
        active++;
      }

      if (s.status === "IN_DEVELOPMENT" || s.status === "REQUESTED") inDevelopment++;
      if (s.status === "INTERNAL_REVIEW" || s.status === "REVISION_INTERNAL") internalReview++;
      if (s.status === "READY_FOR_DISPATCH" || s.status === "DISPATCHED" || s.status === "IN_TRANSIT") readyOrDispatched++;
      if (s.status === "BUYER_REVIEW" || s.status === "UNDER_BUYER_REVIEW" || s.status === "DELIVERED") awaitingBuyer++;
      if (s.status === "REVISION_REQUIRED" || s.status === "REJECTED" || s.status === "REJECTED_RESUBMIT") revisionRequired++;

      // Check overdue
      if (s.targetDate && new Date(s.targetDate).getTime() < now && !["APPROVED","APPROVED_WITH_COMMENTS","PRODUCTION_RELEASED","CANCELLED","SUPERSEDED"].includes(s.status)) {
        overdue++;
      }

      // Calculate approval turnaround
      const firstRev = s.revisions[0];
      const approvedRev = s.revisions.find((r) => r.reviewedAt && (r.status === "APPROVED" || r.status === "APPROVED_WITH_COMMENTS"));
      if (firstRev?.createdAt && approvedRev?.reviewedAt) {
        const diffDays = (new Date(approvedRev.reviewedAt).getTime() - new Date(firstRev.createdAt).getTime()) / 86400000;
        if (diffDays >= 0) {
          totalApprovalDays += diffDays;
          approvedCount++;
        }
      }
    });

    const avgRevisions = totalSamples > 0 ? (totalRevisions / totalSamples).toFixed(1) : null;
    const avgApprovalTimeDays = approvedCount > 0 ? (totalApprovalDays / approvedCount).toFixed(1) : null;

    return {
      totalSamples,
      active,
      inDevelopment,
      internalReview,
      readyOrDispatched,
      awaitingBuyer,
      revisionRequired,
      approved,
      overdue,
      avgRevisions,
      avgApprovalTimeDays,
    };
  } catch {
    return null;
  }
}

// Backward compatible helper for general status updates
export async function updateSampleStatus(payload: {
  sampleRequestId: string;
  status: string;
  courierCarrier?: string | null;
  courierAwb?: string | null;
  feedbackComments?: string | null;
  rejectionReasons?: string[] | null;
}) {
  if (payload.status === "DISPATCHED") {
    return dispatchSampleWithTracking(payload.sampleRequestId, {
      courierCarrier: payload.courierCarrier || "Courier",
      courierAwb: payload.courierAwb || "",
    });
  } else if (payload.status === "UNDER_BUYER_REVIEW" || payload.status === "BUYER_REVIEW" || payload.status === "DELIVERED") {
    return logSampleDelivery(payload.sampleRequestId);
  } else if (payload.status === "APPROVED" || payload.status === "APPROVED_WITH_COMMENTS") {
    return reviewSampleByBuyer(payload.sampleRequestId, {
      decision: payload.status === "APPROVED_WITH_COMMENTS" ? "APPROVE_WITH_COMMENTS" : "APPROVE",
      comments: payload.feedbackComments || "Approved",
    });
  } else if (payload.status === "REJECTED_RESUBMIT" || payload.status === "REVISION_REQUIRED" || payload.status === "REJECTED") {
    return reviewSampleByBuyer(payload.sampleRequestId, {
      decision: "REVISION_REQUIRED",
      comments: payload.feedbackComments || "Revision required",
      rejectionTags: payload.rejectionReasons || [],
    });
  }

  return { error: "Use the sample lifecycle action for this transition." };
}

async function mayRelease(ctx: Awaited<ReturnType<typeof getOrgContext>>, orderId: string) {
  if (managesOffice(ctx)) return true;
  if (!ctx.ledTeamIds.length) return false;
  const team = await prisma.teamAllocation.findFirst({ where: { orderId, organizationId: ctx.organization.id } });
  return supervises(ctx, team?.teamId);
}

export async function linkSampleToOrder(sampleId: string, orderId: string) {
  const context = await getOrgContext();
  const { organization } = context;
  try {
    const sample = await prisma.sampleRequest.findUnique({ where: { id: sampleId, ...sampleScope(context) } });
    if (!sample || sample.organizationId !== organization.id) return { error: "Sample not found" };

    const target = await prisma.order.findFirst({ where: { id: orderId, ...orderScope(context) } });
    if (!target || sample.orderId) return { error: "Choose an accessible order for an unlinked sample." };
    await prisma.sampleRequest.update({
      where: { id: sampleId, ...sampleScope(context) },
      data: { orderId, assignedUserId: target.merchandiserUserId || context.userId },
    });
    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch {
    return { error: "Failed to link sample to order" };
  }
}
