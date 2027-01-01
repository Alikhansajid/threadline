import { packingScope } from "@/lib/order-scope";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { PrintPackingClient } from "./PrintPackingClient";

export const metadata = {
  title: "Print Packing List | Threadline SAAS",
  description: "Print-optimised export cargo packing list manifest",
};

export default async function PrintPackingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const context = await getOrgContextWithRole();
  const { organization } = context;

  const packingList = await prisma.packingList.findUnique({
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
  });

  if (!packingList || packingList.organizationId !== organization.id) {
    notFound();
  }

  return (
    <PrintPackingClient
      packingList={packingList}
      organization={organization}
    />
  );
}
