import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  Package,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  Search,
} from "lucide-react";

const STAGE_LABELS: Record<string, { label: string; bgClass: string; pct: number }> = {
  ORDER_CONFIRMED: { label: "Confirmed", bgClass: "bg-blue-500/10 text-blue-400 border-blue-500/20", pct: 10 },
  FABRIC_SOURCING: { label: "Sourcing", bgClass: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20", pct: 25 },
  CUTTING: { label: "Cutting", bgClass: "bg-violet-500/10 text-violet-400 border-violet-500/20", pct: 40 },
  STITCHING: { label: "Stitching", bgClass: "bg-purple-500/10 text-purple-400 border-purple-500/20", pct: 60 },
  DYEING_PRINTING: { label: "Dyeing", bgClass: "bg-pink-500/10 text-pink-400 border-pink-500/20", pct: 75 },
  FINISHING: { label: "Finishing", bgClass: "bg-amber-500/10 text-amber-400 border-amber-500/20", pct: 85 },
  QC: { label: "QC", bgClass: "bg-orange-500/10 text-orange-400 border-orange-500/20", pct: 90 },
  PACKED: { label: "Packed", bgClass: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", pct: 95 },
  SHIPPED: { label: "Shipped", bgClass: "bg-green-500/10 text-green-400 border-green-500/20", pct: 100 },
};

export default async function OrdersPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/onboarding");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!organization) redirect("/onboarding");

  const orders = await prisma.order.findMany({
    where: { organizationId: organization.id },
    include: {
      lineItems: {
        include: { stageProgress: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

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
          <h2 className="text-3xl font-bold text-[#dbe1ff] tracking-tight">Order Pipeline</h2>
          <p className="text-[#d5c0d6] mt-1">
            Manage active production cycles and track buyer fulfillment.
          </p>
        </div>
        <Link
          href="/dashboard/orders/new"
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white font-semibold hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-[#CC3CFE]/20"
        >
          <Plus className="h-4 w-4" />
          <span>New Order</span>
        </Link>
      </div>

      {/* Orders Table Container */}
      {orders.length === 0 ? (
        <div className="glass-panel p-12 rounded-2xl flex flex-col items-center justify-center text-center">
          <div className="h-16 w-16 rounded-full bg-gradient-to-tr from-[#CC3CFE] to-[#7133D4] flex items-center justify-center text-white text-2xl shadow-xl mb-6">
            <Package className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-[#dbe1ff] mb-2">No orders yet</h2>
          <p className="text-[#d5c0d6] max-w-sm mb-6">
            Create your first order to start tracking your production pipeline in real-time.
          </p>
          <Link
            href="/dashboard/orders/new"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white font-semibold hover:opacity-90 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Order</span>
          </Link>
        </div>
      ) : (
        <div className="bg-[#171f36] rounded-2xl shadow-lg border border-white/5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#222941]/50 border-b border-[rgba(255,255,255,0.05)]">
                  <th className="px-6 py-5 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Buyer</th>
                  <th className="px-6 py-5 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Style / Product</th>
                  <th className="px-6 py-5 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Total Qty</th>
                  <th className="px-6 py-5 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Completion</th>
                  <th className="px-6 py-5 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Deadline</th>
                  <th className="px-6 py-5 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.map((order) => {
                  let totalOrderQty = 0;
                  let totalShippedQty = 0;
                  for (const item of order.lineItems) {
                    totalOrderQty += item.totalQty;
                    for (const log of item.stageProgress) {
                      if (log.stage === "SHIPPED") {
                        totalShippedQty += log.quantity;
                      }
                    }
                  }

                  const isShipped = isOrderShipped(order);
                  const isOverdue = !isShipped && new Date(order.deadline) < new Date();
                  const pct = totalOrderQty > 0 ? Math.round((totalShippedQty / totalOrderQty) * 100) : 0;
                  const styleNames = order.lineItems.map((li) => li.styleName).join(", ");

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-white/[0.02] transition-colors group cursor-pointer"
                    >
                      <td className="px-6 py-6 font-bold text-[#dbe1ff]">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          {order.buyerName}
                        </Link>
                      </td>
                      <td className="px-6 py-6 text-[#d5c0d6]">
                        <Link href={`/dashboard/orders/${order.id}`} className="block truncate max-w-[200px]" title={styleNames}>
                          {styleNames || "No styles"}
                        </Link>
                      </td>
                      <td className="px-6 py-6 font-bold text-[#dbe1ff]">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          {totalOrderQty.toLocaleString()} <span className="text-[#d5c0d6] font-normal text-xs">units</span>
                        </Link>
                      </td>
                      <td className="px-6 py-6">
                        <Link href={`/dashboard/orders/${order.id}`} className="block max-w-[200px]">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 h-1.5 bg-[#2c344c] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isShipped
                                    ? "bg-green-500"
                                    : isOverdue
                                    ? "bg-rose-500"
                                    : "bg-[#20C3FC]"
                                }`}
                                style={{ width: `${pct}%` }}
                              ></div>
                            </div>
                            <span className={`text-xs font-semibold ${
                              isShipped
                                ? "text-green-400"
                                : isOverdue
                                ? "text-rose-400"
                                : "text-[#20C3FC]"
                            }`}>
                              {pct}%
                            </span>
                          </div>
                        </Link>
                      </td>
                      <td className="px-6 py-6">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          <span className={`flex items-center space-x-1.5 ${isOverdue ? "text-rose-400 font-semibold" : "text-[#d5c0d6]"}`}>
                            {isOverdue && <AlertTriangle className="h-3.5 w-3.5" />}
                            <span>
                              {new Date(order.deadline).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-6 py-6 text-right">
                        <Link href={`/dashboard/orders/${order.id}`} className="inline-block">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                            isShipped
                              ? "bg-green-500/10 text-green-400 border-green-500/20"
                              : isOverdue
                              ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                              : "bg-blue-500/10 text-blue-400 border-blue-500/20"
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
        </div>
      )}

      {/* Bottom Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 flex flex-col gap-2">
          <div className="flex justify-between items-start">
            <span className="p-2 rounded-lg bg-[#CC3CFE]/10 text-[#CC3CFE]">
              <Package className="h-5 w-5" />
            </span>
          </div>
          <h4 className="text-[#d5c0d6] text-xs font-semibold uppercase tracking-wider mt-2">Active Production</h4>
          <p className="text-[#dbe1ff] text-2xl font-bold">
            {activeCount} <span className="text-[#d5c0d6] font-normal text-sm">Orders</span>
          </p>
        </div>

        <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 flex flex-col gap-2">
          <div className="flex justify-between items-start">
            <span className="p-2 rounded-lg bg-[#FDB62A]/10 text-[#FDB62A]">
              <Clock className="h-5 w-5" />
            </span>
          </div>
          <h4 className="text-[#d5c0d6] text-xs font-semibold uppercase tracking-wider mt-2">Pending Deadlines</h4>
          <p className="text-[#dbe1ff] text-2xl font-bold">
            {overdueCount} <span className="text-[#d5c0d6] font-normal text-sm">At Risk</span>
          </p>
        </div>

        <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 flex flex-col gap-2">
          <div className="flex justify-between items-start">
            <span className="p-2 rounded-lg bg-green-500/10 text-green-400">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <h4 className="text-[#d5c0d6] text-xs font-semibold uppercase tracking-wider mt-2">Shipped Completed</h4>
          <p className="text-[#dbe1ff] text-2xl font-bold">
            {shippedCount} <span className="text-[#d5c0d6] font-normal text-sm">Orders</span>
          </p>
        </div>
      </div>
    </div>
  );
}

