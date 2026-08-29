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
} from "lucide-react";
import { relativeTime } from "@/lib/relativeTime";
import { getOrgContextWithRole } from "@/lib/auth-helpers";

export default async function OrdersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/onboarding");

  const { organization, role } = await getOrgContextWithRole();

  const [orders, visibilityRules] = await Promise.all([
    prisma.order.findMany({
      where: { organizationId: organization.id },
      include: {
        lineItems: {
          include: { stageProgress: { include: { orderStage: true } } },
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

  const isOrderShipped = (order: any) => {
    if (!order.lineItems || order.lineItems.length === 0) return false;
    for (const item of order.lineItems) {
      let shippedQty = 0;
      for (const log of item.stageProgress) {
        if (log.orderStage?.isFinal) shippedQty += log.quantity;
      }
      if (shippedQty < item.totalQty) return false;
    }
    return true;
  };

  const activeOrders = orders.filter((o) => !isOrderShipped(o));
  const activeCount = activeOrders.length;
  const overdueCount = activeOrders.filter(
    (o) => new Date(o.deadline) < new Date()
  ).length;
  const shippedCount = orders.filter(isOrderShipped).length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Order Pipeline</h2>
          <p className="text-slate-600 mt-1">
            Manage active production cycles and track buyer fulfillment.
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

      {/* Orders Table Container */}
      {orders.length === 0 ? (
        <div className="bg-white border border-slate-200 p-12 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm">
          <div className="h-16 w-16 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 text-2xl mb-6">
            <Package className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">No orders yet</h2>
          <p className="text-slate-500 max-w-sm mb-6">
            Create your first order to start tracking your production pipeline in real-time.
          </p>
          <Link
            href="/dashboard/orders/new"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-all shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Order</span>
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Buyer</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Style / Product</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Total Qty</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Completion</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Deadline</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Last Updated</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => {
                  let totalOrderQty = 0;
                  let totalShippedQty = 0;
                  for (const item of order.lineItems) {
                    totalOrderQty += item.totalQty;
                    for (const log of item.stageProgress) {
                      if (log.orderStage?.isFinal) {
                        totalShippedQty += log.quantity;
                      }
                    }
                  }

                  const isShipped = isOrderShipped(order);
                  const isOverdue = !isShipped && new Date(order.deadline) < new Date();
                  const pct = totalOrderQty > 0 ? Math.round((totalShippedQty / totalOrderQty) * 100) : 0;
                  const styleNames = order.lineItems.map((li) => li.styleName).join(", ");

                  const rule = rulesMap.get(order.id);
                  const showBuyer = role === "OWNER" || (rule ? rule.showBuyerName : true);
                  const showDeadline = role === "OWNER" || (rule ? rule.showDeadline : true);
                  const displayBuyer = showBuyer ? order.buyerName : "Confidential";

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50 transition-colors group cursor-pointer"
                    >
                      <td className="px-6 py-6">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          <div className="font-bold text-slate-900">{displayBuyer}</div>
                          {order.buyerViewCount > 0 && showBuyer && (
                            <div className="flex items-center gap-1 mt-1 text-[10px] text-emerald-600 font-mono">
                              <Eye className="h-3 w-3" />
                              <span>{order.buyerViewCount} buyer view{order.buyerViewCount !== 1 ? 's' : ''}</span>
                            </div>
                          )}
                        </Link>
                      </td>
                      <td className="px-6 py-6 text-slate-600">
                        <Link href={`/dashboard/orders/${order.id}`} className="block truncate max-w-[200px]" title={styleNames}>
                          {styleNames || "No styles"}
                        </Link>
                      </td>
                      <td className="px-6 py-6 font-bold text-slate-900">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          {totalOrderQty.toLocaleString()} <span className="text-slate-500 font-normal text-xs">units</span>
                        </Link>
                      </td>
                      <td className="px-6 py-6">
                        <Link href={`/dashboard/orders/${order.id}`} className="block max-w-[200px]">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isShipped
                                    ? "bg-emerald-500"
                                    : isOverdue
                                    ? "bg-red-500"
                                    : "bg-blue-500"
                                }`}
                                style={{ width: `${pct}%` }}
                              ></div>
                            </div>
                            <span className={`text-xs font-semibold ${
                              isShipped
                                ? "text-emerald-600"
                                : isOverdue
                                ? "text-red-600"
                                : "text-blue-600"
                            }`}>
                              {pct}%
                            </span>
                          </div>
                        </Link>
                      </td>
                      <td className="px-6 py-6">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          <span className={`flex items-center space-x-1.5 ${isOverdue && showDeadline ? "text-red-600 font-semibold" : "text-slate-600"}`}>
                            {isOverdue && showDeadline && <AlertTriangle className="h-3.5 w-3.5" />}
                            <span>
                              {showDeadline
                                ? new Date(order.deadline).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : "—"}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-6 py-6">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          <span className="flex items-center gap-1.5 text-xs text-slate-500">
                            <RefreshCw className="h-3 w-3 text-emerald-500" />
                            {relativeTime(order.updatedAt)}
                          </span>
                        </Link>
                      </td>
                      <td className="px-6 py-6 text-right">
                        <Link href={`/dashboard/orders/${order.id}`} className="inline-block">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                            isShipped
                              ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                              : isOverdue
                              ? "bg-red-50 text-red-600 border-red-100"
                              : "bg-blue-50 text-blue-600 border-blue-100"
                          }`}>
                            {isShipped ? "Shipped" : isOverdue ? "Overdue" : "In Progress"}
                          </span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="block md:hidden divide-y divide-slate-100">
            {orders.map((order) => {
              const isShipped = isOrderShipped(order);
              const isOverdue = !isShipped && new Date(order.deadline) < new Date();
              const styleNames = order.lineItems.map((li) => li.styleName).join(", ");
              const rule = rulesMap.get(order.id);
              const showBuyer = role === "OWNER" || (rule ? rule.showBuyerName : true);
              const showDeadline = role === "OWNER" || (rule ? rule.showDeadline : true);
              const displayBuyer = showBuyer ? order.buyerName : "Confidential";

              return (
                <Link
                  key={order.id}
                  href={`/dashboard/orders/${order.id}`}
                  className="block p-4 hover:bg-slate-50 active:bg-slate-100 transition-colors"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{displayBuyer}</h4>
                      <p className="text-xs text-slate-500 font-semibold mt-0.5">
                        PO: {order.poNumber || "N/A"}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                      isShipped
                        ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                        : isOverdue
                        ? "bg-red-50 text-red-600 border-red-100"
                        : "bg-blue-50 text-blue-600 border-blue-100"
                    }`}>
                      {isShipped ? "Shipped" : isOverdue ? "Overdue" : "In Progress"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-1 mb-2">
                    {styleNames || "No styles"}
                  </p>
                  <div className="flex justify-between items-center text-xs text-slate-500 pt-2 border-t border-slate-100/50">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>
                        Deadline: {showDeadline
                          ? new Date(order.deadline).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "—"}
                      </span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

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
