import { orderScope, packingScope } from "@/lib/order-scope";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { PackingListForm } from "@/components/PackingListForm";

export const metadata = {
  title: "Edit Packing List | Threadline SAAS",
  description: "Edit export packing list matrix and carton lines",
};

export default async function EditPackingListPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const context = await getOrgContextWithRole();
  const { organization, role } = context;

  if (role === "PRODUCTION_DEPARTMENT") {
    redirect(`/dashboard/merchandising/packing/${id}`);
  }

  const [packingList, orders] = await Promise.all([
    prisma.packingList.findUnique({
      where: { id, ...packingScope(context) },
      include: {
        order: {
          include: {
            lineItems: true,
          },
        },
        cartons: {
          orderBy: { cartonNumberStart: "asc" },
        },
      },
    }),
    prisma.order.findMany({
      where: orderScope(context),
      include: {
        lineItems: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  if (!packingList || packingList.organizationId !== organization.id) {
    notFound();
  }

  return (
    <PackingListForm
      initialPackingList={packingList}
      orders={orders}
      userRole={role}
      organizationName={organization.name}
    />
  );
}
