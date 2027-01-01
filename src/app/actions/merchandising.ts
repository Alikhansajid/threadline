"use server";
import { pendingGate } from "@/lib/operations";
import { managesOffice } from "@/lib/team-access";
import { orderScope, sampleScope } from "@/lib/order-scope";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";

// ─── 1. Merchandising Dashboard Metrics Aggregator ──────────────────────────

export async function getMerchandisingDashboardMetrics() {
  const context = await getOrgContext();
  const { organization, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Unauthorized access to merchandising metrics" };
  }

  try {
    const [orders, taSchedules, samples, boms, reqs, packingLists] = await Promise.all([
      prisma.order.findMany({
        where: { ...orderScope(context) },
        select: {
          id: true,
          poNumber: true,
          buyerName: true,
          orderStatus: true,
          priority: true,
          deadline: true,
          productionReadinessPct: true,
          lineItems: { select: { totalQty: true } },
        },
      }),
      prisma.orderTaSchedule.findMany({
        where: { organizationId: organization.id, order: orderScope(context) },
        select: { id: true, orderId: true, overallStatus: true },
      }),
      prisma.sampleRequest.findMany({
        where: sampleScope(context),
        select: { id: true, status: true, sampleType: true, targetDate: true },
      }),
      prisma.styleBOM.findMany({
        where: { organizationId: organization.id, OR: [{ order: orderScope(context) }, ...(managesOffice(context) ? [{ orderId: null }] : [])] },
        select: { id: true, status: true, items: { select: { readinessStatus: true, shortageQty: true } } },
      }),
      prisma.materialRequisition.findMany({
        where: { organizationId: organization.id, OR: [{ order: orderScope(context) }, ...(managesOffice(context) ? [{ orderId: null }] : [])] },
        select: { id: true, status: true },
      }),
      prisma.packingList.findMany({
        where: { organizationId: organization.id, OR: [{ order: orderScope(context) }, ...(managesOffice(context) ? [{ orderId: null }] : [])] },
        select: { id: true, totalCartons: true, totalCbm: true, isValidated: true },
      }),
    ]);

    // Order metrics
    const totalOrders = orders.length;
    const activeOrders = orders.filter((o) => o.orderStatus !== "COMPLETED");
    const onHoldOrders = orders.filter((o) => o.orderStatus === "ON_HOLD");
    const inSampling = orders.filter((o) => o.orderStatus === "IN_SAMPLING" || o.orderStatus === "CONFIRMED");
    const inMaterialPlanning = orders.filter((o) => o.orderStatus === "MATERIAL_PLANNING");
    const inProduction = orders.filter((o) => o.orderStatus === "IN_PRODUCTION");
    const inPacking = orders.filter((o) => o.orderStatus === "PACKING");
    const readyForShipment = orders.filter((o) => o.orderStatus === "READY_FOR_SHIPMENT");
    const completedOrders = orders.filter((o) => o.orderStatus === "COMPLETED");

    // T&A Health breakdown
    const taOnTrack = taSchedules.filter((t) => t.overallStatus === "ON_TRACK").length;
    const taAtRisk = taSchedules.filter((t) => t.overallStatus === "AT_RISK").length;
    const taDelayed = taSchedules.filter((t) => t.overallStatus === "DELAYED").length;

    // Sample status breakdown
    const samplesPending = samples.filter((s) => s.status === "REQUESTED" || s.status === "IN_DEVELOPMENT").length;
    const samplesUnderReview = samples.filter((s) => s.status === "UNDER_BUYER_REVIEW" || s.status === "DISPATCHED").length;
    const samplesRevisionRequired = samples.filter((s) => s.status === "REVISION_REQUIRED" || s.status === "REJECTED_RESUBMIT").length;
    const samplesApproved = samples.filter((s) => s.status === "APPROVED" || s.status === "APPROVED_WITH_COMMENTS").length;

    // Material Readiness
    let materialItemsWithShortage = 0;
    boms.forEach((b) => {
      b.items.forEach((item) => {
        if (item.readinessStatus === "SHORT" || (item.shortageQty && item.shortageQty > 0)) {
          materialItemsWithShortage++;
        }
      });
    });

    return {
      success: true,
      data: {
        totalOrders,
        activeOrdersCount: activeOrders.length,
        onHoldOrdersCount: onHoldOrders.length,
        inSamplingCount: inSampling.length,
        inMaterialPlanningCount: inMaterialPlanning.length,
        inProductionCount: inProduction.length,
        inPackingCount: inPacking.length,
        readyForShipmentCount: readyForShipment.length,
        completedOrdersCount: completedOrders.length,
        taHealth: {
          onTrack: taOnTrack,
          atRisk: taAtRisk,
          delayed: taDelayed,
          critical: taDelayed, // Delays on critical path represent critical health
        },
        samples: {
          pending: samplesPending,
          underReview: samplesUnderReview,
          revisionRequired: samplesRevisionRequired,
          approved: samplesApproved,
        },
        materials: {
          totalBoms: boms.length,
          totalRequisitions: reqs.length,
          itemsWithShortage: materialItemsWithShortage,
        },
        packing: {
          totalPackingLists: packingLists.length,
          validatedCount: packingLists.filter((p) => p.isValidated).length,
        },
      },
    };
  } catch (err) {
    console.error("getMerchandisingDashboardMetrics error:", err);
    return { error: "Failed to load merchandising dashboard metrics" };
  }
}

