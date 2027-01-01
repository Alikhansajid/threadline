import { ServerPager } from "@/components/ServerPager";
import { pageNumber, windowFor } from "@/lib/paging";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, BriefcaseBusiness, CalendarClock, Share2 } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { orderScope } from "@/lib/order-scope";
import { acceptsGrant, activeWindow, managesOffice, supervises, titleNames } from "@/lib/team-access";
import WorkForm from "./WorkForm";

const panel = "space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const input = "block mt-1 rounded-lg border border-slate-300 bg-white p-2 text-sm max-w-full";
const date = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const grantLabels = { VIEW: "View only", ASSIST: "Assistant", COVER: "Leave cover" };

export default async function TeamsPage({ searchParams }: {
  searchParams: Promise<{ view?: string; order?: string;page?:string }>;
}) {
  const ctx = await getOrgContext();
  if (ctx.isProductionDepartment) redirect("/dashboard");
  if (!ctx.teamsEnabled) return (
    <section className={panel}>
      <h1 className="text-2xl font-semibold">Teams &amp; work</h1>
      <p>Team setup is pending for this database. Existing assignments remain available in Orders.</p>
      <Link href="/dashboard/orders" className="text-emerald-800 underline">Open orders</Link>
    </section>
  );

  const { view, order, page } = await searchParams;
  const position=pageNumber(page);
  const office = ctx.organization.id;
  const manager = managesOffice(ctx);
  const now = new Date();
  const staffFilter = { organizationId: office, deletedAt: null, user: { deletedAt: null } };
  const [staff, teams, personal, received, issued, selected] = await Promise.all([
    prisma.orgMembership.findMany({
      where: { ...staffFilter, role: { in: ["MARKETING_DEPARTMENT", "OWNER"] } },
      select: { userId: true, role: true, position: true,
        user: { select: { firstName: true, lastName: true, email: true } } },
      orderBy: { user: { firstName: "asc" } },
    }),
    prisma.officeTeam.findMany({
      where: { organizationId: office, ...(manager ? {} : { id: { in: ctx.teamIds } }) },
      include: { seats: { where: { member: staffFilter } } }, orderBy: { name: "asc" },
    }),
    prisma.order.count({where:{AND:[orderScope(ctx),{merchandiserUserId:ctx.userId}]}}),
    prisma.workGrant.findMany({
      where: { organizationId: office, recipientId: ctx.userId, ...activeWindow(now),
        order: { deletedAt: null }, issuer: { deletedAt: null, user: { deletedAt: null } } },
      select: { id: true, kind: true, endsAt: true, issuerId: true,
        order: { select: { id: true, buyerName: true, poNumber: true, deadline: true, orderStatus: true, allocation: true,
          lineItems: { where: { deletedAt: null }, select: { styleName: true, totalQty: true } } } } },
    }),
    prisma.workGrant.findMany({
      where: { organizationId: office, orderId:order||"", revokedAt: null, OR: [{ endsAt: null }, { endsAt: { gt: now } }],
        order: { deletedAt: null, ...(manager ? {} : { OR: [
          { allocation: { teamId: { in: ctx.ledTeamIds } } }, { merchandiserUserId: ctx.userId },
        ] }) } },
      select: { id: true, kind: true, issuerId: true, recipientId: true, orderId: true, startsAt: true, endsAt: true },
    }),
    order?prisma.order.findFirst({where:{AND:[orderScope(ctx),{id:order}]},select:{
      id:true,buyerName:true,poNumber:true,deadline:true,orderStatus:true,merchandiserUserId:true,
      allocation:{select:{teamId:true,team:{select:{name:true}}}}
    }}):null,
  ]);

  const accessible = received.filter(g => (g.kind !== "ASSIST" || ctx.title === "ASSISTANT") && acceptsGrant(ctx.ledTeamIds, g.order.allocation?.teamId));
  const assisting = accessible.filter(g => g.kind === "ASSIST").map(g => g.order.id);
  const costs = assisting.length ? await prisma.costingSheet.findMany({
    where: { organizationId: office, linkedOrderId: { in: assisting } },
    select: { linkedOrderId: true, sheetNumber: true, netPriceUSD: true, salePriceUSD: true },
  }) : [];
  const name = (id?: string | null) => {
    const u = staff.find(s => s.userId === id)?.user;
    return u ? [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email : "Unassigned";
  };
  const employeeOptions = (allowed = staff) => allowed.map(s =>
    <option key={s.userId} value={s.userId}>{name(s.userId)}</option>);
  const teamOptions = teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>);
  const selectedTeam = selected?.allocation?.teamId;
  const supervisor = supervises(ctx, selectedTeam);
  const leads = teams.filter(t => ctx.ledTeamIds.includes(t.id));
  const tabs = [
    ...(manager ? [{ key: "office", label: "Office" }] : []),
    { key: "mine", label: "My work" },
    ...(manager ? teams : leads).map(t => ({
      key: t.id, label: t.name,
    })),
  ];
  const tab = tabs.find(t => t.key === view) ?? tabs[0];
  const shared = view === "shared" || view === "cover";
  const setup = view === "setup" && manager;
  const where={AND:[orderScope(ctx),tab.key==="office"?{}:tab.key==="mine"?{merchandiserUserId:ctx.userId}:{allocation:{organizationId:office,teamId:tab.key}}]};
  const [total,rows]=shared||setup?[0,[]]:await Promise.all([
    prisma.order.count({where}),prisma.order.findMany({where,...windowFor(position),orderBy:[{deadline:"asc"},{id:"asc"}],
      select:{id:true,buyerName:true,poNumber:true,deadline:true,orderStatus:true,merchandiserUserId:true,allocation:{select:{team:{select:{name:true}}}}}})
  ]);
  const orders=setup?await prisma.order.findMany({where:orderScope(ctx),select:{merchandiserUserId:true,allocation:{select:{teamId:true}}}}):[];
  const grants=accessible.filter(g=>(g.kind==="COVER")===(view==="cover")).sort((a,b)=>a.id.localeCompare(b.id));
  const notes = selected ? await prisma.auditLog.findMany({
    where: { organizationId: office, module: "TEAMS", entityId: selected.id, action: "FOLLOWUP" },
    orderBy: { createdAt: "desc" }, take: 15,
  }) : [];
  const marketing = staff.filter(s => s.role === "MARKETING_DEPARTMENT");
  const cards = [
    { label: "My orders", value: personal, icon: BriefcaseBusiness },
    { label: manager ? "Office teams" : "Teams I lead", value: manager ? teams.length : leads.length, icon: Users },
    { label: "Shared with me", value: accessible.filter(g => g.kind !== "COVER").length, icon: Share2 },
    { label: "Leave cover", value: accessible.filter(g => g.kind === "COVER").length, icon: CalendarClock },
  ];
  const active = setup ? "setup" : shared ? view : tab.key;
  return (
    <main className="mx-auto max-w-6xl space-y-6 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">{ctx.organization.name}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Teams &amp; work</h1>
          <p className="mt-1 text-sm text-slate-600">{name(ctx.userId)} · {ctx.isOwner ? "Office owner" : ctx.title ? titleNames[ctx.title] : "Marketing department"}</p>
        </div>
        {manager && <Link className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white" href="/dashboard/teams?view=setup">Manage teams</Link>}
      </header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
          <Icon size={18} className="float-right text-emerald-700" />
          <p className="text-xs font-medium text-slate-600">{label}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
        </div>)}
      </div>
      <nav aria-label="Work views" className="flex flex-wrap gap-2">
        {[...tabs, { key: "shared", label: "Shared with me" }, { key: "cover", label: "Leave cover" }].map(t =>
          <Link key={t.key} href={`/dashboard/teams?view=${t.key}`} aria-current={active === t.key ? "page" : undefined}
            className={`rounded-full border px-4 py-2 text-sm font-medium ${active === t.key ? "bg-emerald-900 text-white" : "border-slate-200 bg-white"}`}>{t.label}</Link>)}
      </nav>

      {setup ? <>
        <section className={panel}>
          <h2 className="font-semibold">Create a team</h2>
          <WorkForm office={office} op="create" label="Create team">
            <label>Team name<input className={input} name="name" required minLength={2} maxLength={60} /></label>
          </WorkForm>
        </section>
        {teams.map(team => <section className={panel} key={team.id}>
          <h2 className="text-lg font-semibold">{team.name} · {team.seats.length} members</h2>
          <ul className="divide-y divide-slate-100 text-sm">{team.seats.map(s =>
            <li className="flex flex-wrap justify-between gap-2 py-2" key={s.userId}>
              <span>{name(s.userId)} {s.leads && <b className="ml-2 text-emerald-800">Team leader</b>}</span>
              <span>{orders.filter(o => o.allocation?.teamId === team.id && o.merchandiserUserId === s.userId).length} orders</span>
            </li>)}</ul>
          <WorkForm office={office} op="seat" label="Update team">
            <input type="hidden" name="team" value={team.id} />
            <label>Employee<select name="employee" required className={input}><option value="">Choose employee</option>{employeeOptions()}</select></label>
            <label>Responsibility<select name="seat" className={input}><option value="member">Member</option><option value="lead">Team leader</option><option value="remove">Remove from team</option></select></label>
          </WorkForm>
        </section>)}
        {ctx.isOwner && <>
          <section className={panel}>
            <h2 className="font-semibold">Employee designations</h2>
            <p className="text-sm text-slate-600">Directors and marketing heads see all office orders, manage teams and approve prices. Assign one of these titles to yourself if you also approve prices. <Link href="/dashboard/settings" className="underline">Invite an employee</Link></p>
            {staff.map(s => <WorkForm office={office} key={s.userId + s.position?.title} op="title" label="Save designation">
              <input type="hidden" name="employee" value={s.userId} />
              <label>{name(s.userId)}<select name="title" className={input} defaultValue={s.position?.title ?? ""} required>
                <option value="">Choose designation</option>
                {Object.entries(titleNames).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select></label>
            </WorkForm>)}
          </section>
          <section className={panel}>
            <h2 className="font-semibold">Employee departure</h2>
            <p className="text-sm text-slate-600">Reassign orders, inquiries and samples. The successor must belong to every affected order team. Previous activity stays on record.</p>
            <WorkForm office={office} op="depart" label="Transfer & remove" danger>
              <label>Departing employee<select className={input} name="employee" required><option value="">Choose employee</option>{employeeOptions(marketing)}</select></label>
              <label>Successor<select className={input} name="replacement"><option value="">No outstanding work</option>{employeeOptions()}</select></label>
              <label><input type="checkbox" name="confirm" value="yes" required /> Revoke office access and shares</label>
            </WorkForm>
          </section>
        </>}
      </> : shared ? <section className={panel}>
        <h2 className="font-semibold">{view === "cover" ? "Active leave coverage" : "Shared orders"}</h2>
        {!accessible.some(g => (g.kind === "COVER") === (view === "cover")) && <p className="text-sm text-slate-500">No active assignments in this view.</p>}
        <ServerPager total={grants.length} label="shared orders"/>
        {grants.slice((position-1)*10,position*10).map(g =>
          <article key={g.id} className="space-y-2 border-t border-slate-100 py-3 text-sm">
            <h3 className="font-semibold">{g.order.poNumber || g.order.id} · {g.order.buyerName}</h3>
            <p>{grantLabels[g.kind]} from {name(g.issuerId)} · {g.order.orderStatus} · Due {date(g.order.deadline)}</p>
            <p>{g.order.lineItems.map(i => i.styleName + " (" + i.totalQty + ")").join(", ")}</p>
            {g.endsAt && <p>Until {date(new Date(g.endsAt.getTime() - 1))} UTC</p>}
            {g.kind === "ASSIST" && !costs.some(c => c.linkedOrderId === g.order.id) && <p>No costing sheet linked.</p>}
            {g.kind === "ASSIST" && costs.filter(c => c.linkedOrderId === g.order.id).map(c =>
              <p key={c.sheetNumber}>{c.sheetNumber} · Cost USD {c.netPriceUSD ?? "N/A"} | Sale USD {c.salePriceUSD ?? "N/A"} | Margin {c.netPriceUSD == null || !c.salePriceUSD ? "N/A" : (100 * (c.salePriceUSD - c.netPriceUSD) / c.salePriceUSD).toFixed(1) + "%"}</p>)}
            {g.kind === "COVER" && <WorkForm office={office} op="followup" label="Record follow-up">
              <input type="hidden" name="grant" value={g.id} />
              <label>Update for the order owner<input name="note" className={input} maxLength={500} required /></label>
            </WorkForm>}
          </article>)}
      </section> : <>
        {selected && <section key={selected.id + selectedTeam + selected.merchandiserUserId} className={panel}>
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="font-semibold">{selected.poNumber || selected.id} · {selected.buyerName}</h2>
            <Link className="text-sm text-emerald-800 underline" href={`/dashboard/orders/${selected.id}`}>Order details</Link>
          </div>
          {supervisor && <WorkForm office={office} op="assign" label="Save assignment">
            <input type="hidden" name="order" value={selected.id} />
            <input type="hidden" name="previous" value={selected.merchandiserUserId ?? ""} />
            <input type="hidden" name="originalTeam" value={selectedTeam ?? ""} />
            {manager ? <label>Team<select className={input} name="team" defaultValue={selectedTeam ?? ""}><option value="">No team</option>{teamOptions}</select></label>
              : <input type="hidden" name="team" value={selectedTeam} />}
            <label>Responsible employee<select className={input} name="employee" defaultValue={selected.merchandiserUserId ?? ""}>
              <option value="">Unassigned</option>
              {employeeOptions(manager ? staff : staff.filter(s => teams.find(t => t.id === selectedTeam)?.seats.some(m => m.userId === s.userId)))}
            </select></label>
          </WorkForm>}
          {supervisor && <p className="text-xs text-slate-600">Changing the team or responsible person ends existing internal grants for this order.</p>}
          <h3 className="border-t border-slate-200 pt-4 font-semibold">Access and leave</h3>
          <WorkForm office={office} op="grant" label="Grant access">
            <input type="hidden" name="order" value={selected.id} />
            <label>Employee<select className={input} name="employee" required><option value="">Choose employee</option>
              {employeeOptions(staff.filter(s => s.userId !== ctx.userId && s.userId !== selected.merchandiserUserId))}</select></label>
            <label>Access<select name="kind" className={input}>
              {supervisor && <option value="VIEW">View only</option>}
              {supervisor && <option value="ASSIST">Assistant with costing</option>}
              <option value="COVER">Leave cover</option>
            </select></label>
            <label>From<input type="date" className={input} name="start" /></label>
            <label>Through<input type="date" className={input} name="end" /></label>
          </WorkForm>
          <p className="text-xs text-slate-600">Dates use UTC. Leave cover requires both dates and permits follow-up notes only. Other grants can remain open until revoked.</p>
          {issued.filter(g => g.orderId === selected.id && (supervisor || g.issuerId === ctx.userId)).map(g =>
            <WorkForm office={office} op="revoke" key={g.id} label="Revoke" danger>
              <input type="hidden" name="grant" value={g.id} />
              <span>{name(g.recipientId)} · {grantLabels[g.kind]} · {date(g.startsAt)} {g.endsAt && " to " + date(new Date(g.endsAt.getTime() - 1))}</span>
            </WorkForm>)}
          {notes.map(n => <p key={n.id} className="text-sm">{date(n.createdAt)} · {name(n.userId)} · {String((n.newState as { note: string })?.note ?? "")}</p>)}
        </section>}
        <section className={panel}>
          <h2 className="font-semibold">{tab.label} · {total} orders</h2>
          <ServerPager total={total} label="team orders"/>
        {!total && <p className="text-sm text-slate-500">No orders assigned here yet.</p>}
          <div className="divide-y divide-slate-100">{rows.map(o => (
            <Link key={o.id} href={`/dashboard/teams?view=${tab.key}&page=${position}&order=${o.id}`}
              className="grid gap-2 rounded-lg p-3 text-sm hover:bg-emerald-50 sm:grid-cols-4">
              <span className="truncate font-semibold">{o.poNumber || o.id}</span>
              <span className="truncate">{o.buyerName}</span>
              <span>{name(o.merchandiserUserId)} · {o.allocation?.team.name ?? "No team"}</span>
              <span>{date(o.deadline)} · {o.orderStatus.replaceAll("_", " ")}</span>
            </Link>
          ))}</div>
        </section>
      </>}
    </main>
  );
}
