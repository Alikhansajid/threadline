"use client";

import { useEffect, useState } from "react";
import { Printer, Download, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import dynamic from "next/dynamic";
import { logClientActivity } from "@/app/actions/activity";
import { CostingPDF } from "@/components/CostingPDF";

// Dynamically import PDFDownloadLink to prevent SSR hydration mismatches
const PDFDownloadLink = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFDownloadLink),
  { ssr: false }
);

export default function PrintCostingClient({ costingSheet, organization }: { costingSheet: any, organization: any }) {
  const router = useRouter();

  // JSON parsing
  const yarnComponents = typeof costingSheet.yarnComponents === 'string' ? JSON.parse(costingSheet.yarnComponents) : costingSheet.yarnComponents;
  const mainBodyComponents = typeof costingSheet.mainBodyComponents === 'string' ? JSON.parse(costingSheet.mainBodyComponents) : (costingSheet.mainBodyComponents || []);
  const ribComponents = typeof costingSheet.ribComponents === 'string' ? JSON.parse(costingSheet.ribComponents) : (costingSheet.ribComponents || []);
  const accessories = typeof costingSheet.accessories === 'string' ? JSON.parse(costingSheet.accessories) : costingSheet.accessories;

  return (
    <div className="fixed inset-0 z-[100] bg-white overflow-y-auto print:static print:inset-auto print:z-auto print:overflow-visible print:h-auto print:w-full print:block print:p-0 print:m-0">
      {/* Non-printable action bar */}
      <div className="print:hidden bg-slate-100 border-b border-slate-200 p-4 sticky top-0 z-10 flex justify-between items-center shadow-sm">
        <button onClick={() => router.back()} className="inline-flex items-center text-slate-600 hover:text-slate-900 transition-colors cursor-pointer">
          <ArrowLeft className="h-5 w-5 mr-2" />
          Back to Costing
        </button>
        <div className="flex gap-3 print:hidden">
          <button
            type="button"
            onClick={() => {
              logClientActivity(organization.id, `printed costing sheet ${costingSheet.sheetNumber}`);
              window.print();
            }}
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors shadow-sm cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print Document</span>
          </button>
          <PDFDownloadLink
            document={<CostingPDF costingSheet={costingSheet} organization={organization} />}
            fileName={`${costingSheet.sheetNumber || 'Costing-Sheet'}.pdf`}
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-white text-slate-700 border border-slate-300 font-semibold hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
          >
            {({ loading }: any) => (
              <>
                <Download className="h-4 w-4" />
                <span>{loading ? "Preparing PDF..." : "Download PDF"}</span>
              </>
            )}
          </PDFDownloadLink>
        </div>
      </div>

      {/* Printable Area - A4 aspect ratio approximation */}
      <div id="printable-costing" className="printable-document max-w-[1000px] mx-auto bg-white p-10 min-h-[1056px] text-black print:p-0 print:m-0 print:max-w-none print:w-full print:min-h-0 print:h-auto">

        {/* Header */}
        <div className="flex justify-between items-start border-b-2 border-black pb-4 mb-6 print:pb-2 print:mb-3">
          <div>
            <h1 className="text-2xl print:text-xl font-black uppercase tracking-wider">{organization.name}</h1>
            <p className="text-sm print:text-xs font-semibold tracking-widest text-gray-500 mt-1 uppercase">Internal Costing Format</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-400 font-medium">Powered by Threadline</p>
            <p className="text-sm print:text-xs font-bold mt-2">Ref: {costingSheet.sheetNumber}</p>
            <p className="text-sm print:text-xs text-gray-600">Date: {new Date(costingSheet.createdAt).toLocaleDateString()}</p>
          </div>
        </div>

        {/* Style Info */}
        <div className="grid grid-cols-4 gap-4 mb-8 bg-gray-50 p-4 border border-gray-200 page-break-avoid avoid-break print:mb-3 print:p-2.5 print:gap-2">
          <div><p className="text-xs text-gray-500 font-semibold uppercase">Customer</p><p className="font-bold text-sm print:text-xs">{costingSheet.customerName}</p></div>
          <div><p className="text-xs text-gray-500 font-semibold uppercase">Style Code</p><p className="font-bold text-sm print:text-xs">{costingSheet.styleCode || "N/A"}</p></div>
          <div className="col-span-2"><p className="text-xs text-gray-500 font-semibold uppercase">Description</p><p className="font-bold text-sm print:text-xs truncate">{costingSheet.styleDescription}</p></div>

          <div><p className="text-xs text-gray-500 font-semibold uppercase">Fabric</p><p className="font-bold text-sm print:text-xs">{costingSheet.fabricType}</p></div>
          <div><p className="text-xs text-gray-500 font-semibold uppercase">GSM</p><p className="font-bold text-sm print:text-xs">{costingSheet.gsm} gsm</p></div>
          <div><p className="text-xs text-gray-500 font-semibold uppercase">Color</p><p className="font-bold text-sm print:text-xs">{costingSheet.color || "N/A"}</p></div>
          <div><p className="text-xs text-gray-500 font-semibold uppercase">Quantity</p><p className="font-bold text-sm print:text-xs">{costingSheet.quantity.toLocaleString()} pcs</p></div>
        </div>

        {/* Two columns layout for details */}
        <div className="grid grid-cols-2 gap-8 mb-8 page-break-avoid avoid-break print:mb-3 print:gap-4">

          {/* Left Column - Yarn or Fabric Sourcing */}
          {costingSheet.costingMethod === "FABRIC_METER" ? (
            <div>
              <h3 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 print:mb-2 uppercase tracking-wider">Fabric Sourcing Specifications</h3>
              <div className="space-y-1.5 print:space-y-1 text-xs">
                <div className="flex justify-between"><span className="text-gray-600">Costing Mode</span><span className="font-semibold text-emerald-700">Direct Fabric ({costingSheet.fabricUnit || "METER"})</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Cuttable Width</span><span className="font-semibold">{costingSheet.fabricWidthInches || 58} inches</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Fabric Rate</span><span className="font-bold">{costingSheet.baseCurrency} {(costingSheet.fabricRatePerMeter || costingSheet.fabricPerKgRate || 0).toFixed(2)} / {(costingSheet.fabricUnit || "METER").toLowerCase()}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Garment Consumption</span><span className="font-bold">{(costingSheet.garmentConsumptionMeters || 0).toFixed(3)} {(costingSheet.fabricUnit || "METER").toLowerCase()} / pc</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Cutting Wastage</span><span>{((costingSheet.mainBodyWastage || 0.08) * 100).toFixed(1)}%</span></div>
                <div className="flex justify-between border-t border-gray-200 pt-1 mt-1 font-bold">
                  <span>Total Order Fabric</span>
                  <span className="text-blue-700">{(costingSheet.totalOrderFabricMeters || ((costingSheet.garmentConsumptionMeters || 0) * (costingSheet.quantity || 1))).toFixed(1)} {(costingSheet.fabricUnit || "METER").toLowerCase()}</span>
                </div>
                {costingSheet.hasTrimFabric && (
                  <div className="flex justify-between pt-1 border-t border-gray-100 text-gray-700">
                    <span>Secondary Fabric Rate:</span>
                    <span className="font-semibold">{costingSheet.baseCurrency} {(costingSheet.trimFabricRatePerMeter || 0).toFixed(2)} / {(costingSheet.fabricUnit || "METER").toLowerCase()}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div>
              <h3 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 print:mb-2 uppercase tracking-wider">Yarn Composition</h3>
              <table className="w-full text-xs mb-4 print:mb-2">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-500">
                    <th className="py-1">Count/Type</th>
                    <th className="py-1 text-right">Usage</th>
                    <th className="py-1 text-right">Bag Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {yarnComponents.map((y: any, i: number) => (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="py-1 font-medium">{y.count || "Yarn"}</td>
                      <td className="py-1 text-right">{(y.usagePercent * 100).toFixed(0)}%</td>
                      <td className="py-1 text-right">{y.bagRate?.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="space-y-1 print:space-y-0.5 text-xs">
                <div className="flex justify-between"><span className="text-gray-600">Per KG Yarn Cost</span><span className="font-bold">{costingSheet.baseCurrency} {((yarnComponents.reduce((acc: number, y: any) => acc + (y.usagePercent * y.bagRate), 0)) / (costingSheet.bagWeightKg || 45.36)).toFixed(2)}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Knitting Cost</span><span>{costingSheet.baseCurrency} {costingSheet.perKgKnittingRate} (+{(costingSheet.knittingWastage * 100).toFixed(1)}%)</span></div>
                <div className="flex justify-between"><span className="text-gray-600">Dyeing Cost</span><span>{costingSheet.baseCurrency} {costingSheet.perKgDyeingRate} (+{(costingSheet.dyeingWastage * 100).toFixed(1)}%)</span></div>
                <div className="flex justify-between border-t border-gray-200 pt-1 mt-1"><span className="font-bold">Fabric Per KG Rate</span><span className="font-bold">{costingSheet.baseCurrency} {costingSheet.fabricPerKgRate?.toFixed(2)}</span></div>
              </div>
            </div>
          )}

          {/* Right Column - Cost Breakdown */}
          <div>
            <h3 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 print:mb-2 uppercase tracking-wider">Accessories & Trims</h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-500">
                  <th className="py-1">Item</th>
                  <th className="py-1 text-right">{costingSheet.baseCurrency} / Pcs</th>
                </tr>
              </thead>
              <tbody>
                {accessories.filter((a: any) => a.price > 0).map((a: any, i: number) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-1 font-medium text-gray-700">{a.item}</td>
                    <td className="py-1 text-right">{a.price?.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-gray-300 font-bold">
                  <td className="py-1">Total Trims</td>
                  <td className="py-1 text-right">{costingSheet.baseCurrency} {accessories.reduce((acc: number, a: any) => acc + a.price, 0).toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Main Cost Waterfall */}
        <div className="mb-8 print:mb-3">
          <h3 className="text-sm font-bold border-b-2 border-black pb-1 mb-3 print:pb-1 print:mb-2 uppercase tracking-wider">Per Piece Cost Breakdown</h3>
          <table className="w-full text-sm print:text-xs">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="px-3 py-2 print:py-1 print:px-2 border border-gray-200">Component</th>
                <th className="px-3 py-2 print:py-1 print:px-2 border border-gray-200 text-right">Consumption/Rate</th>
                <th className="px-3 py-2 print:py-1 print:px-2 border border-gray-200 text-right">Per Pcs Cost ({costingSheet.baseCurrency})</th>
              </tr>
            </thead>
            <tbody>
              {/* Fabric */}
              {costingSheet.costingMethod === "FABRIC_METER" ? (
                <>
                  {costingSheet.consumptionEntryMode === "DIRECT" ? (
                    <tr>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 font-medium">Main Fabric (CAD / Marker)</td>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right text-gray-600">{(costingSheet.garmentConsumptionMeters || costingSheet.directConsumptionValue || 0).toFixed(3)} {(costingSheet.fabricUnit || "m").toLowerCase()}</td>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{(((costingSheet.garmentConsumptionMeters || costingSheet.directConsumptionValue || 0) * (costingSheet.fabricRatePerMeter || costingSheet.fabricPerKgRate || 0))).toFixed(2)}</td>
                    </tr>
                  ) : (
                    mainBodyComponents.map((f: any, i: number) => {
                      const l = parseFloat(f.length) || 0; const lm = parseFloat(f.lMargin) || 0;
                      const w = parseFloat(f.width) || 0; const wm = parseFloat(f.wMargin) || 0;
                      const p = parseFloat(f.pcs) || 1;
                      const wFab = costingSheet.fabricWidthInches || 58;
                      const lenDiv = costingSheet.fabricUnit === "YARDS" ? 36 : 39.3701;
                      const meters = ((l + lm) * (w + wm) * p) / (wFab * lenDiv);
                      const rate = costingSheet.fabricRatePerMeter || costingSheet.fabricPerKgRate || 0;
                      return (
                        <tr key={'mb' + i}>
                          <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 font-medium">Main: {f.name}</td>
                          <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right text-gray-600">{meters.toFixed(3)} {(costingSheet.fabricUnit || "m").toLowerCase()}</td>
                          <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{(meters * (1 + (costingSheet.mainBodyWastage || 0.08)) * rate).toFixed(2)}</td>
                        </tr>
                      );
                    })
                  )}
                  {costingSheet.hasTrimFabric && (
                    <tr>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 font-medium">Secondary / Pocketing Fabric</td>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right text-gray-600">{(costingSheet.trimGarmentConsumptionMeters || 0).toFixed(3)} {(costingSheet.fabricUnit || "m").toLowerCase()}</td>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{((costingSheet.trimGarmentConsumptionMeters || 0) * (costingSheet.trimFabricRatePerMeter || 0)).toFixed(2)}</td>
                    </tr>
                  )}
                </>
              ) : (
                <>
                  {mainBodyComponents.map((f: any, i: number) => {
                    const l = parseFloat(f.length) || 0; const lm = parseFloat(f.lMargin) || 0;
                    const w = parseFloat(f.width) || 0; const wm = parseFloat(f.wMargin) || 0;
                    const g = parseFloat(f.gsm) || 0; const p = parseFloat(f.pcs) || 1;
                    const grams = (((l + lm) * (w + wm) * g) / 1550) * p;
                    return (
                      <tr key={'mb' + i}>
                        <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 font-medium">Main: {f.name}</td>
                        <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right text-gray-600">{grams.toFixed(1)}g</td>
                        <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{((grams * (costingSheet.fabricPerKgRate || 0)) / 1000).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                  {costingSheet.jerseyTrimGrams > 0 && (
                    <tr>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 font-medium">Trims Jersey</td>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right text-gray-600">{costingSheet.jerseyTrimGrams}g</td>
                      <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{((costingSheet.jerseyTrimGrams * (costingSheet.fabricPerKgRate || 0)) / 1000).toFixed(2)}</td>
                    </tr>
                  )}
                  {costingSheet.hasRib && ribComponents.map((f: any, i: number) => {
                    const l = parseFloat(f.length) || 0; const lm = parseFloat(f.lMargin) || 0;
                    const w = parseFloat(f.width) || 0; const wm = parseFloat(f.wMargin) || 0;
                    const g = parseFloat(f.gsm) || 0; const p = parseFloat(f.pcs) || 1;
                    const grams = (((l + lm) * (w + wm) * g) / 1550) * p;
                    return (
                      <tr key={'rb' + i}>
                        <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 font-medium">Trim: {f.name}</td>
                        <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right text-gray-600">{grams.toFixed(1)}g</td>
                        <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{((grams * (costingSheet.ribFabricPerKgRate || costingSheet.fabricPerKgRate || 0)) / 1000).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </>
              )}
              <tr className="bg-blue-50/50"><td colSpan={2} className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 font-semibold text-right">Total Fabric Cost</td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right font-bold">{costingSheet.perPcsFabricCost?.toFixed(2)}</td></tr>

              {/* Processing & CMT */}
              <tr><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200">CMT Cost</td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right"></td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{costingSheet.cmtCost?.toFixed(2)}</td></tr>
              {costingSheet.printCost > 0 && <tr><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200">Printing</td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right"></td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{costingSheet.printCost?.toFixed(2)}</td></tr>}
              {costingSheet.washCostPerKg > 0 && <tr><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200">Wash Cost</td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">@ {costingSheet.washCostPerKg}/kg</td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">
                {
                  (((costingSheet.washCostPerKg * (mainBodyComponents.reduce((a: number, f: any) => {
                    const l = parseFloat(f.length) || 0; const lm = parseFloat(f.lMargin) || 0;
                    const w = parseFloat(f.width) || 0; const wm = parseFloat(f.wMargin) || 0;
                    const g = parseFloat(f.gsm) || 0; const p = parseFloat(f.pcs) || 1;
                    return a + (((l + lm) * (w + wm) * g) / 1550) * p;
                  }, 0) * (1 + (costingSheet.mainBodyWastage || 0.08)))) / 1000) * 0.8).toFixed(2)
                }
              </td></tr>}
              <tr><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200">Local Logistics</td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right"></td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{(costingSheet.localLogistics / (costingSheet.quantity || 1)).toFixed(2)}</td></tr>
              <tr><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200">Accessories & Trims</td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right"></td><td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{accessories.reduce((acc: number, a: any) => acc + a.price, 0).toFixed(2)}</td></tr>

              {/* Totals and Overheads */}
              <tr className="bg-gray-100">
                <td colSpan={2} className="px-3 py-2 print:py-1 print:px-2 border border-gray-300 font-bold text-right uppercase">Total Direct Cost</td>
                <td className="px-3 py-2 print:py-1 print:px-2 border border-gray-300 text-right font-bold">
                  {(
                    (costingSheet.perPcsFabricCost || 0) +
                    costingSheet.cmtCost +
                    costingSheet.printCost +
                    costingSheet.embellishmentCost +
                    costingSheet.testingCost +
                    costingSheet.samplingCost +
                    (((costingSheet.washCostPerKg * (mainBodyComponents.reduce((a: number, f: any) => {
                      const l = parseFloat(f.length) || 0; const lm = parseFloat(f.lMargin) || 0;
                      const w = parseFloat(f.width) || 0; const wm = parseFloat(f.wMargin) || 0;
                      const g = parseFloat(f.gsm) || 0; const p = parseFloat(f.pcs) || 1;
                      return a + (((l + lm) * (w + wm) * g) / 1550) * p;
                    }, 0) * (1 + (costingSheet.mainBodyWastage || 0.08)))) / 1000) * 0.8) +
                    (costingSheet.localLogistics / (costingSheet.quantity || 1)) +
                    costingSheet.miscCost +
                    accessories.reduce((acc: number, a: any) => acc + a.price, 0)
                  ).toFixed(2)}
                </td>
              </tr>
              <tr>
                <td colSpan={2} className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right italic">+ Excess Cutting</td>
                <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{(costingSheet.excessCuttingPct * 100).toFixed(1)}%</td>
              </tr>
              <tr>
                <td colSpan={2} className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right italic">+ Factory Overheads</td>
                <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{(costingSheet.overheadsPct * 100).toFixed(1)}%</td>
              </tr>
              <tr>
                <td colSpan={2} className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right italic">+ Bank Charges/NOC</td>
                <td className="px-3 py-1.5 print:py-0.5 print:px-2 border border-gray-200 text-right">{(costingSheet.bankChargesPct * 100).toFixed(1)}%</td>
              </tr>
              <tr className="bg-gray-200 text-lg print:text-sm font-black">
                <td colSpan={2} className="px-3 py-3 print:py-1.5 print:px-2 border border-gray-300 font-black text-right uppercase">Final Cost ({costingSheet.baseCurrency})</td>
                <td className="px-3 py-3 print:py-1.5 print:px-2 border border-gray-300 text-right font-black">{costingSheet.totalCost?.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* International Pricing */}
        <div className="border border-black p-4 bg-gray-50 mb-8 page-break-avoid avoid-break print:mb-3 print:p-3">
          <div className="grid grid-cols-2 gap-8 print:gap-4">
            <div className="space-y-2 print:space-y-1">
              <h4 className="font-bold uppercase text-xs mb-2 print:mb-1">Export Pricing</h4>
              <div className="flex justify-between text-sm print:text-xs"><span className="text-gray-600">Conversion Rate</span><span className="font-bold">1 {costingSheet.baseCurrency} = {costingSheet.conversionRate} {costingSheet.targetCurrency}</span></div>
              <div className="flex justify-between text-sm print:text-xs"><span className="text-gray-600">Target Margin</span><span className="font-bold">{(costingSheet.profitPct * 100).toFixed(1)}%</span></div>
              <div className="flex justify-between text-base print:text-sm border-t border-gray-300 pt-2 mt-2 print:pt-1 print:mt-1"><span className="font-bold uppercase tracking-wider">FOB Price</span><span className="font-black">${costingSheet.fobPriceUSD?.toFixed(2)}</span></div>
            </div>
            <div className="space-y-2 print:space-y-1">
              <h4 className="font-bold uppercase text-xs mb-2 print:mb-1">DDP Breakdown</h4>
              <div className="flex justify-between text-sm print:text-xs"><span className="text-gray-600">Duties ({(costingSheet.dutiesPct * 100).toFixed(1)}%)</span><span>${(costingSheet.fobPriceUSD * costingSheet.dutiesPct).toFixed(2)}</span></div>
              <div className="flex justify-between text-sm print:text-xs"><span className="text-gray-600">Sea Freight</span><span>${costingSheet.seaFreightPerPcs?.toFixed(2)}</span></div>
              <div className="flex justify-between text-sm print:text-xs"><span className="text-gray-600">Domestic Trucking</span><span>${costingSheet.domesticTruckingPerPcs?.toFixed(2)}</span></div>
              <div className="flex justify-between text-base print:text-sm border-t border-gray-300 pt-2 mt-2 print:pt-1 print:mt-1"><span className="font-bold uppercase tracking-wider">Final DDP Price</span><span className="font-black">${costingSheet.ddpPriceUSD?.toFixed(2)}</span></div>
            </div>
          </div>
          {costingSheet.ddpTarget && (
            <div className="mt-4 pt-4 print:mt-2 print:pt-2 border-t border-gray-300 text-center">
              <span className="text-sm print:text-xs font-bold text-gray-700 mr-4">Buyer DDP Target: ${costingSheet.ddpTarget.toFixed(2)}</span>
              <span className={`text-sm print:text-xs font-bold uppercase px-3 py-1 print:px-2 print:py-0.5 rounded ${costingSheet.ddpPriceUSD <= costingSheet.ddpTarget ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                {costingSheet.ddpPriceUSD <= costingSheet.ddpTarget ? 'Within Target' : 'Exceeds Target'}
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-gray-500 font-medium mt-12 pt-4 border-t border-gray-200 page-break-avoid avoid-break print:mt-3 print:pt-2">
          Price Validity: 3 Months • Threadline ERP System
        </div>

      </div>
    </div>
  );
}
