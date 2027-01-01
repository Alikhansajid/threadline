import { packingScope } from "@/lib/order-scope";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { PackingListDetailView } from "@/components/PackingListDetailView";

export const metadata = {
  title: "Packing List Detail | Threadline SAAS",
  description: "Post-production export packing list detail and manifest",
};

export default async function PackingListDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const context = await getOrgContextWithRole();
  const { organization, role } = context;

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
    <PackingListDetailView
      packingList={packingList}
      userRole={role}
      organization={organization}
    />
  );
}