// ─── 2. Command Center ("Needs Attention") Actionable Alert Engine ──────────

export async function getMerchandisingCommandCenterAlerts() {
  const context = await getOrgContext();
  const { role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Unauthorized" };
  }

  try {
    const alerts: Array<{
      id: string;
      severity: "CRITICAL" | "HIGH" | "MEDIUM" | "INFO";
      title: string;
      description: string;
      orderId?: string;
      poNumber?: string;
      buyerName?: string;
      actionUrl: string;
      actionLabel: string;
      category: "TA" | "SAMPLE" | "MATERIAL" | "PRODUCTION" | "SHIPMENT";
    }> = [];

    const now = new Date();

    // 1. Fetch Orders with relations
    const orders = await prisma.order.findMany({
      where: { ...orderScope(context), orderStatus: { not: "COMPLETED" } },
      include: {
        taSchedule: {
          include: {
            executions: {
              where: { status: { not: "COMPLETED" } },
              orderBy: { plannedDate: "asc" },
            },
          },
        },
        sampleRequests: {
          where: { status: { notIn: ["APPROVED", "APPROVED_WITH_COMMENTS", "CANCELLED"] } },
          include: { revisions: { orderBy: { revisionNumber: "desc" }, take: 1 } },
        },
        styleBoms: {
          include: {
            items: true,
          },
        },
        stages: {
          include: { progressLogs: true },
          orderBy: { sequence: "asc" },
        },
        packingLists: true,
      },
    });

    for (const order of orders) {
      const poDisplay = order.poNumber || `PO #${order.id.slice(-6).toUpperCase()}`;

      // Check Overdue & At-Risk T&A Milestones
      if (order.taSchedule) {
        for (const exec of order.taSchedule.executions) {
          const targetDate = exec.revisedDate || exec.plannedDate;
          const diffDays = Math.round((now.getTime() - new Date(targetDate).getTime()) / (1000 * 3600 * 24));

          if (diffDays > 0) {
            alerts.push({
              id: `ta-overdue-${exec.id}`,
              severity: diffDays >= 3 ? "CRITICAL" : "HIGH",
              title: `${exec.name} is overdue by ${diffDays} day${diffDays > 1 ? "s" : ""}`,
              description: `${poDisplay} (${order.buyerName}) — Target was ${new Date(targetDate).toLocaleDateString()}. Downstream milestones at risk.`,
              orderId: order.id,
              poNumber: poDisplay,
              buyerName: order.buyerName,
              actionUrl: `/dashboard/merchandising?tab=ta&orderId=${order.id}`,
              actionLabel: "Update T&A",
              category: "TA",
            });
          } else if (exec.isBlocked) {
            alerts.push({
              id: `ta-blocked-${exec.id}`,
              severity: "HIGH",
              title: `${exec.name} is Blocked`,
              description: `Reason: ${exec.blockerReason || "Action required"} on ${poDisplay}`,
              orderId: order.id,
              poNumber: poDisplay,
              buyerName: order.buyerName,
              actionUrl: `/dashboard/merchandising?tab=ta&orderId=${order.id}`,
              actionLabel: "Resolve Blocker",
              category: "TA",
            });
          }
        }
      }

      // Check Sample Lifecycle Bottlenecks
      for (const sample of order.sampleRequests) {
        if (sample.status === "REVISION_REQUIRED" || sample.status === "REJECTED_RESUBMIT") {
          alerts.push({
            id: `sample-rejected-${sample.id}`,
            severity: "CRITICAL",
            title: `${sample.sampleType} Sample V${sample.currentRevision} Rejected`,
            description: `${poDisplay} — Buyer requested modifications. Resubmission required for PP approval.`,
            orderId: order.id,
            poNumber: poDisplay,
            buyerName: order.buyerName,
            actionUrl: `/dashboard/merchandising?tab=sample&orderId=${order.id}`,
            actionLabel: "Create Sample V" + (sample.currentRevision + 1),
            category: "SAMPLE",
          });
        } else if (sample.status === "REQUESTED" && sample.targetDate && new Date(sample.targetDate) < now) {
          alerts.push({
            id: `sample-overdue-${sample.id}`,
            severity: "HIGH",
            title: `${sample.sampleType} Sample Submission Overdue`,
            description: `Planned dispatch date ${new Date(sample.targetDate).toLocaleDateString()} has passed for ${poDisplay}.`,
            orderId: order.id,
            poNumber: poDisplay,
            buyerName: order.buyerName,
            actionUrl: `/dashboard/merchandising?tab=sample&orderId=${order.id}`,
            actionLabel: "Dispatch Sample",
            category: "SAMPLE",
          });
        }
      }

      // Check Material Shortages & Indents
      for (const bom of order.styleBoms) {
        for (const item of bom.items) {
          if (item.readinessStatus === "SHORT" || (item.shortageQty && item.shortageQty > 0)) {
            alerts.push({
              id: `material-shortage-${item.id}`,
              severity: "HIGH",
              title: `Material Shortage: ${item.itemName}`,
              description: `Shortage of ${item.shortageQty} ${item.unitOfMeasure} for ${poDisplay}. Indent / purchase required.`,
              orderId: order.id,
              poNumber: poDisplay,
              buyerName: order.buyerName,
              actionUrl: `/dashboard/merchandising?tab=bom&orderId=${order.id}`,
              actionLabel: "Generate Indent",
              category: "MATERIAL",
            });
          }
        }
      }

      // Check Approaching Ex-Factory Deadlines
      const daysToDeadline = Math.round((new Date(order.deadline).getTime() - now.getTime()) / (1000 * 3600 * 24));
      if (daysToDeadline <= 10 && daysToDeadline >= 0 && order.orderStatus !== "READY_FOR_SHIPMENT") {
        alerts.push({
          id: `shipment-deadline-${order.id}`,
          severity: daysToDeadline <= 4 ? "CRITICAL" : "HIGH",
          title: `Target Ex-Factory in ${daysToDeadline} Days`,
          description: `${poDisplay} (${order.buyerName}) — Delivery date is ${new Date(order.deadline).toLocaleDateString()}. Verify packing & export documents.`,
          orderId: order.id,
          poNumber: poDisplay,
          buyerName: order.buyerName,
          actionUrl: `/dashboard/merchandising?tab=packing&orderId=${order.id}`,
          actionLabel: "View Packing List",
          category: "SHIPMENT",
        });
      }
    }

    // Sort alerts by severity: CRITICAL > HIGH > MEDIUM > INFO
    const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, INFO: 3 };
    alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

    return { success: true, alerts: alerts.slice(0, 15) };
  } catch (err) {
    console.error("getMerchandisingCommandCenterAlerts error:", err);
    return { error: "Failed to load command center alerts" };
  }
}

