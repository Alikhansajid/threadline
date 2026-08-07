import { auth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { UserButton, SignOutButton } from "@clerk/nextjs";
import { Building2, Package, MapPin, AlertCircle, ShoppingBag, Clock, LogOut } from "lucide-react";
import BuyerPortalClient from "./BuyerPortalClient";

export default async function BuyerPortalPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  // Verify buyer profile exists
  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { clerkUserId: userId },
  });

  if (!buyerProfile) {
    redirect("/onboarding");
  }

  // Fetch all orders this buyer has access to across all factories
  const accessList = await prisma.orderBuyerAccess.findMany({
    where: { buyerClerkUserId: userId },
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

  // Filter out soft-deleted orders
  const validAccessList = accessList.filter((a) => a.order && !a.order.deletedAt);

  // Group by Organization ID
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

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-blue-600 text-white font-bold">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">Threadline</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-600 font-semibold border border-blue-200">
              Buyer Portal
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-900">
                {buyerProfile.firstName} {buyerProfile.lastName}
              </p>
              <p className="text-xs text-slate-500">{buyerProfile.companyName}</p>
            </div>
            <UserButton />
            <SignOutButton redirectUrl="/sign-in">
              <button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors">
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </SignOutButton>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Your Orders</h1>
          <p className="text-slate-500 mt-1">
            Tracking {totalOrders} active order{totalOrders !== 1 ? "s" : ""} across {totalSuppliers}{" "}
            supplier{totalSuppliers !== 1 ? "s" : ""}
          </p>
        </div>

        {validAccessList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
              <Package className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">No orders shared yet</h3>
            <p className="text-sm text-slate-500 mt-2">
              Your suppliers will share order tracking with you directly. You will receive an email
              notification as soon as access is granted.
            </p>
          </div>
        ) : (
          <BuyerPortalClient groupedByOrg={groupedByOrg} />
        )}
      </main>
    </div>
  );
}
