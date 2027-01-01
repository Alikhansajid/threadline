"use server";
import { commercialScope } from "@/lib/commercial-scope";
import { orderScope, recordOwner } from "@/lib/order-scope";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { getOrgContext } from "@/lib/auth-helpers";

async function invoiceContext() {
  const ctx = await getOrgContext();
  if (ctx.isProductionDepartment) throw new Error("Commercial access required.");
  return ctx;
}

async function checkLink(ctx: Awaited<ReturnType<typeof invoiceContext>>, id?: string | null) {
  if (id && !await prisma.order.findFirst({
    where: { id, ...orderScope(ctx) }, select: { id: true },
  })) throw new Error("Order unavailable.");
}


// Generate the next invoice number in sequence (e.g. INV-2026-001)
export async function getNextInvoiceNumber(): Promise<string> {
  const ctx = await invoiceContext();
  const { organization } = ctx;
  const year = new Date().getFullYear();

  const count = await prisma.invoiceRecord.count({
    where: { organizationId: organization.id },
  });

  const nextSequence = String(count + 1).padStart(3, "0");
  return `INV-${year}-${nextSequence}`;
}

// Get all invoices for the organization
export async function getInvoices(page = 1) {
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) throw new Error("Invalid invoice page");
  const ctx = await invoiceContext();
  const invoices = await prisma.invoiceRecord.findMany({
    where: (await commercialScope(ctx)).invoice,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 10, take: 11,
  });

  return { invoices: invoices.slice(0, 10), hasNext: invoices.length > 10 };
}

// Get invoice by ID
export async function getInvoiceById(id: string) {
  const ctx = await invoiceContext();
  const { organization } = ctx;

  const invoice = await prisma.invoiceRecord.findUnique({
    where: { id, ...(await commercialScope(ctx)).invoice },
  });

  if (!invoice || invoice.organizationId !== organization.id) {
    throw new Error("Invoice not found");
  }
  await checkLink(ctx, invoice.orderId);

  return { invoice };
}

// Create new invoice
export async function createInvoice(data: {
  buyerName: string;
  poNumber?: string;
  orderId?: string;
  currency: string;
  deliveryTerms?: string;
  portOfLoading?: string;
  lineItems: import("@prisma/client").Prisma.InputJsonObject;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes?: string;
  paymentTerms?: string;
  dueDate?: string;
  bankDetails?: import("@prisma/client").Prisma.InputJsonObject;
}) {
  const ctx = await invoiceContext();
  const { userId, organization } = ctx;
  await checkLink(ctx, data.orderId);
  const invoiceNumber = await getNextInvoiceNumber();

  const parsedDueDate =
    data.dueDate && !isNaN(new Date(data.dueDate).getTime())
      ? new Date(data.dueDate)
      : null;

  const payload = {
    ...data.lineItems,
    bankDetails: data.bankDetails,
  };

  const invoice = await prisma.invoiceRecord.create({
    data: {
      organizationId: organization.id,
      ...recordOwner(ctx, !data.orderId),
      invoiceNumber,
      buyerName: data.buyerName,
      poNumber: data.poNumber || null,
      orderId: data.orderId || null,
      currency: data.currency,
      deliveryTerms: data.deliveryTerms || null,
      portOfLoading: data.portOfLoading || null,
      lineItems: payload,
      subtotal: data.subtotal,
      discount: data.discount,
      tax: data.tax,
      total: data.total,
      notes: data.notes || null,
      paymentTerms: data.paymentTerms || null,
      status: "DRAFT",
      dueDate: parsedDueDate,
    },
  });

  if (userId) {
    await logActivity({
      orgId: organization.id,
      userId,
      action: `created invoice ${invoiceNumber}`,
      orderId: data.orderId
    });
  }

  revalidatePath("/dashboard/invoices");
  return { success: true, invoiceId: invoice.id };
}

// Update existing invoice draft
export async function updateInvoice(id: string, data: {
  buyerName: string;
  poNumber?: string;
  orderId?: string;
  currency: string;
  deliveryTerms?: string;
  portOfLoading?: string;
  lineItems: import("@prisma/client").Prisma.InputJsonObject;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes?: string;
  paymentTerms?: string;
  dueDate?: string;
  status?: string;
  bankDetails?: import("@prisma/client").Prisma.InputJsonObject;
}) {
  const ctx = await invoiceContext();
  const { userId, organization } = ctx;
  await checkLink(ctx, data.orderId);

  const invoice = await prisma.invoiceRecord.findUnique({
    where: { id, ...(await commercialScope(ctx)).invoice },
  });

  if (!invoice || invoice.organizationId !== organization.id) {
    throw new Error("Invoice not found");
  }
  await checkLink(ctx, invoice.orderId);

  const parsedDueDate =
    data.dueDate && !isNaN(new Date(data.dueDate).getTime())
      ? new Date(data.dueDate)
      : null;

  const payload = {
    ...data.lineItems,
    bankDetails: data.bankDetails,
  };

  if ((data.orderId || null) !== invoice.orderId) throw new Error("The linked order cannot be changed here.");
  await prisma.invoiceRecord.update({
    where: { id, ...(await commercialScope(ctx)).invoice },
    data: {
      buyerName: data.buyerName,
      poNumber: data.poNumber || null,
      orderId: data.orderId || null,
      currency: data.currency,
      deliveryTerms: data.deliveryTerms || null,
      portOfLoading: data.portOfLoading || null,
      lineItems: payload,
      subtotal: data.subtotal,
      discount: data.discount,
      tax: data.tax,
      total: data.total,
      notes: data.notes || null,
      paymentTerms: data.paymentTerms || null,
      dueDate: parsedDueDate,
      status: data.status || invoice.status,
    },
  });

  if (userId) {
    await logActivity({
      orgId: organization.id,
      userId,
      action: `updated invoice ${invoice.invoiceNumber}`,
      orderId: data.orderId
    });
  }

  revalidatePath("/dashboard/invoices");
  revalidatePath(`/dashboard/invoices/${id}`);
  return { success: true };
}
