import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { getSharedOrdersForBuyer } from "@/app/actions/buyer";
import { BuyerModeClient } from "@/components/BuyerModeClient";

export const dynamic = "force-dynamic";

export default async function BuyerModePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/onboarding");

  const { organization, role } = await getOrgContextWithRole();

  // ONLY the OWNER role is allowed into Buyer Mode
  if (role !== "OWNER") {
    redirect("/dashboard");
  }

  const [externalFactories, externalOrders, sharedOrders] = await Promise.all([
    prisma.externalFactory.findMany({
      where: { organizationId: organization.id },
      include: {
        placedOrders: {
          select: {
            id: true,
            status: true,
            totalQty: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.externalOrder.findMany({
      where: { organizationId: organization.id },
      include: {
        externalFactory: true,
        trackingEntries: {
          orderBy: { loggedAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    getSharedOrdersForBuyer(),
  ]);

  return (
    <BuyerModeClient
      initialFactories={externalFactories}
      initialOrders={externalOrders}
      pendingSharedOrders={sharedOrders.pending}
      acceptedSharedOrders={sharedOrders.accepted}
    />
  );
}
