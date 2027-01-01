import { ServerPager } from "@/components/ServerPager";
import { pageNumber, windowFor, type ListParams } from "@/lib/paging";
import { commercialScope } from "@/lib/commercial-scope";
import { activeDashboard } from "@/lib/dashboard-access";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import {
  Calculator,
  Plus,
  Eye,
  Printer,
} from "lucide-react";

export default async function CostingListPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const page=pageNumber((await searchParams).page);
  const context=await activeDashboard();
  const where=(await commercialScope(context)).costing;
  const [costingSheets,groups]=await Promise.all([
    prisma.costingSheet.findMany({where,...windowFor(page),select:{id:true,customerName:true,sheetNumber:true,costingMethod:true,status:true,createdAt:true,
      styleCode:true,styleDescription:true,fobPriceUSD:true,ddpPriceUSD:true},orderBy:[{createdAt:"desc"},{id:"desc"}]}),
    prisma.costingSheet.groupBy({by:["status"],where,_count:true}),
  ]);
  const total=groups.reduce((sum,row)=>sum+row._count,0);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "DRAFT":
        return "bg-slate-100 text-slate-700 border-slate-200";
      case "APPROVED":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "SENT":
        return "bg-cyan-50 text-cyan-700 border-cyan-200";
      case "CONVERTED":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const draftCount = groups.find(s=>s.status==="DRAFT")?._count ?? 0;
  const approvedCount = groups.find(s=>s.status==="APPROVED")?._count ?? 0;
  const convertedCount = groups.find(s=>s.status==="CONVERTED")?._count ?? 0;

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Costing Sheets</h2>
          <p className="text-slate-600 mt-1">
            Review garment costs and export prices.
          </p>
        </div>
        <Link
          href="/dashboard/costing/new"
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>New Costing Sheet</span>
        </Link>
      </div>

      {total>0 && <dl className="grid grid-cols-3 divide-x rounded-2xl border bg-white">
        {Object.entries({Drafts:draftCount,Approved:approvedCount,Invoiced:convertedCount}).map(([name,count])=><div key={name} className="p-3 sm:p-5">
          <dt className="text-xs text-slate-600">{name}</dt><dd className="text-2xl font-semibold">{count}</dd>
        </div>)}
      </dl>}

      {costingSheets.length === 0 ? (
        <div className="bg-white border border-slate-200 p-12 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm">
          <div className="h-16 w-16 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 text-2xl mb-6">
            <Calculator className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">No costing sheets yet</h2>
          <p className="text-slate-500 max-w-sm mb-6">
            Choose New Costing Sheet to estimate the cost of your first style.
          </p>

        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="tl-cost-list w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Sheet #</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Customer</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Style</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Description</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">FOB Price</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">DDP Price</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Status</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Date</th>
                  <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {costingSheets.map((sheet) => (
                  <tr key={sheet.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-6 py-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Link prefetch={false} href={`/dashboard/costing/${sheet.id}`} className="hover:underline">
                          {sheet.sheetNumber}
                        </Link>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          sheet.costingMethod === "FABRIC_METER"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-blue-50 text-blue-700 border-blue-200"
                        }`}>
                          {sheet.costingMethod === "FABRIC_METER" ? "Per Meter" : "Yarn / KG"}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-900">{sheet.customerName}</td>
                    <td className="px-6 py-4 text-slate-600">{sheet.styleCode || "-"}</td>
                    <td className="px-6 py-4 text-slate-600 max-w-[200px] truncate" title={sheet.styleDescription}>
                      {sheet.styleDescription}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {sheet.fobPriceUSD != null ? `$${sheet.fobPriceUSD.toFixed(2)}` : "-"}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {sheet.ddpPriceUSD != null ? `$${sheet.ddpPriceUSD.toFixed(2)}` : "-"}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border tracking-wider ${getStatusColor(sheet.status)}`}>
                        {sheet.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-500 text-xs">
                      {new Date(sheet.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <Link prefetch={false} href={`/dashboard/costing/${sheet.id}`} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors" title="View / Edit">
                          <Eye className="h-4 w-4" />
                        </Link>
                        <Link prefetch={false} href={`/dashboard/costing/${sheet.id}/print`} target="_blank" className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded transition-colors" title="Print">
                          <Printer className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <ServerPager total={total} label="costing sheets"/>
    </div>
  );
}
