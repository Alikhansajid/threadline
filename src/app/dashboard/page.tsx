import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  Package,
  TrendingUp,
  AlertTriangle,
  Clock,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { LogProgressButton } from "@/components/LogProgressButton";
import { getStageDistribution } from "@/app/actions/progress";

export default async function DashboardPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");

  if (!orgId) {
    const existingMembership = await prisma.orgMembership.findFirst({
      where: { clerkUserId: userId },
    });
    if (existingMembership) {
      redirect("/onboarding");
    } else {
      redirect("/onboarding");
    }
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    include: {
      orders: {
        include: {
          lineItems: {
            include: { stageProgress: true },
          },
        },
      },
      fabricItems: true,
    },
  });

  if (!organization) redirect("/onboarding");

  const isOrderShipped = (order: any) => {
    if (!order.lineItems || order.lineItems.length === 0) return false;
    for (const item of order.lineItems) {
      let shippedQty = 0;
      for (const log of item.stageProgress) {
        if (log.stage === "SHIPPED") shippedQty += log.quantity;
      }
      if (shippedQty < item.totalQty) return false;
    }
    return true;
  };

  const activeOrders = organization.orders.filter((o) => !isOrderShipped(o));
  const activeOrdersCount = activeOrders.length;
  const totalOrders = organization.orders.length;

  const overdueOrders = activeOrders.filter(
    (o) => new Date(o.deadline) < new Date()
  );
  const overdueOrdersCount = overdueOrders.length;

  const onTimeRate = totalOrders > 0
    ? `${Math.round(((totalOrders - overdueOrdersCount) / totalOrders) * 100)}%`
    : "100%";

  const lowStockAlerts = organization.fabricItems.filter(
    (f) => f.quantityMeters < 50
  ).length;

  const stageCounts = await getStageDistribution(organization.id);

  const maxStageCount = Math.max(...Object.values(stageCounts), 1);
  const totalActiveUnits = Object.values(stageCounts).reduce((sum, val) => sum + val, 0);

  let totalLineItemQty = 0;
  for (const order of activeOrders) {
    for (const item of order.lineItems) {
      totalLineItemQty += item.totalQty;
    }
  }
  const preProductionUnits = Math.max(0, totalLineItemQty - totalActiveUnits);

  const urgentDeadlines = [...activeOrders]
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
            Operational Overview
          </h2>
          <p className="text-slate-600 mt-1">
            Real-time status for {organization.name} production cycle
          </p>
        </div>
        <div className="flex items-center gap-4">
          <LogProgressButton />
          <Link
            href="/dashboard/orders/new"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 active:scale-95 transition-all shadow-sm"
          >
            <Sparkles className="h-4 w-4" />
            <span>New Order</span>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Active Orders */}
        <div className="glass-panel p-card-padding">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Package className="h-5 w-5" />
            </div>
            <span className="bg-emerald-50 text-emerald-600 text-xs px-2.5 py-1 rounded-full font-semibold border border-emerald-100">
              Active
            </span>
          </div>
          <h3 className="text-sm font-medium text-slate-500 mb-1">Active Orders</h3>
          <p className="text-3xl font-bold text-slate-900">{activeOrdersCount}</p>
        </div>

        {/* On-Time Delivery */}
        <div className="glass-panel p-card-padding">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Clock className="h-5 w-5" />
            </div>
            <span className="bg-emerald-50 text-emerald-600 text-xs px-2.5 py-1 rounded-full font-semibold border border-emerald-100">
              {onTimeRate}
            </span>
          </div>
          <h3 className="text-sm font-medium text-slate-500 mb-1">On-Time Rate</h3>
          <p className="text-3xl font-bold text-slate-900">{onTimeRate}</p>
        </div>

        {/* Orders At Risk */}
        <div className="glass-panel p-card-padding">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-red-50 text-red-500 rounded-lg">
              <AlertTriangle className="h-5 w-5" />
            </div>
            {overdueOrdersCount > 0 ? (
              <span className="bg-red-50 text-red-600 text-xs px-2.5 py-1 rounded-full font-semibold border border-red-100">
                Urgent
              </span>
            ) : (
              <span className="bg-emerald-50 text-emerald-600 text-xs px-2.5 py-1 rounded-full font-semibold border border-emerald-100">
                Good
              </span>
            )}
          </div>
          <h3 className="text-sm font-medium text-slate-500 mb-1">Orders At Risk</h3>
          <p className="text-3xl font-bold text-slate-900">{overdueOrdersCount}</p>
        </div>

        {/* Fabric Alerts */}
        <div className="glass-panel p-card-padding">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-amber-50 text-amber-500 rounded-lg">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <span className="bg-amber-50 text-amber-600 text-xs px-2.5 py-1 rounded-full font-semibold border border-amber-100">
              {lowStockAlerts} Alerts
            </span>
          </div>
          <h3 className="text-sm font-medium text-slate-500 mb-1">Fabric Alerts</h3>
          <p className="text-3xl font-bold text-slate-900">{lowStockAlerts}</p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Large Panel: Production Stages Chart */}
        <div className="xl:col-span-2 glass-panel p-card-padding">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Orders by Production Stage</h3>
              <p className="text-sm text-slate-500 mt-1">Live breakdown across factory departments</p>
            </div>
            <Link
              href="/dashboard/orders"
              className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-semibold"
            >
              <span>View Orders</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-6">
            {/* Confirm & Sourcing */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-slate-700">Confirmed & Sourcing</span>
                <span className="text-xs font-semibold text-slate-700">
                  {preProductionUnits} units
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-blue-300 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, (preProductionUnits / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Cutting */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-slate-700">Cutting</span>
                <span className="text-xs font-semibold text-slate-700">
                  {stageCounts.CUTTING} units
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-blue-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, (stageCounts.CUTTING / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Stitching */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-slate-700">Stitching & Dyeing</span>
                <span className="text-xs font-semibold text-slate-700">
                  {stageCounts.STITCHING + stageCounts.DYEING_PRINTING} units
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-blue-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, ((stageCounts.STITCHING + stageCounts.DYEING_PRINTING) / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Finishing & QC */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-slate-700">Finishing, QC & Packed</span>
                <span className="text-xs font-semibold text-slate-700">
                  {stageCounts.FINISHING + stageCounts.QC + stageCounts.PACKED} units
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-blue-600 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, ((stageCounts.FINISHING + stageCounts.QC + stageCounts.PACKED) / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Shipped */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-slate-700">Shipped</span>
                <span className="text-xs font-semibold text-slate-700">
                  {stageCounts.SHIPPED} units
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, (stageCounts.SHIPPED / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Smaller Panel: Urgent Deadlines */}
        <div className="glass-panel p-card-padding flex flex-col">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-slate-900">Urgent Deadlines</h3>
            <p className="text-sm text-slate-500 mt-1">Critical milestones in next 72 hours</p>
          </div>

          <div className="space-y-4 flex-grow overflow-y-auto max-h-[360px] pr-1">
            {urgentDeadlines.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-slate-500">No active deadlines.</p>
              </div>
            ) : (
              urgentDeadlines.map((order) => {
                const isOverdue = new Date(order.deadline) < new Date();
                const diffTime = Math.abs(new Date(order.deadline).getTime() - new Date().getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                return (
                  <Link
                    key={order.id}
                    href={`/dashboard/orders/${order.id}`}
                    className="block bg-white border border-slate-200 p-4 rounded-xl border-l-4 border-l-blue-500 hover:bg-slate-50 transition-colors shadow-sm"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-semibold text-sm text-slate-900 truncate max-w-[120px]">
                        {order.buyerName}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${isOverdue
                        ? "bg-red-50 text-red-600 border-red-100"
                        : diffDays <= 2
                          ? "bg-amber-50 text-amber-600 border-amber-100"
                          : "bg-emerald-50 text-emerald-600 border-emerald-100"
                        }`}>
                        {isOverdue ? "Overdue" : diffDays <= 2 ? "At Risk" : "On Track"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Style: {order.lineItems?.[0]?.styleName?.split(" ")[0] || "N/A"}</span>
                      <span className={isOverdue ? "text-red-600 font-bold" : "text-slate-600 font-semibold"}>
                        {isOverdue ? `-${diffDays} Days` : `${diffDays} Days Left`}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}