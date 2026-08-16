import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveOrdersWithLineItems } from "@/app/actions/progress";
import ProgressClient from "./ProgressClient";

export default async function GarmentProgressPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/onboarding");

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });
  if (!organization) redirect("/onboarding");

  const { orders } = await getActiveOrdersWithLineItems();

  const isOrderComplete = (order: any) => {
    if (!order.lineItems || order.lineItems.length === 0) return false;
    const finalStage = order.stages?.find((s: any) => s.isFinal);
    if (!finalStage) return false;

    for (const item of order.lineItems) {
      let finalQty = 0;
      for (const log of item.stageProgress) {
        if (log.orderStageId === finalStage.id) finalQty += log.quantity;
      }
      if (finalQty < item.totalQty) return false;
    }
    return true;
  };

  const activeOrders = orders.filter((o) => !isOrderComplete(o));

  const userIdsToFetch = new Set<string>();
  activeOrders.forEach(order => {
    order.lineItems.forEach((item: any) => {
      item.stageProgress.forEach((log: any) => {
        if (log.loggedByUserId) userIdsToFetch.add(log.loggedByUserId);
      });
    });
  });

  const users = await prisma.user.findMany({
    where: { id: { in: Array.from(userIdsToFetch) } },
  });

  const userMap: Record<string, string> = {};
  users.forEach((u) => {
    userMap[u.id] = `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email;
  });

  const currentUserFullname = `${session.user.firstName || ""} ${session.user.lastName || ""}`.trim() || session.user.email || "User";

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto w-full h-[calc(100vh-8rem)] flex flex-col">
      <div>
        <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Garment Progress</h2>
        <p className="text-slate-600 mt-1">
          Track production stages and report yield output in real-time.
        </p>
      </div>

      <ProgressClient 
        initialOrders={activeOrders} 
        userMap={userMap} 
        currentUserFullname={currentUserFullname} 
      />
    </div>
  );
}
