import { auth, signOut } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ShoppingBag, LogOut, Package } from "lucide-react";
import BuyerPortalClient from "./BuyerPortalClient";

import { getOrCreateBuyerContext } from "@/lib/buyer-context";

export default async function BuyerPortalPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const { buyerProfile, organization } = await getOrCreateBuyerContext(
    session.user.id,
    session.user.organizationId
  );

  if (!buyerProfile || !buyerProfile.companyName) {
    redirect("/buyer/onboarding");
  }

  const email = session.user.email?.toLowerCase();
  const accessList = await prisma.orderBuyerAccess.findMany({
    where: {
      OR: [
        { buyerUserId: session.user.id },
        ...(email ? [{ buyerEmail: email }] : []),
      ],
    },
    include: {
      organization: true,
      order: {
        include: {
          stages: { orderBy: { sequence: "asc" } },
          lineItems: {
            where: { deletedAt: null },
            include: {
              stageProgress: {
                include: { orderStage: true },
                orderBy: { loggedAt: "asc" },
              },
            },
          },
        },
      },
    },
    orderBy: { grantedAt: "desc" },
  });

  const validAccessList = accessList.filter((a) => a.order && !a.order.deletedAt);
  const pendingOrders = validAccessList.filter((a) => a.status === "PENDING");
  const acceptedOrders = validAccessList.filter((a) => a.status === "ACCEPTED" || !a.status);

  const groupedByOrg: { [orgId: string]: { org: any; items: typeof acceptedOrders } } = {};
  for (const item of acceptedOrders) {
    const orgId = item.organization.id;
    if (!groupedByOrg[orgId]) {
      groupedByOrg[orgId] = { org: item.organization, items: [] };
    }
    groupedByOrg[orgId].items.push(item);
  }

  const totalOrders = acceptedOrders.length;
  const totalSuppliers = Object.keys(groupedByOrg).length;

  const serializedProfile = {
    id: buyerProfile.id,
    userId: buyerProfile.userId,
    email: buyerProfile.email,
    companyName: buyerProfile.companyName || "",
    firstName: buyerProfile.firstName || "",
    lastName: buyerProfile.lastName || "",
    phone: buyerProfile.phone || "",
    country: buyerProfile.country || "",
    location: buyerProfile.location || "",
    businessType: buyerProfile.businessType || "",
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <BuyerPortalClient
        groupedByOrg={groupedByOrg}
        buyerProfile={serializedProfile}
        totalOrders={totalOrders}
        totalSuppliers={totalSuppliers}
        pendingOrders={pendingOrders}
        hasFactoryOrg={!!session.user.organizationId}
        userRole={session.user.role}
        orgName={organization?.name}
      />
    </div>
  );
}
