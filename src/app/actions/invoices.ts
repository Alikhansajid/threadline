"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { pdf } from "@react-pdf/renderer";
import React from "react";
import { InvoicePDF } from "@/components/InvoicePDF";
import { sendEmail } from "@/lib/send-email";
import { logActivity } from "@/lib/activity";

// Helper to check authentication and return the organization
async function getOrgContext() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    throw new Error("Unauthorized: Must be signed in with an active organization.");
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });

  if (!organization) {
    throw new Error("Organization not found in database. Please complete onboarding.");
  }

  return { userId, orgId, organization };
}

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
  buyerEmail?: string;
  poNumber?: string;
  orderId?: string;
  currency: string;
  lineItems: any[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes?: string;
  paymentTerms?: string;
  dueDate?: string;
  factoryName?: string;
  factoryAddress?: string;
  factoryPhone?: string;
  factoryEmail?: string;
  bankName?: string;
  accountTitle?: string;
  iban?: string;
}) {
  const { organization } = await getOrgContext();
  const invoiceNumber = await getNextInvoiceNumber();

  const parsedDueDate = data.dueDate ? new Date(data.dueDate) : null;

  // Store the factory/org bank and contact info inside Notes/Json or meta if needed,
  // but to keep it simple, we store it in the JSON lineItems metadata or we can serialize it.
  // Wait, let's keep the extra fields in the DB record or serialize it within the notes field, 
  // or serialize it directly inside a helper JSON. Let's serialize the factory profile info 
  // inside the JSON lineItems metadata payload or notes!
  // To avoid schema edits, let's serialize the factory details (name, address, bank info)
  // as part of the JSON data structure. We can add a "factoryDetails" wrapper to the lineItems
  // or notes!
  // Let's bundle it inside the `notes` field or within a structured JSON wrapper inside `lineItems`!
  // Even better, let's prefix it in `notes` or let's pass a structured notes string.
  // Wait, the InvoiceRecord schema is:
  // lineItems: Json
  // subtotal: Float, total: Float, notes: String, paymentTerms: String, etc.
  // We can serialize the factory/bank profile inside `paymentTerms` or `notes` or `lineItems`!
  // Let's serialize it as part of `lineItems` (e.g. { items: data.lineItems, factory: { ... } })!
  // This is extremely elegant and doesn't require modifying the schema!
  const lineItemsPayload = {
    items: data.lineItems,
    factory: {
      name: data.factoryName || organization.name,
      address: data.factoryAddress || organization.location || "",
      phone: data.factoryPhone || "",
      email: data.factoryEmail || "",
      bankName: data.bankName || "",
      accountTitle: data.accountTitle || "",
      iban: data.iban || "",
    }
  };

  const invoice = await prisma.invoiceRecord.create({
    data: {
      organizationId: organization.id,
      invoiceNumber,
      buyerName: data.buyerName,
      buyerEmail: data.buyerEmail || null,
      poNumber: data.poNumber || null,
      orderId: data.orderId || null,
      currency: data.currency,
      lineItems: lineItemsPayload as any,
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

  const { userId } = await auth();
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
  buyerEmail?: string;
  poNumber?: string;
  orderId?: string;
  currency: string;
  lineItems: any[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes?: string;
  paymentTerms?: string;
  dueDate?: string;
  status?: string;
  factoryName?: string;
  factoryAddress?: string;
  factoryPhone?: string;
  factoryEmail?: string;
  bankName?: string;
  accountTitle?: string;
  iban?: string;
}) {
  const { organization } = await getOrgContext();

  const invoice = await prisma.invoiceRecord.findUnique({
    where: { id },
  });

  if (!invoice || invoice.organizationId !== organization.id) {
    throw new Error("Invoice not found");
  }

  const parsedDueDate = data.dueDate ? new Date(data.dueDate) : null;

  const lineItemsPayload = {
    items: data.lineItems,
    factory: {
      name: data.factoryName || organization.name,
      address: data.factoryAddress || organization.location || "",
      phone: data.factoryPhone || "",
      email: data.factoryEmail || "",
      bankName: data.bankName || "",
      accountTitle: data.accountTitle || "",
      iban: data.iban || "",
    }
  };

  await prisma.invoiceRecord.update({
    where: { id },
    data: {
      buyerName: data.buyerName,
      buyerEmail: data.buyerEmail || null,
      poNumber: data.poNumber || null,
      orderId: data.orderId || null,
      currency: data.currency,
      lineItems: lineItemsPayload as any,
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

  const { userId } = await auth();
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

// Send invoice PDF as Resend email attachment
export async function sendInvoiceEmail(id: string) {
  const { organization } = await getOrgContext();

  const invoice = await prisma.invoiceRecord.findUnique({
    where: { id },
  });

  if (!invoice || invoice.organizationId !== organization.id) {
    return { error: "Invoice not found" };
  }

  if (!invoice.buyerEmail) {
    return { error: "Buyer email is required to send invoices" };
  }

  try {
    // Unpack lineItems and factory info from JSON
    const payload = invoice.lineItems as any;
    const items = payload?.items || [];
    const factory = payload?.factory || {};

    const invoiceData = {
      invoiceNumber: invoice.invoiceNumber,
      buyerName: invoice.buyerName,
      buyerEmail: invoice.buyerEmail,
      poNumber: invoice.poNumber,
      currency: invoice.currency,
      lineItems: items,
      subtotal: invoice.subtotal,
      discount: invoice.discount,
      tax: invoice.tax,
      total: invoice.total,
      notes: invoice.notes,
      paymentTerms: invoice.paymentTerms,
      dueDate: invoice.dueDate,
      createdAt: invoice.createdAt,
      factoryName: factory.name || organization.name,
      factoryAddress: factory.address || organization.location || "",
      factoryPhone: factory.phone || "",
      factoryEmail: factory.email || "",
      bankName: factory.bankName || "",
      accountTitle: factory.accountTitle || "",
      iban: factory.iban || "",
    };

    // Render React-PDF component to Buffer
    const doc = React.createElement(InvoicePDF, { invoice: invoiceData });
    const pdfStream = pdf(doc as any);
    const pdfBuffer = await pdfStream.toBuffer();

    const subject = `Invoice [${invoice.invoiceNumber}] from ${invoiceData.factoryName}`;
    const html = `
      <div style="font-family: sans-serif; color: #334155; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #E2E8F0; border-radius: 8px;">
        <h2 style="color: #1E40AF; margin-top: 0;">New Invoice from ${invoiceData.factoryName}</h2>
        <p>Dear ${invoice.buyerName},</p>
        <p>Please find attached your invoice <strong>${invoice.invoiceNumber}</strong> for the amount of <strong>${invoice.total.toFixed(2)} ${invoice.currency}</strong>.</p>
        <p><strong>Due Date:</strong> ${invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : "N/A"}</p>
        <p style="margin-bottom: 20px;">If you have any questions, please contact us directly at ${invoiceData.factoryEmail || "our email address"}.</p>
        <hr style="border: 0; border-top: 1px solid #E2E8F0; margin-bottom: 20px;" />
        <p style="font-size: 11px; color: #94A3B8; text-align: center;">Powered by Threadline</p>
      </div>
    `;

    const emailResult = await sendEmail({
      to: invoice.buyerEmail,
      subject,
      html,
      organizationId: organization.id,
      orderId: invoice.orderId || undefined,
      eventType: "INVOICE_SENT",
      attachments: [
        {
          filename: `${invoice.invoiceNumber}.pdf`,
          content: pdfBuffer as any,
        },
      ],
    });

    if (emailResult.success) {
      await prisma.invoiceRecord.update({
        where: { id },
        data: {
          status: "SENT",
          sentAt: new Date(),
        },
      });
      revalidatePath("/dashboard/invoices");
      return { success: true };
    } else {
      return { error: emailResult.error || "Failed to send email" };
    }
  } catch (error: any) {
    console.error("Error sending invoice email:", error);
    return { error: error.message || "Failed to compile and send invoice PDF" };
  }
}
