"use client";

import React, { useState } from "react";
import { X, FileDown, CloudUpload, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { savePackingListToOrderDocumentsAction } from "@/app/actions/export-packing";

interface DownloadPackingReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  packingList: import("@/lib/document-types").PackingReport;
  organization?: import("@/lib/document-types").OfficeSummary;
}

export function DownloadPackingReportModal({
  isOpen,
  onClose,
  packingList,
  organization,
}: DownloadPackingReportModalProps) {
  const order: Partial<import("@/lib/document-types").PackingOrder> = packingList?.order || {};
  const plNum = packingList?.packingListNumber || "PL";
  const buyerCode = (order.buyerName || packingList?.manualBuyerName || packingList?.consignee || "BUYER")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  const poNum = (order.poNumber || packingList?.manualPoNumber || "DIRECT")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  const dateStr = packingList?.packingDate
    ? new Date(packingList.packingDate).toISOString().split("T")[0]
    : new Date().toISOString().split("T")[0];

  const defaultReportName = `${plNum}_${buyerCode}_${poNum}_${dateStr}`;

  const [reportName, setReportName] = useState(defaultReportName);
  const [saveTarget, setSaveTarget] = useState<"device" | "order_docs">("device");
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen || !packingList) return null;

  const handleDownloadOrSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportName.trim()) {
      toast.error("Please enter a valid report name.");
      return;
    }

    setIsProcessing(true);
    const toastId = toast.loading("Generating Packing List PDF...");

    try {
      // Dynamic import to avoid SSR issues
      const [{ pdf }, { PackingListPDF }] = await Promise.all([import("@react-pdf/renderer"), import("./PackingListPDF")]);
      const blob = await pdf(
        <PackingListPDF packingList={packingList} organization={organization} />
      ).toBlob();

      const finalFileName = reportName.trim().endsWith(".pdf")
        ? reportName.trim()
        : `${reportName.trim()}.pdf`;

      if (saveTarget === "device") {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = finalFileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        toast.success(`Downloaded: ${finalFileName}`, { id: toastId });
        onClose();
      } else {
        toast.loading("Saving document to Cloudflare R2 / Order Documents...", { id: toastId });
        const arrayBuffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        let binary = "";
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);

        if (!packingList.orderId) throw new Error("Select an order to save this document.");
        const res = await savePackingListToOrderDocumentsAction({
          orderId: packingList.orderId,
          fileName: finalFileName,
          pdfBase64: base64,
        });

        if (res.error) {
          toast.error(res.error, { id: toastId });
        } else {
          toast.success(`Saved to PO#${order.poNumber || res.poNumber || "Order"} documents`, {
            id: toastId,
          });
          onClose();
        }
      }
    } catch (err) {
      console.error("PDF generation or save error:", err);
      toast.error((err instanceof Error && err.message) || "Failed to generate report", { id: toastId });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <FileDown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Download Packing List Report</h3>
              <p className="text-xs text-slate-500">Export official PDF cargo manifest</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleDownloadOrSave} className="p-6 space-y-5">
          {/* Report Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Report Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                placeholder="PL-2026-001_ECOSTITCH_PO3262_2026-07-15"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all shadow-sm"
              />
              <span className="absolute right-3.5 top-3 text-xs text-slate-400 font-mono font-bold">.pdf</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Format: [PL Number]_[Buyer Code]_[PO Number]_[Date]
            </p>
          </div>

          {/* Save Destination */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Save To
            </label>
            <div className="space-y-2.5">
              {/* Option 1: Device */}
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                  saveTarget === "device"
                    ? "bg-emerald-50/50 border-emerald-500 text-slate-900"
                    : "border-slate-200 hover:bg-slate-50 text-slate-600"
                }`}
              >
                <input
                  type="radio"
                  name="saveTarget"
                  value="device"
                  checked={saveTarget === "device"}
                  onChange={() => setSaveTarget("device")}
                  className="mt-1 h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-slate-300"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold flex items-center gap-1.5">
                    <FileDown className="h-4 w-4 text-emerald-600" />
                    <span>Download to device</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Instantly save the PDF file to your local computer or phone.
                  </p>
                </div>
              </label>

              {/* Option 2: Order Documents */}
              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all ${
                  !packingList.orderId
                    ? "opacity-50 cursor-not-allowed bg-slate-50 border-slate-200 text-slate-400"
                    : saveTarget === "order_docs"
                    ? "bg-emerald-50/50 border-emerald-500 text-slate-900 cursor-pointer"
                    : "border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="saveTarget"
                  value="order_docs"
                  disabled={!packingList.orderId}
                  checked={saveTarget === "order_docs"}
                  onChange={() => setSaveTarget("order_docs")}
                  className="mt-1 h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-slate-300"
                />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold flex items-center gap-1.5">
                    <CloudUpload className="h-4 w-4 text-emerald-600" />
                    <span>Save to order documents</span>
                    {!packingList.orderId && (
                      <span className="text-[10px] font-normal text-slate-500">
                        (Only for PO-linked packing lists)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Stores in Cloudflare R2, visible on Order Detail page under Documents section for your team and buyer.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Format Badge */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <span className="font-semibold">Format:</span>
            <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
              PDF (Vector Print-Ready)
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isProcessing}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95 text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  {saveTarget === "device" ? (
                    <FileDown className="h-4 w-4" />
                  ) : (
                    <CloudUpload className="h-4 w-4" />
                  )}
                  <span>{saveTarget === "device" ? "Download PDF" : "Save to Documents"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
