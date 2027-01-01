import { ServerPager } from "@/components/ServerPager";
import { pageNumber, windowFor, type ListParams } from "@/lib/paging";
import Link from "next/link";
import Form from "@/components/OperationForm";
import { shippingAction } from "@/app/actions/shipments";
import { getOrgContext } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { managesOffice } from "@/lib/team-access";
import { orderScope } from "@/lib/order-scope";
import { balance, shipmentsReady } from "@/lib/shipments";

export default async function ShipmentsPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const params=await searchParams;
  const view=typeof params.view==="string"?params.view:"open";
  const order=typeof params.order==="string"?params.order:"";
  const ctx = await getOrgContext();
  if (!ctx.teamsEnabled || !await shipmentsReady()) return <p>Shipment setup is pending for this database.</p>;
  const office = ctx.organization.id;
  const manager = managesOffice(ctx);
  const scope: import("@prisma/client").Prisma.OrderWhereInput={ organizationId: office, deletedAt: null, OR: [
        { ...orderScope(ctx), packingLists: { some: { status: "FINALISED", isValidated: true } } },
        { shipment: { OR: [{ inspectorId: ctx.userId }, { coordinatorId: ctx.userId }] } },
      ] };
  const state=["HOLD","PASSED","RELEASED"].find(s=>s===view);
  const where: import("@prisma/client").Prisma.OrderWhereInput={...scope,...(order ? {id:order} :
    view==="all" ? {} : view==="completed" ? {orderStatus:"COMPLETED"} : {orderStatus:{not:"COMPLETED"},
    ...(state?{shipment:{state:state as "HOLD"|"PASSED"|"RELEASED"}}:{})})};
  const [orders, staff, total, counts] = await Promise.all([
    prisma.order.findMany({
      where, ...windowFor(pageNumber(params.page)),
      select: { id: true, poNumber: true, deadline: true, orderStatus: true,
        lineItems: { where: { organizationId: office, deletedAt: null }, select: { totalQty: true } },
        packingLists: { where: { organizationId: office, status: "FINALISED", isValidated: true },
          select: { id: true, packingListNumber: true, totalPcsPacked: true, exportPackages: { where: { organizationId: office }, select: { packageNumber: true } } } },
        shipment: { include: { dispatches: { orderBy: { shippedOn: "desc" } } } },
      }, orderBy: [{ deadline: "asc" },{id:"asc"}],
    }),
    manager ? prisma.orgMembership.findMany({ where: { organizationId: office, deletedAt: null,
      role: { in: ["OWNER","MARKETING_DEPARTMENT"] }, user: { deletedAt: null } },
      select: { userId: true, user: { select: { email: true } } } }) : [],
    prisma.order.count({where}),
    Promise.all((["HOLD","PASSED","RELEASED"] as const).map(state=>prisma.order.count({where:{...scope,orderStatus:{not:"COMPLETED"},shipment:{state}}}))),
  ]);
  const employees = staff.map(s => <option key={s.userId} value={s.userId}>{s.user.email}</option>);
  const today = new Date().toISOString().slice(0,10);
  const visible=orders;
  return <main className="mx-auto max-w-5xl space-y-5 text-slate-900">
    <h1 className="text-3xl font-bold">Quality &amp; dispatch</h1>
    <p>Finalise a matching <Link className="underline" href="/dashboard/merchandising?tab=packing">packing list</Link> to start. Inspection and document checks precede management release.</p>
    <div className="grid gap-3 sm:grid-cols-3">
      {["HOLD","PASSED","RELEASED"].map((s,i) => <Link key={s} href={"/dashboard/shipments?view="+s} aria-current={s===view?"page":undefined} className="rounded-xl border bg-white p-4 hover:border-emerald-600 aria-[current=page]:border-emerald-700">
        <p className="text-sm">{["Inspection holds","Passed, awaiting release","Released for dispatch"][i]}</p>
        <strong className="text-2xl">{counts[i]}</strong>
      </Link>)}
    </div>
    <nav aria-label="Dispatch filters" className="flex flex-wrap items-center gap-3 text-sm">
      {["open","completed","all"].map(key=><Link key={key} href={"/dashboard/shipments?view="+key} aria-current={!order && key===(view??"open")?"page":undefined} className="rounded-lg bg-white px-3 py-2 font-semibold capitalize aria-[current=page]:bg-emerald-900 aria-[current=page]:text-white">{key}</Link>)}
      <span>{total} orders</span>
    </nav>
    {!visible.length && <p>No finalised packing lists or shipment assignments.</p>}
    {visible.map(o => {
      const p = o.shipment;
      const packing = o.packingLists.find(l => l.id === p?.packingListId) ?? o.packingLists[0];
      const totals = balance(o.lineItems.reduce((n,i) => n + i.totalQty,0), packing?.totalPcsPacked ?? 0, p?.dispatches ?? []);
      const qa = p?.inspectorId === ctx.userId;
      const shipping = p?.coordinatorId === ctx.userId;
      const done = o.orderStatus === "COMPLETED";
      const fields = <><input type="hidden" name="order" value={o.id} /><input type="hidden" name="revision" value={p?.revision ?? 0} /></>;
      const props = { action: shippingAction, office };
      return <section id={"plan-"+o.id} key={o.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">{o.poNumber || o.id} · Due {o.deadline.toISOString().slice(0,10)} · {done ? "Completed" : p?.state ?? "Unassigned"}</h2>
        {o.orderStatus === "ON_HOLD" && <p className="text-red-700">Order on hold</p>}
        <div className="flex flex-wrap gap-5 text-sm">
          <span>Ordered <b>{totals.ordered}</b></span><span>Packed <b>{totals.packed}</b></span>
          <span>Dispatched <b>{totals.shipped}</b></span><span>Outstanding <b>{totals.remaining}</b></span>
        </div>
        {p && <p className="text-sm">{packing?.packingListNumber} · Inspection {p.finding ?? "pending"} · Documents {p.documentRef ?? "pending"}</p>}
        {p?.dispatches.map(d => <p className="text-sm" key={d.id}>{d.shippedOn.toISOString().slice(0,10)} · {d.reference} · {d.pieces} pieces</p>)}
        {!done && manager && <details open={!p}>
          <summary className="mb-3 cursor-pointer text-emerald-800">Assign inspection and shipping</summary>
          <Form {...props} op="setup" label={p ? "Reassign and restart checks" : "Assign work"}>
            {fields}
            <label>Packing list<select name="packing" required defaultValue={p?.packingListId}>
              {o.packingLists.filter(l => !p || l.id === p.packingListId).map(l =>
                <option key={l.id} value={l.id}>{l.packingListNumber} ({l.totalPcsPacked})</option>)}
            </select></label>
            <label>Inspector<select name="inspector" required defaultValue={p?.inspectorId ?? ""}><option value="">Choose</option>{employees}</select></label>
            <label>Coordinator<select name="coordinator" required defaultValue={p?.coordinatorId ?? ""}><option value="">Choose</option>{employees}</select></label>
          </Form>
          {p && p.state !== "HOLD" && !totals.shipped && <Form {...props} op="cancel" label="Cancel plan to correct packing">{fields}</Form>}
        </details>}
        {!done && p && <>
          {(qa || manager) && <Form {...props} op="inspect" label="Record inspection">
            {fields}<select name="decision" required><option value="">Decision</option><option value="HOLD">Hold</option>{qa && <option value="PASSED">Pass</option>}</select>
            <input required name="finding" placeholder="Inspection findings" maxLength={500} />
          </Form>}
          {shipping && <Form {...props} op="documents" label="Save document reference">
            {fields}{packing?.exportPackages.length ? <select name="reference" required>
              <option value="">Select export package</option>
              {packing.exportPackages.map(pkg => <option key={pkg.packageNumber}>{pkg.packageNumber}</option>)}
            </select> : <input required name="reference" placeholder="External document reference" maxLength={128} />}
          </Form>}
          {manager && (p.state === "PASSED" || (p.state === "RELEASED" && o.orderStatus !== "READY_FOR_SHIPMENT")) && p.documentRef && o.orderStatus !== "ON_HOLD" &&
            <Form {...props} op="release" label="Release for shipment">{fields}</Form>}
          {shipping && p.state === "RELEASED" && o.orderStatus === "READY_FOR_SHIPMENT" &&
            <Form {...props} op="dispatch" label="Record dispatch">
              {fields}<input required name="reference" placeholder="Unique dispatch reference" maxLength={128} />
              <input required type="date" name="shippedOn" max={today} defaultValue={today} />
              <input required type="number" name="pieces" min={1} max={totals.available} placeholder="Pieces" />
            </Form>}
        </>}
      </section>;
    })}
    <ServerPager total={total} label="shipments"/>
  </main>;
}
