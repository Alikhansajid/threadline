import { auth } from "@clerk/nextjs/server";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import InvoiceForm from "@/components/InvoiceForm";
import { getInvoiceById } from "@/app/actions/invoices";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) redirect("/sign-in");

  const { id } = await params;

  // Retrieve invoice
  let invoice;
  try {
    const res = await getInvoiceById(id);
    invoice = res.invoice;
  } catch {
    notFound();
  }

  // Fetch organization profile and active orders for auto-population dropdown
  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    include: {
      orders: {
        where: { deletedAt: null },
        include: {
          lineItems: {
            where: { deletedAt: null },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!organization) redirect("/onboarding");

  // Map orders to plain structures for the dropdown
  const formattedOrders = organization.orders.map((order) => ({
    id: order.id,
    buyerName: order.buyerName,
    poNumber: order.poNumber,
    paymentTerms: order.paymentTerms,
    lineItems: order.lineItems.map((item) => ({
      id: item.id,
      itemCode: item.itemCode,
      styleName: item.styleName,
      totalQty: item.totalQty,
      unitPrice: item.unitPrice,
    })),
  }));

  const formattedOrg = {
    name: organization.name,
    location: organization.location,
    bankBeneficiaryName: organization.bankBeneficiaryName,
    bankName: organization.bankName,
    bankAccountNo: organization.bankAccountNo,
    bankSwift: organization.bankSwift,
    bankIban: organization.bankIban,
  };

  // Convert Date object to string to avoid serialization issues
  const plainInvoice = {
    ...invoice,
    dueDate: invoice.dueDate ? invoice.dueDate.toISOString() : null,
    createdAt: invoice.createdAt ? invoice.createdAt.toISOString() : null,
    updatedAt: invoice.updatedAt ? invoice.updatedAt.toISOString() : null,
    sentAt: invoice.sentAt ? invoice.sentAt.toISOString() : null,
    paidAt: invoice.paidAt ? invoice.paidAt.toISOString() : null,
  };

  return (
    <InvoiceForm
      initialInvoice={plainInvoice}
      orders={formattedOrders}
      organization={formattedOrg}
      nextInvoiceNumber={plainInvoice.invoiceNumber}
    />
  );
}
