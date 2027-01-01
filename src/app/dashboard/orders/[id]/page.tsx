import { supervises } from "@/lib/team-access";
import OrderAssignment from "./OrderAssignment";
import { orderScope } from "@/lib/order-scope";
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

  const context = await getOrgContextWithRole();
  const { organization, role } = context;

  const order = await prisma.order.findUnique({
    where: { id, ...orderScope(context) },
    include: {
      stages: {
        orderBy: { sequence: "asc" },
      },
      documents: {
        orderBy: { uploadedAt: "desc" },
      },
      shipment: {select:{state:true,documentRef:true,dispatches:{select:{pieces:true}}}},
      taSchedule:{select:{executions:{select:{name:true,plannedDate:true,revisedDate:true,status:true,isBlocked:true}}}},
      sampleRequests:{where:{organizationId:organization.id,status:{notIn:["CANCELLED","SUPERSEDED"]}},orderBy:{updatedAt:"desc"},
        select:{isHold:true,isProductionGate:true,isProductionReleased:true,status:true}},
      styleBoms:{where:{organizationId:organization.id},select:{items:{where:{OR:[{readinessStatus:"SHORT"},{shortageQty:{gt:0}}]},select:{id:true},take:1}}},
      materialRequisitions:{where:{organizationId:organization.id},select:{id:true,requisitionNumber:true,status:true}},
      packingLists:{where:{organizationId:organization.id},select:{isValidated:true,status:true}},
      lineItems: {
        where:{deletedAt:null},
        include: {
          stageProgress: {
            include: {
              orderStage: true,
              loggedBy: { select: {firstName:true,lastName:true,email:true} },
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

  const allocation = context.teamsEnabled ? await prisma.teamAllocation.findUnique({
    where: { orderId: order.id, organizationId: organization.id },
    select: { teamId: true },
  }) : null;
  const canManageBuyers = supervises(context, allocation?.teamId);
  const candidates = role === "OWNER" && !context.teamsEnabled ? await prisma.orgMembership.findMany({
    where: { organizationId: organization.id, deletedAt: null, role: "MARKETING_DEPARTMENT", user: { deletedAt: null } },
    select: { userId: true, user: { select: { firstName: true, lastName: true, email: true } } },
    orderBy: { user: { firstName: "asc" } },
  }) : [];
  const buyerData = canManageBuyers ? await getBuyerAccessForOrder(order.id) : { activeAccesses: [], pendingInvites: [] };

  // Fetch visibility rules for OWNER, or active rule for non-OWNER
  let visibilityRules: import("@prisma/client").OrderVisibilityRule[] = [];
  let userRule: typeof visibilityRules[number] | null = null;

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

  const allLogs: (typeof order.lineItems[number]["stageProgress"][number] & Pick<typeof order.lineItems[number], "itemCode" | "styleName">)[] = [];

  for (const item of order.lineItems) {
    totalOrderQty += item.totalQty;
    let itemShipped = 0;
    for (const log of item.stageProgress) {
      if (log.orderStage?.isFinal) itemShipped += log.quantity;
      if(stages.some(s=>s.id===log.orderStageId)) allLogs.push({ ...log, itemCode: item.itemCode, styleName: item.styleName });
    }
    totalShippedQty += itemShipped;
  }

  allLogs.sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());

  const completionPercentage = totalOrderQty > 0 ? Math.round((totalShippedQty / totalOrderQty) * 100) : 0;
  const isCompleted = totalOrderQty > 0 && totalShippedQty >= totalOrderQty;

  const diffTime = new Date(order.deadline).getTime() - new Date().getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const hasAtLeastOneFullyPackedStyle = order.lineItems.some((item) => {
    const packingStage = stages.find(
      (s) => s.name.toLowerCase().includes("packing") || s.sequence === 11
    );
    const finalStage = stages.find((s) => s.isFinal || s.name.toLowerCase().includes("shipped"));

    const packedQty = item.stageProgress
      .filter(
        (log) =>
          (packingStage && log.orderStageId === packingStage.id) ||
          (finalStage && log.orderStageId === finalStage.id) ||
          log.orderStage?.name?.toLowerCase().includes("packing") ||
          log.orderStage?.name?.toLowerCase().includes("shipped") ||
          log.orderStage?.isFinal
      )
      .reduce((sum, log) => sum + log.quantity, 0);

    return (
      (item.totalQty > 0 && packedQty >= item.totalQty) ||
      ["PACKING", "READY_FOR_SHIPMENT", "COMPLETED"].includes(order.orderStatus)
    );
  });

  const canCreatePackingList =
    (role === "OWNER" || role === "MARKETING_DEPARTMENT") && hasAtLeastOneFullyPackedStyle;

  const invoices = await prisma.invoiceRecord.findMany({
    where: {organizationId:organization.id, orderId:order.id}, select:{id:true, invoiceNumber:true},
  });
  const day = (d:Date) => d.toISOString().slice(0,10);
  const plain = (s:string) => s.replaceAll("_"," ").toLowerCase().replace(/^./,c=>c.toUpperCase());
  const suite = (tab:string) => "/dashboard/merchandising?tab="+tab+"&orderId="+order.id;
  const shipment=order.shipment;
  const dispatched=shipment?.dispatches.reduce((sum,d)=>sum+d.pieces,0) ?? 0;
  const finished=order.orderStatus==="COMPLETED" || (totalOrderQty>0 && dispatched===totalOrderQty);
  const pending=order.taSchedule?.executions.filter(e=>e.status!=="COMPLETED").sort((a,b)=>
    Number(b.isBlocked)-Number(a.isBlocked) || +(a.revisedDate??a.plannedDate) - +(b.revisedDate??b.plannedDate))[0];
  const sample=order.sampleRequests.find(s=>s.isHold || (s.isProductionGate && !s.isProductionReleased)) ?? order.sampleRequests[0];
  const short=order.styleBoms.some(b=>b.items.length);
  const validated=order.packingLists.some(p=>p.isValidated && p.status==="FINALISED");
  const sections=[
    {label:"Time & action",href:suite("ta"),detail:pending ? (pending.isBlocked?"Blocked · ":"")+pending.name+" · "+day(pending.revisedDate??pending.plannedDate) : order.taSchedule?"Schedule complete":"Plan milestones"},
    {label:"Samples",href:suite("sample"),detail:sample ? (sample.isHold?"On hold · ":"")+plain(sample.status)+" · "+order.sampleRequests.length+" total":"No samples yet"},
    {label:"Materials",href:suite("bom"),detail:short?"Review material shortage":order.styleBoms.length===1?"1 bill of materials":order.styleBoms.length+" bills of materials"},
    {label:"Production",href:"#production",detail:stages.length===order.stages.length?completionPercentage+"% through final stage":"View permitted stages"},
    {label:"Packing",href:suite("packing"),detail:validated?"Finalized packing list":order.packingLists.length===1?"1 packing list":order.packingLists.length+" packing lists"},
    {label:"Quality & dispatch",href:shipment||validated?"/dashboard/shipments?order="+order.id+"#plan-"+order.id:suite("packing"),
      detail:shipment?plain(shipment.state)+" · "+shipment.dispatches.length+(shipment.dispatches.length===1?" dispatch":" dispatches"):validated?"Review inspection setup":"Requires finalized packing"},
    {label:"Documents",href:"#documents",detail:order.documents.length+(order.documents.length===1?" file":" files")},
    {label:"Invoices",href:"#invoices",detail:invoices.length+(invoices.length===1?" linked invoice":" linked invoices")},
    {label:"Activity",href:"#activity",detail:allLogs.length+(allLogs.length===1?" production entry":" production entries")},
  ];
  const next = finished ? {label:"Review shipment and documents",href:shipment?sections[5].href:"#documents"}
    : order.orderStatus==="ON_HOLD" ? {label:"Review order hold",href:suite("orders")+"&overview=1"}
    : shipment ? {label:shipment.state==="HOLD"?"Review inspection hold":shipment.state==="RELEASED"?"Check dispatch balance":!shipment.documentRef?"Review inspection and documents":"Review shipment release",href:sections[5].href}
    : validated ? {label:"Review inspection setup",href:sections[5].href}
    : sample && (sample.isHold || (sample.isProductionGate && !sample.isProductionReleased)) ? {label:"Review sample release",href:sections[1].href}
    : pending?.isBlocked ? {label:"Resolve "+pending.name,href:sections[0].href}
    : short ? {label:"Review material shortage",href:sections[2].href}
    : canCreatePackingList ? {label:"Review packing",href:sections[4].href}
    : pending ? {label:"Review "+pending.name,href:sections[0].href}
    : {label:"Review production progress",href:"#production"};

  return (
    <div className="space-y-5 max-w-7xl mx-auto w-full">
      {/* Breadcrumbs & Header */}
      <div>
        <div className="flex items-center gap-2 text-slate-500 mb-2 text-xs font-medium">
          <Link href="/dashboard/orders" className="hover:text-slate-900 transition-colors">
            Orders
          </Link>
          <span>/</span>
          <span className="text-blue-600 font-semibold">#{order.id.slice(-6).toUpperCase()}</span>
        </div>
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              Order 360 · {order.buyerName}
            </h2>
            <p className="text-slate-500 mt-1 flex flex-wrap items-center gap-3">
              PO Number: <span className="text-blue-600 font-bold">{order.poNumber || "N/A"}</span>
              <span className="flex items-center gap-1 text-xs text-slate-400 font-mono">
                <RefreshCw className="h-3 w-3 text-emerald-500" />
                Last updated: <span className="text-slate-600 font-semibold">{relativeTime(order.updatedAt)}</span>
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {canCreatePackingList && (
              <Link
                href={`/dashboard/merchandising/packing/new?orderId=${order.id}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-sm font-semibold transition-colors shadow-sm"
              >
                <Package className="h-3.5 w-3.5" />
                Create Packing List
              </Link>
            )}
            <Link
              href={suite("orders")+"&overview=1"}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-950 text-white hover:bg-zinc-800 text-sm font-semibold transition-colors shadow-sm"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              Detailed overview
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

      <section aria-label="Order overview" className="space-y-4 rounded-2xl border border-[#d4e4c1] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-900">{plain(order.orderStatus)}</span>
          <strong>{totalOrderQty.toLocaleString()} pcs</strong>
          {showDeadlineToUser && <span>Due {day(order.deadline)}</span>}
          <span>{dispatched.toLocaleString()} dispatched</span>
        </div>
        <p className="text-sm text-slate-600">{order.lineItems.map(item=>item.styleName).join(" / ") || "No styles recorded"}</p>
        <Link data-next-action href={next.href} className="flex items-center justify-between gap-3 rounded-xl bg-emerald-950 px-4 py-3 text-white hover:bg-emerald-900">
          <span><span className="block text-xs text-emerald-200">Next step</span><strong>{next.label}</strong></span>
          <span aria-hidden>→</span>
        </Link>
        <div className="grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 xl:grid-cols-3">
          {sections.map(s=><Link key={s.label} href={s.href} className="bg-white p-4 hover:bg-emerald-50">
            <span className="block text-sm font-semibold text-emerald-900">{s.label} ↗</span>
            <span className="mt-1 block text-xs leading-5 text-slate-600">{s.detail}</span>
          </Link>)}
        </div>
        {order.materialRequisitions.filter(req=>req.status!=="FULFILLED").map(req=><Link key={req.id} href={"/dashboard/operations#req-"+req.id} className="mr-3 inline-block text-sm font-semibold text-emerald-800 underline">{req.requisitionNumber} · {plain(req.status)}</Link>)}
        <div id="invoices" className="flex flex-wrap gap-4 text-sm">
          {invoices.map(inv=><Link className="text-emerald-800 underline" key={inv.id} href={"/dashboard/invoices/"+inv.id+"/edit"}>{inv.invoiceNumber}</Link>)}
          <Link className="font-semibold text-emerald-800" href={"/dashboard/invoices/new?orderId="+order.id}>+ Create invoice</Link>
        </div>
      </section>
      <details className="rounded-xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer font-semibold">Assignments and access</summary>
      {context.teamsEnabled && (
        <Link href={`/dashboard/teams?order=${order.id}`} className="inline-flex text-sm font-semibold text-emerald-800">
          Manage assignment and access &rarr;
        </Link>
      )}
      {role === "OWNER" && !context.teamsEnabled && (
        <OrderAssignment key={order.merchandiserUserId ?? "unassigned"} orderId={order.id} current={order.merchandiserUserId}
          candidates={candidates.map(({ userId, user }) => ({
            id: userId, label: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email,
          }))} />
      )}

      {/* Buyer portal management for office management and the responsible lead */}
      {canManageBuyers && (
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

      </details>
      <section id="production" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Production progress</h2>
          {!isCompleted && !finished && <Link className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white" href={"/dashboard/progress?orderId="+order.id}>Open production</Link>}
        </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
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
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Final stage output</p>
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

      </section>
      <section id="documents">
      {/* Order Documents & Tech Packs (Cloudflare R2) */}
      <OrderDocumentsSection
        orderId={order.id}
        initialDocuments={order.documents}
        canManage={role !== "BUYER"}
      />
      </section>
      <div id="activity" />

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
