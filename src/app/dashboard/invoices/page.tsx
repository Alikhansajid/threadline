import { readInvoice } from "@/lib/document-types";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, FileText, Calendar, Edit } from "lucide-react";
import { getInvoices } from "@/app/actions/invoices";

export default async function InvoicesPage({searchParams}: {searchParams: Promise<{page?: string}>}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const page = Number((await searchParams).page ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) redirect("/dashboard/invoices");
  const { invoices, hasNext } = await getInvoices(page);
  if (page > 1 && !invoices.length) redirect("/dashboard/invoices");

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Invoice Manager</h2>
          <p className="text-slate-600 mt-1">Manage, print, and send invoices to your buyers</p>
        </div>
        <Link
          href="/dashboard/invoices/new"
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New Invoice</span>
        </Link>
      </div>

      {/* Invoice Records Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
        {invoices.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="h-12 w-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-800">No invoices yet</h3>
            <p className="text-slate-500 mt-1 max-w-sm mx-auto text-sm">
              Create your first invoice by linking it to an active production order or typing details manually.
            </p>
            <Link
              href="/dashboard/invoices/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 mt-4 rounded-xl text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Invoice</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-6">Invoice #</th>
                  <th className="py-4 px-6">Buyer</th>
                  <th className="py-4 px-6">PO Number</th>
                  <th className="py-4 px-6">Amount</th>
                  <th className="py-4 px-6">Due Date</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {invoices.map((invoice) => {
                  const dueDateStr = invoice.dueDate
                    ? new Date(invoice.dueDate).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "—";

                  let statusClass = "bg-slate-50 text-slate-600 border-slate-100";
                  if (invoice.status === "SENT") {
                    statusClass = "bg-blue-50 text-blue-600 border-blue-100";
                  } else if (invoice.status === "PAID") {
                    statusClass = "bg-emerald-50 text-emerald-600 border-emerald-100";
                  }

                  const lineItemsData = readInvoice(invoice.lineItems);
                  const paymentPct =
                    typeof lineItemsData?.paymentPercentage === "number"
                      ? lineItemsData.paymentPercentage
                      : 100;

                  return (
                    <tr
                      key={invoice.id}
                      className="hover:bg-slate-50/50 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-6 font-bold text-blue-600">
                        <Link href={`/dashboard/invoices/${invoice.id}/edit`}>
                          {invoice.invoiceNumber}
                        </Link>
                      </td>
                      <td className="py-4 px-6 font-semibold text-slate-900">{invoice.buyerName}</td>
                      <td className="py-4 px-6 text-slate-500">{invoice.poNumber || "—"}</td>
                      <td className="py-4 px-6 font-bold text-slate-900">
                        <div>{(invoice.total || 0).toFixed(2)} {invoice.currency}</div>
                        {paymentPct < 100 && (
                          <span className="inline-block text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 mt-1">
                            {paymentPct}% DUE
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          <span>{dueDateStr}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase border ${statusClass}`}
                        >
                          {invoice.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/dashboard/invoices/${invoice.id}/edit`}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all"
                            title="Edit / View Details"
                          >
                            <Edit className="h-4 w-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(page > 1 || hasNext) && (
        <nav aria-label="Invoice pages" className="flex items-center justify-center gap-4 text-sm font-semibold">
          {page > 1 && <Link className="rounded-lg border bg-white px-4 py-3" href={"/dashboard/invoices?page="+(page-1)}>Previous</Link>}
          <span>Page {page}</span>
          {hasNext && <Link className="rounded-lg border bg-white px-4 py-3" href={"/dashboard/invoices?page="+(page+1)}>Next</Link>}
        </nav>
      )}
      <p className="text-[10px] text-slate-400 text-center">
        Powered by Threadline
      </p>
    </div>
  );
}
