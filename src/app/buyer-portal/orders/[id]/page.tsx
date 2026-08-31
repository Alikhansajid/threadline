import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { PortalToggle } from "@/components/PortalToggle";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Globe,
  Layers,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
} from "lucide-react";
import { relativeTime } from "@/lib/relativeTime";
import { BuyerOrderInvoices } from "@/components/BuyerOrderInvoices";

export default async function BuyerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  const orderId = resolvedParams.id;

  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  // Verify buyer has access to this order
  const access = await prisma.orderBuyerAccess.findFirst({
    where: {
      orderId: orderId,
      buyerUserId: session.user.id,
    },
    include: {
      organization: true,
      order: {
        include: {
          stages: { orderBy: { sequence: "asc" } },
          lineItems: {
            where: { deletedAt: null },
            include: {
              stageProgress: {
                include: { orderStage: true },
                orderBy: { loggedAt: "asc" },
              },
            },
          },
          documents: { orderBy: { createdAt: "desc" } },
        },
      },
    },
  });

  if (!access || !access.order || access.order.deletedAt) {
    notFound();
  }

  const order = access.order;
  const org = access.organization;

  const invoices = await prisma.invoiceRecord.findMany({
    where: {
      organizationId: org.id,
      OR: [
        { orderId: order.id },
        ...(order.poNumber ? [{ poNumber: order.poNumber }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
  });

  // Calculate units and progress
  const totalUnits = order.lineItems.reduce((acc, item) => acc + item.totalQty, 0);

  let completedUnits = 0;
  order.lineItems.forEach((item) => {
    const finalStage = order.stages[order.stages.length - 1];
    if (finalStage) {
      const finalLogs = item.stageProgress.filter((p) => p.orderStageId === finalStage.id);
      const itemDone = finalLogs.reduce((sum, l) => sum + l.quantity, 0);
      completedUnits += Math.min(itemDone, item.totalQty);
    }
  });

  const percentComplete = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;
  const deadlineDate = new Date(order.deadline);
  const daysLeft = Math.ceil((deadlineDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24));
  const isOverdue = daysLeft < 0;

  // Fetch recent progress logs for this order line items
  const lineItemIds = order.lineItems.map((l) => l.id);
  const recentLogs = await prisma.stageProgressLog.findMany({
    where: { orderLineItemId: { in: lineItemIds } },
    include: {
      orderStage: true,
      orderLineItem: true,
      loggedBy: { select: { firstName: true, lastName: true, email: true } },
    },
    orderBy: { loggedAt: "desc" },
    take: 10,
  });

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans relative selection:bg-emerald-500/20 selection:text-emerald-900">
      {/* Background Subtle Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb0a_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb0a_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />

      {/* Header Bar */}
      <header className="w-full border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/buyer-portal" className="flex items-center gap-2 text-xs font-bold text-zinc-600 hover:text-emerald-600 transition-colors pr-2 border-r border-zinc-200">
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Portal</span>
            </Link>
            <div className="flex items-center gap-2">
              <div className="relative flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-tr from-emerald-600 to-teal-500 p-[1px]">
                <div className="w-full h-full bg-white rounded-[7px] flex items-center justify-center">
                  <img src="/favicon.jpeg" alt="Threadline" className="w-4 h-4 rounded-xs object-contain" />
                </div>
              </div>
              <span className="text-base font-extrabold tracking-tight text-zinc-950">Threadline</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                Order Telemetry
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {session.user.organizationId && (
              <div className="hidden sm:block">
                <PortalToggle role={session.user.role} />
              </div>
            )}
            <span className="font-mono text-xs font-bold text-zinc-500">
              PO #{order.poNumber || "N/A"}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8 relative z-10">
        
        {/* Top Summary Banner */}
        <div className="bg-white rounded-3xl border border-zinc-200/90 p-6 sm:p-8 shadow-xl shadow-zinc-200/40 relative overflow-hidden space-y-6">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

          {/* Supplier Info & Title */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 font-mono">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  LIVE PRODUCTION TRACKER
                </span>
                <span className="text-xs font-mono font-bold text-zinc-500">
                  PO #{order.poNumber || "N/A"}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950 tracking-tight">
                {order.buyerName}
              </h1>
              <div className="flex items-center gap-4 text-xs font-medium text-zinc-600 flex-wrap pt-0.5">
                <span className="flex items-center gap-1 font-bold text-zinc-900">
                  <Building2 className="h-4 w-4 text-emerald-600" />
                  {org.name}
                </span>
                {org.location && (
                  <span className="flex items-center gap-1 font-mono text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    {org.location}
                  </span>
                )}
                <span className="flex items-center gap-1 font-mono text-zinc-500">
                  <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                  Target Delivery: {deadlineDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </span>
              </div>
            </div>

            {/* Deadline Badge */}
            <div>
              <span
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl font-mono text-xs font-bold uppercase border shadow-2xs ${
                  isOverdue
                    ? "bg-red-50 text-red-600 border-red-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}
              >
                <Clock className="h-4 w-4" />
                {isOverdue ? "OVERDUE" : `DUE IN ${daysLeft} DAYS`}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2 pt-2 border-t border-zinc-100">
            <div className="flex justify-between items-center text-xs font-semibold">
              <span className="text-zinc-700 font-bold">Overall Production Completion</span>
              <span className="font-mono text-emerald-600 font-bold text-sm">
                {percentComplete}% — {completedUnits.toLocaleString()} / {totalUnits.toLocaleString()} units finished
              </span>
            </div>
            <div className="w-full bg-zinc-100 rounded-full h-3.5 overflow-hidden border border-zinc-200/80 p-0.5">
              <div
                className="bg-gradient-to-r from-emerald-600 to-teal-500 h-full rounded-full transition-all duration-500 shadow-xs"
                style={{ width: `${percentComplete}%` }}
              />
            </div>
            <p className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5 pt-1">
              <RefreshCw className="h-3 w-3 text-emerald-500" />
              <span>Last updated: <span className="text-zinc-700 font-semibold">{relativeTime(order.updatedAt)}</span></span>
            </p>
          </div>
        </div>

        {/* Style-by-Style Telemetry Breakdown */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-zinc-950 tracking-tight">Stage Breakdown by Style</h2>
              <p className="text-xs text-zinc-500 font-mono mt-0.5">Live unit counts per manufacturing stage</p>
            </div>
            <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
              {order.lineItems.length} STYLE{order.lineItems.length !== 1 ? "S" : ""}
            </span>
          </div>

          <div className="space-y-4">
            {order.lineItems.map((item) => (
              <div key={item.id} className="bg-white rounded-3xl border border-zinc-200/90 p-6 shadow-sm space-y-4">
                <div className="flex justify-between items-center flex-wrap gap-2 pb-3 border-b border-zinc-100">
                  <div>
                    <span className="font-extrabold text-zinc-950 text-base">{item.styleName}</span>
                    <span className="text-xs font-mono text-zinc-500 ml-2.5">Code: {item.itemCode}</span>
                    {item.color && (
                      <span className="text-xs font-mono text-zinc-500 ml-2">Color: {item.color}</span>
                    )}
                  </div>
                  <span className="text-xs font-mono font-bold px-3 py-1 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200">
                    ORDER QTY: {item.totalQty.toLocaleString()} PCS
                  </span>
                </div>

                {/* Stage Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {order.stages.map((stage) => {
                    const logs = item.stageProgress.filter((p) => p.orderStageId === stage.id);
                    const stageDone = logs.reduce((sum, l) => sum + l.quantity, 0);
                    const stagePercent = Math.min(100, Math.round((stageDone / item.totalQty) * 100));

                    return (
                      <div
                        key={stage.id}
                        className="p-4 bg-[#FAFAFA] rounded-2xl border border-zinc-200/90 space-y-2"
                      >
                        <div className="flex justify-between text-xs font-mono font-bold">
                          <span className="text-zinc-900">{stage.name}</span>
                          <span className="text-emerald-600">{stagePercent}%</span>
                        </div>
                        <p className="text-xs font-mono text-zinc-500">
                          {stageDone.toLocaleString()} / {item.totalQty.toLocaleString()} pcs
                        </p>
                        <div className="w-full bg-zinc-200 rounded-full h-2 overflow-hidden">
                          <div
                            className="h-2 rounded-full transition-all duration-300"
                            style={{
                              width: `${stagePercent}%`,
                              backgroundColor: stage.color || "#059669",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Grid for Activity Logs & Shared Documents */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Recent Factory Activity Logs */}
          <div className="bg-white rounded-3xl border border-zinc-200/90 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="font-bold text-zinc-950 text-base flex items-center gap-2">
                <Layers className="h-4.5 w-4.5 text-emerald-600" />
                Factory Production Logs
              </h3>
              <span className="text-[10px] font-mono text-zinc-400 uppercase">RECENT UPDATES</span>
            </div>

            {recentLogs.length === 0 ? (
              <p className="text-xs text-zinc-400 font-mono py-4 text-center">No production updates logged yet.</p>
            ) : (
              <div className="space-y-3">
                {recentLogs.map((log) => (
                  <div key={log.id} className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-zinc-200/80 flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1.5" />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex justify-between items-center text-xs font-semibold">
                        <span className="text-zinc-950 font-bold truncate">
                          {log.orderLineItem.styleName} — {log.orderStage.name}
                        </span>
                        <span className="font-mono text-emerald-700 font-bold shrink-0 ml-2">
                          +{log.quantity.toLocaleString()} pcs
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 font-mono">
                        Logged by {log.loggedBy?.firstName || log.loggedBy?.email || "Operator"} • {relativeTime(log.loggedAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Invoices & Commercial Documents */}
          <BuyerOrderInvoices invoices={invoices} organization={org} />

          {/* Shared Documents */}
          <div className="bg-white rounded-3xl border border-zinc-200/90 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="font-bold text-zinc-950 text-base flex items-center gap-2">
                <FileText className="h-4.5 w-4.5 text-emerald-600" />
                Shared Order Files
              </h3>
              <span className="text-[10px] font-mono text-zinc-400 uppercase">DOCUMENTS</span>
            </div>

            {order.documents.length === 0 ? (
              <p className="text-xs text-zinc-400 font-mono py-4 text-center">No order documents shared by factory.</p>
            ) : (
              <div className="space-y-3">
                {order.documents.map((doc) => (
                  <div key={doc.id} className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-zinc-200/80 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 flex items-center gap-2.5">
                      <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div className="truncate">
                        <p className="text-xs font-bold text-zinc-950 truncate">{doc.fileName}</p>
                        <p className="text-[10px] text-zinc-400 font-mono">DOCUMENT FILE</p>
                      </div>
                    </div>
                    <a
                      href={`/api/documents/${doc.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors shrink-0"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </main>
    </div>
  );
}
