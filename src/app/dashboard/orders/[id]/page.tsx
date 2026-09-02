import { auth } from "@/auth";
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
  Eye,
  RefreshCw,
} from "lucide-react";
import { relativeTime } from "@/lib/relativeTime";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { getBuyerAccessForOrder } from "@/app/actions/buyer";
import { BuyerPortalSection } from "./BuyerPortalSection";
import { OrderLineItemCard } from "@/components/OrderLineItemCard";
import { OrderDeleteButton } from "@/components/OrderDeleteButton";
import { VisibilitySettingsPanel } from "@/components/VisibilitySettingsPanel";
import { OrderDocumentsSection } from "./OrderDocumentsSection";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/onboarding");

  const { organization, role } = await getOrgContextWithRole();

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      stages: {
        orderBy: { sequence: "asc" },
      },
      documents: {
        orderBy: { uploadedAt: "desc" },
      },
      lineItems: {
        include: {
          stageProgress: {
            include: {
              orderStage: true,
              loggedBy: true,
            },
            orderBy: { loggedAt: "desc" },
          },
        },
      },
    },
  });

  if (!order || order.organizationId !== organization.id || order.deletedAt !== null) {
    notFound();
  }

  const buyerData = role === "OWNER" ? await getBuyerAccessForOrder(order.id) : { activeAccesses: [], pendingInvites: [] };

  // Fetch visibility rules for OWNER, or active rule for non-OWNER
  let visibilityRules: any[] = [];
  let userRule: any = null;

  if (role === "OWNER") {
    visibilityRules = await prisma.orderVisibilityRule.findMany({
      where: { orderId: order.id },
    });
  } else {
    userRule = await prisma.orderVisibilityRule.findUnique({
      where: {
        orderId_role: {
          orderId: order.id,
          role,
        },
      },
    });

    // Apply visibility rules to non-owner view
    if (userRule) {
      if (!userRule.showBuyerName) {
        order.buyerName = "Confidential";
        order.buyerRepresentative = null;
      }
    }
  }

  const showDeadlineToUser = role === "OWNER" || (userRule ? userRule.showDeadline : true);

  let stages = order.stages;
  if (role !== "OWNER" && userRule?.visibleStageIds && Array.isArray(userRule.visibleStageIds)) {
    const allowedSet = new Set(userRule.visibleStageIds);
    stages = order.stages.filter((s) => allowedSet.has(s.id));
  }

  let totalOrderQty = 0;
  let totalShippedQty = 0;
  
  const allLogs: any[] = [];

  for (const item of order.lineItems) {
    totalOrderQty += item.totalQty;
    let itemShipped = 0;
    for (const log of item.stageProgress) {
      if (log.orderStage?.isFinal) itemShipped += log.quantity;
      allLogs.push({ ...log, itemCode: item.itemCode, styleName: item.styleName });
    }
    totalShippedQty += itemShipped;
  }

  allLogs.sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());

  const completionPercentage = totalOrderQty > 0 ? Math.round((totalShippedQty / totalOrderQty) * 100) : 0;
  const isCompleted = totalOrderQty > 0 && totalShippedQty >= totalOrderQty;
  const isOverdue = !isCompleted && new Date(order.deadline) < new Date();

  const diffTime = new Date(order.deadline).getTime() - new Date().getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Breadcrumbs & Header */}
      <div>
        <div className="flex items-center gap-2 text-slate-500 mb-2 text-xs font-medium">
          <Link href="/dashboard/orders" className="hover:text-slate-900 transition-colors">
            Orders
          </Link>
          <span>/</span>
          <span className="text-blue-600 font-semibold">#{order.id.slice(-6).toUpperCase()}</span>
        </div>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              Client: {order.buyerName}
            </h2>
            <p className="text-slate-500 mt-1 flex items-center gap-3">
              PO Number: <span className="text-blue-600 font-bold">{order.poNumber || "N/A"}</span>
              <span className="flex items-center gap-1 text-xs text-slate-400 font-mono">
                <RefreshCw className="h-3 w-3 text-emerald-500" />
                Last updated: <span className="text-slate-600 font-semibold">{relativeTime(order.updatedAt)}</span>
              </span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/dashboard/merchandising?tab=orders`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-950 text-white hover:bg-zinc-800 text-sm font-semibold transition-colors shadow-sm"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Merchandising Suite (360)
            </Link>
            <Link
              href={`/dashboard/orders/${order.id}/edit`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 text-sm font-medium transition-colors shadow-sm"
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

      {/* Buyer Portal Management (OWNER only) */}
      {role === "OWNER" && (
        <BuyerPortalSection orderId={order.id} buyerData={buyerData} />
      )}

      {/* Team Visibility Control (OWNER only) */}
      {role === "OWNER" && (
        <VisibilitySettingsPanel
          orderId={order.id}
          stages={order.stages}
          initialRules={visibilityRules}
        />
      )}

      {/* Bento Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Completion */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <span className="p-2 rounded-lg bg-emerald-50 text-emerald-500">
              <TrendingUp className="h-5 w-5" />
            </span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${isCompleted ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-blue-50 text-blue-600 border-blue-100"}`}>
              {isCompleted ? "Completed" : "In Progress"}
            </span>
          </div>
          <div>
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Total Shipped</p>
            <h3 className="text-2xl font-bold text-slate-900">
              {completionPercentage}%
            </h3>
            <div className="w-full bg-slate-100 rounded-full h-1.5 mt-3 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${completionPercentage}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Days Remaining */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <span className="p-2 rounded-lg bg-amber-50 text-amber-500">
              <Clock className="h-5 w-5" />
            </span>
          </div>
          <div>
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Days Remaining</p>
            <h3 className="text-2xl font-bold text-slate-900">
              {!showDeadlineToUser ? "—" : isCompleted ? "Completed" : diffDays > 0 ? `${diffDays} Days` : "Overdue"}
            </h3>
            <p className="text-[10px] text-slate-400 mt-2 italic">
              Target: {!showDeadlineToUser ? "—" : new Date(order.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>
        </div>

        {/* Total Quantity */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Package className="h-5 w-5" />
            </span>
          </div>
          <div>
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Total Order Units</p>
            <h3 className="text-2xl font-bold text-slate-900">{totalOrderQty.toLocaleString()}</h3>
            <p className="text-[10px] text-slate-400 mt-2">Across {order.lineItems.length} styles</p>
          </div>
        </div>

        {/* Buyer Views */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <span className="p-2 rounded-lg bg-violet-50 text-violet-600">
              <Eye className="h-5 w-5" />
            </span>
            {order.buyerViewCount > 0 && (
              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border bg-emerald-50 text-emerald-600 border-emerald-100">
                Active
              </span>
            )}
          </div>
          <div>
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Buyer Views</p>
            <h3 className="text-2xl font-bold text-slate-900">{order.buyerViewCount}</h3>
            <p className="text-[10px] text-slate-400 mt-2">
              {order.lastBuyerViewAt
                ? `Last viewed: ${relativeTime(order.lastBuyerViewAt)}`
                : "Not viewed yet"}
            </p>
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div>
        <h3 className="text-xl font-bold text-slate-900 mb-4">Style Line Items</h3>
        <div className="space-y-4">
          {order.lineItems.map((item) => (
            <OrderLineItemCard key={item.id} orderId={order.id} lineItem={item} stages={stages} />
          ))}
        </div>
      </div>

      {/* Order Documents & Tech Packs (Cloudflare R2) */}
      <OrderDocumentsSection
        orderId={order.id}
        initialDocuments={order.documents}
        canManage={role !== "BUYER"}
      />

      {/* Stage History */}
      <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-2xl">
        <h3 className="text-lg font-bold text-slate-900 mb-6">Recent Progress Logs</h3>
        {allLogs.length === 0 ? (
          <p className="text-slate-500 text-sm">No progress logged yet.</p>
        ) : (
          <div className="space-y-4">
            {allLogs.map((entry) => {
              const userName = entry.loggedBy ? `${entry.loggedBy.firstName || ""} ${entry.loggedBy.lastName || ""}`.trim() || entry.loggedBy.email : "User";
              return (
                <div
                  key={entry.id}
                  className="flex items-start space-x-4 p-4 bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="h-9 w-9 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shrink-0 mt-0.5 border border-blue-100">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      Logged <span className="font-bold text-blue-600">{entry.quantity} units</span> at {entry.orderStage?.name || "Production Stage"}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      For style: {entry.itemCode} - {entry.styleName}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {new Date(entry.loggedAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="flex items-center space-x-1.5 text-xs text-slate-400 shrink-0">
                    <User className="h-3.5 w-3.5" />
                    <span className="truncate max-w-[120px]">{userName}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
