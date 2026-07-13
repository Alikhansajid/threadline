import { auth } from "@clerk/nextjs/server";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  Clock,
  User,
  Sparkles,
  Package,
  TrendingUp,
  Pencil,
} from "lucide-react";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { getBuyerInvitesForOrder } from "@/app/actions/buyer";
import { BuyerPortalSection } from "./BuyerPortalSection";
import { OrderLineItemCard } from "@/components/OrderLineItemCard";
import { STAGE_ORDER } from "@/lib/stage-order";
import { OrderDeleteButton } from "@/components/OrderDeleteButton";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { userId, orgId, organization, role } = await getOrgContextWithRole();

  if (!userId) redirect("/sign-in");
  if (!orgId || !organization) redirect("/onboarding");

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      lineItems: {
        include: {
          stageProgress: {
            orderBy: { loggedAt: "desc" },
          },
        },
      },
    },
  });

  // Tenant isolation + soft delete
  if (!order || order.organizationId !== organization.id || order.deletedAt !== null) {
    notFound();
  }

  const buyerInvites = (role === "OWNER" || role === "PRODUCTION_MANAGER") ? await getBuyerInvitesForOrder(order.id) : [];

  // Calculate overall metrics
  let totalOrderQty = 0;
  let totalShippedQty = 0;
  
  // Collect all progress logs for history
  const allLogs: any[] = [];

  for (const item of order.lineItems) {
    totalOrderQty += item.totalQty;
    let itemShipped = 0;
    for (const log of item.stageProgress) {
      if (log.stage === "SHIPPED") itemShipped += log.quantity;
      allLogs.push({ ...log, itemCode: item.itemCode, styleName: item.styleName });
    }
    totalShippedQty += itemShipped;
  }

  // Sort logs by newest first
  allLogs.sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());

  const completionPercentage = totalOrderQty > 0 ? Math.round((totalShippedQty / totalOrderQty) * 100) : 0;
  const isCompleted = totalOrderQty > 0 && totalShippedQty >= totalOrderQty;
  const isOverdue = !isCompleted && new Date(order.deadline) < new Date();

  // Days remaining
  const diffTime = new Date(order.deadline).getTime() - new Date().getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Breadcrumbs & Header */}
      <div>
        <div className="flex items-center gap-2 text-[#d5c0d6] mb-2 text-xs">
          <Link href="/dashboard/orders" className="hover:text-[#dbe1ff] transition-colors">
            Orders
          </Link>
          <span>/</span>
          <span className="text-[#CC3CFE] font-semibold">#{order.id.slice(-6).toUpperCase()}</span>
        </div>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-[#dbe1ff] tracking-tight">
              Client: {order.buyerName}
            </h2>
            <p className="text-[#d5c0d6] mt-1">
              PO Number: <span className="text-[#20C3FC] font-bold">{order.poNumber || "N/A"}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/dashboard/orders/${order.id}/edit`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#1A2340] bg-[#0A1739] text-[#D9E0FA] hover:border-[#CC3CFE]/40 hover:text-white text-sm font-medium transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Link>
            {role === "OWNER" && (
              <OrderDeleteButton orderId={order.id} orderName={order.poNumber || order.buyerName} />
            )}
          </div>
        </div>
      </div>

      {/* Buyer Portal Management (OWNER & PRODUCTION_MANAGER) */}
      {(role === "OWNER" || role === "PRODUCTION_MANAGER") && (
        <BuyerPortalSection orderId={order.id} invites={buyerInvites} />
      )}

      {/* Bento Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Completion */}
        <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <span className="p-2 rounded-lg bg-[#20C3FC]/10 text-[#20C3FC]">
              <TrendingUp className="h-5 w-5" />
            </span>
            <span className="text-[10px] bg-[#20C3FC]/10 text-[#20C3FC] px-2 py-0.5 rounded-full font-bold uppercase">
              {isCompleted ? "Completed" : "In Progress"}
            </span>
          </div>
          <div>
            <p className="text-[#d5c0d6] text-xs font-semibold uppercase tracking-wider mb-1">Total Shipped</p>
            <h3 className="text-2xl font-bold text-[#dbe1ff]">
              {completionPercentage}%
            </h3>
            <div className="w-full bg-[#2c344c] rounded-full h-1.5 mt-3 overflow-hidden">
              <div
                className="bg-[#20C3FC] h-full rounded-full transition-all duration-500"
                style={{ width: `${completionPercentage}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Days Remaining */}
        <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <span className="p-2 rounded-lg bg-[#FDB62A]/10 text-[#FDB62A]">
              <Clock className="h-5 w-5" />
            </span>
          </div>
          <div>
            <p className="text-[#d5c0d6] text-xs font-semibold uppercase tracking-wider mb-1">Days Remaining</p>
            <h3 className="text-2xl font-bold text-[#dbe1ff]">
              {isCompleted ? "Completed" : diffDays > 0 ? `${diffDays} Days` : "Overdue"}
            </h3>
            <p className="text-[10px] text-[#d5c0d6] mt-2 italic">
              Target: {new Date(order.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>
        </div>

        {/* Total Quantity */}
        <div className="bg-[#171f36] rounded-2xl p-6 border border-white/5 flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <span className="p-2 rounded-lg bg-[#CC3CFE]/10 text-[#CC3CFE]">
              <Package className="h-5 w-5" />
            </span>
          </div>
          <div>
            <p className="text-[#d5c0d6] text-xs font-semibold uppercase tracking-wider mb-1">Total Order Units</p>
            <h3 className="text-2xl font-bold text-[#dbe1ff]">{totalOrderQty.toLocaleString()}</h3>
            <p className="text-[10px] text-[#d5c0d6] mt-2">Across {order.lineItems.length} styles</p>
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div>
        <h3 className="text-xl font-bold text-[#dbe1ff] mb-4">Style Line Items</h3>
        <div className="space-y-4">
          {order.lineItems.map((item) => (
            <OrderLineItemCard key={item.id} orderId={order.id} lineItem={item} />
          ))}
        </div>
      </div>

      {/* Stage History */}
      <div className="glass-panel p-card-padding rounded-2xl">
        <h3 className="text-lg font-bold text-[#dbe1ff] mb-6">Recent Progress Logs</h3>
        {allLogs.length === 0 ? (
          <p className="text-[#d5c0d6] text-sm">No progress logged yet.</p>
        ) : (
          <div className="space-y-4">
            {allLogs.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start space-x-4 p-4 bg-[#131b32] rounded-xl border border-white/5"
              >
                <div className="h-9 w-9 rounded-lg bg-[#CC3CFE]/10 flex items-center justify-center text-[#CC3CFE] shrink-0 mt-0.5">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#dbe1ff]">
                    Logged <span className="font-bold text-[#CC3CFE]">{entry.quantity} units</span> at {entry.stage.replace("_", " ")}
                  </p>
                  <p className="text-xs text-[#d5c0d6] mt-0.5">
                    For style: {entry.itemCode} - {entry.styleName}
                  </p>
                  <p className="text-[10px] text-[#7F89AC] mt-1">
                    {new Date(entry.loggedAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="flex items-center space-x-1.5 text-xs text-[#d5c0d6] shrink-0">
                  <User className="h-3.5 w-3.5" />
                  <span className="truncate max-w-[120px]">{entry.loggedByUserId}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
