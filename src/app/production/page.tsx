import { ServerPager } from "@/components/ServerPager";
import { pageNumber, windowFor, type ListParams } from "@/lib/paging";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import OperationForm from "@/components/OperationForm";
import { getStaffContext } from "@/lib/auth-helpers";
import { allowedStage, availableUnits, floorLabels, operationsReady, pendingGate } from "@/lib/operations";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { prisma } from "@/lib/prisma";

export default async function ProductionPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const {view,page}=await searchParams;
  const ctx = await getStaffContext();
  if (!ctx.isProductionDepartment) redirect("/dashboard");
  const organizationId = ctx.organization.id;
  const enabled = await operationsReady() && (await getSubscriptionAccess(organizationId, ctx.subscription)).canAccess;
  const base={ organizationId, userId:ctx.userId, order:{organizationId,deletedAt:null,orderStatus:{not:"COMPLETED"}} };
  const held={OR:[{orderStatus:"ON_HOLD"},{sampleRequests:{some:{...pendingGate,organizationId}}}]};
  const where={...base,order:{...base.order,...(view==="blocked"?held:view==="open"?{NOT:held}:{})}};
  const [total,heldCount,jobs] = enabled ? await Promise.all([
    prisma.floorAssignment.count({where:base}),prisma.floorAssignment.count({where:{...base,order:{...base.order,...held}}}),
    prisma.floorAssignment.findMany({
    where,...windowFor(pageNumber(page)),
    orderBy: [{ order: { deadline: "asc" } },{orderId:"asc"}],
    select: { showBuyer: true, showPo: true, order: { select: {
      id: true, buyerName: true, poNumber: true, deadline: true, orderStatus: true,
      sampleRequests: { where: { ...pendingGate, organizationId }, take: 1, select: { id: true } },
      stages: { where: { organizationId }, orderBy: { sequence: "asc" }, select: { id: true, name: true } },
      lineItems: { where: { deletedAt: null, organizationId }, select: { id: true, styleName: true, totalQty: true,
        stageProgress: { where: { organizationId }, select: { orderStageId: true, quantity: true } } } },
    } } },
  })]) : [0,0,[]];
  const matched=view==="blocked"?heldCount:view==="open"?total-heldCount:total;
  const rules = jobs.length ? await prisma.orderVisibilityRule.findMany({
    where: { organizationId, role: "PRODUCTION_DEPARTMENT", orderId: { in: jobs.map(j => j.order.id) } },
  }) : [];
  const blocked = (job:typeof jobs[number]) => job.order.orderStatus==="ON_HOLD" || job.order.sampleRequests.length>0;
  const visible=jobs.filter(job=>view==="blocked"?blocked(job):view==="open"?!blocked(job):true);
  return <main className="tl-floor w-full mx-auto max-w-5xl space-y-5 p-5 text-slate-900 sm:p-10">
    <header className="flex flex-wrap gap-4 items-center justify-between">
      <div><p className="text-sm text-emerald-800">{ctx.organization.name}</p>
        <h1 className="text-2xl font-bold">My production work</h1></div>
      <form action={async () => { "use server"; await signOut({ redirectTo: "/sign-in" }); }}>
        <button className="rounded-full border px-4 py-2 text-sm font-semibold">Sign out</button>
      </form>
    </header>
    <p>{enabled ? total + (total === 1 ? " assigned order" : " assigned orders") : "Production reporting unavailable. Contact office management."}</p>
    {total > 0 && <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
      <span className="border-l-4 border-emerald-600 pl-2">Completed</span>
      <span className="border-l-4 border-amber-400 pl-2">Available at stage</span>
      <span className="border-l-4 border-slate-200 pl-2">Waiting</span>
    </div>}
    {total>0 && <nav aria-label="Production filters" className="flex flex-wrap gap-2 text-sm">
      {[["all","All jobs",total],["open","No holds",total-heldCount],["blocked","On hold",heldCount]].map(([key,label,count])=>
        <a key={key} aria-current={(view??"all")===key?"page":undefined} href={"/production?view="+key}
          className="rounded-lg border px-3 py-2 font-semibold aria-[current=page]:bg-emerald-900 aria-[current=page]:text-white">{label} &middot; {count}</a>)}
    </nav>}
    <ServerPager total={matched} label="production jobs"/>
    {enabled && !visible.length && <p role="status">No assigned work in this view.</p>}
    {visible.map(job => {
      const o = job.order;
      const rule = rules.find(r => r.orderId === o.id);
      const labels = floorLabels(o, job);
      return <section key={o.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold">{[labels.reference, labels.buyer, labels.po].filter(Boolean).join(" / ")}</h2>
        <p>{o.orderStatus.replaceAll("_", " ")} {rule?.showDeadline !== false &&
          <span className={o.deadline.toISOString().slice(0,10) < new Date().toISOString().slice(0,10) ? "text-red-700" : ""}> · Due {o.deadline.toISOString().slice(0,10)}</span>}</p>
        {o.orderStatus==="ON_HOLD" && <p className="font-semibold text-amber-800">Order on hold. Contact your team leader before reporting output.</p>}
        {o.sampleRequests.length > 0 && <p className="text-amber-800">Output blocked until the required samples are released.</p>}
        {o.lineItems.map(line => <div key={line.id} className="space-y-3 border-t border-slate-200 pt-3">
          <h3 className="font-semibold">{line.styleName} · {line.totalQty} pieces</h3>
          {o.stages.map((stage,i) => {
            if (!allowedStage(rule?.visibleStageIds, stage.id)) return null;
            const units = availableUnits(o.stages,i,line.totalQty,line.stageProgress);
            return <div key={stage.id} className="grid items-center gap-3 md:grid-cols-[minmax(0,1fr)_17rem]">
              <div className="min-w-0">
                <p className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
                  <strong>{stage.name}</strong><span>{units.completed} done / {units.remaining} available</span>
                </p>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                  <span className="bg-emerald-600" style={{width:100*units.completed/Math.max(line.totalQty,1)+"%"}}/>
                  <span className="bg-amber-400" style={{width:100*units.remaining/Math.max(line.totalQty,1)+"%"}}/>
                </div>
              </div>
              {!o.sampleRequests.length && o.orderStatus !== "ON_HOLD" && units.remaining > 0 && <OperationForm office={organizationId} op="output" label="Record output">
                <input type="hidden" name="line" value={line.id} />
                <input type="hidden" name="stage" value={stage.id} />
                <input type="number" required name="quantity" min={1} max={units.remaining} className="w-28" aria-label={stage.name + " pieces"} placeholder="Pieces" />
              </OperationForm>}
            </div>;
          })}
        </div>)}
      </section>;
    })}
  </main>;
}
