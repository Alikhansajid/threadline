"use client";

import { confirmAction } from "@/lib/confirm-action";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, CheckCircle2, FileDown, Printer, RotateCcw, Package, Ship, Scale, Box } from "lucide-react";
import toast from "react-hot-toast";
import { DownloadPackingReportModal } from "./DownloadPackingReportModal";
import { finalisePackingListAction, unfinalisePackingListAction } from "@/app/actions/export-packing";

interface PackingListDetailViewProps {
  packingList: import("@/lib/document-types").PackingReport;
  userRole?: string;
  organization?: import("@/lib/document-types").OfficeSummary;
}

export function PackingListDetailView({
  packingList,
  userRole = "OWNER",
  organization,
}: PackingListDetailViewProps) {
  const router = useRouter();
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [isFinalising, setIsFinalising] = useState(false);
  const [isUnfinalising, setIsUnfinalising] = useState(false);

  const order: Partial<import("@/lib/document-types").PackingOrder> = packingList.order ?? {};
  const isFinalised = packingList.status === "FINALISED";
  const isOwner = userRole === "OWNER";
  const isProductionManager = userRole === "PRODUCTION_DEPARTMENT";
  const cartons = packingList.cartons || [];

  const orderTotalPcs =
    order.lineItems?.reduce((s: number, li) => s + (li.totalQty || 0), 0) ||
    packingList.totalPcsPacked;
  const isMatch = packingList.orderId
    ? packingList.totalPcsPacked === orderTotalPcs
    : packingList.totalPcsPacked > 0;

  const handleFinalise = async () => {
    if (!isMatch) {
      if (packingList.orderId) {
        toast.error(
          `Cannot finalise: Packed pcs (${packingList.totalPcsPacked}) does not match order quantity (${orderTotalPcs}).`
        );
      } else {
        toast.error("Cannot finalise: Standalone packing list must have at least 1 packed piece.");
      }
      return;
    }

    setIsFinalising(true);
    const toastId = toast.loading("Finalising packing list...");

    try {
      const res = await finalisePackingListAction(packingList.id);
      if (res.error) {
        toast.error(res.error, { id: toastId });
      } else {
        toast.success("Packing list finalised successfully!", { id: toastId });
        router.refresh();
      }
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to finalise", { id: toastId });
    } finally {
      setIsFinalising(false);
    }
  };

  const handleUnfinalise = async () => {
    if (!isOwner) {
      toast.error("Only the Organization Owner can un-finalise.");
      return;
    }

    const confirmed = await confirmAction("Are you sure you want to un-finalise this packing list? This will revert its status to Draft.", "Return to draft", true);
    if (!confirmed) return;

    setIsUnfinalising(true);
    const toastId = toast.loading("Un-finalising packing list...");

    try {
      const res = await unfinalisePackingListAction(packingList.id);
      if (res.error) {
        toast.error(res.error, { id: toastId });
      } else {
        toast.success("Packing list reverted to Draft.", { id: toastId });
        router.refresh();
      }
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to un-finalise", { id: toastId });
    } finally {
      setIsUnfinalising(false);
    }
  };

  const dateFormatted = packingList.packingDate
    ? new Date(packingList.packingDate).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 animate-in fade-in duration-300">
      {/* Top Header & Action Buttons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/dashboard/merchandising?tab=packing"
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                {packingList.packingListNumber}
              </h1>
              {isFinalised ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Finalised ✓
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  Draft
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-3">
              <span>
                Order:{" "}
                <strong className="text-slate-800">
                  {order.poNumber
                    ? `PO#${order.poNumber} — ${order.buyerName || packingList.consignee}`
                    : packingList.manualPoNumber
                    ? `PO#${packingList.manualPoNumber} — ${packingList.manualBuyerName || packingList.consignee}`
                    : packingList.manualBuyerName
                    ? `Direct — ${packingList.manualBuyerName}`
                    : "Direct / Standalone"}
                </strong>
              </span>
              <span>•</span>
              <span>Packing Date: <strong className="text-slate-800">{dateFormatted}</strong></span>
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Edit (if not finalised and not production manager) */}
          {!isFinalised && !isProductionManager && (
            <Link
              href={`/dashboard/merchandising/packing/${packingList.id}/edit`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all shadow-sm"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit</span>
            </Link>
          )}

          {/* Finalise (if not finalised and validation passes) */}
          {!isFinalised && !isProductionManager && (
            <button
              onClick={handleFinalise}
              disabled={!isMatch || isFinalising}
              title={
                !isMatch
                  ? packingList.orderId
                    ? "Packed pcs must match order quantity"
                    : "Add carton lines with packed units"
                  : "Lock manifest"
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Finalise</span>
            </button>
          )}

          {/* Un-finalise (Owner only) */}
          {isFinalised && isOwner && (
            <button
              onClick={handleUnfinalise}
              disabled={isUnfinalising}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold transition-all shadow-sm cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Un-finalise</span>
            </button>
          )}

          {/* Download Report (Modal) */}
          <button
            onClick={() => setIsDownloadModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5 text-emerald-400" />
            <span>Download Report</span>
          </button>

          {/* Print (Print-optimised page) */}
          <Link
            href={`/dashboard/merchandising/packing/${packingList.id}/print`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all shadow-sm"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </Link>
        </div>
      </div>

      {/* SHIPMENT SUMMARY CARDS (Top row) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {/* Total Cartons */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider">Total Cartons</span>
            <Box className="h-4 w-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {packingList.totalCartons.toLocaleString()} <span className="text-xs text-slate-500 font-sans font-medium">ctns</span>
          </div>
        </div>

        {/* Total Pcs */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider">Total Pieces</span>
            <Package className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 font-mono">
            {packingList.totalPcsPacked.toLocaleString()} <span className="text-xs text-slate-500 font-sans font-medium">pcs</span>
          </div>
        </div>

        {/* Net Weight */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider">Total Net Wt</span>
            <Scale className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {Number(packingList.totalNetWeightKg).toLocaleString()} <span className="text-xs text-slate-500 font-sans font-medium">kg</span>
          </div>
        </div>

        {/* Gross Weight */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider">Total Gross Wt</span>
            <Scale className="h-4 w-4 text-purple-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {Number(packingList.totalGrossWeightKg).toLocaleString()} <span className="text-xs text-slate-500 font-sans font-medium">kg</span>
          </div>
        </div>

        {/* Total CBM */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] uppercase font-bold tracking-wider">Total Volume (CBM)</span>
            <Ship className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700 font-mono">
            {Number(packingList.totalCbm).toFixed(3)} <span className="text-xs text-slate-500 font-sans font-medium">m³</span>
          </div>
        </div>
      </div>

      {/* METADATA & SHIPMENT DETAILS GRID */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider border-b border-slate-100 pb-2">
          Cargo & Export Specifications
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-400 block font-medium mb-0.5">Shipper (From):</span>
            <span className="text-slate-800 font-semibold">{packingList.shipper || organization?.name || "N/A"}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium mb-0.5">Consignee (To):</span>
            <span className="text-slate-800 font-semibold">{packingList.consignee || packingList.manualBuyerName || order.buyerName || "N/A"}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium mb-0.5">Destination:</span>
            <span className="text-slate-800 font-semibold">{packingList.destination || "As per PO"}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium mb-0.5">Packing Type:</span>
            <span className="text-slate-800 font-semibold">
              {packingList.packingType === "RATIO_ASSORTED" ? "Ratio Assorted (Mixed Sizes)" : "Solid (One Size)"}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium mb-0.5">Port of Loading:</span>
            <span className="text-slate-800 font-semibold">{packingList.portOfLoading || order.portOfLoading || "—"}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium mb-0.5">Port of Discharge:</span>
            <span className="text-slate-800 font-semibold">{packingList.portOfDischarge || "—"}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium mb-0.5">Vessel / Flight No:</span>
            <span className="text-slate-800 font-semibold">{packingList.vesselFlightNo || "—"}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-medium mb-0.5">Container / Seal:</span>
            <span className="text-slate-800 font-semibold">
              {packingList.containerNumber || "—"} {packingList.sealNumber ? `(Seal: ${packingList.sealNumber})` : ""}
            </span>
          </div>
        </div>

        {packingList.marksAndNumbers && (
          <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
              Marks & Numbers (Printed on cartons):
            </span>
            <p className="font-mono text-xs text-slate-700 whitespace-pre-wrap">
              {packingList.marksAndNumbers}
            </p>
          </div>
        )}
      </div>

      {/* CARTON LINES TABLE (FULL DETAIL) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Carton Breakdown Matrix ({cartons.length} lines)
          </h2>
          <span className="text-xs text-slate-500 font-mono">
            Total Pcs: <strong className="text-emerald-700">{packingList.totalPcsPacked.toLocaleString()}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Carton No</th>
                <th className="py-3 px-4">Style</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Color</th>
                <th className="py-3 px-4">Size / Ratio</th>
                <th className="py-3 px-4 text-right">Pcs/Ctn</th>
                <th className="py-3 px-4 text-right">No. of Ctns</th>
                <th className="py-3 px-4 text-right bg-slate-100/50">Total Pcs</th>
                <th className="py-3 px-4 text-center">L×W×H (cm)</th>
                <th className="py-3 px-4 text-right bg-slate-100/50">CBM/Ctn</th>
                <th className="py-3 px-4 text-right bg-slate-100/50">Total CBM (m³)</th>
                <th className="py-3 px-4 text-right">Net Wt (kg)</th>
                <th className="py-3 px-4 text-right">Gross Wt (kg)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cartons.map((row, idx: number) => {
                const sizeDisplay = row.sizeRatio ? `${row.size || ""}: ${row.sizeRatio}` : row.size || "—";
                const netTot = (row.netWeightPerCartonKg * row.totalCartonCount).toFixed(2);
                const grossTot = (row.grossWeightPerCartonKg * row.totalCartonCount).toFixed(2);
                const cbmTot = (row.calculatedCbm || ((row.cbmPerCarton ?? 0) * row.totalCartonCount)).toFixed(3);

                return (
                  <tr key={row.id || idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {row.cartonRange || `${row.cartonNumberStart}-${row.cartonNumberEnd}`}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{row.styleCode || "—"}</td>
                    <td className="py-3 px-4 text-slate-700">{row.description || "—"}</td>
                    <td className="py-3 px-4 text-slate-600">{row.color || "—"}</td>
                    <td className="py-3 px-4 text-slate-800 font-semibold">{sizeDisplay}</td>
                    <td className="py-3 px-4 text-right font-mono">{row.pcsPerCarton}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-blue-600">
                      {row.totalCartonCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                      {row.totalPcsInSlab.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-600">
                      {row.lengthCm} × {row.widthCm} × {row.heightCm}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-500 bg-slate-50/50">
                      {row.cbmPerCarton?.toFixed(3) || "0.000"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 bg-slate-50/50">
                      {cbmTot}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700">{netTot}</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700">{grossTot}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-emerald-50 border-t-2 border-emerald-500 font-bold text-slate-900">
                <td colSpan={6} className="py-3.5 px-4 uppercase text-[11px] text-emerald-900">
                  GRAND TOTAL
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-sm text-blue-700">
                  {packingList.totalCartons.toLocaleString()}
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-sm text-emerald-800">
                  {packingList.totalPcsPacked.toLocaleString()}
                </td>
                <td></td>
                <td></td>
                <td className="py-3.5 px-4 text-right font-mono text-sm text-emerald-800">
                  {Number(packingList.totalCbm).toFixed(3)} m³
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-sm">
                  {Number(packingList.totalNetWeightKg).toFixed(1)} kg
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-sm">
                  {Number(packingList.totalGrossWeightKg).toFixed(1)} kg
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Download Report Modal */}
      <DownloadPackingReportModal
        isOpen={isDownloadModalOpen}
        onClose={() => setIsDownloadModalOpen(false)}
        packingList={packingList}
        organization={organization}
      />
    </div>
  );
}
