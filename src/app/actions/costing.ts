"use server";

import { inquiryScope, recordOwner } from "@/lib/order-scope";
import { commercialScope } from "@/lib/commercial-scope";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { getOrgContext } from "@/lib/auth-helpers";

export async function saveCostingSheet(data: Omit<import("@prisma/client").Prisma.CostingSheetUncheckedCreateInput, "organizationId" | "sheetNumber">, existingId?: string) {
  const context = await getOrgContext();
  const { userId, organization } = context;
  const { costing } = await commercialScope(context);

  try {
    const protectedFields = new Set(["organizationId", "id", "createdAt", "updatedAt", "invoiceId", "linkedOrderId", "status", "sheetNumber"]);
    if (!data || typeof data !== "object" || Object.keys(data).some(key =>
      protectedFields.has(key) || !Object.hasOwn(Prisma.CostingSheetScalarFieldEnum, key))) {
      return { success: false, error: "Invalid costing fields." };
    }
    if (typeof data.conversionRate !== "number" || !Number.isFinite(data.conversionRate) || data.conversionRate <= 0) return {success:false,error:"Enter a positive conversion rate."};
    if (data.inquiryId !== undefined && (typeof data.inquiryId !== "string" || !await prisma.inquiry.findFirst({
      where: { id: data.inquiryId, ...inquiryScope(context) },
      select: { id: true },
    }))) return { success: false, error: "Inquiry unavailable." };
    let costingSheetId = existingId;
    let finalSheetNumber = '';

    if (existingId) {
      await prisma.costingSheet.update({
        where: { id: existingId, ...costing, ...(data.inquiryId ? { inquiryId: data.inquiryId } : {}) },
        data: {
          ...data
        },
      });
    } else {
      const year = new Date().getFullYear();
      const count = await prisma.costingSheet.count({
        where: {
          organizationId: organization.id,
          createdAt: {
            gte: new Date(`${year}-01-01`),
          }
        }
      });
      const sequence = (count + 1).toString().padStart(3, "0");
      finalSheetNumber = `CST-${year}-${sequence}`;

      const newSheet = await prisma.costingSheet.create({
        data: {
          ...data,
          ...recordOwner(context, !data.inquiryId),
          sheetNumber: finalSheetNumber,
          organizationId: organization.id,
        },
      });
      costingSheetId = newSheet.id;
    }

    revalidatePath("/dashboard/costing");

    await logActivity({
      orgId: organization.id,
      userId,
      action: existingId ? `updated costing sheet ${finalSheetNumber}` : `created costing sheet ${finalSheetNumber}`,
    });

    return { success: true, costingSheetId };
  } catch (error) {
    console.error("Failed to save costing sheet:", error);
    return { success: false, error: "Failed to save costing sheet" };
  }
}

export async function convertCostingToInvoice(costingSheetId: string, useDDP: boolean) {
  const context = await getOrgContext();
  const { userId, organization } = context;
  const { costing } = await commercialScope(context);

  try {
    const costingSheet = await prisma.costingSheet.findUnique({
      where: { id: costingSheetId, ...costing },
    });

    if (!costingSheet) {
      return { success: false, error: "Costing sheet not found" };
    }

    const unitPrice = useDDP ? (costingSheet.ddpPriceUSD || 0) : (costingSheet.salePriceUSD || 0);
    const quantity = costingSheet.quantity || 0;
    const total = unitPrice * quantity;

    const lineItems = [{
      description: costingSheet.styleDescription,
      styleCode: costingSheet.styleCode,
      quantity,
      unitPrice,
      total
    }];

    const year = new Date().getFullYear();
    const count = await prisma.invoiceRecord.count({
      where: {
        organizationId: organization.id,
        createdAt: {
          gte: new Date(`${year}-01-01`),
        }
      }
    });
    const sequence = (count + 1).toString().padStart(3, "0");
    const invoiceNumber = `INV-${year}-${sequence}`;

    const bankDetails = {
      bankBeneficiaryName: organization.bankBeneficiaryName || "",
      bankName: organization.bankName || "",
      bankAccountNo: organization.bankAccountNo || "",
      bankSwift: organization.bankSwift || "",
      bankIban: organization.bankIban || "",
    };

    const payload = {
      items: lineItems,
      bankDetails: bankDetails,
      factory: {
        name: organization.name,
        address: organization.location || "",
        phone: "",
        email: ""
      }
    };

    const newInvoice = await prisma.$transaction(async tx => {
      const invoice = await tx.invoiceRecord.create({
        data: {
          organizationId: organization.id,
          invoiceNumber,
          ...recordOwner(context, !costingSheet.linkedOrderId),
          orderId: costingSheet.linkedOrderId,
          buyerName: costingSheet.customerName || "Customer",
          currency: "USD",
          lineItems: payload,
          subtotal: total,
          total: total,
          notes: `FOB: $${costingSheet.fobPriceUSD?.toFixed(2)} | LDP: $${costingSheet.ldpPriceUSD?.toFixed(2)} | DDP: $${costingSheet.ddpPriceUSD?.toFixed(2)}`,
          status: "DRAFT",
        },
      });

      await tx.costingSheet.update({
        where: { id: costingSheetId, ...costing, invoiceId: null, updatedAt: costingSheet.updatedAt },
        data: {
          status: "CONVERTED",
          invoiceId: invoice.id,
        },
      });
      return invoice;
    }, { isolationLevel: "Serializable" });

    revalidatePath("/dashboard/costing");
    revalidatePath("/dashboard/invoices");

    await logActivity({
      orgId: organization.id,
      userId,
      action: `converted costing sheet to invoice ${invoiceNumber}`,
    });

    return { success: true, invoiceId: newInvoice.id };
  } catch (error) {
    console.error("Failed to convert to invoice:", error);
    return { success: false, error: "Failed to convert to invoice" };
  }
}
