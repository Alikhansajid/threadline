import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  Package,
  Clock,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Check,
  Calendar,
} from "lucide-react";
import { LogProgressButton } from "@/components/LogProgressButton";
import { getStageDistribution } from "@/app/actions/progress";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { relativeTime } from "@/lib/relativeTime";
import { CompletedOrdersSection } from "@/components/CompletedOrdersSection";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  if (!session.user.organizationId) {
    redirect("/onboarding");
  }

  const { organization: orgContext, role } = await getOrgContextWithRole();

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
    include: {
      orders: {
        where: { deletedAt: null },
        include: {
          stages: {
            orderBy: { sequence: "asc" },
          },
          lineItems: {
            where: { deletedAt: null },
            include: {
              stageProgress: {
                include: { loggedBy: true },
                orderBy: { loggedAt: "desc" },
              },
            },
          },
        },
      },
      fabricItems: {
        where: { deletedAt: null },
      },
      yarnInventory: true,
    },
  });

  if (!organization) redirect("/onboarding");

  // Calculate comprehensive fulfillment telemetry per order
  const getOrderFulfillmentInfo = (order: any) => {
    if (!order.lineItems || order.lineItems.length === 0) {
      return {
        isCompleted: false,
        startedOn: new Date(order.createdAt),
        completedOn: null,
        leadTimeDays: null,
        isOnTime: true,
        daysDiff: 0,
        totalQty: 0,
        shippedQty: 0,
        completedBy: null,
      };
    }

    const shippedStageIds = new Set(
      order.stages
        .filter((s: any) => s.isFinal || s.name?.toUpperCase() === "SHIPPED")
        .map((s: any) => s.id)
    );

    let allCompleted = true;
    let latestLogDate: Date | null = null;
    let completedByUser: string | null = null;
    let totalQty = 0;
    let shippedQty = 0;

    for (const item of order.lineItems) {
      totalQty += item.totalQty;
      let itemShipped = 0;
      for (const log of item.stageProgress || []) {
        if (shippedStageIds.has(log.orderStageId)) {
          itemShipped += log.quantity;
          const logDate = new Date(log.loggedAt || log.createdAt);
          if (!latestLogDate || logDate > latestLogDate) {
            latestLogDate = logDate;
            if (log.loggedBy) {
              completedByUser = `${log.loggedBy.firstName || ""} ${log.loggedBy.lastName || ""}`.trim() || log.loggedBy.email;
            }
          }
        }
      }
      shippedQty += itemShipped;
      if (itemShipped < item.totalQty) {
        allCompleted = false;
      }
    }

    const isCompleted = allCompleted && totalQty > 0;
    const startedOn = new Date(order.createdAt);
    const completedOn = isCompleted ? (latestLogDate || new Date(order.updatedAt)) : null;

    let leadTimeDays: number | null = null;
    let isOnTime = true;
    let daysDiff = 0;

    if (isCompleted && completedOn) {
      const diffMs = completedOn.getTime() - startedOn.getTime();
      leadTimeDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

      const deadlineTime = new Date(order.deadline).getTime();
      const completionTime = completedOn.getTime();
      const deadlineDiffDays = Math.round((completionTime - deadlineTime) / (1000 * 60 * 60 * 24));

      if (deadlineDiffDays > 0) {
        isOnTime = false;
        daysDiff = deadlineDiffDays;
      } else {
        isOnTime = true;
        daysDiff = Math.abs(deadlineDiffDays);
      }
    }

    return {
      isCompleted,
      startedOn,
      completedOn,
      leadTimeDays,
      isOnTime,
      daysDiff,
      totalQty,
      shippedQty,
      completedBy: completedByUser,
    };
  };

  const ordersWithInfo = organization.orders.map((o) => ({
    ...o,
    fulfillment: getOrderFulfillmentInfo(o),
  }));

  const activeOrders = ordersWithInfo.filter((o) => !o.fulfillment.isCompleted);
  const completedOrders = ordersWithInfo
    .filter((o) => o.fulfillment.isCompleted)
    .sort((a, b) => (b.fulfillment.completedOn?.getTime() || 0) - (a.fulfillment.completedOn?.getTime() || 0));

  const activeOrdersCount = activeOrders.length;
  const completedOrdersCount = completedOrders.length;
  const totalOrders = organization.orders.length;

  const overdueOrders = activeOrders.filter(
    (o) => new Date(o.deadline) < new Date()
  );
  const overdueOrdersCount = overdueOrders.length;

  const onTimeRate = totalOrders > 0
    ? `${Math.round(((totalOrders - overdueOrdersCount) / totalOrders) * 100)}%`
    : "100%";

  const lowFabricAlerts = organization.fabricItems.filter(
    (f) => f.quantityMeters < 50
  ).length;

  const lowYarnAlerts = ((organization as any).yarnInventory || []).filter(
    (y: any) => y.quantityKg <= y.reorderLevelKg
  ).length;

  const lowStockAlerts = lowFabricAlerts + lowYarnAlerts;

  const [stageDistData, visibilityRules] = await Promise.all([
    getStageDistribution(organization.id, organization.orders),
    role !== "OWNER"
      ? prisma.orderVisibilityRule.findMany({
          where: {
            organizationId: organization.id,
            role,
          },
        })
      : Promise.resolve([]),
  ]);

  const { stageDistribution, preProductionUnits, totalLineItemQty } = stageDistData;
  const rulesMap = new Map(visibilityRules.map((r: any) => [r.orderId, r]));

  const urgentDeadlines = [...activeOrders]
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
    .slice(0, 5);

  const serializedCompletedOrders = completedOrders.map((order) => {
    const rule = rulesMap.get(order.id);
    const showBuyer = role === "OWNER" || (rule ? rule.showBuyerName : true);
    const displayBuyer = showBuyer ? order.buyerName : "Confidential";
    const f = order.fulfillment;
    const styles = order.lineItems.map((li: any) => li.styleName).filter(Boolean).join(", ");

    return {
      id: order.id,
      poNumber: order.poNumber || null,
      buyerName: order.buyerName,
      displayBuyer,
      incoterms: order.incoterms || null,
      portOfLoading: order.portOfLoading || null,
      paymentTerms: order.paymentTerms || null,
      deadline: order.deadline.toISOString(),
      createdAt: order.createdAt.toISOString(),
      styles: styles || "Garments",
      totalQty: f.totalQty,
      startedOn: f.startedOn.toISOString(),
      completedOn: f.completedOn ? f.completedOn.toISOString() : null,
      leadTimeDays: f.leadTimeDays || 0,
      isOnTime: f.isOnTime,
      daysDiff: f.daysDiff,
      completedBy: f.completedBy || null,
    };
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full font-sans">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#D4E4C1] pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-600">
              OPERATIONAL TELEMETRY
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900 tracking-tight">
            Production Dashboard
          </h1>
          <p className="text-xs text-zinc-500 font-mono mt-0.5">
            {organization.name} // Cycle audit active
          </p>
        </div>
        <div className="flex items-center gap-3">
          <LogProgressButton />
          <Link
            href="/dashboard/orders/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
          >
            <Sparkles className="h-3.5 w-3.5 text-white" />
            <span>New Order</span>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Active Orders */}
        <div className="bg-white border border-[#D4E4C1] rounded-xl p-5 shadow-xs">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100">
              <Package className="h-4 w-4" />
            </div>
            <span className="bg-emerald-50 text-emerald-700 text-xs px-2 py-0.5 rounded font-mono font-bold border border-emerald-200">
              ACTIVE
            </span>
          </div>
          <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-1">Active Orders</h3>
          <p className="text-2xl md:text-3xl font-bold font-mono text-zinc-900">{activeOrdersCount}</p>
        </div>

        {/* Completed Orders */}
        <div className="bg-white border border-[#D4E4C1] rounded-xl p-5 shadow-xs">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <span className="bg-emerald-50 text-emerald-700 text-xs px-2 py-0.5 rounded font-mono font-bold border border-emerald-200">
              SHIPPED
            </span>
          </div>
          <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-1">Completed</h3>
          <p className="text-2xl md:text-3xl font-bold font-mono text-zinc-900">{completedOrdersCount}</p>
        </div>

        {/* On-Time Delivery */}
        <div className="bg-white border border-[#D4E4C1] rounded-xl p-5 shadow-xs">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100">
              <Clock className="h-4 w-4" />
            </div>
            <span className="bg-emerald-50 text-emerald-700 text-xs px-2 py-0.5 rounded font-mono font-bold border border-emerald-200">
              {onTimeRate}
            </span>
          </div>
          <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-1">On-Time Rate</h3>
          <p className="text-2xl md:text-3xl font-bold font-mono text-zinc-900">{onTimeRate}</p>
        </div>

        {/* Orders At Risk */}
        <div className="bg-white border border-[#D4E4C1] rounded-xl p-5 shadow-xs">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-red-50 text-red-500 rounded-lg border border-red-100">
              <AlertTriangle className="h-4 w-4" />
            </div>
            {overdueOrdersCount > 0 ? (
              <span className="bg-red-50 text-red-600 text-xs px-2 py-0.5 rounded font-mono font-bold border border-red-200">
                URGENT
              </span>
            ) : (
              <span className="bg-emerald-50 text-emerald-700 text-xs px-2 py-0.5 rounded font-mono font-bold border border-emerald-200">
                NOMINAL
              </span>
            )}
          </div>
          <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-1">Orders At Risk</h3>
          <p className="text-2xl md:text-3xl font-bold font-mono text-zinc-900">{overdueOrdersCount}</p>
        </div>

        {/* Fabric Alerts */}
        <div className="bg-white border border-[#D4E4C1] rounded-xl p-5 shadow-xs">
          <div className="flex justify-between items-start mb-3">
            <div className="p-2 bg-amber-50 text-amber-500 rounded-lg border border-amber-100">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <span className="bg-amber-50 text-amber-700 text-xs px-2 py-0.5 rounded font-mono font-bold border border-amber-200">
              {lowStockAlerts} ALERTS
            </span>
          </div>
          <h3 className="text-xs font-mono text-zinc-500 uppercase tracking-wider mb-1">Stock Alerts</h3>
          <p className="text-2xl md:text-3xl font-bold font-mono text-zinc-900">{lowStockAlerts}</p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Large Panel: Production Stages Chart */}
        <div className="xl:col-span-2 bg-white border border-[#D4E4C1] rounded-xl p-6 shadow-xs">
          <div className="flex justify-between items-center mb-6 border-b border-[#E2F0CC] pb-4">
            <div>
              <h3 className="text-base font-bold text-zinc-900">Orders by Production Stage</h3>
              <p className="text-xs text-zinc-500 font-mono mt-0.5">Live distribution across factory floor</p>
            </div>
            <Link
              href="/dashboard/orders"
              className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-mono font-bold"
            >
              <span>VIEW ORDERS</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-5">
            {/* Pre-Production */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-end">
                <span className="text-xs font-medium text-zinc-800">Pre-Production / Sourcing</span>
                <span className="text-xs font-mono font-semibold text-zinc-800">
                  {preProductionUnits.toLocaleString()} units
                </span>
              </div>
              <div className="w-full bg-[#F8FBF4] rounded-full h-3.5 overflow-hidden border border-[#D4E4C1]">
                <div
                  className="bg-zinc-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, (preProductionUnits / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                />
              </div>
            </div>

            {/* Dynamic Stages */}
            {stageDistribution.map(({ stage, unitsCurrentlyAt }) => (
              <div key={stage.id} className="space-y-1.5">
                <div className="flex justify-between items-end">
                  <span className="text-xs font-medium text-zinc-800">{stage.name}</span>
                  <span className="text-xs font-mono font-semibold text-zinc-800">
                    {unitsCurrentlyAt.toLocaleString()} units
                  </span>
                </div>
                <div className="w-full bg-[#F8FBF4] rounded-full h-3.5 overflow-hidden border border-[#D4E4C1]">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      backgroundColor: stage.color || "#10B981",
                      width: `${Math.min(100, Math.max(0, (unitsCurrentlyAt / Math.max(totalLineItemQty, 1)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Smaller Panel: Urgent Deadlines */}
        <div className="bg-white border border-[#D4E4C1] rounded-xl p-6 shadow-xs flex flex-col">
          <div className="mb-5 border-b border-[#E2F0CC] pb-3">
            <h3 className="text-base font-bold text-zinc-900">Urgent Deadlines</h3>
            <p className="text-xs text-zinc-500 font-mono mt-0.5">Critical dispatch milestones</p>
          </div>

          <div className="space-y-3 flex-grow overflow-y-auto max-h-[360px] pr-1">
            {urgentDeadlines.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs font-mono text-zinc-400">NO ACTIVE DEADLINES LOGGED.</p>
              </div>
            ) : (
              urgentDeadlines.map((order) => {
                const isOverdue = new Date(order.deadline) < new Date();
                const diffTime = Math.abs(new Date(order.deadline).getTime() - new Date().getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                const rule = rulesMap.get(order.id);
                const showBuyer = role === "OWNER" || (rule ? rule.showBuyerName : true);
                const displayBuyer = showBuyer ? order.buyerName : "Confidential";

                return (
                  <Link
                    key={order.id}
                    href={`/dashboard/orders/${order.id}`}
                    className="block bg-[#F8FBF4] border border-[#D4E4C1] p-3.5 rounded-lg border-l-4 border-l-emerald-500 hover:bg-[#F8FBF4] transition-colors shadow-xs"
                  >
                    <div className="flex justify-between items-center gap-2 mb-2">
                      <span className="font-semibold text-xs text-zinc-900 truncate">
                        {displayBuyer}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded font-mono font-medium border shrink-0 ${
                        isOverdue
                          ? "bg-red-50 text-red-600 border-red-200"
                          : diffDays <= 2
                          ? "bg-amber-50 text-amber-600 border-amber-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}>
                        {isOverdue ? "Overdue" : diffDays <= 2 ? "At Risk" : "Nominal"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono text-zinc-500 gap-2">
                      <span className="truncate">{order.lineItems?.[0]?.styleName?.split(" ")[0] || "Style N/A"}</span>
                      <span className={`shrink-0 ${isOverdue ? "text-red-600 font-bold" : "text-zinc-800 font-semibold"}`}>
                        {isOverdue ? `-${diffDays} days` : `${diffDays} days left`}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ─── COMPLETED & DISPATCHED ORDERS SECTION (SEARCHABLE & FILTERABLE WITH DEBOUNCING) ─── */}
      <CompletedOrdersSection orders={serializedCompletedOrders} />
    </div>
  );
}