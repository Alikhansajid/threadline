"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, FileDown } from "lucide-react";
import { DownloadPackingReportModal } from "@/components/DownloadPackingReportModal";

interface PrintPackingClientProps {
  packingList: import("@/lib/document-types").PackingReport;
  organization?: import("@/lib/document-types").OfficeSummary;
}

export function PrintPackingClient({ packingList, organization }: PrintPackingClientProps) {
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const order: Partial<import("@/lib/document-types").PackingOrder> = packingList.order ?? {};
  const cartons = packingList.cartons || [];
  const orgName = organization?.name || packingList.shipper || "Factory / Shipper";
  const orgLocation = organization?.location || "";

  // Unique dimensions list
  const dimensionsSet = new Set<string>();
  cartons.forEach((c) => {
    if (c.lengthCm && c.widthCm && c.heightCm) {
      dimensionsSet.add(`${c.lengthCm} × ${c.widthCm} × ${c.heightCm} cm`);
    }
  });
  const dimensionsList = Array.from(dimensionsSet);

  // Styles map for subtotals
  const stylesMap = new Map<string, import("@prisma/client").CartonItem[]>();
  cartons.forEach((c) => {
    const code = c.styleCode || "Default";
    if (!stylesMap.has(code)) stylesMap.set(code, []);
    stylesMap.get(code)!.push(c);
  });
  const multipleStyles = stylesMap.size > 1;

  const dateStr = packingList.packingDate
    ? new Date(packingList.packingDate).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });

  const orderQty =
    order.lineItems?.reduce((s: number, li) => s + (li.totalQty || 0), 0) ||
    packingList.totalPcsPacked;

  return (
    <div className="fixed inset-0 z-[100] bg-white overflow-y-auto print:static print:inset-auto print:z-auto print:overflow-visible print:h-auto print:w-full print:block print:p-0 print:m-0">
      {/* Top action bar — Hidden when printing */}
      <div className="print:hidden bg-slate-900 text-white px-6 py-4 sticky top-0 z-20 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <Link
            href={`/dashboard/merchandising/packing/${packingList.id}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h2 className="text-sm font-bold">Print Preview: {packingList.packingListNumber}</h2>
            <p className="text-[11px] text-slate-400">Export cargo manifest print view</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsDownloadModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white text-xs font-bold transition-all border border-slate-700 cursor-pointer"
          >
            <FileDown className="h-4 w-4 text-emerald-400" />
            <span>Download PDF</span>
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print Manifest</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div className="max-w-[1100px] mx-auto p-10 bg-white print:p-0 print:max-w-none print:w-full text-slate-900 font-sans">
        {/* HEADER */}
        <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4 mb-5">
          <div className="w-1/3">
            <h1 className="text-xl font-black text-emerald-700 uppercase tracking-tight">
              {orgName}
            </h1>
            {orgLocation ? <p className="text-xs text-slate-500 mt-0.5">{orgLocation}</p> : null}
            <p className="text-xs text-slate-500">Export Packing List</p>
          </div>

          <div className="w-1/3 text-center">
            <h2 className="text-2xl font-black tracking-widest uppercase text-slate-900">
              PACKING LIST
            </h2>
            <p className="text-[11px] font-bold text-slate-500 tracking-wider mt-0.5 uppercase">
              OFFICIAL EXPORT CARGO MANIFEST
            </p>
          </div>

          <div className="w-1/3 text-right">
            <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">
              Powered by Threadline
            </span>
            <span className="inline-block mt-1 px-2.5 py-0.5 text-xs font-bold rounded border bg-emerald-50 text-emerald-700 border-emerald-300">
              {packingList.status === "FINALISED" ? "FINALISED ✓" : "DRAFT"}
            </span>
          </div>
        </div>

        {/* TWO-COLUMN INFO BLOCK */}
        <div className="grid grid-cols-2 gap-6 p-4 rounded-xl border border-slate-300 bg-slate-50/50 mb-5 text-xs">
          {/* Left Column */}
          <div className="space-y-1.5">
            <div className="flex">
              <span className="w-28 font-bold text-slate-600 uppercase text-[11px]">Shipper:</span>
              <span className="font-bold text-slate-900">{packingList.shipper || orgName}</span>
            </div>
            <div className="flex">
              <span className="w-28 font-bold text-slate-600 uppercase text-[11px]">Address:</span>
              <span className="text-slate-800">{orgLocation || "Factory Facilities"}</span>
            </div>
            <div className="flex">
              <span className="w-28 font-bold text-slate-600 uppercase text-[11px]">Consignee:</span>
              <span className="font-bold text-slate-900">
                {packingList.consignee || packingList.manualBuyerName || order.buyerName || "—"}
              </span>
            </div>
            <div className="flex">
              <span className="w-28 font-bold text-slate-600 uppercase text-[11px]">Destination:</span>
              <span className="text-slate-800">{packingList.destination || "As per buyer PO"}</span>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-1.5">
            <div className="flex">
              <span className="w-36 font-bold text-slate-600 uppercase text-[11px]">Packing List No:</span>
              <span className="font-bold font-mono text-slate-900">{packingList.packingListNumber}</span>
            </div>
            <div className="flex">
              <span className="w-36 font-bold text-slate-600 uppercase text-[11px]">Date:</span>
              <span className="font-medium text-slate-800">{dateStr}</span>
            </div>
            <div className="flex">
              <span className="w-36 font-bold text-slate-600 uppercase text-[11px]">PO Number:</span>
              <span className="font-bold text-slate-900">
                {order.poNumber
                  ? `PO#${order.poNumber}`
                  : packingList.manualPoNumber
                  ? `PO#${packingList.manualPoNumber}`
                  : "Direct / Standalone"}
              </span>
            </div>
            <div className="flex">
              <span className="w-36 font-bold text-slate-600 uppercase text-[11px]">Order Qty:</span>
              <span className="font-bold text-slate-900">
                {packingList.orderId ? `${orderQty.toLocaleString()} pcs` : "Direct (No PO)"}
              </span>
            </div>
          </div>
        </div>

        {/* SHIPMENT DETAILS ROW */}
        <div className="grid grid-cols-5 gap-3 p-3 rounded-lg bg-slate-900 text-white mb-5 text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Port of Loading</span>
            <span className="font-bold">{packingList.portOfLoading || order.portOfLoading || "—"}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Port of Discharge</span>
            <span className="font-bold">{packingList.portOfDischarge || "—"}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Vessel / Flight</span>
            <span className="font-bold">{packingList.vesselFlightNo || "—"}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Container No</span>
            <span className="font-bold">{packingList.containerNumber || "—"}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Seal No</span>
            <span className="font-bold">{packingList.sealNumber || "—"}</span>
          </div>
        </div>

        {/* CARTON TABLE */}
        <div className="border border-slate-300 rounded-lg overflow-hidden mb-6">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-2 px-2.5">Carton No</th>
                <th className="py-2 px-2.5">Style</th>
                <th className="py-2 px-2.5">Description</th>
                <th className="py-2 px-2.5">Color</th>
                <th className="py-2 px-2.5">Size / Ratio</th>
                <th className="py-2 px-2 text-right">Qty/Ctn</th>
                <th className="py-2 px-2 text-right">No. Ctns</th>
                <th className="py-2 px-2 text-right">Total Pcs</th>
                <th className="py-2 px-2 text-center">L×W×H (cm)</th>
                <th className="py-2 px-2 text-right">CBM/Ctn</th>
                <th className="py-2 px-2 text-right">Tot CBM</th>
                <th className="py-2 px-2 text-right">Net Wt</th>
                <th className="py-2 px-2 text-right">Gross Wt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {cartons.map((row, idx: number) => {
                const sizeDisplay = row.sizeRatio ? `${row.size || ""}: ${row.sizeRatio}` : row.size || "—";
                const netTot = (row.netWeightPerCartonKg * row.totalCartonCount).toFixed(2);
                const grossTot = (row.grossWeightPerCartonKg * row.totalCartonCount).toFixed(2);
                const cbmTot = (row.calculatedCbm || ((row.cbmPerCarton ?? 0) * row.totalCartonCount)).toFixed(3);

                return (
                  <tr key={row.id || idx} className="hover:bg-slate-50 text-[11px]">
                    <td className="py-2 px-2.5 font-mono font-bold">
                      {row.cartonRange || `${row.cartonNumberStart}-${row.cartonNumberEnd}`}
                    </td>
                    <td className="py-2 px-2.5 font-medium">{row.styleCode || "—"}</td>
                    <td className="py-2 px-2.5 text-slate-600">{row.description || "—"}</td>
                    <td className="py-2 px-2.5 text-slate-600">{row.color || "—"}</td>
                    <td className="py-2 px-2.5 font-semibold">{sizeDisplay}</td>
                    <td className="py-2 px-2 text-right font-mono">{row.pcsPerCarton}</td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-blue-600">
                      {row.totalCartonCount}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-bold bg-slate-50">
                      {row.totalPcsInSlab.toLocaleString()}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-slate-600">
                      {row.lengthCm}×{row.widthCm}×{row.heightCm}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-500">
                      {row.cbmPerCarton?.toFixed(3) || "0.000"}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-emerald-700 bg-slate-50">
                      {cbmTot}
                    </td>
                    <td className="py-2 px-2 text-right font-mono">{netTot}</td>
                    <td className="py-2 px-2 text-right font-mono">{grossTot}</td>
                  </tr>
                );
              })}

              {/* Subtotals if multiple styles */}
              {multipleStyles &&
                Array.from(stylesMap.entries()).map(([styleCode, styleCartons]) => {
                  const subCtns = styleCartons.reduce((s, c) => s + c.totalCartonCount, 0);
                  const subPcs = styleCartons.reduce((s, c) => s + c.totalPcsInSlab, 0);
                  const subCbm = styleCartons.reduce(
                    (s, c) => s + (c.calculatedCbm || (c.cbmPerCarton ?? 0) * c.totalCartonCount),
                    0
                  );
                  const subNet = styleCartons.reduce(
                    (s, c) => s + c.netWeightPerCartonKg * c.totalCartonCount,
                    0
                  );
                  const subGross = styleCartons.reduce(
                    (s, c) => s + c.grossWeightPerCartonKg * c.totalCartonCount,
                    0
                  );

                  return (
                    <tr key={`sub-${styleCode}`} className="bg-slate-50 font-bold text-slate-700 text-[10px]">
                      <td colSpan={6} className="py-1.5 px-2.5 uppercase">
                        SUBTOTAL ({styleCode})
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono">{subCtns}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{subPcs.toLocaleString()}</td>
                      <td></td>
                      <td></td>
                      <td className="py-1.5 px-2 text-right font-mono">{subCbm.toFixed(3)}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{subNet.toFixed(1)}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{subGross.toFixed(1)}</td>
                    </tr>
                  );
                })}
            </tbody>
            <tfoot>
              <tr className="bg-emerald-50 border-t-2 border-emerald-600 font-bold text-slate-900 text-xs">
                <td colSpan={6} className="py-2.5 px-2.5 uppercase font-black text-emerald-900">
                  GRAND TOTAL
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-blue-700">
                  {packingList.totalCartons.toLocaleString()}
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-emerald-800">
                  {packingList.totalPcsPacked.toLocaleString()}
                </td>
                <td></td>
                <td></td>
                <td className="py-2.5 px-2 text-right font-mono text-emerald-800">
                  {Number(packingList.totalCbm).toFixed(3)} m³
                </td>
                <td className="py-2.5 px-2 text-right font-mono">
                  {Number(packingList.totalNetWeightKg).toFixed(1)} kg
                </td>
                <td className="py-2.5 px-2 text-right font-mono">
                  {Number(packingList.totalGrossWeightKg).toFixed(1)} kg
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* MARKS & NUMBERS */}
        {packingList.marksAndNumbers && (
          <div className="p-3.5 rounded-lg border border-slate-300 bg-slate-50 mb-6 text-xs">
            <span className="font-bold uppercase text-[10px] text-slate-500 block mb-1">
              Shipping Marks & Numbers (Printed on cartons):
            </span>
            <pre className="font-mono text-xs text-slate-800 whitespace-pre-wrap">
              {packingList.marksAndNumbers}
            </pre>
          </div>
        )}

        {/* SUMMARY SHEET SECTION (Page break friendly) */}
        <div className="mt-8 pt-8 border-t-2 border-dashed border-slate-300 page-break-before break-before-page">
          <div className="p-6 rounded-xl border-2 border-slate-900 bg-slate-50/50">
            <div className="flex justify-between items-center border-b border-slate-300 pb-3 mb-4">
              <h3 className="text-base font-black uppercase text-slate-900">
                MASTER SHIPMENT CARGO SUMMARY
              </h3>
              <span className="text-xs font-bold text-slate-500">
                PL #{packingList.packingListNumber} • PO #{order.poNumber || packingList.manualPoNumber || "N/A"}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4 text-center">
              <div className="p-3 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">TOTAL CARTONS</span>
                <span className="text-lg font-black font-mono text-slate-900">
                  {packingList.totalCartons.toLocaleString()} CTNS
                </span>
              </div>
              <div className="p-3 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">TOTAL PIECES</span>
                <span className="text-lg font-black font-mono text-emerald-600">
                  {packingList.totalPcsPacked.toLocaleString()} PCS
                </span>
              </div>
              <div className="p-3 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">TOTAL NET WT</span>
                <span className="text-lg font-black font-mono text-slate-900">
                  {Number(packingList.totalNetWeightKg).toLocaleString()} KGS
                </span>
              </div>
              <div className="p-3 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">TOTAL GROSS WT</span>
                <span className="text-lg font-black font-mono text-slate-900">
                  {Number(packingList.totalGrossWeightKg).toLocaleString()} KGS
                </span>
              </div>
              <div className="p-3 bg-white rounded-lg border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">TOTAL VOLUME</span>
                <span className="text-lg font-black font-mono text-emerald-700">
                  {Number(packingList.totalCbm).toFixed(3)} M³
                </span>
              </div>
            </div>

            {/* Dimensions */}
            <div className="bg-white p-3 rounded-lg border border-slate-200 text-xs">
              <span className="font-bold uppercase text-[10px] text-slate-500 block mb-1.5">
                Carton Dimensions (Smallest to Largest):
              </span>
              <div className="flex flex-wrap gap-2">
                {dimensionsList.map((dim, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 bg-slate-100 rounded border border-slate-200 font-mono text-xs font-semibold"
                  >
                    Size {idx + 1}: {dim}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* SIGNATURE BLOCK */}
        <div className="mt-12 pt-6 border-t border-slate-300 flex justify-between items-end text-xs text-slate-600">
          <div className="space-y-4">
            <p>Authorised Signature: _____________________________________________</p>
            <p>Date: _____________________________________________</p>
          </div>
          <div className="text-right text-[11px] text-slate-400">
            Export Cargo Document • Official Seal & Verification
          </div>
        </div>
      </div>

      {/* Download Modal */}
      <DownloadPackingReportModal
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        packingList={packingList}
        organization={organization}
      />
    </div>
  );
}
