import type { Prisma, Organization, CartonItem, PackingList, Order, OrderLineItem, InvoiceRecord } from "@prisma/client";

export type OfficeSummary = Pick<Organization,"name" | "location"> & Partial<Organization>;
export type PackingOrder = Pick<Order,"buyerName" | "poNumber"> & Partial<Order> & { lineItems?: Pick<OrderLineItem,"totalQty">[] };
export type PackingReport = PackingList & { cartons: CartonItem[]; order?: PackingOrder | null };
export type QuotationDetail = Prisma.QuotationGetPayload<{include:{inquiry:true;costingSheet:true;revisions:{include:{slabs:true}}}}>;
export type BillLine = { itemCode?: string; description?: string; styleName?: string; totalQty?: number; quantity?: number; unitPrice?: number };
export type Adjustment = { id: string; type: "ADD" | "DEDUCT"; amount: number; description: string };
type Totals = { paymentPercentage?: number; remainingBalance?: number; grandTotal?: number; payableAmount?: number; adjustments?: Adjustment[] };
export type InvoiceSnapshot = Totals & {
  factory?: {name?: string;address?: string;email?: string;phone?: string};
  bankDetails?: Partial<Organization>;
  discountType?: "FIXED" | "PERCENT";
  discountValue?: number;
  items?: BillLine[];
};
export type InvoiceView = InvoiceRecord & Totals;
export function readInvoice(value: unknown): InvoiceSnapshot {
  if (Array.isArray(value)) return {items:value};
  if (!value || typeof value !== "object") return {};
  const raw = value as InvoiceSnapshot;
  return { ...raw, items: Array.isArray(raw.items) ? raw.items : undefined,
    adjustments: Array.isArray(raw.adjustments) ? raw.adjustments : undefined };
}
export type PrintableInvoice = Totals & Partial<Pick<InvoiceRecord,
  "invoiceNumber" | "buyerName" | "poNumber" | "currency" | "total" | "subtotal" | "discount" | "tax" | "notes" | "paymentTerms" | "deliveryTerms" | "portOfLoading">> & {
  lineItems: BillLine[]; dueDate?: string | Date | null; discountLabel?: string;
  factoryName?: string; factoryAddress?: string; factoryPhone?: string; factoryEmail?: string;
  bankBeneficiaryName?: string; bankName?: string; bankAccountNo?: string; bankSwift?: string; bankIban?: string;
};

export type SampleRow = Prisma.SampleRequestGetPayload<{include:{order:{select:{poNumber:true;buyerName:true}};revisions:true}}>;
export type OrderRow = Prisma.OrderGetPayload<{include:{lineItems:true}}>;
export type ScheduleRow = Prisma.OrderTaScheduleGetPayload<{include:{executions:true;order:{select:{poNumber:true;buyerName:true}}}}>;
export type QuoteRow = Prisma.QuotationGetPayload<{include:{inquiry:true;revisions:{include:{slabs:true}}}}>;
export type BomRow = Prisma.StyleBOMGetPayload<{include:{items:true;requisitions:{include:{items:true}}}}>;
export type TemplateRow = Prisma.TaTemplateGetPayload<{include:{milestones:true}}>;
export type ReqRow = Prisma.MaterialRequisitionGetPayload<{include:{items:true}}>;