// ─── 3. Unified Order 360 Aggregator ────────────────────────────────────────

export async function getOrder360View(orderId: string) {
  const context = await getOrgContext();
  const { organization } = context;

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId, ...orderScope(context) },
      include: {
        merchandiser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        createdBy: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        lineItems: {
          include: {
            stageProgress: {
              include: { orderStage: true, loggedBy: { select: {firstName:true,lastName:true,email:true} } },
              orderBy: { loggedAt: "desc" },
            },
          },
        },
        stages: {
          orderBy: { sequence: "asc" },
        },
        taSchedule: {
          include: {
            executions: {
              orderBy: { plannedDate: "asc" },
            },
          },
        },
        sampleRequests: {
          include: {
            revisions: {
              orderBy: { revisionNumber: "desc" },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        styleBoms: {
          include: {
            items: true,
            requisitions: {
              include: { items: true },
            },
          },
        },
        materialRequisitions: {
          include: { items: true },
          orderBy: { createdAt: "desc" },
        },
        packingLists: {
          include: {
            cartons: true,
            exportPackages: true,
          },
          orderBy: { createdAt: "desc" },
        },
        documents: {
          orderBy: { uploadedAt: "desc" },
        },
        buyerAccess: true,
      },
    });

    if (!order || order.organizationId !== organization.id || order.deletedAt !== null) {
      return { error: "Order not found or unauthorized" };
    }

    // Fetch related quotations & costing sheets
    const [quotations, costingSheets, auditLogs] = await Promise.all([
      prisma.quotation.findMany({
        where: {
          organizationId: organization.id,
          convertedOrderId: order.id,
        },
        include: {
          revisions: {
            include: { slabs: true },
            orderBy: { revisionNumber: "desc" },
          },
        },
      }),
      prisma.costingSheet.findMany({
        where: {
          organizationId: organization.id,
          linkedOrderId: order.id,
        },
      }),
      managesOffice(context) ? prisma.auditLog.findMany({
        where: {
          organizationId: organization.id,
          entityId: order.id,
          module: { notIn: ["OPERATIONS", "TEAMS", "SHIPPING"] },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }) : [],
    ]);

    // Calculate Production Quantities
    let totalOrderedQty = 0;
    let totalCutQty = 0;
    let totalSewnQty = 0;
    let totalFinishedQty = 0;
    let totalPackedQty = 0;

    order.lineItems.forEach((item) => {
      totalOrderedQty += item.totalQty;
      item.stageProgress.forEach((log) => {
        const stageName = (log.orderStage?.name || "").toLowerCase();
        if (stageName.includes("cut")) totalCutQty += log.quantity;
        else if (stageName.includes("sew") || stageName.includes("stitch")) totalSewnQty += log.quantity;
        else if (stageName.includes("finish") || stageName.includes("wash")) totalFinishedQty += log.quantity;
        else if (stageName.includes("pack") || log.orderStage?.isFinal) totalPackedQty += log.quantity;
      });
    });

    // Material Readiness Calculation
    let totalBomItems = 0;
    let readyBomItems = 0;
    let fabricReady = true;
    let trimsReady = true;
    let packagingReady = true;

    order.styleBoms.forEach((bom) => {
      bom.items.forEach((item) => {
        totalBomItems++;
        if (item.readinessStatus === "RECEIVED" || (item.shortageQty === 0 && item.availableStockQty! >= item.calculatedRequirementQty)) {
          readyBomItems++;
        } else {
          if (item.category === "FABRIC" || item.category === "YARN") fabricReady = false;
          if (item.category === "TRIMS_ACCESSORIES") trimsReady = false;
          if (item.category === "PACKAGING") packagingReady = false;
        }
      });
    });

    const materialReadinessScore = totalBomItems > 0 ? Math.round((readyBomItems / totalBomItems) * 100) : 100;

    // PP Sample Approval Status
    const ppSample = order.sampleRequests.find((s) => s.sampleType === "PP_SAMPLE");
    const isPpApproved = ppSample?.status === "APPROVED" || ppSample?.status === "APPROVED_WITH_COMMENTS";

    // Overall Production Readiness Score
    let readinessScore = 0;

    // 1. BOM defined (25%)
    if (order.styleBoms.length > 0) readinessScore += 25;

    // 2. Materials ready (35%)
    readinessScore += Math.round((materialReadinessScore / 100) * 35);

    // 3. PP Sample Approved (25%)
    if (isPpApproved) readinessScore += 25;

    // 4. Cutting Date Confirmed in T&A (15%)
    const pcdMilestone = order.taSchedule?.executions.find(
      (e) => e.milestoneType === "PLANNED_CUTTING_DATE"
    );
    if (pcdMilestone && pcdMilestone.status === "COMPLETED") {
      readinessScore += 15;
    } else if (pcdMilestone && pcdMilestone.status === "ON_TRACK") {
      readinessScore += 10;
    }

    const calculatedReadinessPct = Math.min(100, readinessScore);

    // Calculate Shipment Readiness
    const packingComplete = totalPackedQty >= totalOrderedQty && totalOrderedQty > 0;
    const hasValidatedPackingList = order.packingLists.some((p) => p.isValidated);
    const shipmentReadinessPct = (packingComplete ? 50 : Math.round((totalPackedQty / (totalOrderedQty || 1)) * 50)) +
      (hasValidatedPackingList ? 30 : 0) +
      (order.stages.some(s=>s.isFinal) && order.lineItems.length>0 && order.lineItems.every(item=>item.stageProgress.reduce((n,log)=>log.orderStage.isFinal?n+log.quantity:n,0)>=item.totalQty) ? 20 : 0);

    return {
      success: true,
      data: {
        ...order,
        quotations,
        costingSheets,
        auditLogs,
        metrics: {
          totalOrderedQty,
          totalCutQty,
          totalSewnQty,
          totalFinishedQty,
          totalPackedQty,
          productionReadinessPct: calculatedReadinessPct,
          materialReadinessScore,
          isPpApproved,
          fabricReady,
          trimsReady,
          packagingReady,
          shipmentReadinessPct: Math.min(100, shipmentReadinessPct),
        },
      },
    };
  } catch (err) {
    console.error("getOrder360View error:", err);
    return { error: "Failed to load Order 360 View" };
  }
}

