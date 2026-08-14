import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getNextInvoiceNumber } from "@/app/actions/invoices";
import InvoiceForm from "@/components/InvoiceForm";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) redirect("/sign-in");

  const params = await searchParams;
  const buyerNameParam = typeof params.buyerName === "string" ? params.buyerName : "";
  const poNumberParam = typeof params.poNumber === "string" ? params.poNumber : "";
  const styleNameParam = typeof params.styleName === "string" ? params.styleName : "";
  const qtyParam = typeof params.qty === "string" ? parseInt(params.qty) || 1 : 1;
  const priceParam = typeof params.price === "string" ? parseFloat(params.price) || 0 : 0;
  const notesParam = typeof params.notes === "string" ? params.notes : "";

  const defaultLineItems = styleNameParam
    ? [{ itemCode: "", description: styleNameParam, quantity: qtyParam, unitPrice: priceParam }]
    : undefined;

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

  // Get next sequential invoice number
  const nextInvoiceNumber = await getNextInvoiceNumber();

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

  return (
    <InvoiceForm
      orders={formattedOrders}
      organization={formattedOrg}
      nextInvoiceNumber={nextInvoiceNumber}
      defaultBuyerName={buyerNameParam}
      defaultPoNumber={poNumberParam}
      defaultLineItems={defaultLineItems}
      defaultNotes={notesParam}
    />
  );
}
