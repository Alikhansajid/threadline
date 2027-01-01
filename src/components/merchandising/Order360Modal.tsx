"use client";
import {WorkspaceDialog} from "@/components/WorkspaceDialog";

import React, { useState, useEffect } from "react";
import { X, Layers, CalendarCheck, CheckCircle2, Clock, Boxes, Package, Truck, FileText, History, ShieldCheck, TrendingUp, Sparkles, RefreshCw, ExternalLink, AlertOctagon } from "lucide-react";
import { getOrder360View, updateOrderMerchandisingStatus, toggleMilestoneBlocker, updateMilestoneDateWithReason } from "@/app/actions/merchandising";
import toast from "react-hot-toast";

interface Order360ModalProps {
  orderId: string | null;
  onClose: () => void;
  onNavigateToTab?: (tab: "ta" | "sample" | "quote" | "bom" | "packing" | "audit") => void;
}

type SubTab = "overview" | "ta" | "samples" | "bom" | "production" | "packing" | "documents" | "audit";

export function Order360Modal({ orderId, onClose, onNavigateToTab }: Order360ModalProps) {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>("overview");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Awaited<ReturnType<typeof getOrder360View>>["data"] | null>(null);
  const [savingAction, setSavingAction] = useState<string | null>(null);

  // Blocker modal state
  const [selectedMilestone, setSelectedMilestone] = useState<import("@prisma/client").MilestoneExecution | null>(null);
  const [blockerReasonText, setBlockerReasonText] = useState("");
  const [dateReasonText, setDateReasonText] = useState("");
  const [newRevisedDate, setNewRevisedDate] = useState("");
  const [showBlockerModal, setShowBlockerModal] = useState(false);
  const [showDateModal, setShowDateModal] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    getOrder360View(orderId).then(res => {
      if (!active) return;
      if (res.error) toast.error(res.error);
      setData(res.data ?? null);
      setLoading(false);
    }).catch(() => {
      if (active) { setLoading(false); toast.error("Could not load order."); }
    });
    return () => { active = false; };
  }, [orderId]);

  const loadData = async () => {
    if (!orderId) return;
    setLoading(true);
    const res = await getOrder360View(orderId);
    setLoading(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      setData(res.data);
    }
  };

  if (!orderId) return null;

  const handleUpdateStatus = async (newStatus: string) => {
    setSavingAction("status");
    const res = await updateOrderMerchandisingStatus({
      orderId,
      status: newStatus,
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`Order status updated to ${newStatus}`);
      loadData();
    }
  };

  const handleUpdatePriority = async (newPriority: string) => {
    setSavingAction("priority");
    const res = await updateOrderMerchandisingStatus({
      orderId,
      status: data?.orderStatus || "CONFIRMED",
      priority: newPriority,
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`Order priority set to ${newPriority}`);
      loadData();
    }
  };

  const handleToggleBlocker = async () => {
    if (!selectedMilestone) return;
    setSavingAction("blocker");
    const res = await toggleMilestoneBlocker({
      executionId: selectedMilestone.id,
      isBlocked: !selectedMilestone.isBlocked,
      blockerReason: blockerReasonText || "Waiting on Buyer / Materials",
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(selectedMilestone.isBlocked ? "Blocker resolved!" : "Milestone marked as blocked");
      setShowBlockerModal(false);
      setSelectedMilestone(null);
      setBlockerReasonText("");
      loadData();
    }
  };

  const handleUpdateDateRevision = async () => {
    if (!selectedMilestone || !newRevisedDate) return;
    setSavingAction("dateRevision");
    const res = await updateMilestoneDateWithReason({
      executionId: selectedMilestone.id,
      revisedDate: newRevisedDate,
      reason: dateReasonText || "Operational Adjustment",
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Milestone revised date logged with reason!");
      setShowDateModal(false);
      setSelectedMilestone(null);
      setDateReasonText("");
      setNewRevisedDate("");
      loadData();
    }
  };

  const sectionTabs=[
    { id: "overview", label: "Overview", icon: Layers },
    { id: "ta", label: "T&A Critical Path", icon: CalendarCheck, count: data?.taSchedule?.executions?.length },
    { id: "samples", label: "Sample Lifecycle", icon: Sparkles, count: data?.sampleRequests?.length },
    { id: "bom", label: "BOM & Material Indents", icon: Boxes, count: data?.styleBoms?.length },
    { id: "production", label: "Production Floor", icon: TrendingUp },
    { id: "packing", label: "Packing & CBM", icon: Package, count: data?.packingLists?.length },
    { id: "documents", label: "Docs & Tech Packs", icon: FileText, count: data?.documents?.length },
    { id: "audit", label: "Activity", icon: History, count: data?.auditLogs?.length },
  ];
  return (
    <div role="dialog" aria-modal="true" aria-label="Order details" className="tl-detail fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Top Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-zinc-950 tracking-tight">
                  {data?.poNumber || `PO #${orderId.slice(-6).toUpperCase()}`}
                </h2>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-zinc-200 text-zinc-800">
                  {data?.buyerName || "Buyer"}
                </span>
                {data?.priority && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                      data.priority === "CRITICAL"
                        ? "bg-red-100 text-red-700 border border-red-200"
                        : data.priority === "URGENT"
                        ? "bg-amber-100 text-amber-700 border border-amber-200"
                        : data.priority === "HIGH"
                        ? "bg-orange-100 text-orange-700 border border-orange-200"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    }`}
                  >
                    {data.priority}
                  </span>
                )}
                {data?.orderStatus === "ON_HOLD" && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-red-600 text-white flex items-center gap-1">
                    <AlertOctagon className="w-3 h-3" /> ON HOLD
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                Target Ex-Factory: <span className="font-semibold text-zinc-800">{data?.deadline ? new Date(data.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}</span>
                {data?.season && <span className="ml-2">· Season: <span className="font-semibold text-zinc-700">{data.season}</span></span>}
                {data?.merchandiser && (
                  <span className="ml-2">· Merchandiser: <span className="font-semibold text-zinc-700">{data.merchandiser.firstName || data.merchandiser.email}</span></span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/50 rounded-lg transition-colors"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              aria-label="Close" onClick={onClose}
              className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/50 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 10-Stage Navigation Subtabs */}
        <label className="block px-4 py-3 md:hidden">
          <span className="sr-only">Order section</span>
          <select className="w-full rounded-lg border bg-white p-2.5 text-base" value={activeSubTab} onChange={e=>setActiveSubTab(e.target.value as SubTab)}>
            {sectionTabs.map(tab=><option key={tab.id} value={tab.id}>{tab.label}{tab.count!=null?" ("+tab.count+")":""}</option>)}
          </select>
        </label>
        <div className="hidden md:flex flex-wrap items-center gap-1 px-6 py-1 border-b border-zinc-200 bg-white shrink-0">
          {sectionTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id} aria-pressed={isActive}
                onClick={() => setActiveSubTab(tab.id as SubTab)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                  isActive
                    ? "bg-zinc-950 text-white shadow-xs"
                    : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-emerald-400" : "text-zinc-400"}`} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? "bg-zinc-800 text-emerald-400" : "bg-zinc-100 text-zinc-500"}`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Main Content Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-zinc-50/50">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-zinc-400 gap-3">
              <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
              <p className="text-sm font-medium">Loading Order 360 Records...</p>
            </div>
          ) : !data ? (
            <div className="text-center py-16 text-zinc-500">No order data found.</div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW & STYLE MATRIX */}
              {activeSubTab === "overview" && (
                <div className="space-y-6">
                  {/* Readiness & KPI Bento */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-mono uppercase text-zinc-400">Total Order Units</span>
                        <Package className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="text-2xl font-bold text-zinc-950">
                        {data.metrics?.totalOrderedQty?.toLocaleString() || 0}
                      </div>
                      <p className="text-xs text-zinc-500 mt-1">
                        Across {data.lineItems?.length || 0} styles
                      </p>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-mono uppercase text-zinc-400">Production Readiness</span>
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="text-2xl font-bold text-emerald-600">
                        {data.metrics?.productionReadinessPct || 0}%
                      </div>
                      <div className="w-full bg-zinc-100 rounded-full h-1.5 mt-2 overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full transition-all"
                          style={{ width: `${data.metrics?.productionReadinessPct || 0}%` }}
                        />
                      </div>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-mono uppercase text-zinc-400">PP Approval Gate</span>
                        <Sparkles className="w-4 h-4 text-amber-500" />
                      </div>
                      <div className="text-lg font-bold text-zinc-950 flex items-center gap-1.5 mt-1">
                        {data.metrics?.isPpApproved ? (
                          <span className="text-emerald-600 flex items-center gap-1 text-sm font-bold">
                            <CheckCircle2 className="w-4 h-4" /> PP Approved
                          </span>
                        ) : (
                          <span className="text-amber-600 flex items-center gap-1 text-sm font-bold">
                            <Clock className="w-4 h-4" /> Awaiting PP Approval
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-1">Required for bulk cutting</p>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-mono uppercase text-zinc-400">Shipment Readiness</span>
                        <Truck className="w-4 h-4 text-blue-600" />
                      </div>
                      <div className="text-2xl font-bold text-zinc-950">
                        {data.metrics?.shipmentReadinessPct || 0}%
                      </div>
                      <p className="text-xs text-zinc-500 mt-1">
                        Packed: {data.metrics?.totalPackedQty?.toLocaleString() || 0} pcs
                      </p>
                    </div>
                  </div>

                  {/* Order Controls & Priority */}
                  <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-bold text-zinc-600 uppercase tracking-wider">Lifecycle Status:</label>
                      <select
                        value={data.orderStatus || "CONFIRMED"}
                        onChange={(e) => handleUpdateStatus(e.target.value)}
                        disabled={savingAction === "status" || data.orderStatus === "COMPLETED"}
                        className="text-xs font-bold rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-zinc-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      >
                        <option value="CONFIRMED">CONFIRMED (Order Booked)</option>
                        <option value="IN_SAMPLING">IN_SAMPLING (Proto / Fit / PP)</option>
                        <option value="MATERIAL_PLANNING">MATERIAL_PLANNING (BOM & Indents)</option>
                        <option value="IN_PRODUCTION">IN_PRODUCTION (Cut / Sew / Pack)</option>
                        <option value="PACKING">PACKING (Carton Matrix & CBM)</option>
                        <option disabled value="READY_FOR_SHIPMENT">Released via Quality &amp; dispatch</option>
                        <option disabled value="COMPLETED">Fully dispatched</option>
                        <option value="ON_HOLD">ON_HOLD (Operational Hold)</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="text-xs font-bold text-zinc-600 uppercase tracking-wider">Order Priority:</label>
                      <div className="flex items-center gap-1">
                        {["NORMAL", "HIGH", "URGENT", "CRITICAL"].map((p) => (
                          <button
                            key={p}
                            onClick={() => handleUpdatePriority(p)}
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-md transition-all ${
                              data.priority === p
                                ? "bg-zinc-950 text-white shadow-xs"
                                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Style Line Items & Size-Color Matrix */}
                  <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-xs space-y-4">
                    <h3 className="text-sm font-bold text-zinc-950 flex items-center justify-between">
                      <span>Style Line Items & Size Breakdown Matrix</span>
                      <span className="text-xs font-mono text-zinc-400">{data.lineItems?.length || 0} Styles</span>
                    </h3>

                    <div className="space-y-3">
                      {data.lineItems?.map((item) => (
                        <div key={item.id} className="border border-zinc-200 rounded-xl p-4 bg-zinc-50/50">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <div>
                              <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                {item.itemCode}
                              </span>
                              <span className="font-bold text-zinc-900 text-sm ml-2">{item.styleName}</span>
                              {item.color && (
                                <span className="text-xs text-zinc-500 ml-2">Color: <span className="font-semibold text-zinc-700">{item.color}</span></span>
                              )}
                              {item.fabricType && (
                                <span className="text-xs text-zinc-500 ml-2">Fabric: <span className="font-semibold text-zinc-700">{item.fabricType} ({item.fabricGsm || "—"} GSM)</span></span>
                              )}
                            </div>
                            <div className="text-right">
                              <span className="text-xs font-bold text-zinc-950">{item.totalQty?.toLocaleString()} pcs</span>
                              {item.unitPrice && <span className="text-xs text-zinc-400 ml-2">@ ${item.unitPrice.toFixed(2)}</span>}
                            </div>
                          </div>

                          {/* Matrix Table */}
                          {item.sizeBreakdown && typeof item.sizeBreakdown === "object" && (
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs font-mono">
                                <thead>
                                  <tr className="bg-zinc-200/60 text-zinc-700">
                                    <th className="p-1.5 text-left rounded-l">Size</th>
                                    {Object.keys(item.sizeBreakdown).map((sz) => (
                                      <th key={sz} className="p-1.5 text-center">{sz}</th>
                                    ))}
                                    <th className="p-1.5 text-right rounded-r">Total</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr className="border-t border-zinc-200 bg-white">
                                    <td className="p-1.5 font-bold text-zinc-700">Qty (pcs)</td>
                                    {Object.entries(item.sizeBreakdown).map(([sz, qty]) => (
                                      <td key={sz} className="p-1.5 text-center font-bold text-zinc-900">
                                        {Number(qty).toLocaleString()}
                                      </td>
                                    ))}
                                    <td className="p-1.5 text-right font-bold text-emerald-700">
                                      {item.totalQty?.toLocaleString()}
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: T&A CRITICAL PATH */}
              {activeSubTab === "ta" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-950">Time & Action Critical Path</h3>
                      <p className="text-xs text-zinc-500">
                        {data.taSchedule ? `${data.taSchedule.executions?.length || 0} Milestones Tracked` : "No T&A schedule generated yet"}
                      </p>
                    </div>
                    {onNavigateToTab && (
                      <button
                        onClick={() => {
                          onClose();
                          onNavigateToTab("ta");
                        }}
                        className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                      >
                        Open in Full T&A Suite <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {data.taSchedule?.executions ? (
                    <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-xs">
                      <table className="w-full text-xs">
                        <thead className="bg-zinc-100 text-zinc-600 font-mono border-b border-zinc-200">
                          <tr>
                            <th className="p-3 text-left">Milestone</th>
                            <th className="p-3 text-left">Responsible</th>
                            <th className="p-3 text-left">Planned</th>
                            <th className="p-3 text-left">Revised / Actual</th>
                            <th className="p-3 text-center">Variance</th>
                            <th className="p-3 text-center">Status</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 font-sans">
                          {data.taSchedule.executions.map((m) => {
                            const isDelayed = m.status === "DELAYED";
                            const isAtRisk = m.status === "AT_RISK";
                            const isDone = m.status === "COMPLETED";

                            return (
                              <tr key={m.id} className={m.isBlocked ? "bg-red-50/40" : "hover:bg-zinc-50/60"}>
                                <td className="p-3 font-medium text-zinc-950">
                                  <div className="flex items-center gap-2">
                                    {m.isBlocked && (
                                      <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" title="Blocked" />
                                    )}
                                    <span>{m.name}</span>
                                    {m.isCriticalPath && (
                                      <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded">
                                        CRITICAL
                                      </span>
                                    )}
                                  </div>
                                  {m.blockerReason && (
                                    <p className="text-[11px] text-red-600 mt-0.5 italic">⚠ Blocker: {m.blockerReason}</p>
                                  )}
                                </td>
                                <td className="p-3 text-zinc-500 font-mono text-[11px]">
                                  {m.responsibleDepartment || "Merchandising"}
                                </td>
                                <td className="p-3 font-mono text-zinc-600">
                                  {new Date(m.plannedDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                                </td>
                                <td className="p-3 font-mono">
                                  {m.actualDate ? (
                                    <span className="text-emerald-700 font-bold">
                                      {new Date(m.actualDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })} (Actual)
                                    </span>
                                  ) : m.revisedDate ? (
                                    <span className="text-amber-700 font-bold">
                                      {new Date(m.revisedDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })} (Rev)
                                    </span>
                                  ) : (
                                    <span className="text-zinc-400">—</span>
                                  )}
                                </td>
                                <td className="p-3 text-center font-mono">
                                  {m.varianceDays > 0 ? (
                                    <span className="text-red-600 font-bold">+{m.varianceDays}d</span>
                                  ) : m.varianceDays < 0 ? (
                                    <span className="text-emerald-600 font-bold">{m.varianceDays}d</span>
                                  ) : (
                                    <span className="text-zinc-400">0d</span>
                                  )}
                                </td>
                                <td className="p-3 text-center">
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                      isDone
                                        ? "bg-emerald-100 text-emerald-800"
                                        : isDelayed
                                        ? "bg-red-100 text-red-800"
                                        : isAtRisk
                                        ? "bg-amber-100 text-amber-800"
                                        : "bg-blue-50 text-blue-700"
                                    }`}
                                  >
                                    {m.status}
                                  </span>
                                </td>
                                <td className="p-3 text-right space-x-1">
                                  <button
                                    onClick={() => {
                                      setSelectedMilestone(m);
                                      setNewRevisedDate(m.revisedDate ? new Date(m.revisedDate).toISOString().slice(0, 10) : new Date(m.plannedDate).toISOString().slice(0, 10));
                                      setShowDateModal(true);
                                    }}
                                    className="px-2 py-1 text-[11px] font-bold rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
                                  >
                                    Revise
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedMilestone(m);
                                      setBlockerReasonText(m.blockerReason || "");
                                      setShowBlockerModal(true);
                                    }}
                                    className={`px-2 py-1 text-[11px] font-bold rounded ${
                                      m.isBlocked
                                        ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                        : "bg-red-50 text-red-700 hover:bg-red-100"
                                    }`}
                                  >
                                    {m.isBlocked ? "Unblock" : "Block"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
                      <CalendarCheck className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-zinc-800">No T&A Schedule for this Order</p>
                      <p className="text-xs text-zinc-500 mt-1">Generate a T&A schedule to track milestones and critical path.</p>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SAMPLE LIFECYCLE */}
              {activeSubTab === "samples" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-950">Apparel Sample Approval Lifecycle</h3>
                      <p className="text-xs text-zinc-500">Track Proto, Fit, PP, and TOP sample submissions & feedback</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.sampleRequests?.length === 0 ? (
                      <div className="col-span-2 text-center py-12 bg-white rounded-xl border border-zinc-200">
                        <Sparkles className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                        <p className="text-sm font-bold text-zinc-800">No Sample Requests Created</p>
                      </div>
                    ) : (
                      data.sampleRequests?.map((sample) => {
                        const isApproved = sample.status === "APPROVED" || sample.status === "APPROVED_WITH_COMMENTS";
                        const isRejected = sample.status === "REVISION_REQUIRED" || sample.status === "REJECTED_RESUBMIT";

                        return (
                          <div key={sample.id} className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs space-y-3">
                            <div className="flex items-center justify-between">
                              <div>
                                <span className="font-bold text-xs px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  {sample.sampleType}
                                </span>
                                <span className="text-xs font-mono font-bold text-zinc-500 ml-2">Rev V{sample.currentRevision}</span>
                              </div>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                  isApproved
                                    ? "bg-emerald-100 text-emerald-800"
                                    : isRejected
                                    ? "bg-red-100 text-red-800"
                                    : "bg-blue-50 text-blue-700"
                                }`}
                              >
                                {sample.status}
                              </span>
                            </div>

                            <div>
                              <p className="font-bold text-sm text-zinc-900">{sample.styleName}</p>
                              <p className="text-xs text-zinc-500 font-mono">Code: {sample.styleCode}</p>
                            </div>

                            {/* Revisions History */}
                            <div className="space-y-1.5 pt-2 border-t border-zinc-100">
                              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Revision History:</span>
                              {sample.revisions?.map((rev) => (
                                <div key={rev.id} className="text-xs flex items-center justify-between bg-zinc-50 p-2 rounded-lg">
                                  <span>
                                    <span className="font-bold text-zinc-800">V{rev.revisionNumber}</span>: {rev.status}
                                    {rev.courierAwb && <span className="text-zinc-500 ml-2">(AWB: {rev.courierAwb})</span>}
                                  </span>
                                  <span className="text-[10px] text-zinc-400 font-mono">
                                    {new Date(rev.createdAt).toLocaleDateString()}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 4: BOM & INDENTS */}
              {activeSubTab === "bom" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-950">Production BOM & Material Indents</h3>
                      <p className="text-xs text-zinc-500">Calculated requirements, stock check & material readiness</p>
                    </div>
                  </div>

                  {data.styleBoms?.length === 0 ? (
                    <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
                      <Boxes className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-zinc-800">No Production BOM Generated</p>
                    </div>
                  ) : (
                    data.styleBoms?.map((bom) => (
                      <div key={bom.id} className="bg-white border border-zinc-200 rounded-xl p-5 shadow-xs space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold text-sm text-zinc-950">{bom.styleName}</span>
                            <span className="font-mono text-xs text-zinc-500 ml-2">({bom.styleCode})</span>
                          </div>
                          <span className="text-xs font-mono text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200">
                            Total Fabric: {bom.totalCalculatedFabricKg || 0} kg
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-zinc-100 text-zinc-600 font-mono border-b border-zinc-200">
                              <tr>
                                <th className="p-2.5 text-left">Category</th>
                                <th className="p-2.5 text-left">Item Name</th>
                                <th className="p-2.5 text-center">Consumption / pc</th>
                                <th className="p-2.5 text-center">Wastage</th>
                                <th className="p-2.5 text-right">Required Qty</th>
                                <th className="p-2.5 text-center">Readiness Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200">
                              {bom.items?.map((item) => (
                                <tr key={item.id} className="hover:bg-zinc-50">
                                  <td className="p-2.5 font-mono text-zinc-500">{item.category}</td>
                                  <td className="p-2.5 font-bold text-zinc-900">{item.itemName}</td>
                                  <td className="p-2.5 text-center font-mono">{item.consumptionPerPc} {item.unitOfMeasure}</td>
                                  <td className="p-2.5 text-center font-mono">{(item.wastageAllowancePct * 100).toFixed(0)}%</td>
                                  <td className="p-2.5 text-right font-bold text-emerald-700 font-mono">
                                    {item.calculatedRequirementQty?.toLocaleString()} {item.unitOfMeasure}
                                  </td>
                                  <td className="p-2.5 text-center">
                                    <span
                                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                        item.readinessStatus === "RECEIVED"
                                          ? "bg-emerald-100 text-emerald-800"
                                          : item.readinessStatus === "SHORT"
                                          ? "bg-red-100 text-red-800"
                                          : "bg-zinc-100 text-zinc-700"
                                      }`}
                                    >
                                      {item.readinessStatus || "REQUIRED"}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 5: PRODUCTION FLOOR */}
              {activeSubTab === "production" && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-zinc-950">Floor Production Quantities & Stages</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-white border border-zinc-200 rounded-xl p-4 text-center">
                      <span className="text-xs font-mono text-zinc-400 uppercase">Cut Quantity</span>
                      <div className="text-xl font-bold text-zinc-900 mt-1">{data.metrics?.totalCutQty?.toLocaleString() || 0}</div>
                      <span className="text-[11px] text-zinc-500 font-mono">of {data.metrics?.totalOrderedQty?.toLocaleString()}</span>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-xl p-4 text-center">
                      <span className="text-xs font-mono text-zinc-400 uppercase">Sewn Quantity</span>
                      <div className="text-xl font-bold text-zinc-900 mt-1">{data.metrics?.totalSewnQty?.toLocaleString() || 0}</div>
                      <span className="text-[11px] text-zinc-500 font-mono">of {data.metrics?.totalOrderedQty?.toLocaleString()}</span>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-xl p-4 text-center">
                      <span className="text-xs font-mono text-zinc-400 uppercase">Finished Quantity</span>
                      <div className="text-xl font-bold text-zinc-900 mt-1">{data.metrics?.totalFinishedQty?.toLocaleString() || 0}</div>
                      <span className="text-[11px] text-zinc-500 font-mono">of {data.metrics?.totalOrderedQty?.toLocaleString()}</span>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-xl p-4 text-center">
                      <span className="text-xs font-mono text-zinc-400 uppercase">Packed Quantity</span>
                      <div className="text-xl font-bold text-emerald-700 mt-1">{data.metrics?.totalPackedQty?.toLocaleString() || 0}</div>
                      <span className="text-[11px] text-zinc-500 font-mono">of {data.metrics?.totalOrderedQty?.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: PACKING & CBM */}
              {activeSubTab === "packing" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-950">Export Packing Lists & CBM Calculations</h3>
                      <p className="text-xs text-zinc-500">Carton dimensions, weights & volume utilization</p>
                    </div>
                  </div>

                  {data.packingLists?.length === 0 ? (
                    <div className="text-center py-12 bg-white rounded-xl border border-zinc-200">
                      <Package className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-zinc-800">No Packing List Created Yet</p>
                    </div>
                  ) : (
                    data.packingLists?.map((pack) => (
                      <div key={pack.id} className="bg-white border border-zinc-200 rounded-xl p-5 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold text-sm text-zinc-950">{pack.packingListNumber}</span>
                            <span className="text-xs text-zinc-500 ml-2">({pack.packingType})</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs font-mono">
                            <span className="text-zinc-600">Total Cartons: <strong className="text-zinc-900">{pack.totalCartons}</strong></span>
                            <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              Total CBM: {pack.totalCbm?.toFixed(3)} m³
                            </span>
                          </div>
                        </div>

                        {pack.cartons?.length > 0 && (
                          <div className="overflow-x-auto pt-2">
                            <table className="w-full text-xs font-mono">
                              <thead className="bg-zinc-100 text-zinc-600 border-b border-zinc-200">
                                <tr>
                                  <th className="p-2 text-left">Carton # Range</th>
                                  <th className="p-2 text-left">Style</th>
                                  <th className="p-2 text-center">Count</th>
                                  <th className="p-2 text-center">Dims (L×W×H cm)</th>
                                  <th className="p-2 text-right">CBM</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-200">
                                {pack.cartons.map((c) => (
                                  <tr key={c.id}>
                                    <td className="p-2 font-bold text-zinc-900">#{c.cartonNumberStart} – #{c.cartonNumberEnd}</td>
                                    <td className="p-2">{c.styleCode}</td>
                                    <td className="p-2 text-center">{c.totalCartonCount} boxes</td>
                                    <td className="p-2 text-center">{c.lengthCm} × {c.widthCm} × {c.heightCm}</td>
                                    <td className="p-2 text-right font-bold text-emerald-700">{c.calculatedCbm?.toFixed(3)} m³</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 7: DOCUMENTS */}
              {activeSubTab === "documents" && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-zinc-950">Tech Packs, PO & Lab Documents</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data.documents?.length === 0 ? (
                      <div className="col-span-2 text-center py-12 bg-white rounded-xl border border-zinc-200 text-zinc-500">
                        No order documents uploaded.
                      </div>
                    ) : (
                      data.documents?.map((doc) => (
                        <div key={doc.id} className="bg-white border border-zinc-200 rounded-xl p-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-emerald-600" />
                            <span className="text-xs font-bold text-zinc-900 truncate max-w-[200px]">{doc.fileName}</span>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-400">
                            {new Date(doc.uploadedAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 8: AUDIT & TIMELINE */}
              {activeSubTab === "audit" && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-zinc-950">Order History & Change Log</h3>
                  <div className="space-y-2">
                    {data.auditLogs?.length === 0 ? (
                      <div className="text-center py-12 bg-white rounded-xl border border-zinc-200 text-zinc-500">
                        No audit events recorded yet.
                      </div>
                    ) : (
                      data.auditLogs?.map((log) => (
                        <div key={log.id} className="bg-white border border-zinc-200 rounded-xl p-3 flex items-start gap-3 text-xs">
                          <History className="w-4 h-4 text-zinc-400 mt-0.5" />
                          <div className="flex-1">
                            <p className="font-bold text-zinc-900">{log.action}</p>
                            <p className="text-zinc-500 font-mono text-[11px]">{log.userEmail || "System"} · {new Date(log.createdAt).toLocaleString()}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono">
            <span>{data?.poNumber || "Order details"}</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-zinc-950 text-white hover:bg-zinc-800 transition-colors shadow-xs"
          >
            Done
          </button>
        </div>
      </div>

      {/* Date Revision Modal */}
      {showDateModal && (
        <WorkspaceDialog title="Milestone date" onClose={() => setShowDateModal(false)}>
          <div className="bg-white rounded-2xl p-5 max-w-md w-full border border-zinc-200 shadow-2xl space-y-4 animate-in fade-in">
            <h3 className="text-sm font-bold text-zinc-950">Log Milestone Date Revision</h3>
            <p className="text-xs text-zinc-500">
              Milestone: <strong className="text-zinc-900">{selectedMilestone?.name}</strong>
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-700">New Revised Date</label>
                <input
                  type="date"
                  value={newRevisedDate}
                  onChange={(e) => setNewRevisedDate(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-zinc-50 focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-zinc-700">Change Reason</label>
                <select
                  value={dateReasonText}
                  onChange={(e) => setDateReasonText(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-zinc-50 focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Select reason...</option>
                  <option value="Buyer Approval Delay">Buyer Approval Delay</option>
                  <option value="Material In-House Delay">Material In-House Delay</option>
                  <option value="Sample Revision Required">Sample Revision Required</option>
                  <option value="Factory Floor Capacity">Factory Floor Capacity</option>
                  <option value="Quality Inspection Retest">Quality Inspection Retest</option>
                  <option value="Shipping Booking Adjustment">Shipping Booking Adjustment</option>
                  <option value="Other">Other Operational Reason</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                onClick={() => setShowDateModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateDateRevision}
                disabled={savingAction === "dateRevision" || !newRevisedDate}
                className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
              >
                {savingAction === "dateRevision" ? "Saving..." : "Confirm Revision"}
              </button>
            </div>
          </div>
        </WorkspaceDialog>
      )}

      {/* Blocker Modal */}
      {showBlockerModal && (
        <WorkspaceDialog title="Blocker" onClose={() => setShowBlockerModal(false)}>
          <div className="bg-white rounded-2xl p-5 max-w-md w-full border border-zinc-200 shadow-2xl space-y-4 animate-in fade-in">
            <h3 className="text-sm font-bold text-zinc-950">
              {selectedMilestone?.isBlocked ? "Resolve Blocker" : "Mark Milestone Blocked"}
            </h3>
            <p className="text-xs text-zinc-500">
              Milestone: <strong className="text-zinc-900">{selectedMilestone?.name}</strong>
            </p>
            {!selectedMilestone?.isBlocked && (
              <div>
                <label className="text-xs font-bold text-zinc-700">Blocker Reason</label>
                <select
                  value={blockerReasonText}
                  onChange={(e) => setBlockerReasonText(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-zinc-50 focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="Buyer approval pending">Buyer approval pending</option>
                  <option value="Fabric unavailable in warehouse">Fabric unavailable in warehouse</option>
                  <option value="Trims & Accessories shortage">Trims & Accessories shortage</option>
                  <option value="Lab dip / shade submission pending">Lab dip / shade submission pending</option>
                  <option value="Tech pack / artwork clarification">Tech pack / artwork clarification</option>
                  <option value="Production line capacity issue">Production line capacity issue</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                onClick={() => setShowBlockerModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleToggleBlocker}
                disabled={savingAction === "blocker"}
                className={`px-4 py-1.5 text-xs font-bold text-white rounded-lg ${
                  selectedMilestone?.isBlocked ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"
                }`}
              >
                {savingAction === "blocker" ? "Updating..." : selectedMilestone?.isBlocked ? "Confirm Unblock" : "Confirm Blocker"}
              </button>
            </div>
          </div>
        </WorkspaceDialog>
      )}
    </div>
  );
}
