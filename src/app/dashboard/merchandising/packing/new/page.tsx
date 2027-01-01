import { orderScope } from "@/lib/order-scope";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { PackingListForm } from "@/components/PackingListForm";

export const metadata = {
  title: "New Packing List | Threadline SAAS",
  description: "Create export packing list and calculate CBM",
};

export default async function NewPackingListPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string }>;
}) {
  const { orderId } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const context = await getOrgContextWithRole();
  const { organization, role } = context;

  if (role === "PRODUCTION_DEPARTMENT") {
    redirect("/dashboard/merchandising?tab=packing");
  }

  const orders = await prisma.order.findMany({
    where: orderScope(context),
    include: {
      lineItems: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <PackingListForm
      orders={orders}
      preSelectedOrderId={orderId}
      userRole={role}
      organizationName={organization.name}
    />
  );
}
