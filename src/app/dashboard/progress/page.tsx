import { auth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveOrdersWithLineItems } from "@/app/actions/progress";
import ProgressClient from "./ProgressClient";

export default async function GarmentProgressPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/onboarding");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!organization) redirect("/onboarding");

  // Fetch active orders with their line items and per-order stages
  const { orders } = await getActiveOrdersWithLineItems();

  // Filter to active only (not completely through final stage)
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

  // Collect unique user IDs from logs
  const userIdsToFetch = new Set<string>();
  activeOrders.forEach(order => {
    order.lineItems.forEach((item: any) => {
      item.stageProgress.forEach((log: any) => {
        if (log.loggedByUserId) userIdsToFetch.add(log.loggedByUserId);
      });
    });
  });

  const clerk = await clerkClient();
  const userMap: Record<string, string> = {};

  // Fetch current user details
  let currentUserFullname = "Unknown User";
  try {
    const u = await clerk.users.getUser(userId);
    currentUserFullname = `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.emailAddresses[0]?.emailAddress || "Unknown";
    userMap[userId] = currentUserFullname;
  } catch (e) {}

  await Promise.all(
    Array.from(userIdsToFetch).map(async (uid) => {
      if (uid === userId) return;
      try {
        const u = await clerk.users.getUser(uid);
        const name = `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.emailAddresses[0]?.emailAddress || "Unknown";
        userMap[uid] = name;
      } catch (e) {
        userMap[uid] = "Unknown User";
      }
    })
  );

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
