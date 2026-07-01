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

  // If Clerk session has no active org, check if user already has one in the DB.
  // Redirect to /onboarding which will detect the existing org, set it active, and bounce back.
  if (!orgId) {
    const existingMembership = await prisma.orgMembership.findFirst({
      where: { clerkUserId: userId },
    });
    if (existingMembership) {
      // User has an org but Clerk session doesn't have it active — onboarding page will fix this
      redirect("/onboarding");
    } else {
      // Truly new user — needs onboarding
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

  // Helper to determine if an order is fully shipped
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

  // Scoped explicitly to this organization — required for correct tenant isolation
  const stageCounts = await getStageDistribution(organization.id);

  const maxStageCount = Math.max(...Object.values(stageCounts), 1);
  const totalActiveUnits = Object.values(stageCounts).reduce((sum, val) => sum + val, 0);

  // Calculate Confirmed & Sourcing (pre-production units)
  // which is total line item quantity minus total units in production or shipped.
  let totalLineItemQty = 0;
  for (const order of activeOrders) {
    for (const item of order.lineItems) {
      totalLineItemQty += item.totalQty;
    }
  }
  const preProductionUnits = Math.max(0, totalLineItemQty - totalActiveUnits);

  // Sorting urgent upcoming deadlines (active orders sorted by deadline)
  const urgentDeadlines = [...activeOrders]
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-[#dbe1ff] tracking-tight">
            Operational Overview
          </h2>
          <p className="text-[#d5c0d6] mt-1">
            Real-time status for {organization.name} production cycle
          </p>
        </div>
        <div className="flex items-center gap-4">
          <LogProgressButton />
          <Link
            href="/dashboard/orders/new"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white text-sm font-semibold hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-[#CC3CFE]/20"
          >
            <Sparkles className="h-4 w-4" />
            <span>New Order</span>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Active Orders */}
        <div className="glass-panel p-card-padding rounded-2xl">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-[#CC3CFE]/10 text-[#CC3CFE] rounded-lg">
              <Package className="h-5 w-5" />
            </div>
            <span className="bg-green-500/10 text-green-400 text-xs px-2 py-0.5 rounded-full font-semibold">
              Active
            </span>
          </div>
          <h3 className="text-sm font-medium text-[#d5c0d6] mb-1">Active Orders</h3>
          <p className="text-3xl font-bold text-[#dbe1ff]">{activeOrdersCount}</p>
        </div>

        {/* On-Time Delivery */}
        <div className="glass-panel p-card-padding rounded-2xl">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-[#20C3FC]/10 text-[#20C3FC] rounded-lg">
              <Clock className="h-5 w-5" />
            </div>
            <span className="bg-green-500/10 text-green-400 text-xs px-2 py-0.5 rounded-full font-semibold">
              {onTimeRate}
            </span>
          </div>
          <h3 className="text-sm font-medium text-[#d5c0d6] mb-1">On-Time Rate</h3>
          <p className="text-3xl font-bold text-[#dbe1ff]">{onTimeRate}</p>
        </div>

        {/* Orders At Risk */}
        <div className="glass-panel p-card-padding rounded-2xl">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-rose-500/10 text-rose-400 rounded-lg">
              <AlertTriangle className="h-5 w-5" />
            </div>
            {overdueOrdersCount > 0 ? (
              <span className="bg-rose-500/10 text-rose-400 text-xs px-2 py-0.5 rounded-full font-semibold">
                Urgent
              </span>
            ) : (
              <span className="bg-green-500/10 text-green-400 text-xs px-2 py-0.5 rounded-full font-semibold">
                Good
              </span>
            )}
          </div>
          <h3 className="text-sm font-medium text-[#d5c0d6] mb-1">Orders At Risk</h3>
          <p className="text-3xl font-bold text-[#dbe1ff]">{overdueOrdersCount}</p>
        </div>

        {/* Fabric Alerts */}
        <div className="glass-panel p-card-padding rounded-2xl">
          <div className="flex justify-between items-start mb-4">
            <div className="p-2 bg-[#FDB62A]/10 text-[#FDB62A] rounded-lg">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <span className="bg-[#FDB62A]/10 text-[#FDB62A] text-xs px-2 py-0.5 rounded-full font-semibold">
              {lowStockAlerts} Alerts
            </span>
          </div>
          <h3 className="text-sm font-medium text-[#d5c0d6] mb-1">Fabric Alerts</h3>
          <p className="text-3xl font-bold text-[#dbe1ff]">{lowStockAlerts}</p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Large Panel: Production Stages Chart */}
        <div className="xl:col-span-2 glass-panel p-card-padding rounded-2xl">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h3 className="text-lg font-bold text-[#dbe1ff]">Orders by Production Stage</h3>
              <p className="text-xs text-[#d5c0d6]">Live breakdown across factory departments</p>
            </div>
            <Link
              href="/dashboard/orders"
              className="flex items-center gap-1.5 text-sm text-[#CC3CFE] hover:underline font-semibold"
            >
              <span>View Orders</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-6">
            {/* Confirm & Sourcing */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-[#dbe1ff]">Confirmed & Sourcing</span>
                <span className="text-xs font-semibold text-[#20C3FC]">
                  {preProductionUnits} units
                </span>
              </div>
              <div className="w-full bg-[#2c344c] rounded-full h-3 overflow-hidden">
                <div
                  className="bg-[#20C3FC] h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, (preProductionUnits / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Cutting */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-[#dbe1ff]">Cutting</span>
                <span className="text-xs font-semibold text-[#FDB62A]">
                  {stageCounts.CUTTING} units
                </span>
              </div>
              <div className="w-full bg-[#2c344c] rounded-full h-3 overflow-hidden">
                <div
                  className="bg-[#FDB62A] h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, (stageCounts.CUTTING / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Stitching */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-[#dbe1ff]">Stitching & Dyeing</span>
                <span className="text-xs font-semibold text-[#CC3CFE]">
                  {stageCounts.STITCHING + stageCounts.DYEING_PRINTING} units
                </span>
              </div>
              <div className="w-full bg-[#2c344c] rounded-full h-3 overflow-hidden">
                <div
                  className="bg-[#CC3CFE] h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, ((stageCounts.STITCHING + stageCounts.DYEING_PRINTING) / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Finishing & QC */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-[#dbe1ff]">Finishing, QC & Packed</span>
                <span className="text-xs font-semibold text-green-400">
                  {stageCounts.FINISHING + stageCounts.QC + stageCounts.PACKED} units
                </span>
              </div>
              <div className="w-full bg-[#2c344c] rounded-full h-3 overflow-hidden">
                <div
                  className="bg-green-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, ((stageCounts.FINISHING + stageCounts.QC + stageCounts.PACKED) / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Shipped */}
            <div className="space-y-2">
              <div className="flex justify-between items-end">
                <span className="text-sm font-medium text-[#dbe1ff]">Shipped</span>
                <span className="text-xs font-semibold text-[#d5c0d6]">
                  {stageCounts.SHIPPED} units
                </span>
              </div>
              <div className="w-full bg-[#2c344c] rounded-full h-3 overflow-hidden">
                <div
                  className="bg-[#d5c0d6] h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, (stageCounts.SHIPPED / Math.max(totalLineItemQty, 1)) * 100))}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Smaller Panel: Urgent Deadlines */}
        <div className="glass-panel p-card-padding rounded-2xl flex flex-col">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-[#dbe1ff]">Urgent Deadlines</h3>
            <p className="text-xs text-[#d5c0d6]">Critical milestones in next 72 hours</p>
          </div>

          <div className="space-y-4 flex-grow overflow-y-auto max-h-[360px] pr-1">
            {urgentDeadlines.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-[#d5c0d6]">No active deadlines.</p>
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
                    className="block bg-[#131b32] p-4 rounded-xl border-l-4 border-[#CC3CFE] hover:bg-[#171f36] transition-colors"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-semibold text-sm text-[#dbe1ff] truncate max-w-[120px]">
                        {order.buyerName}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${isOverdue
                        ? "bg-rose-500/20 text-rose-400"
                        : diffDays <= 2
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-green-500/20 text-green-400"
                        }`}>
                        {isOverdue ? "Overdue" : diffDays <= 2 ? "At Risk" : "On Track"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#d5c0d6]">
                      <span>Style: {order.lineItems?.[0]?.styleName?.split(" ")[0] || "N/A"}</span>
                      <span className={isOverdue ? "text-rose-400 font-medium" : "text-[#dbe1ff]"}>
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