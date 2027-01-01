import Link from "next/link";
import { DailyQueue } from "@/components/DailyQueue";
import type { getOrgContext } from "@/lib/auth-helpers";
import { commercialScope } from "@/lib/commercial-scope";
import { dayDistance, type workload } from "@/lib/dashboard-metrics";
import { canReview, operationsReady } from "@/lib/operations";
import { orderScope, recipientScope, sampleScope } from "@/lib/order-scope";
import { prisma } from "@/lib/prisma";
import { activeWindow, approvesPrices, managesOffice } from "@/lib/team-access";

type Context = Awaited<ReturnType<typeof getOrgContext>>;

export default async function WorkOverview({ ctx, groups, now, shipping, due }: {
  due: {id:string; reference:string; date:string; days:number}[];
  ctx: Context; groups: ReturnType<typeof workload>; now: Date; shipping: boolean;
}) {
  const manager = managesOffice(ctx);
  const leadership = manager || ctx.ledTeamIds.length > 0;
  const approver = approvesPrices(ctx);
  const office = ctx.organization.id;
  const orders = orderScope(ctx);
  const [commercial,operations] = await Promise.all([commercialScope(ctx),ctx.teamsEnabled && operationsReady()]);
  const before = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+7));
  const [staff, recipients, quotes, deadlines, samples, purchases, shipments, supplierOrders, shared, sheets, shortages] = await Promise.all([
    leadership ? prisma.orgMembership.findMany({
      where: { organizationId: office, deletedAt: null, userId: { in: groups.flatMap(g => g.userId ? [g.userId] : []) } },
      select: { userId: true, user: { select: { firstName: true, lastName: true, email: true } } },
    }) : [],
    prisma.inquiryRecipient.findMany({ where: { ...recipientScope(ctx), inquiry: { status: { notIn: ["DRAFT","CLOSED","CANCELLED"] } },
      status: { in: ["PENDING","VIEWED","IN_PROGRESS","AWAITING_APPROVAL","CHANGES_REQUESTED"] } },
      select: { inquiryId: true, assignedUserId: true, status: true, inquiry: { select: { inquiryNumber: true } } },
      orderBy: { updatedAt: "asc" } }),
    prisma.quotation.findMany({ where: { ...commercial.quotation, status: { in: ["DRAFT","REVISED","NEGOTIATING"] } },
      orderBy: { validUntil: "asc" }, select: { id: true, quotationNumber: true, activeRevisionNumber: true, validUntil: true } }),
    prisma.milestoneExecution.findMany({ where: { organizationId: office, status: { not: "COMPLETED" },
      schedule: { order: { ...orders, orderStatus: { not: "COMPLETED" } } },
      OR: [{ isBlocked: true }, { revisedDate: { lt: before } }, { revisedDate: null, plannedDate: { lt: before } }] },
      select: { id: true, name: true, isBlocked: true, plannedDate: true, revisedDate: true, schedule: { select: { orderId: true, order: { select: { poNumber: true } } } } } }),
    prisma.sampleRequest.findMany({ where: { ...sampleScope(ctx),
      status: { notIn: ["CANCELLED","SUPERSEDED","PRODUCTION_RELEASED"] },
      AND: [{ OR: [{ status: { in: ["UNDER_BUYER_REVIEW","BUYER_REVIEW","DELIVERED","INTERNAL_REVIEW","REJECTED_RESUBMIT","REJECTED","REVISION_REQUIRED"] } },
        { targetDate: { lt: before }, status: { notIn: ["APPROVED","APPROVED_WITH_COMMENTS"] } },
        { isHold: true }, { isProductionGate: true, isProductionReleased: false }] }] },
      select: { id: true, styleName:true, currentRevision:true, sampleNumber: true, orderId:true, targetDate: true, isHold: true, status: true } }),
    operations && (manager || ctx.title === "MERCHANDISING_MANAGER") ? prisma.materialRequisition.findMany({
      where: { organizationId: office, status: "SUBMITTED_TO_PURCHASE", OR: [{ order: orders }, ...(manager ? [{ orderId: null }] : [])] },
      select: { id: true, orderId: true, requestedByUserId: true, requisitionNumber: true, targetDeliveryDate: true },
    }) : [],
    shipping ? prisma.shipmentPlan.findMany({ where: { organizationId: office, order: { deletedAt: null, orderStatus: { not: "COMPLETED" } },
      ...(manager ? {} : { OR: [{ inspectorId: ctx.userId }, { coordinatorId: ctx.userId }] }) },
      select: { orderId: true, state: true, documentRef: true, inspectorId: true, coordinatorId: true,
        packing: { select: { packingListNumber: true } }, order: { select: { deadline: true } } } }) : [],
    operations ? prisma.externalOrder.findMany({ where: { organizationId: office, status: { in: ["PENDING","IN_PRODUCTION"] },
      externalFactory: { organizationId: office }, ...(manager ? {} : { reporter: { userId: ctx.userId } }) },
      select: { id: true, styleDescription: true, deadline: true, trackingEntries: { take: 1, orderBy: { loggedAt: "desc" },
        select: { loggedAt: true } } } }) : [],
    ctx.teamsEnabled ? prisma.workGrant.count({ where: { organizationId: office, recipientId: ctx.userId, ...activeWindow(now),
      issuer: { deletedAt: null, user: { deletedAt: null } }, order: { deletedAt: null,
        ...(ctx.ledTeamIds.length ? { allocation: { teamId: { in: ctx.ledTeamIds } } } : {}) } } }) : 0,
    prisma.costingSheet.count({ where: { ...commercial.costing, status: "DRAFT" } }),
    prisma.bOMItem.findMany({where:{organizationId:office, bom:{order:{...orders,orderStatus:{not:"COMPLETED"}}},
      OR:[{shortageQty:{gt:0}},{readinessStatus:"SHORT"}]}, select:{itemName:true,bom:{select:{orderId:true,styleCode:true}}}}),
  ]);
  const peak = groups.reduce((max,g)=>Math.max(max,g.active),1);
  const names = new Map(staff.map(m => [m.userId, [m.user.firstName,m.user.lastName].filter(Boolean).join(" ") || m.user.email]));
  const queue: { sample?:boolean; label: string; detail: string; href: string; date?: Date | null; priority: number; review?:boolean }[] = [];
  for (const o of due.filter(d=>d.days<7)) queue.push({label:"Check delivery", detail:o.reference,
    date:new Date(o.date),href:"/dashboard/orders/"+o.id,priority:2});
  for(const m of shortages) if(m.bom.orderId) queue.push({label:"Material shortage",detail:m.bom.styleCode+" / "+m.itemName,
    href:"/dashboard/merchandising?tab=bom&orderId="+m.bom.orderId,priority:0});
  for (const r of recipients) {
    const pending = r.status === "AWAITING_APPROVAL";
    const label = !r.assignedUserId && manager ? "Assign inquiry" : pending ? (approver ? "Review price" : "Waiting for sign-off") :
      r.status === "CHANGES_REQUESTED" ? "Buyer requested changes" : "Prepare response";
    queue.push({ label, review:pending, detail: r.inquiry.inquiryNumber, href: "/dashboard/inquiries/"+r.inquiryId,
      priority: (pending && approver) || r.status === "CHANGES_REQUESTED" ? 1 : pending ? 4 : 3 });
  }
  for (const q of quotes) queue.push({ review:approver, label: approver ? "Review quotation" : "Open quotation",
    detail: q.quotationNumber+" · Rev "+q.activeRevisionNumber, date: q.validUntil,
    href: "/dashboard/merchandising/quotations/"+q.id, priority: approver ? 1 : 3 });
  for (const p of purchases.filter(p => canReview(ctx,p))) queue.push({ label: "Review purchase",review:true, detail: p.requisitionNumber,
    date: p.targetDeliveryDate, href: "/dashboard/operations?request="+p.id+"#req-"+p.id, priority: 1 });
  for (const s of shipments) {
    const label = s.state === "HOLD" ? "Inspection hold" : s.state === "PENDING" ? "Inspection pending" :
      !s.documentRef ? "Documents needed" : s.state === "PASSED" ? (manager ? "Review for release" : "Awaiting release") : "Dispatch pending";
    queue.push({ label, review:s.state==="PASSED" && !!s.documentRef, detail: s.packing.packingListNumber, date: s.order.deadline,
      href: "/dashboard/shipments?order="+s.orderId+"#plan-"+s.orderId, priority: s.state === "HOLD" ? 0 : 1 });
  }
  const waiting = ["UNDER_BUYER_REVIEW","BUYER_REVIEW","DELIVERED"];
  const revisions = ["REJECTED_RESUBMIT","REVISION_REQUIRED","REJECTED"];
  for (const s of samples) {
    const revise=revisions.includes(s.status);
    const release=["APPROVED","APPROVED_WITH_COMMENTS"].includes(s.status);
    const review=s.status==="INTERNAL_REVIEW";
    const label=s.isHold?"Sample on hold":revise?"Revise sample":release?"Production release pending":
      waiting.includes(s.status)?"Awaiting buyer feedback":review?"Review sample":s.status==="READY_FOR_DISPATCH"?"Dispatch sample":
      ["IN_TRANSIT","DISPATCHED"].includes(s.status)?"Check sample delivery":"Prepare sample";
    queue.push({sample:true,label,review:review||release,
      detail:[s.sampleNumber,s.styleName,"Rev "+s.currentRevision].join(" / "),
      date:s.targetDate,href:"/dashboard/merchandising?tab=sample&sampleId="+s.id+(s.orderId?"&orderId="+s.orderId:""),
      priority:s.isHold?0:revise||review||release?1:2});
  }
  for (const m of deadlines) queue.push({ label: m.isBlocked?"Blocked: "+m.name:m.name, detail: m.schedule.order.poNumber || "Order milestone", date: m.revisedDate ?? m.plannedDate,
    href: "/dashboard/merchandising?tab=ta&orderId="+m.schedule.orderId, priority: m.isBlocked?0:2 });
  for (const o of supplierOrders) queue.push({ label: o.trackingEntries.length ? "Supplier update" : "First report needed",
    detail: o.styleDescription+(o.trackingEntries.length ? " · Last "+o.trackingEntries[0].loggedAt.toISOString().slice(0,10) : ""),
    date: o.deadline, href: "/dashboard/operations?supplier="+o.id+"#supplier-"+o.id, priority: o.trackingEntries.length ? 3 : 2 });
  const rank = (item: typeof queue[number]) => {
    if(item.priority===0)return 0;
    if((item.review && approver) || (manager && item.label==="Check delivery" && item.date && dayDistance(now,item.date)<0))return 1;
    if(item.date && dayDistance(now,item.date)<0)return 2;
    if(item.sample && item.priority===1)return 3;
    if(item.date && dayDistance(now,item.date)===0)return 4;
    return 5+item.priority;
  };
  queue.sort((a,b) => rank(a)-rank(b) || Number(!!b.sample)-Number(!!a.sample) || (a.date?.getTime() ?? Infinity)-(b.date?.getTime() ?? Infinity));
  const dueSoon=due.filter(d=>d.days>=0 && d.days<7).length;
  const late=due.filter(d=>d.days<0).length;
  const focus=approver && queue.some(t=>t.review) ? "Approvals" :
    leadership && queue.some(t=>t.priority===0) ? "Blocked" : manager ? "All" :
    samples.length ? "Samples" : "All";
  return <>
    <div className="tl-tracking">
      <section className="tl-sampling">
        <Link href="/dashboard/merchandising?tab=sample">Sample tracking <span aria-hidden>↗</span></Link>
        <p><strong>{samples.length}</strong> to follow up</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link href="/dashboard/merchandising?tab=sample&status=AWAITING_BUYER">{samples.filter(s=>waiting.includes(s.status)).length} awaiting buyer</Link>
          <Link href="/dashboard/merchandising?tab=sample&status=REVISION_REQUIRED">{samples.filter(s=>revisions.includes(s.status)).length} to revise</Link>
        </div>
      </section>
      <section className="tl-output">
        <Link href="/dashboard/progress">Production tracking <span aria-hidden>↗</span></Link>
        <p><strong>{groups.reduce((total,g)=>total+g.active,0)}</strong> open orders</p>
        <a href="#reports" className="text-sm">{late} overdue · {dueSoon} due in 7 days</a>
      </section>
    </div>
    <section className="grid gap-4 lg:grid-cols-5">
    <DailyQueue focus={focus} scope={manager?"Office priorities":leadership?"Team priorities":"My priorities"} tasks={queue.map(({date,priority,...item})=>({...item,blocked:priority===0,
      days:date?dayDistance(now,date):undefined,date:date?.toISOString().slice(0,10)}))} />
    <div className="min-w-0 rounded-2xl border border-[#D4E4C1] bg-white p-5 lg:col-span-2">
      <h2 className="font-bold">{leadership ? "Workload by employee" : "My workload"}</h2>
      <p className="mt-1 text-xs text-slate-500">Active orders · next 7 days include today · UTC</p>
      <div className="my-4 max-h-52 overflow-auto">
        <table className="w-full text-right text-xs tabular-nums"><thead className="text-slate-500"><tr>
          <th className="text-left">Employee</th><th>Open</th><th>Late</th><th>7 days</th><th>Pieces left</th>
        </tr></thead><tbody>{groups.map(g => <tr key={g.userId ?? "none"} className="border-b border-slate-100">
          <th className="max-w-32 truncate py-3 text-left">{!g.userId ? "Unassigned" : g.userId===ctx.userId ? "Me" : names.get(g.userId) ?? "Inactive"}</th>
          <td className="min-w-12 px-1">{g.active}<div aria-hidden className="mt-1 flex h-1.5 justify-end rounded-full bg-slate-100"><div className="rounded-full bg-emerald-600" style={{width:100*g.active/peak+"%"}}/></div></td><td className={g.overdue ? "text-red-700" : ""}>{g.overdue}</td><td>{g.due}</td><td>{g.pieces.toLocaleString()}</td>
        </tr>)}</tbody></table>
        {!groups.length && <p className="py-4 text-sm text-slate-500">No active orders.</p>}
      </div>
      <div className="flex flex-wrap gap-3 text-xs font-semibold text-emerald-800">
        <Link href="/dashboard/costing">{sheets} costing drafts</Link>
        {ctx.teamsEnabled && <Link href="/dashboard/teams?view=shared">{shared} shared or cover assignments</Link>}
        {manager && <Link href="/dashboard/ownership">Commercial ownership →</Link>}
      </div>
    </div>
  </section></>;
}
