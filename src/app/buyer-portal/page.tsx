import { auth, signOut } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ShoppingBag, LogOut, Package } from "lucide-react";
import BuyerPortalClient from "./BuyerPortalClient";

export default async function BuyerPortalPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { userId: session.user.id },
  });

  if (!buyerProfile || !buyerProfile.companyName) {
    redirect("/buyer/onboarding");
  }

  const accessList = await prisma.orderBuyerAccess.findMany({
    where: { buyerUserId: session.user.id },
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

  const groupedByOrg: { [orgId: string]: { org: any; items: typeof validAccessList } } = {};
  for (const item of validAccessList) {
    const orgId = item.organization.id;
    if (!groupedByOrg[orgId]) {
      groupedByOrg[orgId] = { org: item.organization, items: [] };
    }
    groupedByOrg[orgId].items.push(item);
  }

  const totalOrders = validAccessList.length;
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
      />
    </div>
  );
}
