import { getOrgContext } from "@/lib/auth-helpers";
import { orderScope } from "@/lib/order-scope";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getNextInvoiceNumber } from "@/app/actions/invoices";
import InvoiceForm from "@/components/InvoiceForm";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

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

  const context = await getOrgContext();
  if (context.isProductionDepartment) redirect("/dashboard");
  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
    include: {
      orders: {
        where: orderScope(context),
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

  const nextInvoiceNumber = await getNextInvoiceNumber();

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

  const selected = formattedOrders.find(o=>o.id===params.orderId);
  if(params.orderId && !selected) return <p role="alert">This order is unavailable. Open an assigned order to create its invoice.</p>;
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
      defaultOrderId={selected?.id}
      organization={formattedOrg}
      nextInvoiceNumber={nextInvoiceNumber}
      defaultBuyerName={buyerNameParam}
      defaultPoNumber={poNumberParam}
      defaultLineItems={defaultLineItems}
      defaultNotes={notesParam}
    />
  );
}
