"use client";
import {WorkspaceDialog} from "@/components/WorkspaceDialog";

import React, { useState, useEffect } from "react";
import { X, Layers, Sparkles, CalendarCheck, CheckCircle2, Clock, Truck, History, ShieldCheck, RefreshCw, GitCompare, Plus, Send, MessageSquare, Lock, AlertOctagon, CheckSquare, Square, Paperclip, TrendingUp, ExternalLink } from "lucide-react";
import { getSampleDetail, startSampleDevelopment, performInternalReview, dispatchSampleWithTracking, logSampleDelivery, reviewSampleByBuyer, createSampleRevision, updateSampleMeasurements, addSampleTaskRequest, toggleSampleTaskStatus, addSampleComment, releaseSampleToProduction, toggleSampleHold } from "@/app/actions/sample";
import toast from "react-hot-toast";
import { SampleRevisionCompareModal } from "./SampleRevisionCompareModal";

interface SampleDetailModalProps {
  sampleId: string;
  onClose: () => void;
  onRefreshParent?: () => void;
}

type TabKey = "overview" | "timeline" | "revisions" | "measurements" | "internal_review" | "tasks" | "dispatch" | "comments";

export function SampleDetailModal({ sampleId, onClose, onRefreshParent }: SampleDetailModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<NonNullable<Awaited<ReturnType<typeof getSampleDetail>>["data"]> | null>(null);
  const [savingAction, setSavingAction] = useState<string | null>(null);

  // Modals state
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [showBuyerReviewModal, setShowBuyerReviewModal] = useState(false);
  const [showInternalReviewModal, setShowInternalReviewModal] = useState(false);
  const [showNewRevisionModal, setShowNewRevisionModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showHoldModal, setShowHoldModal] = useState(false);

  // Form states
  const [dispatchCarrier, setDispatchCarrier] = useState("DHL Express");
  const [dispatchAwb, setDispatchAwb] = useState("");
  const [dispatchDate] = useState(new Date().toISOString().slice(0, 10));
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");

  const [reviewDecision, setReviewDecision] = useState<"APPROVE" | "APPROVE_WITH_COMMENTS" | "REVISION_REQUIRED" | "REJECT">("APPROVE");
  const [reviewComments, setReviewComments] = useState("");
  const [reviewDefectTags, setReviewDefectTags] = useState<string[]>([]);

  const [newRevReasonCategory, setNewRevReasonCategory] = useState("MEASUREMENT_ISSUE");
  const [newRevReasonText, setNewRevReasonText] = useState("");

  const [taskDescription, setTaskDescription] = useState("");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");

  const [newCommentText, setNewCommentText] = useState("");
  const [commentIsInternal, setCommentIsInternal] = useState(false);

  const [holdReasonText, setHoldReasonText] = useState("");

  // Internal review checklist form
  const [internalChecklist, setInternalChecklist] = useState({
    fitVerified: true,
    measurementsVerified: true,
    fabricVerified: true,
    colorVerified: true,
    constructionVerified: true,
    trimsVerified: true,
    packagingVerified: true,
    notes: "",
  });

  // POM inline editing
  const [pomList, setPomList] = useState<import("@/lib/workflow-data").MeasurementPoint[]>([]);
  const [newPomPoint, setNewPomPoint] = useState("");
  const [newPomReq, setNewPomReq] = useState("");
  const [newPomTol, setNewPomTol] = useState("0.5");
  const [newPomActual, setNewPomActual] = useState("");

  const loadData = async () => {
    setLoading(true);
    const res = await getSampleDetail(sampleId);
    setLoading(false);
    if (res.error || !res.data) {
      toast.error(res.error || "Failed to load sample details");
    } else {
      setData(res.data);
      setPomList((res.data.measurementSpecs) || []);
    }
  };

  useEffect(() => {
    let active = true;
    getSampleDetail(sampleId).then(res => {
      if (!active) return;
      if (!res.data) { toast.error(res.error || "Failed to load sample details"); return; }
      setData(res.data);
      setPomList(Array.isArray(res.data.measurementSpecs) ? res.data.measurementSpecs : []);
    }).catch(() => { if (active) toast.error("Could not load sample details."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [sampleId]);

  if (!sampleId) return null;

  // Handlers
  const handleStartDevelopment = async () => {
    setSavingAction("startDev");
    const res = await startSampleDevelopment(sampleId);
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Sample development in progress!");
      loadData();
      if (onRefreshParent) onRefreshParent();
    }
  };

  const handleDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchAwb) {
      toast.error("AWB tracking number is required.");
      return;
    }
    setSavingAction("dispatch");
    const res = await dispatchSampleWithTracking(sampleId, {
      courierCarrier: dispatchCarrier,
      courierAwb: dispatchAwb,
      dispatchDate,
      expectedDeliveryDate,
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Sample dispatched via courier!");
      setShowDispatchModal(false);
      loadData();
      if (onRefreshParent) onRefreshParent();
    }
  };

  const handleMarkDelivered = async () => {
    setSavingAction("delivered");
    const res = await logSampleDelivery(sampleId);
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Delivery recorded! Sample is now under buyer review.");
      loadData();
      if (onRefreshParent) onRefreshParent();
    }
  };

  const handleBuyerReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAction("buyerReview");
    const res = await reviewSampleByBuyer(sampleId, {
      decision: reviewDecision,
      comments: reviewComments || (reviewDecision.startsWith("APPROVE") ? "Approved" : "Revision required"),
      rejectionTags: reviewDefectTags,
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(
        reviewDecision.startsWith("APPROVE")
          ? "Sample officially approved!"
          : `Revision required. Spawned Revision V${res.nextRevisionNumber}!`
      );
      setShowBuyerReviewModal(false);
      loadData();
      if (onRefreshParent) onRefreshParent();
    }
  };

  const handleInternalReviewSubmit = async (decision: "PASS" | "FAIL") => {
    setSavingAction("internalReview");
    const res = await performInternalReview(sampleId, {
      checklist: internalChecklist,
      decision,
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(decision === "PASS" ? "Internal Review Passed! Ready for dispatch." : "Internal Review Flagged Defect for Revision.");
      setShowInternalReviewModal(false);
      loadData();
      if (onRefreshParent) onRefreshParent();
    }
  };

  const handleNewRevisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRevReasonText) {
      toast.error("Revision reason explanation is required.");
      return;
    }
    setSavingAction("newRev");
    const res = await createSampleRevision(sampleId, {
      revisionReasonCategory: newRevReasonCategory,
      revisionReasonText: newRevReasonText,
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`New Revision V${res.revisionNumber} initialized!`);
      setShowNewRevisionModal(false);
      setNewRevReasonText("");
      loadData();
      if (onRefreshParent) onRefreshParent();
    }
  };

  const handleReleaseProduction = async () => {
    setSavingAction("releaseProd");
    const res = await releaseSampleToProduction(sampleId);
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success("PP Sample Authorized! Production released.");
      loadData();
      if (onRefreshParent) onRefreshParent();
    }
  };

  const handleToggleHold = async () => {
    setSavingAction("hold");
    const res = await toggleSampleHold(sampleId, {
      isHold: !data?.isHold,
      holdReason: holdReasonText || "Operational Adjustment",
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(data?.isHold ? "Sample resumed!" : "Sample put on hold.");
      setShowHoldModal(false);
      setHoldReasonText("");
      loadData();
      if (onRefreshParent) onRefreshParent();
    }
  };

  const handleAddPomRow = async () => {
    if (!newPomPoint || !newPomReq || !newPomActual) {
      toast.error("Please fill Point of Measure, Required, and Actual value.");
      return;
    }
    const reqVal = parseFloat(newPomReq);
    const tolVal = parseFloat(newPomTol) || 0.5;
    const actVal = parseFloat(newPomActual);
    const diff = Math.abs(actVal - reqVal);
    const passFail: "PASS" | "FAIL" = diff <= tolVal ? "PASS" : "FAIL";

    const updated = [
      ...pomList,
      {
        pointOfMeasure: newPomPoint.trim(),
        requiredValue: reqVal,
        tolerancePlus: tolVal,
        toleranceMinus: tolVal,
        actualValue: actVal,
        uom: "cm",
        passFail,
      },
    ];

    setPomList(updated);
    setSavingAction("pomSave");
    const res = await updateSampleMeasurements(sampleId, { measurementSpecs: updated });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Measurement point saved!");
      setNewPomPoint("");
      setNewPomReq("");
      setNewPomActual("");
      loadData();
    }
  };

  const handleAddTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskDescription.trim()) return;
    setSavingAction("addTask");
    const res = await addSampleTaskRequest(sampleId, {
      description: taskDescription,
      assigneeName: taskAssignee,
      dueDate: taskDueDate,
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Sample task request added!");
      setShowTaskModal(false);
      setTaskDescription("");
      loadData();
    }
  };

  const handleToggleTask = async (taskId: string, currentStatus: string) => {
    const isCompleted = currentStatus === "PENDING";
    const res = await toggleSampleTaskStatus(sampleId, taskId, isCompleted);
    if (res.error) toast.error(res.error);
    else {
      loadData();
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    setSavingAction("comment");
    const res = await addSampleComment(sampleId, {
      text: newCommentText,
      isInternal: commentIsInternal,
    });
    setSavingAction(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Comment added!");
      setNewCommentText("");
      loadData();
    }
  };

  const isApproved = data?.status === "APPROVED" || data?.status === "APPROVED_WITH_COMMENTS" || data?.status === "PRODUCTION_RELEASED";
  const isRejected = data?.status === "REVISION_REQUIRED" || data?.status === "REJECTED" || data?.status === "REJECTED_RESUBMIT";

  const sectionTabs=[
    { id: "overview", label: "Overview & Specs", icon: Layers },
    { id: "timeline", label: "Lifecycle Timeline", icon: CalendarCheck },
    { id: "revisions", label: "Revision Tree", icon: History, count: data?.revisions?.length },
    { id: "measurements", label: "POM Specs Matrix", icon: TrendingUp, count: pomList.length },
    { id: "internal_review", label: "Internal QA Checklist", icon: ShieldCheck },
    { id: "tasks", label: "Task Requests", icon: CheckSquare, count: (data?.requestsTasks)?.length },
    { id: "dispatch", label: "Courier & Tracking", icon: Truck },
    { id: "comments", label: "Discussion Thread", icon: MessageSquare, count: (data?.commentsThread)?.length },
  ];
  return (
    <div role="dialog" aria-modal="true" aria-label="Sample details" className="tl-detail fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">

        {/* Top Header */}
        <div className="px-6 py-4 border-b border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-zinc-500 bg-zinc-200/80 px-2 py-0.5 rounded">
                  {data?.sampleNumber || `SMP-${sampleId.slice(-6).toUpperCase()}`}
                </span>
                <h2 className="text-base font-bold text-zinc-950">{data?.styleName || "Sample Detail"}</h2>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {data?.sampleType}
                </span>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                  Rev V{data?.currentRevision || 1}
                </span>
                {data?.priority && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      data.priority === "CRITICAL"
                        ? "bg-red-100 text-red-700 border border-red-200"
                        : data.priority === "URGENT"
                        ? "bg-amber-100 text-amber-700 border border-amber-200"
                        : "bg-zinc-100 text-zinc-700"
                    }`}
                  >
                    {data.priority}
                  </span>
                )}
                {data?.isHold && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-red-600 text-white flex items-center gap-1">
                    <AlertOctagon className="w-3 h-3" /> ON HOLD
                  </span>
                )}
                {data?.isProductionGate && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    Production Gate
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                Style Code: <strong className="text-zinc-800 font-mono">{data?.styleCode}</strong>
                {data?.order && <span className="ml-2">· PO: <strong className="text-zinc-800 font-mono">{data.order.poNumber || "Linked PO"}</strong></span>}
                {data?.buyerName && <span className="ml-2">· Buyer: <strong className="text-zinc-800">{data.buyerName}</strong></span>}
                {data?.season && <span className="ml-2">· Season: <strong className="text-zinc-800">{data.season}</strong></span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/50 rounded-lg transition-colors"
              title="Refresh"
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

        {/* Action Controls Ribbon */}
        <div className="px-6 py-2.5 bg-zinc-900 text-white flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-zinc-400 font-mono text-[11px] uppercase">State:</span>
            <span className="font-bold px-2.5 py-0.5 rounded-full bg-zinc-800 text-emerald-400 border border-zinc-700 uppercase">
              {data?.status || "REQUESTED"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {data?.status === "REQUESTED" && (
              <button
                onClick={handleStartDevelopment}
                disabled={savingAction === "startDev"}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold transition-all flex items-center gap-1"
              >
                Start Development
              </button>
            )}

            {(data?.status === "IN_DEVELOPMENT" || data?.status === "REVISION_INTERNAL") && (
              <button
                onClick={() => setShowInternalReviewModal(true)}
                className="px-3 py-1 bg-purple-600 hover:bg-purple-500 rounded-lg font-bold transition-all flex items-center gap-1"
              >
                Perform Internal Review
              </button>
            )}

            {data?.status === "READY_FOR_DISPATCH" && (
              <button
                onClick={() => setShowDispatchModal(true)}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded-lg font-bold transition-all flex items-center gap-1"
              >
                <Truck className="w-3.5 h-3.5" />
                Dispatch via Courier
              </button>
            )}

            {(data?.status === "DISPATCHED" || data?.status === "IN_TRANSIT") && (
              <button
                onClick={handleMarkDelivered}
                disabled={savingAction === "delivered"}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold transition-all flex items-center gap-1"
              >
                Mark Delivered
              </button>
            )}

            {(data?.status === "BUYER_REVIEW" || data?.status === "UNDER_BUYER_REVIEW" || data?.status === "DISPATCHED") && (
              <button
                onClick={() => setShowBuyerReviewModal(true)}
                className="px-3 py-1 bg-amber-600 hover:bg-amber-500 rounded-lg font-bold transition-all flex items-center gap-1"
              >
                Buyer Review / Decision
              </button>
            )}

            {(data?.revisions?.length ?? 0) > 1 && (
              <button
                onClick={() => setShowCompareModal(true)}
                className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-bold transition-all flex items-center gap-1 border border-zinc-700"
              >
                <GitCompare className="w-3.5 h-3.5 text-purple-400" />
                Compare Revisions
              </button>
            )}

            <button
              onClick={() => setShowNewRevisionModal(true)}
              className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-bold transition-all flex items-center gap-1 border border-zinc-700"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              New Revision
            </button>

            {data?.canRelease && !data?.isHold && data?.isProductionGate && (data?.status === "APPROVED" || data?.status === "APPROVED_WITH_COMMENTS") && !data?.isProductionReleased && (
              <button
                onClick={handleReleaseProduction}
                disabled={savingAction === "releaseProd"}
                className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold rounded-lg transition-all flex items-center gap-1 animate-pulse"
              >
                <ShieldCheck className="w-4 h-4" />
                Authorize Production Release
              </button>
            )}

            {(!data?.isProductionGate || data?.canRelease) && <button
              onClick={() => setShowHoldModal(true)}
              className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-bold text-zinc-400 hover:text-zinc-200 transition-all border border-zinc-700"
            >
              {data?.isHold ? "Resume" : "Hold"}
            </button>}
          </div>
        </div>

        {/* 8 Sub-Tabs Navigation */}
        <label className="block px-4 py-3 md:hidden">
          <span className="sr-only">Sample section</span>
          <select className="w-full rounded-lg border bg-white p-2.5 text-base" value={activeTab} onChange={e=>setActiveTab(e.target.value as TabKey)}>
            {sectionTabs.map(tab=><option key={tab.id} value={tab.id}>{tab.label}{tab.count!=null?" ("+tab.count+")":""}</option>)}
          </select>
        </label>
        <div className="hidden md:flex flex-wrap items-center gap-1 px-6 py-1 border-b border-zinc-200 bg-white shrink-0">
          {sectionTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id} aria-pressed={isActive}
                onClick={() => setActiveTab(tab.id as TabKey)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                  isActive ? "bg-zinc-950 text-white shadow-xs" : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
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

        {/* Modal Main Content Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-zinc-50/50">
          {loading ? (
            <div className="py-20 text-center text-xs text-zinc-400 flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-emerald-600" />
              <span>Loading Sample 360 data...</span>
            </div>
          ) : !data ? (
            <div className="text-center py-16 text-zinc-500">Sample not found.</div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW & SPECS */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  {/* Master Specs Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs">
                      <span className="text-xs font-mono uppercase text-zinc-400">Current Revision</span>
                      <div className="text-xl font-bold text-zinc-950 mt-1">Revision V{data.currentRevision}</div>
                      <span className="text-[11px] text-zinc-500 font-mono">{data.revisions?.length || 0} total iterations</span>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs">
                      <span className="text-xs font-mono uppercase text-zinc-400">Target Due Date</span>
                      <div className="text-base font-bold text-zinc-950 mt-1">
                        {data.targetDate ? new Date(data.targetDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                      </div>
                      <span className="text-[11px] text-zinc-500 font-mono">
                        Approval Deadline: {data.approvalDeadline ? new Date(data.approvalDeadline).toLocaleDateString() : "—"}
                      </span>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs">
                      <span className="text-xs font-mono uppercase text-zinc-400">Responsible Dept</span>
                      <div className="text-base font-bold text-zinc-950 mt-1">{data.responsibleDepartment || "Sampling"}</div>
                      <span className="text-[11px] text-zinc-500 font-mono">Assigned to sampling floor</span>
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs">
                      <span className="text-xs font-mono uppercase text-zinc-400">Production Gate</span>
                      <div className="text-base font-bold mt-1 flex items-center gap-1">
                        {data.isProductionReleased ? (
                          <span className="text-emerald-700 flex items-center gap-1 text-xs">
                            <CheckCircle2 className="w-4 h-4" /> Released to Bulk
                          </span>
                        ) : isApproved ? (
                          <span className="text-blue-700 text-xs font-bold">Approved (Release Ready)</span>
                        ) : (
                          <span className="text-amber-700 text-xs font-bold">Awaiting Approval</span>
                        )}
                      </div>
                      <span className="text-[11px] text-zinc-500 font-mono">Bulk cutting prereq</span>
                    </div>
                  </div>

                  {/* Garment Details & Tech Pack */}
                  <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-xs space-y-3">
                    <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Style Specification & Notes</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                      <div>
                        <span className="text-zinc-400 block">Style Code</span>
                        <strong className="text-zinc-900">{data.styleCode}</strong>
                      </div>
                      <div>
                        <span className="text-zinc-400 block">Colorway</span>
                        <strong className="text-zinc-900">{data.colorway || "Navy Blue"}</strong>
                      </div>
                      <div>
                        <span className="text-zinc-400 block">Size</span>
                        <strong className="text-zinc-900">{data.size || "M (Medium)"}</strong>
                      </div>
                      <div>
                        <span className="text-zinc-400 block">Season</span>
                        <strong className="text-zinc-900">{data.season || "SS27"}</strong>
                      </div>
                    </div>

                    {data.notes && (
                      <div className="p-3 bg-zinc-50 rounded-xl text-xs text-zinc-700 mt-2">
                        <span className="font-bold text-zinc-900 block mb-1">Merchandiser Specifications / Instructions:</span>
                        {data.notes}
                      </div>
                    )}

                    {data.revisions?.[0]?.techPackUrl && (
                      <div className="pt-2">
                        <a
                          href={data.revisions[0].techPackUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800 transition-colors"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>View Linked Tech Pack / Spec Sheet</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: LIFECYCLE TIMELINE */}
              {activeTab === "timeline" && (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 shadow-xs space-y-6">
                  <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                    Traceable Sample Lifecycle Pipeline
                  </h3>

                  <div className="relative border-l-2 border-zinc-200 ml-4 space-y-6 pl-6 py-2">
                    {[
                      { step: "Sample Request Created", status: "DONE", desc: `Created ${new Date(data.createdAt).toLocaleDateString()}` },
                      {
                        step: "Sample Development in Progress",
                        status: data.status !== "REQUESTED" ? "DONE" : "CURRENT",
                        desc: "Pattern making, cutting, and stitching sample",
                      },
                      {
                        step: "Internal Factory QA Review",
                        status: data.status === "READY_FOR_DISPATCH" || data.status === "DISPATCHED" || isApproved ? "DONE" : data.status === "INTERNAL_REVIEW" ? "CURRENT" : "PENDING",
                        desc: data.internalReviewChecklist?.decision ? `Decision: ${data.internalReviewChecklist.decision}` : "Checklist verification",
                      },
                      {
                        step: "Ready for Dispatch & Packaging",
                        status: data.status === "DISPATCHED" || isApproved ? "DONE" : data.status === "READY_FOR_DISPATCH" ? "CURRENT" : "PENDING",
                        desc: "Tagged, packed, and awaiting courier pickup",
                      },
                      {
                        step: "Courier Dispatch & In-Transit",
                        status: data.revisions?.[0]?.dispatchedAt ? "DONE" : "PENDING",
                        desc: data.revisions?.[0]?.courierAwb ? `${data.revisions[0].courierCarrier} (${data.revisions[0].courierAwb})` : "AWB tracking",
                      },
                      {
                        step: "Delivered & Buyer Review",
                        status: isApproved || isRejected ? "DONE" : data.status === "BUYER_REVIEW" ? "CURRENT" : "PENDING",
                        desc: data.revisions?.[0]?.deliveredAt ? `Delivered ${new Date(data.revisions[0].deliveredAt).toLocaleDateString()}` : "Awaiting receipt",
                      },
                      {
                        step: isApproved ? "Sample Approved & Signed Off" : isRejected ? "Revision Required / Resubmit" : "Final Approval Gate",
                        status: isApproved ? "DONE" : isRejected ? "REVISE" : "PENDING",
                        desc: data.buyerFeedback || "Final buyer decision",
                      },
                    ].map((item, idx) => (
                      <div key={idx} className="relative group">
                        <div
                          className={`absolute -left-[31px] top-0 w-4 h-4 rounded-full border-2 bg-white ${
                            item.status === "DONE"
                              ? "border-emerald-600 bg-emerald-600"
                              : item.status === "CURRENT"
                              ? "border-blue-600 bg-blue-600 animate-ping"
                              : item.status === "REVISE"
                              ? "border-red-600 bg-red-600"
                              : "border-zinc-300"
                          }`}
                        />
                        <div>
                          <h4 className="text-xs font-bold text-zinc-900">{item.step}</h4>
                          <p className="text-[11px] text-zinc-500 mt-0.5">{item.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: REVISION HISTORY TREE */}
              {activeTab === "revisions" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                      Iterative Revision Snapshot History
                    </h3>
                    {data.revisions?.length > 1 && (
                      <button
                        onClick={() => setShowCompareModal(true)}
                        className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1"
                      >
                        <GitCompare className="w-3.5 h-3.5" /> Compare Revisions
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {data.revisions?.map((rev ) => {
                      const isRevApproved = rev.status === "APPROVED" || rev.status === "APPROVED_WITH_COMMENTS";
                      const isRevRejected = rev.status === "REVISION_REQUIRED" || rev.status === "REJECTED";

                      return (
                        <div
                          key={rev.id}
                          className={`border rounded-xl p-4 bg-white shadow-xs space-y-3 transition-all ${
                            rev.revisionNumber === data.currentRevision ? "border-emerald-400 ring-1 ring-emerald-400" : "border-zinc-200"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-sm text-zinc-950">Revision V{rev.revisionNumber}</span>
                              {rev.revisionNumber === data.currentRevision && (
                                <span className="text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                                  CURRENT
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${
                                isRevApproved
                                  ? "bg-emerald-100 text-emerald-800"
                                  : isRevRejected
                                  ? "bg-red-100 text-red-800"
                                  : "bg-blue-50 text-blue-700"
                              }`}
                            >
                              {rev.status}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono text-zinc-600 pt-1">
                            <div>
                              <span className="text-zinc-400 block text-[10px]">Created</span>
                              <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                            </div>
                            {rev.courierAwb && (
                              <div>
                                <span className="text-zinc-400 block text-[10px]">Courier</span>
                                <span>{rev.courierCarrier} ({rev.courierAwb})</span>
                              </div>
                            )}
                            {rev.dispatchedAt && (
                              <div>
                                <span className="text-zinc-400 block text-[10px]">Dispatched</span>
                                <span>{new Date(rev.dispatchedAt).toLocaleDateString()}</span>
                              </div>
                            )}
                            {rev.deliveredAt && (
                              <div>
                                <span className="text-zinc-400 block text-[10px]">Delivered</span>
                                <span>{new Date(rev.deliveredAt).toLocaleDateString()}</span>
                              </div>
                            )}
                          </div>

                          {rev.revisionReasonCategory && (
                            <div className="text-xs bg-red-50/60 border border-red-200 rounded-lg p-2.5 text-red-900">
                              <strong className="block text-[11px] uppercase tracking-wider">Reason for Revision:</strong>
                              <span>{rev.revisionReasonCategory}</span>
                              {rev.revisionReasonText && <p className="mt-1 italic">{rev.revisionReasonText}</p>}
                            </div>
                          )}

                          {rev.feedbackComments && (
                            <div className="text-xs bg-zinc-50 border border-zinc-200 rounded-lg p-2.5 text-zinc-800">
                              <strong className="block text-[11px] uppercase tracking-wider text-zinc-500">Buyer Feedback:</strong>
                              <p className="mt-0.5">{rev.feedbackComments}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 4: POM SPECS MATRIX */}
              {activeTab === "measurements" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                        Point of Measure (POM) Matrix &amp; Tolerances
                      </h3>
                      <p className="text-xs text-zinc-500">
                        Version: <strong className="font-mono text-zinc-800">{data.measurementVersion || "V1"}</strong>
                      </p>
                    </div>
                  </div>

                  {/* POM Matrix Table */}
                  <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-xs">
                    <table className="w-full text-xs font-mono">
                      <thead className="bg-zinc-100 text-zinc-600 border-b border-zinc-200">
                        <tr>
                          <th className="p-2.5 text-left font-sans">Point of Measure</th>
                          <th className="p-2.5 text-center">Required (cm)</th>
                          <th className="p-2.5 text-center">Tolerance (&plusmn; cm)</th>
                          <th className="p-2.5 text-center">Actual Sample (cm)</th>
                          <th className="p-2.5 text-center">Variance (cm)</th>
                          <th className="p-2.5 text-right font-sans">Pass / Fail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 font-sans">
                        {pomList.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center py-8 text-zinc-400">
                              No measurement points added yet. Add points below.
                            </td>
                          </tr>
                        ) : (
                          pomList.map((p, idx: number) => {
                            const diff = Number((p.actualValue - p.requiredValue).toFixed(2));
                            const isPass = p.passFail === "PASS";

                            return (
                              <tr key={idx} className="hover:bg-zinc-50">
                                <td className="p-2.5 font-bold text-zinc-900">{p.pointOfMeasure}</td>
                                <td className="p-2.5 text-center font-mono">{p.requiredValue}</td>
                                <td className="p-2.5 text-center font-mono">&plusmn;{p.tolerancePlus}</td>
                                <td className="p-2.5 text-center font-mono font-bold text-zinc-900">{p.actualValue}</td>
                                <td className="p-2.5 text-center font-mono font-bold">
                                  {diff > 0 ? `+${diff}` : diff} cm
                                </td>
                                <td className="p-2.5 text-right">
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                      isPass ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                                    }`}
                                  >
                                    {p.passFail}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Add POM Inline Form */}
                  <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs space-y-3">
                    <span className="text-xs font-bold text-zinc-900 block uppercase">Add Measurement Point</span>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
                      <input
                        type="text"
                        placeholder="Point (e.g. Chest Width)"
                        value={newPomPoint}
                        onChange={(e) => setNewPomPoint(e.target.value)}
                        className="p-2 border border-zinc-300 rounded-lg bg-zinc-50"
                      />
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Required (cm)"
                        value={newPomReq}
                        onChange={(e) => setNewPomReq(e.target.value)}
                        className="p-2 border border-zinc-300 rounded-lg bg-zinc-50 font-mono"
                      />
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Tolerance (+/- cm)"
                        value={newPomTol}
                        onChange={(e) => setNewPomTol(e.target.value)}
                        className="p-2 border border-zinc-300 rounded-lg bg-zinc-50 font-mono"
                      />
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Sample Actual (cm)"
                        value={newPomActual}
                        onChange={(e) => setNewPomActual(e.target.value)}
                        className="p-2 border border-zinc-300 rounded-lg bg-zinc-50 font-mono"
                      />
                      <button
                        onClick={handleAddPomRow}
                        disabled={savingAction === "pomSave"}
                        className="p-2 bg-zinc-950 text-white font-bold rounded-lg hover:bg-zinc-800 transition-colors"
                      >
                        + Add Point
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: INTERNAL REVIEW CHECKLIST */}
              {activeTab === "internal_review" && (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                        Internal Pre-Dispatch QA Inspection
                      </h3>
                      <p className="text-xs text-zinc-500">Prevent defective samples from reaching buyers</p>
                    </div>
                    <button
                      onClick={() => setShowInternalReviewModal(true)}
                      className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold hover:bg-purple-500"
                    >
                      Update Inspection
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {[
                      { key: "fitVerified", label: "Fit & Silhouette" },
                      { key: "measurementsVerified", label: "POM Measurements" },
                      { key: "fabricVerified", label: "Fabric & GSM" },
                      { key: "colorVerified", label: "Color / Shade Match" },
                      { key: "constructionVerified", label: "Stitching & Seams" },
                      { key: "trimsVerified", label: "Trims & Buttons" },
                      { key: "packagingVerified", label: "Labels & Polybag" },
                    ].map((item) => {
                      const checked = data.internalReviewChecklist?.[item.key] === true;
                      return (
                        <div
                          key={item.key}
                          className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs font-bold ${
                            checked ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-zinc-50 border-zinc-200 text-zinc-500"
                          }`}
                        >
                          {checked ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-zinc-400" />}
                          <span>{item.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 6: TASKS & CHANGE REQUESTS */}
              {activeTab === "tasks" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                        Actionable Tasks &amp; Change Requests
                      </h3>
                      <p className="text-xs text-zinc-500">Structured tasks assigned to sampling and pattern teams</p>
                    </div>
                    <button
                      onClick={() => setShowTaskModal(true)}
                      className="px-3 py-1.5 bg-zinc-950 text-white rounded-lg text-xs font-bold hover:bg-zinc-800"
                    >
                      + Add Task
                    </button>
                  </div>

                  <div className="space-y-2">
                    {((data.requestsTasks) || []).length === 0 ? (
                      <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center text-xs text-zinc-400">
                        No task requests logged.
                      </div>
                    ) : (
                      (data.requestsTasks).map((task) => {
                        const isDone = task.status === "COMPLETED";

                        return (
                          <div
                            key={task.id}
                            className={`bg-white border rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-xs transition-all ${
                              isDone ? "border-emerald-200 bg-emerald-50/20" : "border-zinc-200"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => handleToggleTask(task.id, task.status)}
                                className="text-zinc-400 hover:text-emerald-600 transition-colors"
                              >
                                {isDone ? (
                                  <CheckSquare className="w-5 h-5 text-emerald-600" />
                                ) : (
                                  <Square className="w-5 h-5 text-zinc-400" />
                                )}
                              </button>
                              <div>
                                <p className={`text-xs font-bold ${isDone ? "line-through text-zinc-400" : "text-zinc-900"}`}>
                                  {task.description}
                                </p>
                                <p className="text-[10px] text-zinc-500 font-mono mt-0.5">
                                  Assignee: <strong className="text-zinc-700">{task.assigneeName || "Sampling Team"}</strong>
                                  {task.dueDate && <span className="ml-2">· Due: {new Date(task.dueDate).toLocaleDateString()}</span>}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                isDone ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {task.status}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 7: DISPATCH & COURIER */}
              {activeTab === "dispatch" && (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                        Courier Shipping &amp; Proof of Delivery
                      </h3>
                      <p className="text-xs text-zinc-500">Track sample dispatch and delivery</p>
                    </div>
                    <button
                      onClick={() => setShowDispatchModal(true)}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-500 flex items-center gap-1"
                    >
                      <Truck className="w-3.5 h-3.5" /> Dispatch Courier
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono pt-2">
                    <div className="border border-zinc-200 rounded-xl p-3 bg-zinc-50">
                      <span className="text-zinc-400 block text-[10px]">Carrier</span>
                      <strong className="text-zinc-900 text-sm">{data.revisions?.[0]?.courierCarrier || "—"}</strong>
                    </div>
                    <div className="border border-zinc-200 rounded-xl p-3 bg-zinc-50">
                      <span className="text-zinc-400 block text-[10px]">AWB Tracking #</span>
                      <strong className="text-zinc-900 text-sm">{data.revisions?.[0]?.courierAwb || "—"}</strong>
                    </div>
                    <div className="border border-zinc-200 rounded-xl p-3 bg-zinc-50">
                      <span className="text-zinc-400 block text-[10px]">Dispatched At</span>
                      <strong className="text-zinc-900 text-sm">
                        {data.revisions?.[0]?.dispatchedAt ? new Date(data.revisions[0].dispatchedAt).toLocaleDateString() : "—"}
                      </strong>
                    </div>
                    <div className="border border-zinc-200 rounded-xl p-3 bg-zinc-50">
                      <span className="text-zinc-400 block text-[10px]">Delivered At</span>
                      <strong className="text-zinc-900 text-sm">
                        {data.revisions?.[0]?.deliveredAt ? new Date(data.revisions[0].deliveredAt).toLocaleDateString() : "—"}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 8: DISCUSSION THREAD */}
              {activeTab === "comments" && (
                <div className="space-y-4">
                  <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                    Contextual Discussion &amp; Feedback Thread
                  </h3>

                  <div className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs space-y-3 max-h-72 overflow-y-auto">
                    {((data.commentsThread) || []).length === 0 ? (
                      <div className="text-center py-6 text-xs text-zinc-400">No comments yet. Post below.</div>
                    ) : (
                      (data.commentsThread).map((c) => (
                        <div
                          key={c.id}
                          className={`p-3 rounded-xl border text-xs space-y-1 ${
                            c.isInternal ? "bg-amber-50/40 border-amber-200" : "bg-zinc-50 border-zinc-200"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <strong className="text-zinc-900">{c.authorName}</strong>
                              {c.isInternal && (
                                <span className="text-[10px] font-mono font-bold bg-amber-200 text-amber-800 px-1.5 rounded flex items-center gap-0.5">
                                  <Lock className="w-2.5 h-2.5" /> INTERNAL ONLY
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-zinc-400 font-mono">
                              {new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                          <p className="text-zinc-700 leading-relaxed">{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleAddComment} className="bg-white border border-zinc-200 rounded-xl p-4 shadow-xs space-y-3">
                    <textarea
                      rows={2}
                      placeholder="Write comment or instruction..."
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      className="w-full text-xs p-2.5 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs font-bold text-zinc-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={commentIsInternal}
                          onChange={(e) => setCommentIsInternal(e.target.checked)}
                          className="rounded"
                        />
                        <span>Internal Note (Hidden from Buyer)</span>
                      </label>
                      <button
                        type="submit"
                        disabled={savingAction === "comment" || !newCommentText.trim()}
                        className="px-4 py-1.5 bg-zinc-950 text-white rounded-lg text-xs font-bold hover:bg-zinc-800 flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" /> Post Comment
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Bottom Footer */}
        <div className="px-6 py-3 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between shrink-0">
          <span className="text-xs text-zinc-500 font-mono">{data?.sampleNumber || "Sample details"}</span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-zinc-950 text-white hover:bg-zinc-800 transition-colors shadow-xs"
          >
            Done
          </button>
        </div>
      </div>

      {/* Internal Review Modal */}
      {showInternalReviewModal && (
        <WorkspaceDialog title="Internal review" onClose={() => setShowInternalReviewModal(false)}>
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full border border-zinc-200 shadow-2xl space-y-4 animate-in fade-in">
            <h3 className="text-sm font-bold text-zinc-950">Internal QA Pre-Dispatch Inspection</h3>
            <p className="text-xs text-zinc-500">Verify all garment parameters before sending to buyer.</p>
            <div className="space-y-2 text-xs">
              {[
                { key: "fitVerified", label: "Fit & Silhouette Verified" },
                { key: "measurementsVerified", label: "POM Measurements within Tolerance" },
                { key: "fabricVerified", label: "Fabric Quality & GSM Verified" },
                { key: "colorVerified", label: "Color / Shade Match Verified" },
                { key: "constructionVerified", label: "Construction & Seam Quality" },
                { key: "trimsVerified", label: "Trims, Buttons & Zippers Verified" },
                { key: "packagingVerified", label: "Packaging & Care Labels Verified" },
              ].map((item) => (
                <label key={item.key} className="flex items-center gap-2 p-2 border border-zinc-200 rounded-lg hover:bg-zinc-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={internalChecklist[item.key as keyof typeof internalChecklist] === true}
                    onChange={(e) =>
                      setInternalChecklist({ ...internalChecklist, [item.key]: e.target.checked })
                    }
                  />
                  <span className="font-bold text-zinc-800">{item.label}</span>
                </label>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                onClick={() => setShowInternalReviewModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => handleInternalReviewSubmit("FAIL")}
                className="px-4 py-1.5 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200"
              >
                Fail (Internal Revision)
              </button>
              <button
                onClick={() => handleInternalReviewSubmit("PASS")}
                className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
              >
                Pass &amp; Ready
              </button>
            </div>
          </div>
        </WorkspaceDialog>
      )}

      {/* Dispatch Modal */}
      {showDispatchModal && (
        <WorkspaceDialog title="Dispatch sample" onClose={() => setShowDispatchModal(false)}>
          <form onSubmit={handleDispatchSubmit} className="bg-white rounded-2xl p-6 max-w-md w-full border border-zinc-200 shadow-2xl space-y-4 animate-in fade-in">
            <h3 className="text-sm font-bold text-zinc-950">Dispatch Sample via Courier</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-zinc-700">Courier Company *</label>
                <select
                  value={dispatchCarrier}
                  onChange={(e) => setDispatchCarrier(e.target.value)}
                  className="w-full mt-1 p-2 border border-zinc-300 rounded-lg bg-zinc-50"
                >
                  <option value="DHL Express">DHL Express</option>
                  <option value="FedEx">FedEx</option>
                  <option value="UPS">UPS</option>
                  <option value="Aramex">Aramex</option>
                  <option value="TCS Express">TCS Express</option>
                  <option value="Hand Delivery">Hand Delivery</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-zinc-700">AWB Tracking Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AWB-9948201"
                  value={dispatchAwb}
                  onChange={(e) => setDispatchAwb(e.target.value)}
                  className="w-full mt-1 p-2 border border-zinc-300 rounded-lg bg-zinc-50 font-mono"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700">Expected Delivery Date</label>
                <input
                  type="date"
                  value={expectedDeliveryDate}
                  onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                  className="w-full mt-1 p-2 border border-zinc-300 rounded-lg bg-zinc-50 font-mono"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setShowDispatchModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAction === "dispatch"}
                className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
              >
                {savingAction === "dispatch" ? "Dispatching..." : "Confirm Dispatch"}
              </button>
            </div>
          </form>
        </WorkspaceDialog>
      )}

      {/* Buyer Review Modal */}
      {showBuyerReviewModal && (
        <WorkspaceDialog title="Buyer review" onClose={() => setShowBuyerReviewModal(false)}>
          <form onSubmit={handleBuyerReviewSubmit} className="bg-white rounded-2xl p-6 max-w-lg w-full border border-zinc-200 shadow-2xl space-y-4 animate-in fade-in">
            <h3 className="text-sm font-bold text-zinc-950">Buyer Sample Review Gate</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-zinc-700">Review Decision *</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {[
                    { id: "APPROVE", label: "Approve (Full)" },
                    { id: "APPROVE_WITH_COMMENTS", label: "Approve w/ Comments" },
                    { id: "REVISION_REQUIRED", label: "Revision Required" },
                    { id: "REJECT", label: "Reject / Resubmit" },
                  ].map((d) => (
                    <button
                      type="button"
                      key={d.id}
                      onClick={() => setReviewDecision(d.id as typeof reviewDecision)}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                        reviewDecision === d.id ? "bg-zinc-950 text-white border-zinc-950" : "bg-zinc-50 border-zinc-200 text-zinc-700"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {(reviewDecision === "REVISION_REQUIRED" || reviewDecision === "REJECT") && (
                <div>
                  <label className="font-bold text-zinc-700 block mb-1">Defect Tags (Select all that apply)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {["Measurement Out of Tolerance", "Fit / Silhouette Issue", "Fabric Handfeel / GSM", "Color / Shade Mismatch", "Construction / Stitching", "Trim / Button Defect", "Artwork / Print Placement"].map((tag) => (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => {
                          if (reviewDefectTags.includes(tag)) setReviewDefectTags(reviewDefectTags.filter((t) => t !== tag));
                          else setReviewDefectTags([...reviewDefectTags, tag]);
                        }}
                        className={`text-[11px] px-2 py-1 rounded-lg border font-bold transition-all ${
                          reviewDefectTags.includes(tag) ? "bg-red-600 text-white border-red-600" : "bg-zinc-100 border-zinc-200 text-zinc-700"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="font-bold text-zinc-700">Comments &amp; Requested Changes *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Specific feedback, measurements to adjust..."
                  value={reviewComments}
                  onChange={(e) => setReviewComments(e.target.value)}
                  className="w-full mt-1 p-2.5 border border-zinc-300 rounded-lg bg-zinc-50"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setShowBuyerReviewModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAction === "buyerReview"}
                className={`px-5 py-2 text-xs font-bold text-white rounded-lg ${
                  reviewDecision.startsWith("APPROVE") ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"
                }`}
              >
                {savingAction === "buyerReview" ? "Submitting..." : "Submit Review Decision"}
              </button>
            </div>
          </form>
        </WorkspaceDialog>
      )}

      {/* New Revision Modal */}
      {showNewRevisionModal && (
        <WorkspaceDialog title="New revision" onClose={() => setShowNewRevisionModal(false)}>
          <form onSubmit={handleNewRevisionSubmit} className="bg-white rounded-2xl p-6 max-w-md w-full border border-zinc-200 shadow-2xl space-y-4 animate-in fade-in">
            <h3 className="text-sm font-bold text-zinc-950">Initiate New Revision V{(data?.currentRevision || 1) + 1}</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-zinc-700">Revision Reason Category *</label>
                <select
                  value={newRevReasonCategory}
                  onChange={(e) => setNewRevReasonCategory(e.target.value)}
                  className="w-full mt-1 p-2 border border-zinc-300 rounded-lg bg-zinc-50"
                >
                  <option value="MEASUREMENT_ISSUE">Measurement / POM Issue</option>
                  <option value="FIT_ISSUE">Fit / Pattern Modification</option>
                  <option value="FABRIC_ISSUE">Fabric / GSM Replacement</option>
                  <option value="COLOR_ISSUE">Color / Lab Dip Shade Change</option>
                  <option value="CONSTRUCTION_ISSUE">Construction / Stitching Change</option>
                  <option value="TRIM_ISSUE">Trims &amp; Accessories Update</option>
                  <option value="BUYER_MODIFICATION">Buyer Requested Modification</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-zinc-700">Explanation &amp; Changes to Apply *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detail the changes for this new revision..."
                  value={newRevReasonText}
                  onChange={(e) => setNewRevReasonText(e.target.value)}
                  className="w-full mt-1 p-2.5 border border-zinc-300 rounded-lg bg-zinc-50"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setShowNewRevisionModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAction === "newRev"}
                className="px-4 py-1.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 rounded-lg"
              >
                {savingAction === "newRev" ? "Creating..." : "Create Revision"}
              </button>
            </div>
          </form>
        </WorkspaceDialog>
      )}

      {/* Task Modal */}
      {showTaskModal && (
        <WorkspaceDialog title="Add task" onClose={() => setShowTaskModal(false)}>
          <form onSubmit={handleAddTaskSubmit} className="bg-white rounded-2xl p-6 max-w-md w-full border border-zinc-200 shadow-2xl space-y-4 animate-in fade-in">
            <h3 className="text-sm font-bold text-zinc-950">Add Sample Task Request</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-zinc-700">Task Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Reduce sleeve length by 1 cm"
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  className="w-full mt-1 p-2 border border-zinc-300 rounded-lg bg-zinc-50"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700">Assignee Name</label>
                <input
                  type="text"
                  placeholder="e.g. Sampling / Pattern Master"
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  className="w-full mt-1 p-2 border border-zinc-300 rounded-lg bg-zinc-50"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700">Due Date</label>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="w-full mt-1 p-2 border border-zinc-300 rounded-lg bg-zinc-50 font-mono"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => setShowTaskModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAction === "addTask"}
                className="px-4 py-1.5 text-xs font-bold text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg"
              >
                Add Task
              </button>
            </div>
          </form>
        </WorkspaceDialog>
      )}

      {/* Hold Modal */}
      {showHoldModal && (
        <WorkspaceDialog title="Sample hold" onClose={() => setShowHoldModal(false)}>
          <div className="bg-white rounded-2xl p-6 max-w-md w-full border border-zinc-200 shadow-2xl space-y-4 animate-in fade-in">
            <h3 className="text-sm font-bold text-zinc-950">{data?.isHold ? "Resume Sample" : "Put Sample on Hold"}</h3>
            {!data?.isHold && (
              <div>
                <label className="text-xs font-bold text-zinc-700">Hold Reason</label>
                <select
                  value={holdReasonText}
                  onChange={(e) => setHoldReasonText(e.target.value)}
                  className="w-full mt-1 p-2 text-xs border border-zinc-300 rounded-lg bg-zinc-50"
                >
                  <option value="Buyer clarification pending">Buyer clarification pending</option>
                  <option value="Material / Yarn unavailable">Material / Yarn unavailable</option>
                  <option value="Artwork / Strike-Off pending">Artwork / Strike-Off pending</option>
                  <option value="Sampling machine capacity">Sampling machine capacity</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                onClick={() => setShowHoldModal(false)}
                className="px-4 py-1.5 text-xs font-bold text-zinc-600 hover:bg-zinc-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleToggleHold}
                disabled={savingAction === "hold"}
                className={`px-4 py-1.5 text-xs font-bold text-white rounded-lg ${
                  data?.isHold ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"
                }`}
              >
                {savingAction === "hold" ? "Saving..." : data?.isHold ? "Confirm Resume" : "Confirm Hold"}
              </button>
            </div>
          </div>
        </WorkspaceDialog>
      )}

      {/* Compare Revisions Modal */}
      {showCompareModal && data && (
        <SampleRevisionCompareModal
          sampleId={sampleId}
          revisionsCount={data.revisions?.length || 1}
          onClose={() => setShowCompareModal(false)}
        />
      )}
    </div>
  );
}
