"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Plus, TrendingUp, History, ShieldCheck, RefreshCw, PlusCircle, Trash2, FileText, Briefcase, Info } from "lucide-react";
import toast from "react-hot-toast";
import {
  updateQuotationStatus,
  addQuotationRevision,
  duplicateQuotation,
  acceptQuotationAndConvertToOrder,
} from "@/app/actions/quotation";

function auditState(raw: unknown) {
  const value = raw && typeof raw === "object" ? raw as Record<string,unknown> : {};
  return { status: typeof value.status === "string" ? value.status : null, activeRevisionNumber: typeof value.activeRevisionNumber === "number" ? value.activeRevisionNumber : null };
}

interface QuotationDetailClientProps {
  canApprove: boolean;
  quotation: import("@/lib/document-types").QuotationDetail;
  auditLogs: import("@prisma/client").AuditLog[];
}

export default function QuotationDetailClient({
  quotation,
  canApprove,
  auditLogs,
}: QuotationDetailClientProps) {
  const router = useRouter();
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  
  // Revision Modal State
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [revIncoterm, setRevIncoterm] = useState(quotation.incoterm);
  const [revCurrency, setRevCurrency] = useState(quotation.currency);
  const [revNotes, setRevNotes] = useState("");
  const [revSlabs, setRevSlabs] = useState<{minQuantity:number|string;maxQuantity:number|string|null;unitPriceUSD:number|string;marginPct:number|string|null}[]>([
    { minQuantity: 500, maxQuantity: 999, unitPriceUSD: 12.50, marginPct: 0.12 },
  ]);

  // Conversion Modal State
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [selectedSlabId, setSelectedSlabId] = useState("");
  const [buyerPoNumber, setBuyerPoNumber] = useState("");
  const [targetExFactoryDate, setTargetExFactoryDate] = useState(
    quotation.targetExFactoryDate
      ? new Date(quotation.targetExFactoryDate).toISOString().split("T")[0]
      : ""
  );
  const [sizeS, setSizeS] = useState("");
  const [sizeM, setSizeM] = useState("");
  const [sizeL, setSizeL] = useState("");

  const latestRevision = quotation.revisions[0];
  const activeSlabs = latestRevision?.slabs || [];

  // 1. Status Changes
  const handleStatusChange = async (targetStatus: Parameters<typeof updateQuotationStatus>[2]) => {
    setLoadingAction(targetStatus);
    const res = await updateQuotationStatus(quotation.id, quotation.activeRevisionNumber, targetStatus);
    setLoadingAction(null);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(`Quotation status updated to ${targetStatus.replace(/_/g, " ")}!`);
      router.refresh();
    }
  };

  // 2. Clone/Duplicate
  const handleDuplicate = async () => {
    setLoadingAction("duplicate");
    const res = await duplicateQuotation(quotation.id);
    setLoadingAction(null);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Quotation duplicated as new DRAFT!");
      if (res.quotationId) {
        router.push(`/dashboard/merchandising/quotations/${res.quotationId}`);
      }
    }
  };

  // 3. Add Revision
  const handleAddSlab = () => {
    setRevSlabs([...revSlabs, { minQuantity: 1000, maxQuantity: null, unitPriceUSD: 10.00, marginPct: 0.12 }]);
  };

  const handleRemoveSlab = (index: number) => {
    setRevSlabs(revSlabs.filter((_, idx) => idx !== index));
  };

  const handleSlabChange = (index: number, field: string, value: number | string | null) => {
    const updated = [...revSlabs];
    updated[index] = { ...updated[index], [field]: value };
    setRevSlabs(updated);
  };

  const handleCreateRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revSlabs.length === 0) {
      toast.error("At least one price slab is required.");
      return;
    }
    setLoadingAction("createRevision");
    const res = await addQuotationRevision({
      quotationId: quotation.id, expectedRevision: quotation.activeRevisionNumber,
      incoterm: revIncoterm,
      currency: revCurrency,
      notes: revNotes,
      slabs: revSlabs.map((s) => ({
        minQuantity: parseInt(String(s.minQuantity)) || 0,
        maxQuantity: s.maxQuantity ? parseInt(String(s.maxQuantity)) : null,
        unitPriceUSD: parseFloat(String(s.unitPriceUSD)) || 0,
        marginPct: parseFloat(String(s.marginPct)) || 0.12,
      })),
    });
    setLoadingAction(null);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("New Quotation Revision logged successfully!");
      setShowRevisionModal(false);
      router.refresh();
    }
  };

  // 4. Convert to Bulk Order
  const handleConvertToOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlabId) {
      toast.error("Please select a quantity pricing slab tier.");
      return;
    }
    if (!buyerPoNumber.trim()) {
      toast.error("Buyer PO number is required.");
      return;
    }
    if (!targetExFactoryDate) {
      toast.error("Ex-factory delivery deadline is required.");
      return;
    }

    setLoadingAction("convertOrder");
    const res = await acceptQuotationAndConvertToOrder({
      quotationId: quotation.id, expectedRevision: quotation.activeRevisionNumber,
      selectedSlabId,
      targetExFactoryDate: new Date(targetExFactoryDate).toISOString(),
      buyerPoNumber,
      sizeBreakdown: {
        S: Number(sizeS),
        M: Number(sizeM),
        L: Number(sizeL),
      },
    });
    setLoadingAction(null);

    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Quotation successfully converted to Production Order!");
      if (res.orderId) {
        router.push(`/dashboard/orders/${res.orderId}`);
      }
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "DRAFT":
        return "bg-slate-100 text-slate-700 border-slate-200";
      case "SENT_TO_BUYER":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "NEGOTIATING":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "ACCEPTED":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "REJECTED":
        return "bg-red-50 text-red-700 border-red-200";
      case "CONVERTED_TO_ORDER":
        return "bg-purple-50 text-purple-700 border-purple-200";
      default:
        return "bg-slate-100 text-slate-600 border-slate-200";
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full font-sans p-4 md:p-8">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/merchandising?tab=quote"
            className="p-2 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200 bg-white"
          >
            <ArrowLeft className="h-4 w-4 text-slate-600" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-extrabold text-slate-900">{quotation.quotationNumber}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getStatusColor(quotation.status)}`}>
                {quotation.status.replace(/_/g, " ")}
              </span>
            </div>
            <p className="text-slate-500 text-xs mt-1">
              Pre-PO Merchandising Quotation Detail View &bull; Active Rev #{quotation.activeRevisionNumber}
            </p>
          </div>
        </div>

        {/* Dynamic Contextual Action Buttons */}
        <div className="flex items-center gap-2">
          {!canApprove && ["DRAFT", "REVISED", "NEGOTIATING"].includes(quotation.status) && <span className="text-sm text-slate-600">Management approval required</span>}
          {canApprove && ["DRAFT", "REVISED"].includes(quotation.status) && (
            <button
              onClick={() => handleStatusChange("SENT_TO_BUYER")}
              disabled={loadingAction !== null}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <span>Send to Buyer</span>
            </button>
          )}

          {quotation.status === "SENT_TO_BUYER" && (
            <button
              onClick={() => handleStatusChange("NEGOTIATING")}
              disabled={loadingAction !== null}
              className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <span>Start Negotiation</span>
            </button>
          )}

          {canApprove && quotation.status === "NEGOTIATING" && (
            <button
              onClick={() => handleStatusChange("ACCEPTED")}
              disabled={loadingAction !== null}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <span>Accept Quotation</span>
            </button>
          )}

          {["DRAFT", "SENT_TO_BUYER", "NEGOTIATING"].includes(quotation.status) && (
            <button
              onClick={() => handleStatusChange("REJECTED")}
              disabled={loadingAction !== null}
              className="bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <span>Reject</span>
            </button>
          )}

          {quotation.status === "REJECTED" && (
            <button
              onClick={handleDuplicate}
              disabled={loadingAction !== null}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              {loadingAction === "duplicate" ? (
                <LoaderIcon className="animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>Duplicate as New Draft</span>
            </button>
          )}

          {quotation.status === "ACCEPTED" && (
            <button
              onClick={() => setShowConvertModal(true)}
              className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-all shadow-sm cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Convert to Bulk Order</span>
            </button>
          )}

          {quotation.status !== "CONVERTED_TO_ORDER" && (
            <button
              onClick={() => {
                setRevIncoterm(quotation.incoterm);
                setRevCurrency(quotation.currency);
                setRevNotes("");
                setRevSlabs(activeSlabs.map((s) => ({
                  minQuantity: s.minQuantity,
                  maxQuantity: s.maxQuantity,
                  unitPriceUSD: s.unitPriceUSD,
                  marginPct: s.marginPct
                })));
                setShowRevisionModal(true);
              }}
              className="bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Log Revision</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Details & Slabs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Summary Cards */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Quotation Metadata
            </h3>
            <div className="space-y-3">
              <div>
                <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">Buyer Details</span>
                <span className="text-slate-800 text-sm font-bold block">{quotation.buyerName || quotation.inquiry?.buyerName || "—"}</span>
                { (quotation.buyerEmail || quotation.inquiry?.buyerEmail) && (
                  <span className="text-slate-500 text-xs font-mono">{quotation.buyerEmail || quotation.inquiry?.buyerEmail}</span>
                )}
              </div>

              <div>
                <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">Style & Season</span>
                <span className="text-slate-800 text-sm font-bold block">
                  {quotation.styleCode || quotation.inquiry?.styleCode || "—"} &bull; {quotation.season || "—"}
                </span>
                <span className="text-slate-500 text-xs block">
                  {quotation.styleDescription || quotation.inquiry?.styleDescription || "No style description"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">Incoterm</span>
                  <span className="text-slate-800 text-sm font-bold font-mono">{quotation.incoterm}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">Currency</span>
                  <span className="text-slate-800 text-sm font-bold font-mono">{quotation.currency}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">Target Delivery</span>
                  <span className="text-slate-700 text-xs font-semibold">
                    {quotation.targetExFactoryDate ? new Date(quotation.targetExFactoryDate).toLocaleDateString() : "Not specified"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">Valid Until</span>
                  <span className="text-slate-700 text-xs font-semibold">
                    {new Date(quotation.validUntil).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {quotation.costingSheetId && (
                <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#8BC53D]" />
                  <div className="text-xs">
                    <span className="text-slate-400 block font-mono">Linked Costing</span>
                    <Link
                      href={`/dashboard/costing`}
                      className="text-[#8BC53D] hover:underline font-bold"
                    >
                      Costing Sheet
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Inquiry summary if any */}
          {quotation.inquiry && (
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200/80 space-y-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-slate-500" />
                <span>Linked Buyer Inquiry</span>
              </h3>
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-slate-400 block font-mono">Inquiry No</span>
                  <span className="text-slate-800 font-bold font-mono">{quotation.inquiry.inquiryNumber}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Garment Category</span>
                  <span className="text-slate-700">{quotation.inquiry.garmentCategory}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Price Slabs Table */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#8BC53D]" />
                <span>Active Price slabs (Revision {quotation.activeRevisionNumber})</span>
              </h3>
              <span className="text-[11px] font-mono font-bold bg-[#8BC53D]/10 text-[#547F24] border border-[#8BC53D]/20 px-2 py-0.5 rounded">
                Tiered pricing
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="px-5 py-3 font-bold text-slate-500 uppercase tracking-wider font-mono">Min Quantity</th>
                    <th className="px-5 py-3 font-bold text-slate-500 uppercase tracking-wider font-mono">Max Quantity</th>
                    <th className="px-5 py-3 font-bold text-slate-500 uppercase tracking-wider font-mono text-center">Base Price (USD)</th>
                    <th className="px-5 py-3 font-bold text-slate-500 uppercase tracking-wider font-mono text-center">FOB Price</th>
                    <th className="px-5 py-3 font-bold text-slate-500 uppercase tracking-wider font-mono text-center">CIF Price</th>
                    <th className="px-5 py-3 font-bold text-slate-500 uppercase tracking-wider font-mono text-center">DDP Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {activeSlabs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                        No slabs found for the current active revision. Log a revision to define slabs.
                      </td>
                    </tr>
                  ) : (
                    activeSlabs.map((slab) => (
                      <tr key={slab.id} className="hover:bg-slate-50/50">
                        <td className="px-5 py-4 font-bold text-slate-900">{slab.minQuantity.toLocaleString()}</td>
                        <td className="px-5 py-4 text-slate-600">
                          {slab.maxQuantity ? slab.maxQuantity.toLocaleString() : "∞"}
                        </td>
                        <td className="px-5 py-4 text-slate-800 text-center font-bold">
                          ${slab.unitPriceUSD.toFixed(2)}
                        </td>
                        <td className="px-5 py-4 text-slate-600 text-center">${(slab.fobPrice || slab.unitPriceUSD).toFixed(2)}</td>
                        <td className="px-5 py-4 text-slate-600 text-center">${(slab.cifPrice || slab.unitPriceUSD * 1.05).toFixed(2)}</td>
                        <td className="px-5 py-4 text-slate-600 text-center">${(slab.ddpPrice || slab.unitPriceUSD * 1.12).toFixed(2)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {latestRevision?.notes && (
              <div className="p-4 bg-slate-50 border-t border-slate-100 text-xs text-slate-600 flex gap-2">
                <Info className="h-4 w-4 text-[#8BC53D] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-700 block">Revision Notes</span>
                  <p className="mt-0.5">{latestRevision.notes}</p>
                </div>
              </div>
            )}
          </div>

          {/* Revision history timeline */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <History className="h-4 w-4 text-slate-500" />
              <span>Revision timeline</span>
            </h3>
            <div className="relative border-l border-slate-200 pl-5 ml-2.5 space-y-6 text-xs">
              {quotation.revisions.map((rev) => (
                <div key={rev.id} className="relative">
                  {/* Point */}
                  <span className="absolute -left-[26px] top-1.5 flex h-3 w-3 items-center justify-center rounded-full bg-slate-300 ring-4 ring-white" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 font-mono">Revision {rev.revisionNumber}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(rev.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-slate-500 mt-1 font-mono">
                      Incoterm: {rev.incoterm} &bull; Currency: {rev.currency} &bull; {rev.slabs?.length} Slabs
                    </p>
                    {rev.notes && <p className="text-slate-600 italic mt-1 font-sans">{rev.notes}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Audit Logs */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#8BC53D]" />
              <span>State Transition Audit Trail</span>
            </h3>
            <div className="overflow-x-auto text-[11px] font-mono">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-100">
                    <th className="pb-2 font-semibold">User</th>
                    <th className="pb-2 font-semibold">Action</th>
                    <th className="pb-2 font-semibold">Transition Details</th>
                    <th className="pb-2 font-semibold text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-400">
                        No audit events recorded for this quotation.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="text-slate-600">
                        <td className="py-2.5 font-bold text-slate-800">{log.userEmail || "System"}</td>
                        <td className="py-2.5">{log.action}</td>
                        <td className="py-2.5">
                          {auditState(log.previousState).status && (
                            <span>{auditState(log.previousState).status} &rarr; </span>
                          )}
                          {auditState(log.newState).status ? (
                            <span className="font-bold text-slate-900">{auditState(log.newState).status}</span>
                          ) : auditState(log.newState).activeRevisionNumber ? (
                            <span className="font-bold text-slate-900">Revision {auditState(log.newState).activeRevisionNumber}</span>
                          ) : (
                            JSON.stringify(log.newState || {})
                          )}
                        </td>
                        <td className="py-2.5 text-right text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* revision Modal */}
      {showRevisionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 animate-in fade-in zoom-in-95 duration-200 my-8">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100 mb-5">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-[#8BC53D]" />
                <h3 className="text-lg font-bold text-slate-900">Log Revision {quotation.activeRevisionNumber + 1}</h3>
              </div>
              <button
                onClick={() => setShowRevisionModal(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRevision} className="space-y-4 text-left">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Incoterm *</label>
                  <select
                    value={revIncoterm}
                    onChange={(e) => setRevIncoterm(e.target.value as typeof revIncoterm)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8BC53D]/20 focus:border-[#8BC53D]"
                  >
                    <option value="FOB">FOB</option>
                    <option value="CIF">CIF</option>
                    <option value="EXW">EXW</option>
                    <option value="CFR">CFR</option>
                    <option value="DDP">DDP</option>
                    <option value="LDP">LDP</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Currency *</label>
                  <input
                    value={revCurrency}
                    onChange={(e) => setRevCurrency(e.target.value)}
                    required
                    placeholder="USD"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8BC53D]/20 focus:border-[#8BC53D]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Revision Notes</label>
                <textarea
                  value={revNotes}
                  onChange={(e) => setRevNotes(e.target.value)}
                  placeholder="Reason for revision, pricing modifications, margin changes..."
                  rows={2}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#8BC53D]/20 focus:border-[#8BC53D]"
                />
              </div>

              {/* Dynamic Slabs */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <span className="text-xs uppercase font-bold text-slate-600">Quantity Slabs</span>
                  <button
                    type="button"
                    onClick={handleAddSlab}
                    className="text-[#8BC53D] hover:text-[#547F24] font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Slab</span>
                  </button>
                </div>

                <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                  {revSlabs.map((slab, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-bold">Min Qty *</span>
                        <input
                          type="number"
                          value={slab.minQuantity}
                          onChange={(e) => handleSlabChange(idx, "minQuantity", e.target.value)}
                          required
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-bold">Max Qty</span>
                        <input
                          type="number"
                          value={slab.maxQuantity || ""}
                          placeholder="Infinity"
                          onChange={(e) => handleSlabChange(idx, "maxQuantity", e.target.value || null)}
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-bold">Unit Price (USD) *</span>
                        <input
                          type="number"
                          step="0.01"
                          value={slab.unitPriceUSD}
                          onChange={(e) => handleSlabChange(idx, "unitPriceUSD", e.target.value)}
                          required
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold">Margin Pct</span>
                          <input
                            type="number"
                            step="0.01"
                            value={slab.marginPct ?? ""}
                            onChange={(e) => handleSlabChange(idx, "marginPct", e.target.value)}
                            required
                            className="w-20 px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSlab(idx)}
                          className="text-slate-400 hover:text-red-500 pt-3"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRevisionModal(false)}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "createRevision"}
                  className="px-6 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-2 shadow-sm"
                >
                  {loadingAction === "createRevision" ? (
                    <LoaderIcon className="animate-spin" />
                  ) : (
                    <span>Save Revision</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Convert to bulk order modal */}
      {showConvertModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 animate-in fade-in zoom-in-95 duration-200 my-8">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100 mb-5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-purple-600" />
                <h3 className="text-lg font-bold text-slate-900">Convert to Production Order</h3>
              </div>
              <button
                onClick={() => setShowConvertModal(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConvertToOrder} className="space-y-4 text-left">
              {/* Select Slab Pricing */}
              <div>
                <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Select Accepted Price Slabs *</label>
                <div className="space-y-2">
                  {activeSlabs.map((slab) => (
                    <label
                      key={slab.id}
                      className={`flex items-center justify-between p-3 border rounded-xl cursor-pointer hover:bg-slate-50 font-mono text-xs ${
                        selectedSlabId === slab.id ? "border-purple-600 bg-purple-50/30" : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="selectedSlab"
                          value={slab.id}
                          checked={selectedSlabId === slab.id}
                          onChange={() => setSelectedSlabId(slab.id)}
                          className="h-4 w-4 text-purple-600 border-slate-300 focus:ring-purple-500"
                        />
                        <span className="font-bold text-slate-900">{slab.minQuantity.toLocaleString()} pcs</span>
                      </div>
                      <span className="font-bold text-purple-700">${slab.unitPriceUSD.toFixed(2)}/pc</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Buyer PO Number *</label>
                <input
                  type="text"
                  required
                  value={buyerPoNumber}
                  onChange={(e) => setBuyerPoNumber(e.target.value)}
                  placeholder="e.g. PO-74920"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Ex-Factory delivery deadline *</label>
                <input
                  type="date"
                  required
                  value={targetExFactoryDate}
                  onChange={(e) => setTargetExFactoryDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 font-mono"
                />
              </div>

              {/* Size Breakdown */}
              <div className="pt-2">
                <span className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Order Size breakdown</span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] text-slate-400 block font-bold">Size S</label>
                    <input
                      type="number"
                      value={sizeS}
                      onChange={(e) => setSizeS(e.target.value)}
                      className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block font-bold">Size M</label>
                    <input
                      type="number"
                      value={sizeM}
                      onChange={(e) => setSizeM(e.target.value)}
                      className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block font-bold">Size L</label>
                    <input
                      type="number"
                      value={sizeL}
                      onChange={(e) => setSizeL(e.target.value)}
                      className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowConvertModal(false)}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "convertOrder"}
                  className="px-6 py-2.5 rounded-xl bg-purple-600 text-white text-xs font-bold hover:bg-purple-700 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-2 shadow-sm"
                >
                  {loadingAction === "convertOrder" ? (
                    <LoaderIcon className="animate-spin" />
                  ) : (
                    <span>Confirm Conversion &rarr;</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function LoaderIcon({ className }: { className?: string }) {
  return <RefreshCw className={`h-4 w-4 animate-spin ${className}`} />;
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={`w-6 h-6 ${className}`}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
