import { archivePage } from "@/lib/archive";
import type { ListParams } from "@/lib/paging";
import { FindOrder } from "@/components/DailyQueue";
import { managesOffice, titleNames } from "@/lib/team-access";
import { orderScope } from "@/lib/order-scope";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus } from "lucide-react";
import DashboardCharts from "./DashboardCharts";
import { allowedStage } from "@/lib/operations";
import { LogProgressButton } from "@/components/LogProgressButton";
import { getStageDistribution } from "@/app/actions/progress";
import { activeDashboard } from "@/lib/dashboard-access";
import WorkOverview from "./WorkOverview";
import { dayDistance, deadlineWeeks, dispatchWeeks, fulfillment, onTimeRate as measureRate, workload } from "@/lib/dashboard-metrics";
import { shipmentsReady } from "@/lib/shipments";
import { CompletedOrdersSection } from "@/components/CompletedOrdersSection";

export default async function DashboardPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const context = await activeDashboard();
  const {role}=context;

  const organization = context.organization;

  const now = new Date();
  const [shipping,orders] = await Promise.all([shipmentsReady(),prisma.order.findMany({
    where: orderScope(context),
    select: {
      id: true, createdAt: true, deadline: true, orderStatus: true, merchandiserUserId: true,
      buyerName: true, poNumber: true, incoterms: true, portOfLoading: true, paymentTerms: true,
      lineItems: { where: { deletedAt: null }, select: {
        styleName: true, totalQty: true,
      } },
    },
  })]);
  const orderIds = orders.map(o=>o.id);
  const [visibilityRules, records] = await Promise.all([
    role==="OWNER"||!orders.length ? [] : prisma.orderVisibilityRule.findMany({
      where:{organizationId:organization.id,orderId:{in:orderIds},role},
      select:{orderId:true,showDeadline:true,showBuyerName:true,visibleStageIds:true}
    }),
    shipping && orders.length ? prisma.dispatch.findMany({
    where: { organizationId: organization.id, orderId: { in: orderIds } },
    select: { orderId: true, shippedOn: true, pieces: true },
  }) : []]);
  const shipments = new Map<string, typeof records>();
  for (const d of records) {
    const rows = shipments.get(d.orderId) ?? [];
    rows.push(d);
    shipments.set(d.orderId, rows);
  }
  const ordersWithInfo = orders.map(o => ({
    ...o, fulfillment: fulfillment(o, shipments.get(o.id) ?? []),
  }));

  const activeOrders = ordersWithInfo.filter((o) => !o.fulfillment.isCompleted);
  const completedOrders = ordersWithInfo
    .filter((o) => o.fulfillment.completedOn !== null)
    .sort((a, b) => (b.fulfillment.completedOn?.getTime() || 0) - (a.fulfillment.completedOn?.getTime() || 0) || a.id.localeCompare(b.id));

  const historical = orders.length - activeOrders.length - completedOrders.length;
  const rulesMap = new Map(visibilityRules.map(r => [r.orderId, r]));
  const deadlines = activeOrders.filter(o => rulesMap.get(o.id)?.showDeadline !== false)
    .sort((a,b)=>a.deadline.getTime()-b.deadline.getTime()).map(o=>({
      id:o.id, buyer:rulesMap.get(o.id)?.showBuyerName === false ? "Confidential" : o.buyerName,
      reference:o.poNumber || o.lineItems[0]?.styleName || "Order",
      days:dayDistance(now,o.deadline), remaining:Math.max(0,o.fulfillment.totalQty-o.fulfillment.shippedQty),
      date:o.deadline.toISOString().slice(0,10),
    }));
  const serializedCompletedOrders = completedOrders.map((order) => {
    const rule = rulesMap.get(order.id);
    const showBuyer = role === "OWNER" || (rule ? rule.showBuyerName : true);
    const displayBuyer = showBuyer ? order.buyerName : "Confidential";
    const f = order.fulfillment;
    const styles = order.lineItems.map((li) => li.styleName).filter(Boolean).join(", ");

    return {
      id: order.id,
      poNumber: order.poNumber || null,
      buyerName: displayBuyer,
      displayBuyer,
      incoterms: order.incoterms || null,
      portOfLoading: order.portOfLoading || null,
      paymentTerms: order.paymentTerms || null,
      deadline: rule?.showDeadline===false?"":order.deadline.toISOString(),
      createdAt: order.createdAt.toISOString(),
      styles: styles || "Garments",
      totalQty: f.totalQty,
      startedOn: f.startedOn.toISOString(),
      completedOn: f.completedOn ? f.completedOn.toISOString() : null,
      leadTimeDays: f.leadTimeDays || 0,
      isOnTime: rule?.showDeadline===false?null:f.isOnTime,
      daysDiff: rule?.showDeadline===false?0:f.daysDiff,
      completedBy: f.completedBy || null,
    };
  });

  async function renderReports(){
    const activeDetails=activeOrders.length?await prisma.order.findMany({
      where:{AND:[orderScope(context),{id:{in:activeOrders.map(o=>o.id)}}]},
      select:{id:true,
        stages:{where:{organizationId:organization.id},orderBy:{sequence:"asc"},select:{id:true,name:true,sequence:true,color:true}},
        lineItems:{where:{deletedAt:null,organizationId:organization.id},select:{totalQty:true,
          stageProgress:{where:{organizationId:organization.id},select:{orderStageId:true,quantity:true}}}}}
    }):[];
    const visible = activeDetails.filter(o=>o.stages.length && o.stages.every(s=>allowedStage(rulesMap.get(o.id)?.visibleStageIds,s.id)));
    const { stageDistribution, preProductionUnits, totalLineItemQty } = await getStageDistribution(visible);
    const stages = [{name:"Not started",count:preProductionUnits}, ...stageDistribution
      .sort((a,b)=>a.stage.sequence-b.stage.sequence)
      .map(row=>({name:row.stage.name,count:row.unitsCurrentlyAt}))];
    return (
      <DashboardCharts upcoming={deadlineWeeks(deadlines, now)} weeks={dispatchWeeks(records, now)} shipping={shipping}
        deadlines={deadlines} active={activeOrders.length} completed={completedOrders.length}
        onTime={measureRate(completedOrders.filter(o=>rulesMap.get(o.id)?.showDeadline !== false))}
        stages={stages} units={totalLineItemQty} excluded={activeOrders.length-visible.length} />
    );
  }

  return (
    <div className="tl-overview space-y-7 max-w-7xl mx-auto w-full font-sans">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap justify-between items-start lg:items-center gap-4 border-b border-[#D4E4C1] pb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900 tracking-tight">
            {managesOffice(context) ? "Office overview" : context.ledTeamIds.length ? "Team overview" : "My work"}
          </h1>
          <p className="text-sm text-zinc-600 mt-1 break-words">
            {organization.name}{context.title ? " / " + titleNames[context.title] : ""}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
          <FindOrder />
          <a href="#reports" className="text-sm font-semibold text-emerald-800">Reports</a>
          {!context.isMarketingDepartment && <LogProgressButton />}
          <Link
            href="/dashboard/orders/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
          >
            <Plus className="h-3.5 w-3.5 text-white" />
            <span>New Order</span>
          </Link>
        </div>
      </div>

      <WorkOverview ctx={context} groups={workload(activeOrders, now)} now={now} shipping={shipping} due={deadlines} />
      <h2 id="reports" className="text-2xl font-semibold tracking-tight">Order performance</h2>
      <Suspense fallback={<p className="min-h-40 rounded-2xl bg-white p-5" role="status">Loading order performance...</p>}>
        {renderReports()}
      </Suspense>
      {!context.ownershipEnabled && <p>Standalone commercial records require the ownership migration.</p>}
      {!shipping && <p>Dispatch data is unavailable. Outstanding quantities assume no recorded shipments.</p>}
      {historical > 0 && <p>{historical} completed orders without a matching dispatch total are excluded from dispatch metrics.</p>}

      <CompletedOrdersSection {...archivePage(serializedCompletedOrders,now.toISOString().slice(0,10),await searchParams)} />
    </div>
  );
}
