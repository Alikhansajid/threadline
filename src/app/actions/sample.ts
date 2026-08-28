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
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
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

export async function dispatchSample(
  sampleId: string,
  payload: { courierCarrier: string; courierAwb: string }
) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (!payload.courierCarrier || !payload.courierAwb) {
    return { error: "Courier carrier and AWB tracking number are required." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized" };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) {
      return { error: "No sample revision found to dispatch" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: "DISPATCHED",
          courierCarrier: payload.courierCarrier,
          courierAwb: payload.courierAwb,
          dispatchedAt: new Date(),
        },
      });

      await tx.sampleRequest.update({
        where: { id: sample.id },
        data: { status: "DISPATCHED" },
      });
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "SAMPLE",
      entityType: "SampleRequest",
      entityId: sample.id,
      action: "SAMPLE_DISPATCHED",
      newState: { status: "DISPATCHED", courierAwb: payload.courierAwb },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to dispatch sample" };
  }
}

export async function logBuyerReceipt(sampleId: string, receivedAt: Date) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized" };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) {
      return { error: "No sample revision found to log receipt" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: "UNDER_BUYER_REVIEW",
          deliveredAt: receivedAt,
        },
      });

      await tx.sampleRequest.update({
        where: { id: sample.id },
        data: { status: "UNDER_BUYER_REVIEW" },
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
      newState: { status: "UNDER_BUYER_REVIEW", deliveredAt: receivedAt },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to log buyer receipt" };
  }
}

export async function approveSample(sampleId: string, taMilestoneId?: string) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized" };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) {
      return { error: "No sample revision found to approve" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: "APPROVED",
          reviewedAt: new Date(),
          reviewedByEmail: user.email,
        },
      });

      await tx.sampleRequest.update({
        where: { id: sample.id },
        data: { status: "APPROVED" },
      });

      // Complete T&A milestone
      if (taMilestoneId) {
        await tx.milestoneExecution.update({
          where: { id: taMilestoneId },
          data: {
            status: "COMPLETED",
            actualDate: new Date(),
            notes: `Auto-completed via ${sample.sampleType} approval`,
            completedByUserId: user.id,
          },
        });
      } else if (sample.orderId) {
        // Fallback auto-sync milestone based on type
        const targetMilestoneType =
          sample.sampleType === "PP_SAMPLE" ? "PP_MEETING"
            : sample.sampleType === "FIT" ? "FIT_SAMPLE"
            : sample.sampleType === "TOP" ? "TOP_SAMPLE"
            : sample.sampleType === "SIZE_SET" ? "SIZE_SET"
            : null;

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
      action: "SAMPLE_APPROVED",
      newState: { status: "APPROVED" },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to approve sample" };
  }
}

export async function rejectSample(
  sampleId: string,
  payload: { rejectionTags: string[]; feedbackComments: string; rejectionAttachments?: string[] }
) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: sampleId },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } },
    });

    if (!sample || sample.organizationId !== organization.id) {
      return { error: "Sample request not found or unauthorized" };
    }

    const currentRev = sample.revisions[0];
    if (!currentRev) {
      return { error: "No sample revision found to reject" };
    }

    const nextRevNum = sample.currentRevision + 1;

    await prisma.$transaction(async (tx) => {
      await tx.sampleRevision.update({
        where: { id: currentRev.id },
        data: {
          status: "REJECTED_RESUBMIT",
          feedbackComments: payload.feedbackComments,
          rejectionTags: payload.rejectionTags,
          rejectionAttachments: payload.rejectionAttachments || [],
          reviewedAt: new Date(),
          reviewedByEmail: user.email,
        },
      });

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
          status: "IN_DEVELOPMENT", // Starts in development
          techPackUrl: currentRev.techPackUrl,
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
      action: "SAMPLE_REJECTED",
      newState: {
        status: "REJECTED_RESUBMIT",
        nextRevisionNumber: nextRevNum,
        rejectionTags: payload.rejectionTags,
      },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to reject sample" };
  }
}

// Keep old status update action for general compatibility (can map to the new actions)
export async function updateSampleStatus(payload: {
  sampleRequestId: string;
  status: "REQUESTED" | "IN_DEVELOPMENT" | "DISPATCHED" | "UNDER_BUYER_REVIEW" | "APPROVED" | "APPROVED_WITH_COMMENTS" | "REJECTED_RESUBMIT";
  courierCarrier?: string | null;
  courierAwb?: string | null;
  feedbackComments?: string | null;
  rejectionReasons?: string[] | null;
}) {
  const { role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  if (payload.status === "DISPATCHED") {
    return dispatchSample(payload.sampleRequestId, {
      courierCarrier: payload.courierCarrier || "Courier",
      courierAwb: payload.courierAwb || "",
    });
  } else if (payload.status === "UNDER_BUYER_REVIEW") {
    return logBuyerReceipt(payload.sampleRequestId, new Date());
  } else if (payload.status === "APPROVED" || payload.status === "APPROVED_WITH_COMMENTS") {
    return approveSample(payload.sampleRequestId);
  } else if (payload.status === "REJECTED_RESUBMIT") {
    return rejectSample(payload.sampleRequestId, {
      rejectionTags: payload.rejectionReasons || [],
      feedbackComments: payload.feedbackComments || "",
    });
  }

  // Fallback for requested / development transitions
  try {
    const sample = await prisma.sampleRequest.findUnique({
      where: { id: payload.sampleRequestId },
      include: { revisions: { orderBy: { revisionNumber: "desc" } } }
    });
    if (!sample) return { error: "Sample request not found" };
    const currentRev = sample.revisions[0];
    if (currentRev) {
      await prisma.sampleRevision.update({
        where: { id: currentRev.id },
        data: { status: payload.status }
      });
    }
    await prisma.sampleRequest.update({
      where: { id: sample.id },
      data: { status: payload.status }
    });
    revalidatePath("/dashboard/merchandising");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Failed to update sample" };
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
