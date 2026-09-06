"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { getOrgContext } from "@/lib/auth-helpers";
import { auth } from "@/auth";

// Generate the next invoice number in sequence (e.g. INV-2026-001)
export async function getNextInvoiceNumber(): Promise<string> {
  const { organization } = await getOrgContext();
  const year = new Date().getFullYear();

  const count = await prisma.invoiceRecord.count({
    where: { organizationId: organization.id },
  });

  const nextSequence = String(count + 1).padStart(3, "0");
  return `INV-${year}-${nextSequence}`;
}

// Get all invoices for the organization
export async function getInvoices() {
  const { organization } = await getOrgContext();

  const invoices = await prisma.invoiceRecord.findMany({
    where: { organizationId: organization.id },
    orderBy: { createdAt: "desc" },
  });

  return { invoices };
}

// Get invoice by ID
export async function getInvoiceById(id: string) {
  const { organization } = await getOrgContext();

  const invoice = await prisma.invoiceRecord.findUnique({
    where: { id },
  });

  if (!invoice || invoice.organizationId !== organization.id) {
    throw new Error("Invoice not found");
  }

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
  lineItems: any;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes?: string;
  paymentTerms?: string;
  dueDate?: string;
  bankDetails?: any;
}) {
  const { userId, organization } = await getOrgContext();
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
  lineItems: any;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes?: string;
  paymentTerms?: string;
  dueDate?: string;
  status?: string;
  bankDetails?: any;
}) {
  const { userId, organization } = await getOrgContext();

  const invoice = await prisma.invoiceRecord.findUnique({
    where: { id },
  });

  if (!invoice || invoice.organizationId !== organization.id) {
    throw new Error("Invoice not found");
  }

  const parsedDueDate =
    data.dueDate && !isNaN(new Date(data.dueDate).getTime())
      ? new Date(data.dueDate)
      : null;

  const payload = {
    ...data.lineItems,
    bankDetails: data.bankDetails,
  };

  await prisma.invoiceRecord.update({
    where: { id },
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

export async function getBuyerInvoiceById(id: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const invoice = await prisma.invoiceRecord.findUnique({
    where: { id },
    include: { organization: true },
  });

  if (!invoice) throw new Error("Invoice not found");

  const isOrgMember = session.user.organizationId === invoice.organizationId;
  let hasAccess = isOrgMember;

  if (!hasAccess && invoice.orderId) {
    const access = await prisma.orderBuyerAccess.findFirst({
      where: {
        orderId: invoice.orderId,
        buyerUserId: session.user.id,
        status: "ACCEPTED",
      },
    });
    if (access) hasAccess = true;
  }

  if (!hasAccess) throw new Error("Access denied to invoice");
  return { invoice, organization: invoice.organization };
}
