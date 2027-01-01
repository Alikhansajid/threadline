import Link from "next/link";
import { redirect } from "next/navigation";
import { getOrgContext } from "@/lib/auth-helpers";
import { managesOffice } from "@/lib/team-access";
import { prisma } from "@/lib/prisma";
import { transferCommercial } from "@/app/actions/commercial-ownership";
import Form from "@/components/OperationForm";

export default async function OwnershipPage({ searchParams }: {
  searchParams: Promise<{ page?: string; kind?: string; all?: string }>;
}) {
  const ctx = await getOrgContext();
  if (!managesOffice(ctx)) redirect("/dashboard");
  if (!ctx.ownershipEnabled) return <p>Commercial ownership setup is pending.</p>;
  const filters = await searchParams;
  const labels = { costingSheetId: "Costing sheets", quotationId: "Quotations", invoiceRecordId: "Invoices", packingListId: "Packing lists" };
  const kind = Object.keys(labels).find(k => k === filters.kind) ?? "costingSheetId";
  const page = Math.max(1,Math.min(100000,Math.floor(Number(filters.page) || 1)));
  const all = filters.all === "1";
  const organizationId = ctx.organization.id;
  const where = { organizationId, ...(all ? {} : { ownership: null }) };
  const paging = { skip: (page-1)*20, take: 21, orderBy: { id: "asc" as const } };
  const select = { id: true, ownership: { select: { userId: true } } };
  const staff = await prisma.orgMembership.findMany({ where: { organizationId, role: { in: ["OWNER","MARKETING_DEPARTMENT"] },
    deletedAt: null, user: { deletedAt: null } }, select: { userId: true, user: { select: { email: true } } },
    orderBy: { user: { email: "asc" } } });
  const rows = kind === "costingSheetId" ? (await prisma.costingSheet.findMany({
    where: { ...where, linkedOrderId: null, inquiryId: null }, ...paging, select: { ...select, sheetNumber: true, customerName: true },
  })).map(s => ({ ...s, label: s.sheetNumber + " / " + s.customerName })) :
    kind === "quotationId" ? (await prisma.quotation.findMany({
      where: { ...where, costingSheetId: null, inquiryId: null, convertedOrderId: null }, ...paging,
      select: { ...select, quotationNumber: true, buyerName: true },
    })).map(q => ({ ...q, label: q.quotationNumber + " / " + (q.buyerName ?? "") })) :
    kind === "invoiceRecordId" ? (await prisma.invoiceRecord.findMany({
      where: { ...where, orderId: null }, ...paging, select: { ...select, invoiceNumber: true, buyerName: true },
    })).map(i => ({ ...i, label: i.invoiceNumber + " / " + i.buyerName })) :
    (await prisma.packingList.findMany({ where: { ...where, orderId: null }, ...paging,
      select: { ...select, packingListNumber: true, manualBuyerName: true },
    })).map(p => ({ ...p, label: p.packingListNumber + " / " + (p.manualBuyerName ?? "") }));
  const url = (k: string, n: number, showAll: boolean) => "/dashboard/ownership?kind="+k+"&page="+n+"&all="+Number(showAll);
  return <main className="mx-auto max-w-5xl space-y-5 text-slate-900">
    <Link href="/dashboard" className="text-sm text-emerald-800 underline">Dashboard</Link>
    <h1 className="text-3xl font-bold">Commercial ownership</h1>
    <p>Assign standalone records to one employee. A quotation linked only to a costing sheet follows the sheet. Manage order and inquiry assignments in their workspaces.</p>
    <nav className="flex flex-wrap gap-3 text-sm">{Object.entries(labels).map(([key,label]) =>
      <Link key={key} href={url(key,1,all)} className={"rounded-lg border px-3 py-2 "+(key===kind?"bg-emerald-900 text-white":"bg-white")}>{label}</Link>)}</nav>
    <div className="flex justify-between text-sm"><strong>{all ? "All standalone records" : "Unassigned records"}</strong>
      <Link className="underline" href={url(kind,1,!all)}>{all ? "Only unassigned" : "Include assigned"}</Link></div>
    <section className="divide-y rounded-2xl border bg-white px-5">
      {!rows.length && <p className="py-5 text-slate-600">No matching records.</p>}
      {rows.slice(0,20).map(row => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div><h2 className="font-semibold">{row.label}</h2><p className="text-sm text-slate-600">{staff.find(m => m.userId === row.ownership?.userId)?.user.email ?? "Unassigned"}</p></div>
        <Form office={organizationId} op="transfer" action={transferCommercial} label="Assign">
          <input type="hidden" name="kind" value={kind} /><input type="hidden" name="record" value={row.id} />
          <input type="hidden" name="previous" value={row.ownership?.userId ?? ""} />
          <select name="employee" aria-label={"New owner of "+row.label} required><option value="">Choose employee</option>
            {staff.filter(s => s.userId !== row.ownership?.userId).map(s => <option key={s.userId} value={s.userId}>{s.user.email}</option>)}
          </select>
        </Form>
      </div>)}
    </section>
    <nav className="flex gap-4 text-sm text-emerald-800">{page>1 && <Link href={url(kind,page-1,all)}>Previous</Link>}Page {page}{rows.length>20 && <Link href={url(kind,page+1,all)}>Next</Link>}</nav>
  </main>;
}