// ─── 4. Order Merchandising Status & Priority Updaters ───────────────────────

export async function updateOrderMerchandisingStatus(payload: {
  orderId: string;
  status: string;
  holdReason?: string | null;
  priority?: string;
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const existing = await prisma.order.findUnique({
      where: { id: payload.orderId, ...orderScope(context) },
    });

    if (!existing || existing.organizationId !== organization.id) {
      return { error: "Order not found" };
    }

    if (["IN_PRODUCTION","PACKING"].includes(payload.status) && await prisma.sampleRequest.findFirst({
      where: { ...pendingGate, organizationId: organization.id, orderId: payload.orderId },
    })) return { error: "Release the required production samples first." };
    if (payload.status === "READY_FOR_SHIPMENT" && existing.orderStatus !== payload.status)
      return { error: "Release through Quality & dispatch." };
    if (existing.orderStatus === "ON_HOLD" && payload.status !== "ON_HOLD" && !managesOffice(context))
      return { error: "Management must clear this hold." };
    if (!["CONFIRMED", "IN_SAMPLING", "MATERIAL_PLANNING", "IN_PRODUCTION", "PACKING", "READY_FOR_SHIPMENT", "ON_HOLD"].includes(payload.status)
        || existing.orderStatus === "COMPLETED") return { error: "Invalid status. Completion requires recorded dispatch." };
    const updated = await prisma.order.update({
      where: { id: payload.orderId, ...orderScope(context), orderStatus: existing.orderStatus },
      data: {
        orderStatus: payload.status,
        holdReason: payload.status === "ON_HOLD" ? payload.holdReason || "Operational Review" : null,
        priority: payload.priority || existing.priority,
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "ORDER",
      entityType: "Order",
      entityId: payload.orderId,
      action: "MERCHANDISING_STATUS_UPDATED",
      previousState: { status: existing.orderStatus, priority: existing.priority },
      newState: { status: updated.orderStatus, priority: updated.priority, holdReason: updated.holdReason },
    });

    revalidatePath(`/dashboard/orders/${payload.orderId}`);
    revalidatePath("/dashboard/merchandising");
    return { success: true, order: updated };
  } catch {
    return { error: "Failed to update order merchandising status" };
  }
}

// ─── 5. Milestone Blocker & Date Change with Reason ─────────────────────────

export async function toggleMilestoneBlocker(payload: {
  executionId: string;
  isBlocked: boolean;
  blockerReason?: string | null;
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const milestone = await prisma.milestoneExecution.findUnique({
      where: { id: payload.executionId, organizationId: organization.id, schedule: { order: orderScope(context) } },
      include: { schedule: true },
    });

    if (!milestone || milestone.organizationId !== organization.id) {
      return { error: "Milestone execution not found." };
    }

    const updated = await prisma.milestoneExecution.update({
      where: { id: payload.executionId, organizationId: organization.id, schedule: { order: orderScope(context) } },
      data: {
        isBlocked: payload.isBlocked,
        blockerReason: payload.isBlocked ? payload.blockerReason || "Blocker reported" : null,
        status: payload.isBlocked ? "AT_RISK" : milestone.status,
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "T_AND_A",
      entityType: "MilestoneExecution",
      entityId: milestone.id,
      action: payload.isBlocked ? "MILESTONE_BLOCKED" : "MILESTONE_UNBLOCKED",
      newState: { isBlocked: payload.isBlocked, blockerReason: payload.blockerReason },
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, milestone: updated };
  } catch {
    return { error: "Failed to toggle milestone blocker" };
  }
}

export async function updateMilestoneDateWithReason(payload: {
  executionId: string;
  revisedDate: string;
  reason: string;
  responsibleDepartment?: string;
}) {
  const context = await getOrgContext();
  const { organization, user, role } = context;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const milestone = await prisma.milestoneExecution.findUnique({
      where: { id: payload.executionId, organizationId: organization.id, schedule: { order: orderScope(context) } },
    });

    if (!milestone || milestone.organizationId !== organization.id) {
      return { error: "Milestone not found." };
    }

    const newRevisedDate = new Date(payload.revisedDate);
    const diffTime = newRevisedDate.getTime() - milestone.plannedDate.getTime();
    const varianceDays = Math.round(diffTime / (1000 * 3600 * 24));

    // Append to history logs
    const existingLogs = Array.isArray(milestone.historyLogs) ? milestone.historyLogs : [];
    const newLog = {
      changedAt: new Date().toISOString(),
      changedBy: user.email,
      oldDate: milestone.revisedDate ? milestone.revisedDate.toISOString() : milestone.plannedDate.toISOString(),
      newDate: newRevisedDate.toISOString(),
      varianceDays,
      reason: payload.reason,
    };

    const updated = await prisma.milestoneExecution.update({
      where: { id: payload.executionId, organizationId: organization.id, schedule: { order: orderScope(context) } },
      data: {
        revisedDate: newRevisedDate,
        varianceDays,
        status: varianceDays > 7 ? "DELAYED" : varianceDays > 0 ? "AT_RISK" : "ON_TRACK",
        responsibleDepartment: payload.responsibleDepartment || milestone.responsibleDepartment,
        historyLogs: [...existingLogs, newLog],
      },
    });

    await recordAuditEvent({
      organizationId: organization.id,
      userId: user.id,
      userEmail: user.email,
      module: "T_AND_A",
      entityType: "MilestoneExecution",
      entityId: milestone.id,
      action: "DATE_REVISION_LOGGED",
      newState: newLog,
    });

    revalidatePath("/dashboard/merchandising");
    return { success: true, milestone: updated };
  } catch {
    return { error: "Failed to update milestone date revision" };
  }
}
