import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Calculator, Trash, Calendar, FileText } from "lucide-react";
import { getCostingSheets } from "@/app/actions/costing";
import DeleteCostingButton from "@/components/DeleteCostingButton";

export default async function CostingSheetsPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");

  // Retrieve costing sheets
  const { sheets } = await getCostingSheets();

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Costing Software</h2>
          <p className="text-slate-600 mt-1">Calculate manufacturing costs, markup margins, and selling price quotes</p>
        </div>
        <Link
          href="/dashboard/costing/new"
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 active:scale-95 transition-all shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New Costing Sheet</span>
        </Link>
      </div>

      {/* Sheets List Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {sheets.length === 0 ? (
          <div className="p-12 text-center">
            <Calculator className="h-12 w-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-800">No costing sheets yet</h3>
            <p className="text-slate-500 mt-1 max-w-sm mx-auto text-sm">
              Calculate costs for yarn, fabrics, trims, cutting, stitching, washing, packing, and bank/agent overheads.
            </p>
            <Link
              href="/dashboard/costing/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 mt-4 rounded-xl text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Costing Sheet</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-6">Style Name</th>
                  <th className="py-4 px-6">Order Quantity</th>
                  <th className="py-4 px-6">Cost / Unit</th>
                  <th className="py-4 px-6">Margin %</th>
                  <th className="py-4 px-6">Suggested Selling Price</th>
                  <th className="py-4 px-6">Created Date</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sheets.map((sheet) => {
                  const createdDate = new Date(sheet.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });

                  return (
                    <tr key={sheet.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-6 font-bold text-slate-900">{sheet.styleName}</td>
                      <td className="py-4 px-6 text-slate-500">{sheet.quantity.toLocaleString()} units</td>
                      <td className="py-4 px-6 font-semibold text-slate-900">
                        ${sheet.totalCostPerUnit.toFixed(2)}
                      </td>
                      <td className="py-4 px-6">
                        <span className="bg-blue-50 border border-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full font-bold">
                          {sheet.marginPercent}%
                        </span>
                      </td>
                      <td className="py-4 px-6 font-bold text-emerald-600">
                        ${sheet.suggestedPrice?.toFixed(2) || "—"}
                      </td>
                      <td className="py-4 px-6 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          <span>{createdDate}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <DeleteCostingButton id={sheet.id} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[10px] text-slate-400 text-center">
        Powered by Threadline
      </p>
    </div>
  );
}
