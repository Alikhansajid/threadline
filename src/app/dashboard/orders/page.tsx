import { orderIndex } from "@/lib/order-index";
import type { ListParams } from "@/lib/paging";
import { fulfillment } from "@/lib/dashboard-metrics";
import { shipmentsReady } from "@/lib/shipments";
import { orderScope } from "@/lib/order-scope";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus } from "lucide-react";

import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { OrdersTableClient } from "@/components/OrdersTableClient";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams?: Promise<ListParams>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/onboarding");

  const resolvedParams = searchParams ? await searchParams : {};
  const currentTab = typeof resolvedParams.tab==="string" ? resolvedParams.tab : "all";

  const context = await getOrgContextWithRole();
  const { organization, role } = context;

  const shipping = await shipmentsReady();
  const index=await orderIndex(context,resolvedParams,shipping);
  const [orders, visibilityRules] = await Promise.all([
    prisma.order.findMany({
      where: {...orderScope(context), id:{in:index.ids}},
      include: {
        lineItems:{where:{deletedAt:null}, select:{styleName:true,totalQty:true}},
      },
      orderBy: [{createdAt:"desc"},{id:"desc"}],
    }),
    role !== "OWNER"
      ? prisma.orderVisibilityRule.findMany({
          where: {
            organizationId: organization.id, orderId:{in:index.ids},
            role,
          },
        })
      : Promise.resolve([]),
  ]);

  const rulesMap = new Map(visibilityRules.map((r) => [r.orderId, r]));

  const records=shipping && orders.length ? await prisma.dispatch.findMany({
    where:{organizationId:organization.id,orderId:{in:orders.map(o=>o.id)}},
    select:{orderId:true,shippedOn:true,pieces:true},
  }):[];
  const byOrder=new Map<string,typeof records>();
  for (const r of records) {
    const group=byOrder.get(r.orderId) ?? [];
    group.push(r);
    byOrder.set(r.orderId,group);
  }
  const ordersWithInfo = orders.map((o) => ({
    ...o,
    fulfillment: fulfillment(o,byOrder.get(o.id)??[]),
  }));

  const serializedPipelineOrders = ordersWithInfo.map((order) => {
    const rule = rulesMap.get(order.id);
    const showBuyer = role === "OWNER" || (rule ? rule.showBuyerName : true);
    const showDeadline = role === "OWNER" || (rule ? rule.showDeadline : true);
    const displayBuyer = showBuyer ? order.buyerName : "Confidential";
    const f = order.fulfillment;
    const styles = order.lineItems.map((li) => li.styleName).filter(Boolean).join(", ");

    return {
      id: order.id,
      poNumber: order.poNumber || null,
      buyerName: displayBuyer,
      displayBuyer,
      deadline: showDeadline ? order.deadline.toISOString() : "",
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      buyerViewCount: order.buyerViewCount || 0,
      showBuyer,
      showDeadline,
      styles: styles || "Garments",
      totalQty: f.totalQty,
      shippedQty: f.shippedQty,
      isCompleted: f.isCompleted,
      startedOn: f.startedOn.toISOString(),
      completedOn: f.completedOn ? f.completedOn.toISOString() : null,
      leadTimeDays: f.leadTimeDays,
      isOnTime: showDeadline ? f.isOnTime : null,
      daysDiff: showDeadline ? f.daysDiff : 0,
      completedBy: f.completedBy,
    };
  });

  const {active:activeCount,late:overdueCount,shipped:shippedCount}=index;

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Orders</h2>
          <p className="text-slate-600 mt-1">
            Find an order or check what is still in production.
          </p>
        </div>
        <Link
          href="/dashboard/orders/new"
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New Order</span>
        </Link>
      </div>

      {/* Orders Table Client (with debounced search, tabs, & Started/Completed info) */}
      <OrdersTableClient
        orders={serializedPipelineOrders}
        initialTab={currentTab} activeCount={index.active} completedCount={index.completed} total={index.total}
      />

      <dl className="grid gap-3 sm:grid-cols-3">
        {([["In production",activeCount,"bg-[#e1ece2]"],["Overdue",overdueCount,"bg-[#ffdfc9]"],["Fully dispatched",shippedCount,"bg-[#dbecee]"]] as const).map(([label,value,tone])=>
          <div key={label} className={tone+" flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4"}>
            <dt className="text-sm font-medium">{label}</dt>
            <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
          </div>)}
      </dl>
    </div>
  );
}
