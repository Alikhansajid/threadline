import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import InvoiceForm from "@/components/InvoiceForm";
import { getInvoiceById } from "@/app/actions/invoices";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

  const { id } = await params;

  let invoice;
  try {
    const res = await getInvoiceById(id);
    invoice = res.invoice;
  } catch {
    notFound();
  }

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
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
