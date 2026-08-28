"use server";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * MERCHANDISING MODULE — UNIFIED SERVER ACTIONS ENTRY POINT
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * This file serves as the single entry point for all Pre-PO and Post-PO
 * merchandising server actions. It re-exports from domain-specific files
 * and provides Zod validation schemas.
 *
 * Architecture:
 *   quotation.ts  → Inquiry, Quotation, Revision, Order Conversion
 *   sample.ts     → Sample Lifecycle, Dispatch, Approval, Rejection
 *   ta.ts         → T&A Schedule, Milestone Progress, Cascade Engine
 *   bom.ts        → Style BOM, Material Requisitions, Receipt Tracking
 *   export-packing.ts → Packing Lists, Carton Matrix, Export Docs
 *   audit.ts      → Immutable Audit Telemetry
 *
 * RBAC Enforcement:
 *   OWNER & MARKETING_DEPARTMENT → Full merchandising access
 *   PRODUCTION_DEPARTMENT        → T&A, BOM, Packing, Inventory only
 *   BUYER                        → Scoped to OrderBuyerAccess
 * ═══════════════════════════════════════════════════════════════════════════
 */

import { z } from "zod";

// ─── Zod Validation Schemas ─────────────────────────────────────────────────

export const CreateInquirySchema = z.object({
  buyerName: z.string().min(1, "Buyer name is required"),
  buyerEmail: z.string().email("Invalid buyer email"),
  styleCode: z.string().min(1, "Style code is required"),
  styleDescription: z.string().min(1, "Style description is required"),
  garmentCategory: z.string().min(1, "Garment category is required"),
  targetDeliveryDate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const CreateQuotationSchema = z.object({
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
  slabs: z.array(z.object({
    minQuantity: z.number().int().positive(),
    maxQuantity: z.number().int().positive().nullable().optional(),
    unitPriceUSD: z.number().positive(),
    marginPct: z.number(),
  })).min(1, "At least one pricing slab is required"),
});

export const AddRevisionSchema = z.object({
  quotationId: z.string().min(1),
  incoterm: z.enum(["FOB", "CIF", "EXW", "CFR", "DDP", "LDP"]).optional(),
  currency: z.string().optional(),
  notes: z.string().nullable().optional(),
  slabs: z.array(z.object({
    minQuantity: z.number().int().positive(),
    maxQuantity: z.number().int().positive().nullable().optional(),
    unitPriceUSD: z.number().positive(),
    marginPct: z.number(),
  })).min(1),
});

export const ConvertToOrderSchema = z.object({
  quotationId: z.string().min(1),
  selectedSlabId: z.string().min(1),
  targetExFactoryDate: z.string().min(1),
  buyerPoNumber: z.string().min(1, "Buyer PO number is required"),
  sizeBreakdown: z.record(z.string(), z.number()).optional(),
  paymentTerms: z.string().nullable().optional(),
  shipmentMode: z.string().nullable().optional(),
});

export const CreateSampleSchema = z.object({
  orderId: z.string().nullable().optional(),
  inquiryId: z.string().nullable().optional(),
  styleCode: z.string().min(1),
  styleName: z.string().min(1),
  sampleType: z.enum(["PROTO", "FIT", "SIZE_SET", "PP_SAMPLE", "TOP", "SHIPPING_SAMPLE"]),
  targetDate: z.string().nullable().optional(),
  techPackUrl: z.string().nullable().optional(),
  assignedUserId: z.string().nullable().optional(),
  buyerName: z.string().nullable().optional(),
  buyerEmail: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const DispatchSampleSchema = z.object({
  courierCarrier: z.string().min(1, "Courier carrier is required"),
  courierAwb: z.string().min(1, "AWB tracking number is required"),
});

export const RejectSampleSchema = z.object({
  rejectionTags: z.array(z.string()).min(1, "At least one defect tag is required"),
  feedbackComments: z.string().min(1, "Feedback comments are required"),
  rejectionAttachments: z.array(z.string()).optional(),
});

export const InitializeTaSchema = z.object({
  orderId: z.string().min(1),
  targetExFactoryDate: z.string().min(1),
  targetPcd: z.string().optional(),
  templateId: z.string().optional(),
});

export const UpdateMilestoneSchema = z.object({
  executionId: z.string().min(1),
  actualDate: z.string().nullable().optional(),
  revisedDate: z.string().nullable().optional(),
  status: z.enum(["ON_TRACK", "AT_RISK", "DELAYED", "COMPLETED"]),
  notes: z.string().nullable().optional(),
});

export const CascadeMilestoneSchema = z.object({
  scheduleId: z.string().min(1),
  fromMilestoneId: z.string().min(1),
  shiftDays: z.number().int().positive("Shift days must be a positive integer"),
});

export const CreateBOMSchema = z.object({
  orderId: z.string().nullable().optional(),
  styleCode: z.string().min(1),
  styleName: z.string().min(1),
  totalOrderPcs: z.number().int().positive(),
  items: z.array(z.object({
    category: z.enum(["FABRIC", "YARN", "TRIMS_ACCESSORIES", "PACKAGING", "LABEL_HANGTAG"]),
    itemName: z.string().min(1),
    specification: z.string().nullable().optional(),
    unitOfMeasure: z.string().min(1),
    consumptionPerPc: z.number().positive(),
    wastageAllowancePct: z.number().optional(),
    supplierName: z.string().nullable().optional(),
    fabricWidthMeters: z.number().optional(),
    fabricGsm: z.number().optional(),
  })).min(1, "At least one BOM item is required"),
});

export const UpdateReceiptSchema = z.object({
  itemId: z.string().min(1),
  receivedQty: z.number().nonnegative(),
});

export const SavePackingListSchema = z.object({
  orderId: z.string().min(1),
  packingType: z.enum(["SOLID_SIZE_SOLID_COLOR", "RATIO_ASSORTED"]).optional(),
  containerNumber: z.string().nullable().optional(),
  sealNumber: z.string().nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
});

export const AddCartonSlabsSchema = z.object({
  packingListId: z.string().min(1),
  cartonSlabs: z.array(z.object({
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
  })).min(1),
});

export const GenerateExportPackageSchema = z.object({
  packingListId: z.string().min(1),
  commercialInvoiceNo: z.string().min(1),
  billOfLadingNo: z.string().nullable().optional(),
  certificateOfOriginNo: z.string().nullable().optional(),
  customsDocNo: z.string().nullable().optional(),
});


// ─── Re-exports: Quotation & Inquiry ────────────────────────────────────────

export {
  createInquiry,
  createQuotation,
  updateQuotationStatus,
  addQuotationRevision,
  duplicateQuotation,
  acceptQuotationAndConvertToOrder,
  getQuotationsForOrganization,
} from "@/app/actions/quotation";

// ─── Re-exports: Sampling Lifecycle ─────────────────────────────────────────

export {
  createSampleRequest,
  dispatchSample,
  logBuyerReceipt,
  approveSample,
  rejectSample,
  updateSampleStatus,
} from "@/app/actions/sample";

// ─── Re-exports: T&A Calendar Engine ────────────────────────────────────────

export {
  generateOrderTaSchedule,
  updateMilestoneProgress,
  getTaScheduleForOrder,
  executeMilestoneCascade,
} from "@/app/actions/ta";

export {
  createTaTemplate,
  initializeOrderTaSchedule,
  logMilestoneProgress,
  applyCascadeShift,
  updateMilestoneOffset,
} from "@/app/actions/t-and-a";

// ─── Re-exports: Style BOM & Material Requisitions ──────────────────────────

export {
  generateStyleBOM,
  generateMaterialRequisitions,
  updateRequisitionStatus,
  getBOMsForOrganization,
  updateRequisitionItemReceipt,
} from "@/app/actions/bom";

// ─── Re-exports: Export Packing & Container Matrix ──────────────────────────

export {
  createPackingList,
  addCartonSlabs,
  validatePackingList,
  generateExportPackage,
} from "@/app/actions/export-packing";

// ─── Re-exports: Audit Telemetry ────────────────────────────────────────────

export {
  recordAuditEvent,
  getAuditLogsForEntity,
} from "@/app/actions/audit";
