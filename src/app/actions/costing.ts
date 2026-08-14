"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";

export async function saveCostingSheet(data: any, existingId?: string) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    return { success: false, error: "Unauthorized" };
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!organization) {
    return { success: false, error: "Organization not found" };
  }

  try {
    let costingSheetId = existingId;
    let finalSheetNumber = data.sheetNumber || '';

    if (existingId) {
      // Update existing
      await prisma.costingSheet.update({
        where: { id: existingId, organizationId: organization.id },
        data: {
          ...data
        },
      });
    } else {
      // Create new
      // Generate sheet number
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
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    return { success: false, error: "Unauthorized" };
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!organization) {
    return { success: false, error: "Organization not found" };
  }

  try {
    const costingSheet = await prisma.costingSheet.findUnique({
      where: { id: costingSheetId, organizationId: organization.id },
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

    // Generate Invoice Number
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

    // Snapshot bank details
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

    const newInvoice = await prisma.invoiceRecord.create({
      data: {
        organizationId: organization.id,
        invoiceNumber,
        buyerName: costingSheet.customerName || "Customer",
        currency: "USD",
        lineItems: payload as any,
        subtotal: total,
        total: total,
        notes: `FOB: $${costingSheet.fobPriceUSD?.toFixed(2)} | LDP: $${costingSheet.ldpPriceUSD?.toFixed(2)} | DDP: $${costingSheet.ddpPriceUSD?.toFixed(2)}`,
        status: "DRAFT",
      },
    });

    await prisma.costingSheet.update({
      where: { id: costingSheetId },
      data: {
        status: "CONVERTED",
        invoiceId: newInvoice.id,
      },
    });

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
