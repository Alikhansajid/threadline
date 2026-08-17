"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";

export async function createSampleRequest(payload: {
  orderId?: string | null;
  inquiryId?: string | null;
  styleCode: string;
  styleName: string;
  sampleType: "PROTO" | "FIT" | "SIZE_SET" | "PP_SAMPLE" | "TOP" | "SHIPPING_SAMPLE";
  targetDate?: string | null;
  techPackUrl?: string | null;
  assignedUserId?: string | null;
  buyerName?: string | null;
  buyerEmail?: string | null;
  notes?: string | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!payload.styleCode || !payload.styleName) {
    return { error: "Style code and style name are required" };
  }

  try {
    const sample = await prisma.$transaction(async (tx) => {
      const request = await tx.sampleRequest.create({
        data: {
          organizationId: organization.id,
          orderId: payload.orderId || null,
          inquiryId: payload.inquiryId || null,
          styleCode: payload.styleCode.trim(),
          styleName: payload.styleName.trim(),
          sampleType: payload.sampleType,
          currentRevision: 1,
          status: "REQUESTED",
          targetDate: payload.targetDate ? new Date(payload.targetDate) : null,
          assignedUserId: payload.assignedUserId || user.id,
          buyerName: payload.buyerName || null,
          buyerEmail: payload.buyerEmail || null,
          notes: payload.notes || null,
        },
      });

      await tx.sampleRevision.create({
        data: {
          sampleRequestId: request.id,
          organizationId: organization.id,
          revisionNumber: 1,
          status: "REQUESTED",
          techPackUrl: payload.techPackUrl || null,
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
        sampleType: payload.sampleType,
        styleCode: payload.styleCode,
        inquiryId: payload.inquiryId || null,
        orderId: payload.orderId || null,
      },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, sampleId: sample.id };
  } catch (err: any) {
    return { error: err.message || "Failed to create sample request" };
  }
}

export async function updateSampleStatus(payload: {
  sampleRequestId: string;
  status: "REQUESTED" | "IN_DEVELOPMENT" | "DISPATCHED" | "UNDER_BUYER_REVIEW" | "APPROVED" | "APPROVED_WITH_COMMENTS" | "REJECTED_RESUBMIT";
  courierCarrier?: string | null;
  courierAwb?: string | null;
  feedbackComments?: string | null;
  rejectionReasons?: string[] | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  // Require AWB when dispatching — real couriers always have tracking
  if (payload.status === "DISPATCHED" && (!payload.courierCarrier || !payload.courierAwb)) {
    return { error: "Courier carrier and AWB tracking number are required when dispatching a sample." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: payload.sampleRequestId },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized" };
    }

    const currentRev = sample.revisions[0];

    await prisma.$transaction(async (tx) => {
      // Update current revision record
      if (currentRev) {
        await tx.sampleRevision.update({
          where: { id: currentRev.id },
          data: {
            status: payload.status,
            courierCarrier: payload.courierCarrier || currentRev.courierCarrier,
            courierAwb: payload.courierAwb || currentRev.courierAwb,
            dispatchedAt: payload.status === "DISPATCHED" ? new Date() : currentRev.dispatchedAt,
            feedbackComments: payload.feedbackComments || currentRev.feedbackComments,
            rejectionReasons: payload.rejectionReasons ? (payload.rejectionReasons as any) : currentRev.rejectionReasons,
            reviewedAt: ["APPROVED", "APPROVED_WITH_COMMENTS", "REJECTED_RESUBMIT"].includes(payload.status)
              ? new Date()
              : currentRev.reviewedAt,
            reviewedByEmail: user.email,
          },
        });
      }

      // If REJECTED_RESUBMIT, automatically spawn next revision record
      if (payload.status === "REJECTED_RESUBMIT") {
        const nextRevNum = sample.currentRevision + 1;
        await tx.sampleRequest.update({
          where: { id: sample.id },
          data: {
            currentRevision: nextRevNum,
            status: "REJECTED_RESUBMIT",
          },
        });

        await tx.sampleRevision.create({
          data: {
            sampleRequestId: sample.id,
            organizationId: organization.id,
            revisionNumber: nextRevNum,
            status: "REQUESTED",
            techPackUrl: currentRev?.techPackUrl || null,
          },
        });
      } else {
        await tx.sampleRequest.update({
          where: { id: sample.id },
          data: { status: payload.status },
        });
      }

      // WEBHOOK TRIGGER: Automatically complete corresponding T&A milestone on approval
      if ((payload.status === "APPROVED" || payload.status === "APPROVED_WITH_COMMENTS") && sample.orderId) {
        const targetMilestoneType =
          sample.sampleType === "PP_SAMPLE" ? "PP_MEETING" : sample.sampleType === "FIT" ? "FIT_SAMPLE" : null;

        if (targetMilestoneType) {
          const milestoneExec = await tx.milestoneExecution.findFirst({
            where: {
              organizationId: organization.id,
              milestoneType: targetMilestoneType as any,
              schedule: { orderId: sample.orderId },
            },
          });

          if (milestoneExec) {
            await tx.milestoneExecution.update({
              where: { id: milestoneExec.id },
              data: {
                status: "COMPLETED",
                actualDate: new Date(),
                notes: `Auto-completed via ${sample.sampleType} approval`,
                completedByUserId: user.id,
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
      action: "SAMPLE_STATUS_UPDATED",
      previousState: { status: sample.status, revisionNumber: sample.currentRevision },
      newState: { status: payload.status, courierAwb: payload.courierAwb },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to update sample status" };
  }
}

/**
 * Link a pre-PO sample to a confirmed production order.
 * Used when a PO is confirmed and existing samples need to be associated.
 */
export async function linkSampleToOrder(payload: {
  sampleRequestId: string;
  orderId: string;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const [sample, order] = await Promise.all([
      prisma.sampleRequest.findUnique({ where: { id: payload.sampleRequestId } }),
      prisma.order.findUnique({ where: { id: payload.orderId } }),
    ]);

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized" };
    }
    if (!order || order.organizationId !== organization.id) {
      return { error: "Order not found or unauthorized" };
    }

    await prisma.sampleRequest.update({
      where: { id: sample.id },
      data: { orderId: order.id },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_LINKED_TO_ORDER",
      previousState: { orderId: sample.orderId },
      newState: { orderId: order.id, poNumber: order.poNumber },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to link sample to order" };
  }
}

/**
 * Get samples linked to a specific inquiry (pre-PO tracking).
 */
export async function getSamplesForInquiry(inquiryId: string) {
  const { organization } = await getOrgContext();

  try {
    const samples = await prisma.sampleRequest.findMany({
      where: { organizationId: organization.id, inquiryId },
      include: {
        revisions: { orderBy: { revisionNumber: "desc" } },
        order: { select: { poNumber: true, buyerName: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return { samples };
  } catch (err: any) {
    return { error: err.message || "Failed to fetch samples for inquiry" };
  }
}

export async function getSampleRequestsForOrganization() {
  const { organization } = await getOrgContext();

  try {
    const samples = await prisma.sampleRequest.findMany({
      where: { organizationId: organization.id },
      include: {
        order: { select: { poNumber: true, buyerName: true } },
        inquiry: { select: { inquiryNumber: true, buyerName: true } },
        revisions: { orderBy: { revisionNumber: "desc" } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return { samples };
  } catch (err: any) {
    return { error: err.message || "Failed to fetch sample requests" };
  }
}
