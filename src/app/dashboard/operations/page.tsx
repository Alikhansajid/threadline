import { ServerPager } from "@/components/ServerPager";
import { pageNumber, windowFor, type ListParams } from "@/lib/paging";
import type { Prisma } from "@prisma/client";
import Link from "next/link";
import Form from "@/components/OperationForm";
import { getOrgContext } from "@/lib/auth-helpers";
import { canReview, operationsReady } from "@/lib/operations";
import { orderScope } from "@/lib/order-scope";
import { managesOffice } from "@/lib/team-access";
import { prisma } from "@/lib/prisma";

const panel = "space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const date = (d?: Date | null) => d?.toISOString().slice(0,10) ?? "No date";
export default async function Operations({searchParams}:{searchParams:Promise<ListParams>}) {
  const params=await searchParams;
  const ctx = await getOrgContext();
  const office = ctx.organization.id;
  const manager = managesOffice(ctx);
  if (!ctx.teamsEnabled || !await operationsReady()) return <p className={panel}>Operations setup is pending for this database.</p>;
  const scope = orderScope(ctx);
  const floorWhere={...scope,orderStatus:{not:"COMPLETED"}};
  const requestWhere: Prisma.MaterialRequisitionWhereInput={...{ organizationId: office, status: { not: "FULFILLED" },
      OR: [{ order: scope }, ...(manager ? [{ orderId: null }] : [])] },...(typeof params.request==="string"?{id:params.request}:{})};
  const externalWhere: Prisma.ExternalOrderWhereInput={...{ organizationId: office, externalFactory: { organizationId: office },
      ...(manager ? {} : { reporter: { userId: ctx.userId } }), status: { in: ["PENDING","IN_PRODUCTION"] } },...(typeof params.supplier==="string"?{id:params.supplier}:{})};
  const [staff, orders, requests, external,requestCount,externalCount,floorCount,withoutStaff,reviewCount] = await Promise.all([
    manager ? prisma.orgMembership.findMany({ where: { organizationId: office, deletedAt: null,
      role: { not: "BUYER" }, user: { deletedAt: null } }, select: { userId: true, role: true,
        user: { select: { email: true, firstName: true, lastName: true } } } }) : [],
    manager ? prisma.order.findMany({ where: floorWhere,...windowFor(pageNumber(params.floor)),
      select: { id: true, poNumber: true, buyerName: true, deadline: true, floorWork: true },
      orderBy: [{ deadline: "asc" },{id:"asc"}] }) : [],
    prisma.materialRequisition.findMany({ where:requestWhere,...windowFor(pageNumber(params.requests)),
      include: { items: true, order: { select: { poNumber: true, buyerName: true } } }, orderBy: [{createdAt:"asc"},{id:"asc"}] }),
    prisma.externalOrder.findMany({ where:externalWhere,...windowFor(pageNumber(params.external)),
      select: { id: true, styleDescription: true, deadline: true, totalQty: true, reporter: true,
        externalFactory: { select: { factoryName: true } }, trackingEntries: { orderBy: [{ loggedAt: "desc" }, { id: "desc" }], take: 3 } },
      orderBy: [{ deadline: "asc" },{id:"asc"}] }),
    prisma.materialRequisition.count({where:requestWhere}),
    prisma.externalOrder.count({where:externalWhere}),
    manager?prisma.order.count({where:floorWhere}):0,
    manager?prisma.order.count({where:{...floorWhere,floorWork:{none:{}}}}):0,
    manager||ctx.title==="MERCHANDISING_MANAGER"?prisma.materialRequisition.count({where:{
      ...requestWhere,status:"SUBMITTED_TO_PURCHASE",requestedByUserId:{not:ctx.userId},...(manager?{}:{orderId:{not:null}}),
    }}):0,
  ]);
  const options = (floor: boolean) => staff.filter(s => (s.role === "PRODUCTION_DEPARTMENT") === floor)
    .map(s => <option key={s.userId} value={s.userId}>{[s.user.firstName,s.user.lastName].filter(Boolean).join(" ") || s.user.email}</option>);
  const name = (id: string) => staff.find(s => s.userId === id)?.user.email;
  const review = requests.filter(r => r.status === "SUBMITTED_TO_PURCHASE" && canReview(ctx,r));
  return <main className="mx-auto max-w-6xl space-y-5 text-slate-900">
    <header className="space-y-3"><h1 className="text-3xl font-bold">{manager ? "Office operations" : "My operations"}</h1>
      <nav className="flex flex-wrap gap-4 text-sm font-semibold text-emerald-800">
        <a href="#materials">{reviewCount} to review · {requestCount} open requests</a>
        <a href="#external">{externalCount} outsourced orders</a>
        {manager && <a href="#floor">{withoutStaff} without floor staff</a>}
        <Link href="/dashboard/shipments">Quality &amp; dispatch</Link>
        <Link href="/dashboard/merchandising">Merchandising</Link>
        {ctx.isOwner && <Link href="/dashboard/operations/suppliers">Manage factories and orders</Link>}
      </nav>
    </header>
    <h2 id="materials" className="text-xl font-semibold">Material purchases</h2>
    {(params.request||params.supplier) && <Link href="/dashboard/operations" className="underline">View all operations</Link>}
    <ServerPager field="requests" label="requests" total={requestCount}/>
    {!requests.length && <p>No open material requests.</p>}
    {[...review, ...requests.filter(r => !review.includes(r))].map(r => {
      const fields = <><input type="hidden" name="req" value={r.id} /><input type="hidden" name="version" value={r.updatedAt.toISOString()} /></>;
      const decisions = review.includes(r) ? ["approve","return"] :
        r.status === "DRAFT" && (manager || r.requestedByUserId === ctx.userId) ? ["submit"] :
        r.status === "APPROVED" && (manager || canReview(ctx,r)) ? ["issue"] : [];
      return <article id={"req-"+r.id} key={r.id} className={panel}>
        <h3 className="font-semibold">{r.requisitionNumber} · {r.order?.buyerName} {r.order?.poNumber}</h3>
        <p className="text-sm text-slate-600">{r.status.replaceAll("_"," ")} · Target {date(r.targetDeliveryDate)} {r.notes}</p>
        {r.items.map(i => <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm">
          <span>{i.itemName} {i.specification} · {i.receivedQty} / {i.orderedQty || i.requiredQty} {i.uom} received · {i.unitPrice ?? "Price unset"}</span>
          {(manager || r.requestedByUserId === ctx.userId || canReview(ctx,r)) && ["PO_ISSUED","PARTIALLY_RECEIVED"].includes(r.status) && i.receivedQty < (i.orderedQty || i.requiredQty) &&
            <Form office={office} op="receipt" label="Update received">
              {fields}<input type="hidden" name="item" value={i.id} />
              <input type="number" step="any" min={i.receivedQty} max={i.orderedQty || i.requiredQty} placeholder="New total" name="quantity" required />
            </Form>}
        </div>)}
        <div className="flex flex-wrap gap-4">{decisions.map(d => <Form key={d} office={office} op="purchase"
          label={d === "issue" ? "Mark PO issued" : d === "submit" ? "Resubmit" : d === "return" ? "Return" : "Approve quantities"}>
          {fields}<input type="hidden" name="decision" value={d} />
          {d === "return" && <input name="note" required maxLength={500} placeholder="Reason for return" />}
        </Form>)}</div>
      </article>;
    })}
    <h2 id="external" className="text-xl font-semibold">Outsourced production</h2>
    <ServerPager field="external" label="supplier orders" total={externalCount}/>
    {!external.length && <p>No active supplier orders.</p>}
    {external.map(o => <article id={"supplier-"+o.id} key={o.id} className={panel}>
      <h3 className="font-semibold">{o.externalFactory.factoryName} · {o.styleDescription} · {o.totalQty} pieces</h3>
      <p className={o.deadline && o.deadline < new Date() ? "text-red-700" : ""}>Due {date(o.deadline)}</p>
      {manager && <Form office={office} op="assign" label="Assign reporter">
        <input type="hidden" name="order" value={o.id} /><input type="hidden" name="previous" value={o.reporter?.userId ?? ""} />
        <select name="employee" defaultValue={o.reporter?.userId ?? ""}><option value="">Unassigned</option>{options(false)}</select>
      </Form>}
      {!o.trackingEntries.length && <p className="text-amber-800">Awaiting first report</p>}
      {o.trackingEntries.map(e => <p key={e.id} className="text-sm">{date(e.loggedAt)} · {e.stageName} · {e.unitsCompleted} pieces · {e.notes}</p>)}
      <Form office={office} op="report" label="Record report">
        <input type="hidden" name="order" value={o.id} />
        <label>Report date<input type="date" name="reported" required max={new Date().toISOString().slice(0,10)} defaultValue={new Date().toISOString().slice(0,10)} /></label>
        <label>Source<select name="source" required><option value="">Choose</option><option value="EMAIL">Email</option><option value="PHONE">Phone</option><option value="VISIT">Factory visit</option><option value="MESSAGE">Message</option></select></label>
        <input name="stage" required placeholder="Production stage" maxLength={100} />
        <input name="units" type="number" min={0} max={o.totalQty} placeholder="Completed" required />
        <input name="notes" placeholder="Source or evidence reference" maxLength={500} />
      </Form>
    </article>)}
    {manager && <><h2 id="floor" className="text-xl font-semibold">In-house production</h2>
      <p className="text-sm">Assign staff per order. Buyer and PO are hidden by default. Existing stage and deadline restrictions still apply.</p>
      <ServerPager field="floor" label="floor orders" total={floorCount}/>
      {orders.map(o => <article key={o.id} className={panel}>
        <h3 className="font-semibold">{o.buyerName} · {o.poNumber} · Work {o.id.slice(-8).toUpperCase()} · {date(o.deadline)}</h3>
        {[...o.floorWork, null].map(a => <Form key={a?.userId ?? "add"} office={office} op="floor" label={a ? "Save changes" : "Assign"}>
          <input type="hidden" name="order" value={o.id} />
          {a ? <><input type="hidden" name="employee" value={a.userId} />{name(a.userId)}</> :
            <select name="employee" required><option value="">Production employee</option>{options(true).filter(opt => !o.floorWork.some(w => w.userId === opt.key))}</select>}
          <label><input type="checkbox" name="showBuyer" defaultChecked={a?.showBuyer} /> Buyer</label>
          <label><input type="checkbox" name="showPo" defaultChecked={a?.showPo} /> PO number</label>
          {a && <label><input type="checkbox" name="remove" /> Remove</label>}
        </Form>)}
      </article>)}</>}
  </main>;
}
