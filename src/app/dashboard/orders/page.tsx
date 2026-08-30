import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  Package,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Eye,
  RefreshCw,
  Check,
  ArrowRight,
} from "lucide-react";
import { relativeTime } from "@/lib/relativeTime";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { OrdersTableClient } from "@/components/OrdersTableClient";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/onboarding");

  const resolvedParams = searchParams ? await searchParams : {};
  const currentTab = resolvedParams?.tab || "all";

  const { organization, role } = await getOrgContextWithRole();

  const [orders, visibilityRules] = await Promise.all([
    prisma.order.findMany({
      where: { organizationId: organization.id },
      include: {
        stages: { orderBy: { sequence: "asc" } },
        lineItems: {
          include: {
            stageProgress: {
              include: { orderStage: true, loggedBy: true },
              orderBy: { loggedAt: "desc" },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    role !== "OWNER"
      ? prisma.orderVisibilityRule.findMany({
          where: {
            organizationId: organization.id,
            role,
          },
        })
      : Promise.resolve([]),
  ]);

  const rulesMap = new Map(visibilityRules.map((r: any) => [r.orderId, r]));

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

  const ordersWithInfo = orders.map((o) => ({
    ...o,
    fulfillment: getOrderFulfillmentInfo(o),
  }));

  const serializedPipelineOrders = ordersWithInfo.map((order) => {
    const rule = rulesMap.get(order.id);
    const showBuyer = role === "OWNER" || (rule ? rule.showBuyerName : true);
    const showDeadline = role === "OWNER" || (rule ? rule.showDeadline : true);
    const displayBuyer = showBuyer ? order.buyerName : "Confidential";
    const f = order.fulfillment;
    const styles = order.lineItems.map((li: any) => li.styleName).filter(Boolean).join(", ");

    return {
      id: order.id,
      poNumber: order.poNumber || null,
      buyerName: order.buyerName,
      displayBuyer,
      deadline: order.deadline.toISOString(),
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
      isOnTime: f.isOnTime,
      daysDiff: f.daysDiff,
      completedBy: f.completedBy,
    };
  });

  const activeCount = ordersWithInfo.filter((o) => !o.fulfillment.isCompleted).length;
  const overdueCount = ordersWithInfo.filter(
    (o) => !o.fulfillment.isCompleted && new Date(o.deadline) < new Date()
  ).length;
  const shippedCount = ordersWithInfo.filter((o) => o.fulfillment.isCompleted).length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Order Pipeline</h2>
          <p className="text-slate-600 mt-1">
            Manage active production cycles, track fulfillment, and search order milestones.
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
        initialTab={currentTab}
      />

      {/* Bottom Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col gap-2">
          <div className="flex justify-between items-start">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Package className="h-5 w-5" />
            </span>
          </div>
          <h4 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mt-2">Active Production</h4>
          <p className="text-slate-900 text-2xl font-bold">
            {activeCount} <span className="text-slate-500 font-normal text-sm">Orders</span>
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col gap-2">
          <div className="flex justify-between items-start">
            <span className="p-2 rounded-lg bg-amber-50 text-amber-500">
              <Clock className="h-5 w-5" />
            </span>
          </div>
          <h4 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mt-2">Pending Deadlines</h4>
          <p className="text-slate-900 text-2xl font-bold">
            {overdueCount} <span className="text-slate-500 font-normal text-sm">At Risk</span>
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col gap-2">
          <div className="flex justify-between items-start">
            <span className="p-2 rounded-lg bg-emerald-50 text-emerald-500">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <h4 className="text-slate-500 text-xs font-semibold uppercase tracking-wider mt-2">Shipped Completed</h4>
          <p className="text-slate-900 text-2xl font-bold">
            {shippedCount} <span className="text-slate-500 font-normal text-sm">Orders</span>
          </p>
        </div>
      </div>
    </div>
  );
}
