"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { recordAuditEvent } from "@/app/actions/audit";

// ─── Zod Validation Schemas (Internal) ─────────────────────────────────────────

const CreateInquirySchema = z.object({
  buyerName: z.string().min(1, "Buyer name is required"),
  buyerEmail: z.string().email("Invalid buyer email"),
  styleCode: z.string().min(1, "Style code is required"),
  styleDescription: z.string().min(1, "Style description is required"),
  garmentCategory: z.string().min(1, "Garment category is required"),
  targetDeliveryDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const CreateQuotationSchema = z.object({
  inquiryId: z.string().nullable().optional(),
  costingSheetId: z.string().nullable().optional(),
  validUntil: z.string().min(1, "Valid until date is required"),
  incoterm: z.enum(["FOB", "CIF", "EXW", "CFR", "DDP", "LDP"]).optional(),
  currency: z.string().optional(),
  buyerName: z.string().nullable().optional(),
  buyerEmail: z.string().nullable().optional(),
  season: z.string().nullable().optional(),
  styleCode: z.string().nullable().optional(),
  styleDescription: z.string().nullable().optional(),
  targetExFactoryDate: z.string().nullable().optional(),
  slabs: z
    .array(
      z.object({
        minQuantity: z.number().int().positive(),
        maxQuantity: z.number().int().positive().nullable().optional(),
        unitPriceUSD: z.number().positive(),
        marginPct: z.number(),
      })
    )
    .min(1, "At least one pricing slab is required"),
});

const AddRevisionSchema = z.object({
  quotationId: z.string().min(1),
  incoterm: z.enum(["FOB", "CIF", "EXW", "CFR", "DDP", "LDP"]).optional(),
  currency: z.string().optional(),
  notes: z.string().nullable().optional(),
  slabs: z
    .array(
      z.object({
        minQuantity: z.number().int().positive(),
        maxQuantity: z.number().int().positive().nullable().optional(),
        unitPriceUSD: z.number().positive(),
        marginPct: z.number(),
      })
    )
    .min(1),
});

const ConvertToOrderSchema = z.object({
  quotationId: z.string().min(1),
  selectedSlabId: z.string().min(1),
  targetExFactoryDate: z.string().min(1),
  buyerPoNumber: z.string().min(1, "Buyer PO number is required"),
  sizeBreakdown: z.record(z.string(), z.number()).optional(),
  paymentTerms: z.string().nullable().optional(),
  shipmentMode: z.string().nullable().optional(),
});

const CreateSampleSchema = z.object({
  orderId: z.string().nullable().optional(),
  inquiryId: z.string().nullable().optional(),
  styleCode: z.string().min(1),
  styleName: z.string().min(1),
  sampleType: z.enum([
    "PROTO",
    "FIT",
    "SIZE_SET",
    "PP_SAMPLE",
    "TOP",
    "SHIPPING_SAMPLE",
    "SALESMAN",
    "PHOTO",
    "WASH_SAMPLE",
    "LAB_DIP",
    "STRIKE_OFF",
    "TRIM_APPROVAL",
  ]),
  targetDate: z.string().nullable().optional(),
  techPackUrl: z.string().nullable().optional(),
  assignedUserId: z.string().nullable().optional(),
  buyerName: z.string().nullable().optional(),
  buyerEmail: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const DispatchSampleSchema = z.object({
  courierCarrier: z.string().min(1, "Courier carrier is required"),
  courierAwb: z.string().min(1, "AWB tracking number is required"),
});

const RejectSampleSchema = z.object({
  rejectionTags: z.array(z.string()).min(1, "At least one defect tag is required"),
  feedbackComments: z.string().min(1, "Feedback comments are required"),
  rejectionAttachments: z.array(z.string()).optional(),
});

const InitializeTaSchema = z.object({
  orderId: z.string().min(1),
  targetExFactoryDate: z.string().min(1),
  targetPcd: z.string().optional(),
  templateId: z.string().optional(),
});

const UpdateMilestoneSchema = z.object({
  executionId: z.string().min(1),
  actualDate: z.string().nullable().optional(),
  revisedDate: z.string().nullable().optional(),
  status: z.enum(["ON_TRACK", "AT_RISK", "DELAYED", "COMPLETED"]),
  notes: z.string().nullable().optional(),
  reason: z.string().nullable().optional(),
  blockerReason: z.string().nullable().optional(),
  isBlocked: z.boolean().optional(),
});

const CascadeMilestoneSchema = z.object({
  scheduleId: z.string().min(1),
  fromMilestoneId: z.string().min(1),
  shiftDays: z.number().int().positive("Shift days must be a positive integer"),
});

const CreateBOMSchema = z.object({
  orderId: z.string().nullable().optional(),
  styleCode: z.string().min(1),
  styleName: z.string().min(1),
  totalOrderPcs: z.number().int().positive(),
  items: z
    .array(
      z.object({
        category: z.enum([
          "FABRIC",
          "YARN",
          "TRIMS_ACCESSORIES",
          "PACKAGING",
          "LABEL_HANGTAG",
        ]),
        itemName: z.string().min(1),
        specification: z.string().nullable().optional(),
        unitOfMeasure: z.string().min(1),
        consumptionPerPc: z.number().positive(),
        wastageAllowancePct: z.number().optional(),
        supplierName: z.string().nullable().optional(),
        fabricWidthMeters: z.number().optional(),
        fabricGsm: z.number().optional(),
        unitPrice: z.number().optional(),
      })
    )
    .min(1, "At least one BOM item is required"),
});

const UpdateReceiptSchema = z.object({
  itemId: z.string().min(1),
  receivedQty: z.number().nonnegative(),
});

const SavePackingListSchema = z.object({
  orderId: z.string().min(1),
  packingType: z.enum(["SOLID_SIZE_SOLID_COLOR", "RATIO_ASSORTED"]).optional(),
  containerNumber: z.string().nullable().optional(),
  sealNumber: z.string().nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
});

const AddCartonSlabsSchema = z.object({
  packingListId: z.string().min(1),
  cartonSlabs: z
    .array(
      z.object({
        cartonNumberStart: z.number().int().positive(),
        cartonNumberEnd: z.number().int().positive(),
        styleCode: z.string().min(1),
        color: z.string().nullable().optional(),
        sizeRatioBreakdown: z.record(z.string(), z.number()),
        grossWeightPerCartonKg: z.number().positive(),
        netWeightPerCartonKg: z.number().positive(),
        lengthCm: z.number().positive(),
        widthCm: z.number().positive(),
        heightCm: z.number().positive(),
      })
    )
    .min(1),
});

const GenerateExportPackageSchema = z.object({
  packingListId: z.string().min(1),
  commercialInvoiceNo: z.string().min(1),
  billOfLadingNo: z.string().nullable().optional(),
  certificateOfOriginNo: z.string().nullable().optional(),
  customsDocNo: z.string().nullable().optional(),
});

// ─── 1. Merchandising Dashboard Metrics Aggregator ──────────────────────────

export async function getMerchandisingDashboardMetrics() {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Unauthorized access to merchandising metrics" };
  }

  try {
    const [orders, taSchedules, samples, boms, reqs, packingLists] = await Promise.all([
      prisma.order.findMany({
        where: { organizationId: organization.id, deletedAt: null },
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
        where: { organizationId: organization.id },
        select: { id: true, orderId: true, overallStatus: true },
      }),
      prisma.sampleRequest.findMany({
        where: { organizationId: organization.id },
        select: { id: true, status: true, sampleType: true, targetDate: true },
      }),
      prisma.styleBOM.findMany({
        where: { organizationId: organization.id },
        select: { id: true, status: true, items: { select: { readinessStatus: true, shortageQty: true } } },
      }),
      prisma.materialRequisition.findMany({
        where: { organizationId: organization.id },
        select: { id: true, status: true },
      }),
      prisma.packingList.findMany({
        where: { organizationId: organization.id },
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
  } catch (err: any) {
    console.error("getMerchandisingDashboardMetrics error:", err);
    return { error: err.message || "Failed to load merchandising dashboard metrics" };
  }
}

// ─── 2. Command Center ("Needs Attention") Actionable Alert Engine ──────────

export async function getMerchandisingCommandCenterAlerts() {
  const { organization, role } = await getOrgContext();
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
      where: { organizationId: organization.id, deletedAt: null, orderStatus: { not: "COMPLETED" } },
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
  } catch (err: any) {
    console.error("getMerchandisingCommandCenterAlerts error:", err);
    return { error: err.message || "Failed to load command center alerts" };
  }
}

// ─── 3. Unified Order 360 Aggregator ────────────────────────────────────────

export async function getOrder360View(orderId: string) {
  const { organization, role } = await getOrgContext();

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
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
              include: { orderStage: true, loggedBy: true },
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
          OR: [{ convertedOrderId: order.id }, { buyerName: order.buyerName }],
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
          OR: [{ linkedOrderId: order.id }, { customerName: order.buyerName }],
        },
      }),
      prisma.auditLog.findMany({
        where: {
          organizationId: organization.id,
          entityId: order.id,
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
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
    let readinessFactors = 0;
    let readinessScore = 0;

    // 1. BOM defined (25%)
    readinessFactors += 25;
    if (order.styleBoms.length > 0) readinessScore += 25;

    // 2. Materials ready (35%)
    readinessFactors += 35;
    readinessScore += Math.round((materialReadinessScore / 100) * 35);

    // 3. PP Sample Approved (25%)
    readinessFactors += 25;
    if (isPpApproved) readinessScore += 25;

    // 4. Cutting Date Confirmed in T&A (15%)
    readinessFactors += 15;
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
      (order.stages.every((s) => s.isFinal || true) ? 20 : 0);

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
  } catch (err: any) {
    console.error("getOrder360View error:", err);
    return { error: err.message || "Failed to load Order 360 View" };
  }
}

// ─── 4. Order Merchandising Status & Priority Updaters ───────────────────────

export async function updateOrderMerchandisingStatus(payload: {
  orderId: string;
  status: string;
  holdReason?: string | null;
  priority?: string;
  merchandiserUserId?: string | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const existing = await prisma.order.findUnique({
      where: { id: payload.orderId },
    });

    if (!existing || existing.organizationId !== organization.id) {
      return { error: "Order not found" };
    }

    const updated = await prisma.order.update({
      where: { id: payload.orderId },
      data: {
        orderStatus: payload.status,
        holdReason: payload.status === "ON_HOLD" ? payload.holdReason || "Operational Review" : null,
        priority: payload.priority || existing.priority,
        merchandiserUserId: payload.merchandiserUserId !== undefined ? payload.merchandiserUserId : existing.merchandiserUserId,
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
  } catch (err: any) {
    return { error: err.message || "Failed to update order merchandising status" };
  }
}

// ─── 5. Milestone Blocker & Date Change with Reason ─────────────────────────

export async function toggleMilestoneBlocker(payload: {
  executionId: string;
  isBlocked: boolean;
  blockerReason?: string | null;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const milestone = await prisma.milestoneExecution.findUnique({
      where: { id: payload.executionId },
      include: { schedule: true },
    });

    if (!milestone || milestone.organizationId !== organization.id) {
      return { error: "Milestone execution not found." };
    }

    const updated = await prisma.milestoneExecution.update({
      where: { id: payload.executionId },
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
  } catch (err: any) {
    return { error: err.message || "Failed to toggle milestone blocker" };
  }
}

export async function updateMilestoneDateWithReason(payload: {
  executionId: string;
  revisedDate: string;
  reason: string;
  responsibleDepartment?: string;
}) {
  const { organization, user, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT" && role !== "MARKETING_DEPARTMENT") {
    return { error: "Permission denied." };
  }

  try {
    const milestone = await prisma.milestoneExecution.findUnique({
      where: { id: payload.executionId },
    });

    if (!milestone || milestone.organizationId !== organization.id) {
      return { error: "Milestone not found." };
    }

    const newRevisedDate = new Date(payload.revisedDate);
    const diffTime = newRevisedDate.getTime() - milestone.plannedDate.getTime();
    const varianceDays = Math.round(diffTime / (1000 * 3600 * 24));

    // Append to history logs
    const existingLogs = Array.isArray(milestone.historyLogs) ? (milestone.historyLogs as any[]) : [];
    const newLog = {
      changedAt: new Date().toISOString(),
      changedBy: user.email,
      oldDate: milestone.revisedDate ? milestone.revisedDate.toISOString() : milestone.plannedDate.toISOString(),
      newDate: newRevisedDate.toISOString(),
      varianceDays,
      reason: payload.reason,
    };

    const updated = await prisma.milestoneExecution.update({
      where: { id: payload.executionId },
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
  } catch (err: any) {
    return { error: err.message || "Failed to update milestone date revision" };
  }
}
