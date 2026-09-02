"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Download,
  Eye,
  MessageSquare,
  Send,
  Loader2,
  Calendar,
  Sparkles,
  HelpCircle,
  Package,
  Layers,
  ChevronRight,
  Calculator,
  UserCheck,
  Check,
  X,
  Lock,
  Globe,
  Share2,
  ShieldCheck,
  TrendingUp,
  XCircle,
  DollarSign,
  Ruler,
  Tag,
  FileCheck2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  assignInquiryRecipient,
  saveSupplierResponseDraft,
  submitSupplierResponseForApproval,
  approveAndSubmitSupplierResponse,
  declineInquiryRecipient,
  addInquiryComment,
  convertInquiryToOrder,
} from "@/app/actions/inquiry";

interface Props {
  inquiry: any;
  recipientId: string;
  recipient: any;
  responses: any[];
  comments: any[];
  activityEvents: any[];
  teamMembers: Array<{ id: string; name: string; email: string; role: string }>;
  existingCostings: any[];
  existingQuotations: any[];
  currentUser: { id: string; name: string; role: string };
}

export default function FactoryInquiryWorkspaceClient({
  inquiry,
  recipientId,
  recipient: initialRecipient,
  responses: initialResponses,
  comments: initialComments,
  activityEvents: initialEvents,
  teamMembers,
  existingCostings,
  existingQuotations,
  currentUser,
}: Props) {
  const router = useRouter();
  const [recipient, setRecipient] = useState(initialRecipient);
  const [responses, setResponses] = useState(initialResponses);
  const [comments, setComments] = useState(initialComments);

  const latestResponse = responses[0] || null;

  // Assignment state
  const [assignedUserId, setAssignedUserId] = useState<string>(recipient.assignedUserId || "");
  const [isAssigning, setIsAssigning] = useState(false);

  // Active Workspace View
  const [activeTab, setActiveTab] = useState<"COSTING_RESPONSE" | "BUYER_SPECS" | "MESSAGES" | "TIMELINE">("COSTING_RESPONSE");

  // -------------------------------------------------------------
  // INTERNAL COSTING STATE (Strictly Private to Factory)
  // -------------------------------------------------------------
  const [fabricCost, setFabricCost] = useState<number | "">(latestResponse?.internalCosting?.fabricCost ?? 2.85);
  const [trimsCost, setTrimsCost] = useState<number | "">(latestResponse?.internalCosting?.trimsCost ?? 0.65);
  const [laborCmCost, setLaborCmCost] = useState<number | "">(latestResponse?.internalCosting?.laborCmCost ?? 1.40);
  const [washFinishCost, setWashFinishCost] = useState<number | "">(latestResponse?.internalCosting?.washFinishCost ?? 0.45);
  const [overheadsCost, setOverheadsCost] = useState<number | "">(latestResponse?.internalCosting?.overheadsCost ?? 0.35);
  const [marginPct, setMarginPct] = useState<number | "">(latestResponse?.internalCosting?.marginPct ?? 15);
  const [internalNotes, setInternalNotes] = useState<string>(recipient.internalNotes || "");

  // Computed internal totals
  const rawCost =
    (Number(fabricCost) || 0) +
    (Number(trimsCost) || 0) +
    (Number(laborCmCost) || 0) +
    (Number(washFinishCost) || 0) +
    (Number(overheadsCost) || 0);

  const marginMultiplier = 1 + (Number(marginPct) || 0) / 100;
  const suggestedSellingPrice = parseFloat((rawCost * marginMultiplier).toFixed(2));

  // -------------------------------------------------------------
  // BUYER-FACING QUOTATION STATE
  // -------------------------------------------------------------
  const [quotedPrice, setQuotedPrice] = useState<number | "">(
    latestResponse?.quotedPrice ?? suggestedSellingPrice
  );
  const [currency, setCurrency] = useState<string>(latestResponse?.currency || inquiry.currency || "USD");
  const [moq, setMoq] = useState<number | "">(latestResponse?.moq ?? (inquiry.styles?.[0]?.requestedMoq || 1000));
  const [leadTimeDays, setLeadTimeDays] = useState<number | "">(latestResponse?.leadTimeDays ?? 45);
  const [sampleLeadTimeDays, setSampleLeadTimeDays] = useState<number | "">(latestResponse?.sampleLeadTimeDays ?? 10);
  const [paymentTerms, setPaymentTerms] = useState<string>(
    latestResponse?.paymentTerms || inquiry.paymentTerms || "L/C at sight / 30 Days TT"
  );
  const [deliveryTerms, setDeliveryTerms] = useState<string>(
    latestResponse?.deliveryTerms || inquiry.incoterm || "FOB"
  );
  const [validityDays, setValidityDays] = useState<number>(latestResponse?.validityDays ?? 30);
  const [supplierNotes, setSupplierNotes] = useState<string>(latestResponse?.supplierNotes || "");

  // Style-by-style quote state
  const initialStyleQuotes = inquiry.styles?.map((s: any) => {
    const existing = latestResponse?.styleQuotes?.find(
      (sq: any) => sq.buyerStyleCode === s.buyerStyleCode || sq.styleId === s.id
    );
    return {
      styleId: s.id,
      buyerStyleCode: s.buyerStyleCode,
      productName: s.productName,
      status: existing?.status || "QUOTED", // "QUOTED" | "CANNOT_PRODUCE" | "AWAITING_MATERIAL"
      unitPrice: existing?.unitPrice ?? (s.targetPrice || quotedPrice || suggestedSellingPrice),
      notes: existing?.notes || "",
    };
  }) || [];

  const [styleQuotes, setStyleQuotes] = useState<any[]>(initialStyleQuotes);

  // Workflow Action States
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [ownerSignoffNotes, setOwnerSignoffNotes] = useState("");

  // Decline Modal state
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [declineReason, setDeclineReason] = useState("Capacity unavailable for requested timeline");
  const [declineNotes, setDeclineNotes] = useState("");
  const [isDeclining, setIsDeclining] = useState(false);

  // Order Conversion state
  const [isConverting, setIsConverting] = useState(false);

  // Split Messaging State
  const [activeCommTab, setActiveCommTab] = useState<"INTERNAL" | "BUYER">("INTERNAL");
  const [commentMessage, setCommentMessage] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);

  const isOwner = currentUser.role === "OWNER";
  const isMarketingOrMerch = currentUser.role === "MARKETING_DEPARTMENT" || isOwner;
  const isAwaitingApproval = recipient.status === "AWAITING_APPROVAL";
  const isAccepted = recipient.status === "ACCEPTED";
  const isChangesRequested = recipient.status === "CHANGES_REQUESTED" || recipient.status === "BUYER_CHANGE_REQUESTED";

  // Assignment Handler
  const handleAssign = async (userId: string) => {
    setAssignedUserId(userId);
    setIsAssigning(true);
    try {
      const res = await assignInquiryRecipient({ recipientId, assignedUserId: userId });
      if (res.error) throw new Error(res.error);
      toast.success("Inquiry assigned successfully!");
      const member = teamMembers.find((m) => m.id === userId);
      setRecipient((prev: any) => ({
        ...prev,
        assignedUserId: userId,
        assignedUser: member ? { firstName: member.name, email: member.email } : prev.assignedUser,
        status: prev.status === "PENDING" ? "IN_PROGRESS" : prev.status,
      }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to assign inquiry");
    } finally {
      setIsAssigning(false);
    }
  };

  const buildDraftPayload = () => ({
    recipientId,
    quotedPrice: Number(quotedPrice) || suggestedSellingPrice,
    currency,
    moq: Number(moq) || undefined,
    leadTimeDays: Number(leadTimeDays) || undefined,
    sampleLeadTimeDays: Number(sampleLeadTimeDays) || undefined,
    paymentTerms,
    deliveryTerms,
    validityDays: Number(validityDays) || 30,
    supplierNotes,
    styleQuotes,
    internalCosting: {
      fabricCost: Number(fabricCost) || 0,
      trimsCost: Number(trimsCost) || 0,
      laborCmCost: Number(laborCmCost) || 0,
      washFinishCost: Number(washFinishCost) || 0,
      overheadsCost: Number(overheadsCost) || 0,
      marginPct: Number(marginPct) || 0,
      rawCost,
      suggestedSellingPrice,
    },
    internalNotes,
  });

  // Handler: Save Draft
  const handleSaveDraft = async () => {
    setIsSavingDraft(true);
    try {
      const res = await saveSupplierResponseDraft(buildDraftPayload());
      if (res.error) throw new Error(res.error);
      toast.success("Costing & Response draft saved!");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to save draft");
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Handler: Employee submits for Owner Approval
  const handleSubmitForApproval = async () => {
    setIsSubmittingApproval(true);
    try {
      // 1. Save draft first
      await saveSupplierResponseDraft(buildDraftPayload());

      // 2. Submit for approval
      const res = await submitSupplierResponseForApproval({ recipientId });
      if (res.error) throw new Error(res.error);
      toast.success("Submitted for Owner Review & Signoff!");
      setRecipient((prev: any) => ({ ...prev, status: "AWAITING_APPROVAL" }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to submit for approval");
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  // Handler: Owner approves and sends to Buyer
  const handleOwnerApproveAndSend = async () => {
    setIsApproving(true);
    try {
      // 1. Save latest draft
      await saveSupplierResponseDraft(buildDraftPayload());

      // 2. Approve and submit
      const res = await approveAndSubmitSupplierResponse({
        recipientId,
        ownerNotes: ownerSignoffNotes || supplierNotes,
      });
      if (res.error) throw new Error(res.error);

      toast.success("Quotation approved and dispatched to Buyer!");
      setShowApprovalModal(false);
      setRecipient((prev: any) => ({ ...prev, status: "SUBMITTED" }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to approve quotation");
    } finally {
      setIsApproving(false);
    }
  };

  // Handler: Decline Inquiry
  const handleDeclineInquiry = async () => {
    if (!confirm("Are you sure you want to decline this buyer sourcing RFQ?")) return;
    setIsDeclining(true);
    try {
      const res = await declineInquiryRecipient({
        recipientId,
        declineReason,
        declineNotes,
      });
      if (res.error) throw new Error(res.error);

      toast.success("RFQ declined.");
      setShowDeclineModal(false);
      setRecipient((prev: any) => ({
        ...prev,
        status: "DECLINED",
        declineReason,
        declineNotes,
      }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to decline inquiry");
    } finally {
      setIsDeclining(false);
    }
  };

  // Handler: Convert Accepted RFQ to Order
  const handleConvertToOrder = async () => {
    if (!confirm("Convert this accepted RFQ into an active export production order?")) return;
    setIsConverting(true);
    try {
      const res = await convertInquiryToOrder(inquiry.id, recipientId);
      if (res.error || !res.data) throw new Error(res.error || "Failed to convert to order.");
      toast.success("Successfully converted to Production Order!");
      router.push(`/dashboard/orders/${res.data.orderId}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to convert to order");
      setIsConverting(false);
    }
  };

  // Handler: Post Comment (Internal vs Buyer)
  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentMessage.trim()) return;
    setIsPostingComment(true);
    const isInternal = activeCommTab === "INTERNAL";

    try {
      const res = await addInquiryComment({
        inquiryId: inquiry.id,
        recipientId,
        message: commentMessage,
        isInternal,
      });
      if (res.error) throw new Error(res.error);

      toast.success(isInternal ? "Internal note saved" : "Message sent to buyer");
      setComments((prev: any) => [
        ...prev,
        {
          id: `temp-${Date.now()}`,
          authorName: currentUser.name,
          authorRole: currentUser.role,
          message: commentMessage,
          isInternal,
          createdAt: new Date().toISOString(),
        },
      ]);
      setCommentMessage("");
    } catch (err: any) {
      toast.error(err.message || "Failed to post message");
    } finally {
      setIsPostingComment(false);
    }
  };

  const internalComments = comments.filter((c: any) => c.isInternal);
  const buyerComments = comments.filter((c: any) => !c.isInternal);

  return (
    <div className="space-y-6 pb-28">
      {/* Top Header & Actions Bar */}
      <div className="bg-white p-5 rounded-3xl border border-[#D4E4C1] shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/inquiries"
              className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-black text-zinc-950 px-2 py-0.5 bg-zinc-100 rounded-md">
                  {inquiry.inquiryNumber}
                </span>
                <span className="text-xs text-zinc-400">•</span>
                <span className="text-xs font-semibold text-zinc-700">{inquiry.buyerName}</span>
                {inquiry.priority === "URGENT" && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-red-100 text-red-700">
                    URGENT
                  </span>
                )}
              </div>
              <h1 className="text-base font-extrabold text-zinc-950 mt-0.5">{inquiry.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Assignment Dropdown */}
            {isMarketingOrMerch && recipient.status !== "CLOSED" && recipient.status !== "DECLINED" && (
              <div className="flex items-center gap-1.5 bg-zinc-50 px-3 py-1.5 rounded-xl border border-zinc-200">
                <UserCheck className="w-3.5 h-3.5 text-zinc-500" />
                <select
                  value={assignedUserId}
                  onChange={(e) => handleAssign(e.target.value)}
                  disabled={isAssigning}
                  className="text-xs font-bold bg-transparent border-none focus:outline-hidden text-zinc-800 cursor-pointer"
                >
                  <option value="">Assign Merchandiser...</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role.replace(/_/g, " ")})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Decline Button */}
            {isMarketingOrMerch && recipient.status !== "ACCEPTED" && recipient.status !== "CLOSED" && recipient.status !== "DECLINED" && (
              <button
                onClick={() => setShowDeclineModal(true)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-white text-zinc-600 border border-zinc-200 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
              >
                Decline RFQ
              </button>
            )}

            {/* Save Draft */}
            {recipient.status !== "CLOSED" && recipient.status !== "DECLINED" && (
              <button
                onClick={handleSaveDraft}
                disabled={isSavingDraft}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                {isSavingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save Draft"}
              </button>
            )}

            {/* Submit for Owner Review (Merchandiser) */}
            {!isOwner && isMarketingOrMerch && recipient.status !== "AWAITING_APPROVAL" && recipient.status !== "CLOSED" && recipient.status !== "DECLINED" && (
              <button
                onClick={handleSubmitForApproval}
                disabled={isSubmittingApproval}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-purple-700 text-white hover:bg-purple-800 transition-all shadow-xs cursor-pointer"
              >
                Submit for Owner Approval
              </button>
            )}

            {/* Owner Approve & Dispatch */}
            {isOwner && recipient.status !== "ACCEPTED" && recipient.status !== "CLOSED" && recipient.status !== "DECLINED" && (
              <button
                onClick={() => setShowApprovalModal(true)}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {recipient.status === "AWAITING_APPROVAL" ? "Approve & Send Quotation" : "Dispatch Quotation to Buyer"}
              </button>
            )}

            {/* Convert to Order if Accepted */}
            {isAccepted && !inquiry.convertedOrderId && (
              <button
                onClick={handleConvertToOrder}
                disabled={isConverting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-teal-700 text-white hover:bg-teal-800 shadow-sm transition-all cursor-pointer"
              >
                {isConverting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCheck2 className="w-3.5 h-3.5" />}
                Convert to Production Order
              </button>
            )}
          </div>
        </div>

        {/* Status Alert Banner if Changes Requested by Buyer */}
        {isChangesRequested && (
          <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-between text-xs text-orange-950">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-orange-600 shrink-0" />
              <div>
                <span className="font-bold">Buyer Requested Revision:</span> The buyer requested changes to your previous quotation. Update the pricing or terms below and resubmit revision V{(latestResponse?.version || 1) + 1}.
              </div>
            </div>
            {latestResponse?.changeRequestNotes && (
              <span className="font-mono italic text-[11px] text-orange-800 max-w-sm truncate">
                &quot;{latestResponse.changeRequestNotes}&quot;
              </span>
            )}
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-zinc-200 pb-px">
        {[
          { id: "COSTING_RESPONSE", label: "Internal Costing & Buyer Quotation", icon: Calculator },
          { id: "BUYER_SPECS", label: `Buyer Requirements & Specs (${inquiry.styles?.length || 0})`, icon: Package },
          { id: "MESSAGES", label: `Communications (${comments.length})`, icon: MessageSquare },
          { id: "TIMELINE", label: "Audit Timeline", icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                isActive
                  ? "border-[#3D5A2B] text-[#011207] bg-[#E2F0CC]/40 rounded-t-xl"
                  : "border-transparent text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100/50"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TAB 1: INTERNAL COSTING & BUYER-FACING RESPONSE BUILDER */}
      {/* ------------------------------------------------------------- */}
      {activeTab === "COSTING_RESPONSE" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 5 COLS: INTERNAL COSTING SHEET (Strictly Private) */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-zinc-200/90 p-5 space-y-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-zinc-950 text-white flex items-center justify-center font-bold text-xs">
                  <Lock className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-zinc-950 uppercase tracking-wide">
                    Internal Costing Sheet
                  </h3>
                  <span className="text-[10px] text-zinc-400 font-mono">
                    Private • Never shared with buyer
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600 font-mono">
                {currency} / pc
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-zinc-600">Fabric Cost</label>
                  <input
                    type="number"
                    step="0.01"
                    value={fabricCost}
                    onChange={(e) => setFabricCost(e.target.value ? parseFloat(e.target.value) : "")}
                    className="w-full p-2 rounded-lg bg-zinc-50 border border-zinc-200 font-mono font-bold text-zinc-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-zinc-600">Trims &amp; Accessories</label>
                  <input
                    type="number"
                    step="0.01"
                    value={trimsCost}
                    onChange={(e) => setTrimsCost(e.target.value ? parseFloat(e.target.value) : "")}
                    className="w-full p-2 rounded-lg bg-zinc-50 border border-zinc-200 font-mono font-bold text-zinc-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-zinc-600">Cut &amp; Make (CM)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={laborCmCost}
                    onChange={(e) => setLaborCmCost(e.target.value ? parseFloat(e.target.value) : "")}
                    className="w-full p-2 rounded-lg bg-zinc-50 border border-zinc-200 font-mono font-bold text-zinc-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-zinc-600">Wash &amp; Embellishment</label>
                  <input
                    type="number"
                    step="0.01"
                    value={washFinishCost}
                    onChange={(e) => setWashFinishCost(e.target.value ? parseFloat(e.target.value) : "")}
                    className="w-full p-2 rounded-lg bg-zinc-50 border border-zinc-200 font-mono font-bold text-zinc-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-zinc-600">Factory Overheads</label>
                  <input
                    type="number"
                    step="0.01"
                    value={overheadsCost}
                    onChange={(e) => setOverheadsCost(e.target.value ? parseFloat(e.target.value) : "")}
                    className="w-full p-2 rounded-lg bg-zinc-50 border border-zinc-200 font-mono font-bold text-zinc-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-zinc-600">Target Margin (%)</label>
                  <input
                    type="number"
                    step="1"
                    value={marginPct}
                    onChange={(e) => setMarginPct(e.target.value ? parseFloat(e.target.value) : "")}
                    className="w-full p-2 rounded-lg bg-zinc-50 border border-zinc-200 font-mono font-bold text-zinc-900"
                  />
                </div>
              </div>

              {/* Internal Calculation Summary Box */}
              <div className="p-3.5 rounded-2xl bg-zinc-900 text-white space-y-2 font-mono">
                <div className="flex justify-between text-[11px] text-zinc-400">
                  <span>Net Cost Price:</span>
                  <span>${rawCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-emerald-400">
                  <span>Margin Profit ({marginPct}%):</span>
                  <span>+${(suggestedSellingPrice - rawCost).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold pt-1.5 border-t border-zinc-800 text-white">
                  <span>Suggested Price:</span>
                  <span className="text-emerald-400">${suggestedSellingPrice.toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-zinc-600">Internal Factory Notes</label>
                <textarea
                  rows={3}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Notes for production and costing team (invisible to buyer)..."
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-800 font-medium"
                />
              </div>
            </div>
          </div>

          {/* RIGHT 7 COLS: BUYER-FACING QUOTATION FORM */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-zinc-200/90 p-5 space-y-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                  <Globe className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-zinc-950 uppercase tracking-wide">
                    Buyer-Facing Quotation &amp; Terms
                  </h3>
                  <span className="text-[10px] text-emerald-700 font-medium">
                    This is what the overseas buyer will receive and evaluate.
                  </span>
                </div>
              </div>

              <span className="text-xs font-mono font-black text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                ${Number(quotedPrice || suggestedSellingPrice).toFixed(2)} / pc
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-zinc-700">
                  Primary Quoted Price <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={quotedPrice}
                  onChange={(e) => setQuotedPrice(e.target.value ? parseFloat(e.target.value) : "")}
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-mono font-extrabold text-emerald-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-zinc-700">Minimum Order Qty (MOQ)</label>
                <input
                  type="number"
                  value={moq}
                  onChange={(e) => setMoq(e.target.value ? parseInt(e.target.value) : "")}
                  placeholder="e.g. 1000"
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-mono font-medium text-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-zinc-700">Production Lead Time (Days)</label>
                <input
                  type="number"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value ? parseInt(e.target.value) : "")}
                  placeholder="e.g. 45"
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-mono font-medium text-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-zinc-700">Sample Lead Time (Days)</label>
                <input
                  type="number"
                  value={sampleLeadTimeDays}
                  onChange={(e) => setSampleLeadTimeDays(e.target.value ? parseInt(e.target.value) : "")}
                  placeholder="e.g. 10"
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-mono font-medium text-zinc-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-zinc-700">Delivery Terms</label>
                <select
                  value={deliveryTerms}
                  onChange={(e) => setDeliveryTerms(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-medium text-zinc-900"
                >
                  <option value="FOB">FOB (Free On Board)</option>
                  <option value="CIF">CIF (Cost Insurance Freight)</option>
                  <option value="DDP">DDP (Delivered Duty Paid)</option>
                  <option value="EXW">EXW (Ex Works)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-zinc-700">Price Validity (Days)</label>
                <input
                  type="number"
                  value={validityDays}
                  onChange={(e) => setValidityDays(parseInt(e.target.value) || 30)}
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-mono font-medium text-zinc-900"
                />
              </div>
            </div>

            {/* Style Breakdown Quotation List */}
            <div className="space-y-2 pt-2 border-t border-zinc-100">
              <span className="text-xs font-bold text-zinc-800 block">
                Per-Style Quotation Breakdown:
              </span>
              <div className="space-y-2">
                {styleQuotes.map((sq, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-extrabold text-zinc-900 block">{sq.productName} ({sq.buyerStyleCode})</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={sq.status}
                        onChange={(e) => {
                          const updated = [...styleQuotes];
                          updated[idx].status = e.target.value;
                          setStyleQuotes(updated);
                        }}
                        className="px-2 py-1.5 rounded-lg text-xs bg-white border border-zinc-200 font-semibold"
                      >
                        <option value="QUOTED">Quoted</option>
                        <option value="CANNOT_PRODUCE">Cannot Produce</option>
                        <option value="AWAITING_MATERIAL">Awaiting Yarn/Fabric</option>
                      </select>

                      <div className="flex items-center gap-1">
                        <span className="text-zinc-500 font-mono">$</span>
                        <input
                          type="number"
                          step="0.01"
                          value={sq.unitPrice}
                          onChange={(e) => {
                            const updated = [...styleQuotes];
                            updated[idx].unitPrice = e.target.value ? parseFloat(e.target.value) : "";
                            setStyleQuotes(updated);
                          }}
                          className="w-20 p-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-mono font-bold text-emerald-800 text-right"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-zinc-700">Remarks &amp; Clarifications for Buyer</label>
              <textarea
                rows={3}
                value={supplierNotes}
                onChange={(e) => setSupplierNotes(e.target.value)}
                placeholder="e.g. Quoted price is based on 220 GSM single jersey with reactive dyeing. Sample yardage available immediately."
                className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-800 font-medium"
              />
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 2: BUYER REQUIREMENTS & SPECIFICATIONS */}
      {/* ------------------------------------------------------------- */}
      {activeTab === "BUYER_SPECS" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5">
            {inquiry.styles?.map((style: any, idx: number) => (
              <div
                key={style.id || idx}
                className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-xl bg-zinc-950 text-white font-mono font-bold text-xs flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <h3 className="text-sm font-black text-zinc-950">{style.productName}</h3>
                      <span className="font-mono text-xs text-zinc-400">Code: {style.buyerStyleCode}</span>
                    </div>
                  </div>

                  <div className="text-right font-mono">
                    <span className="text-base font-black text-zinc-900">
                      {style.quantity?.toLocaleString() || 0} pcs
                    </span>
                    {style.targetPrice && (
                      <span className="text-xs text-zinc-400 block">
                        Buyer Target: ${style.targetPrice.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Fabric</span>
                    <span className="font-semibold text-zinc-800">{style.fabricComposition || "Cotton"}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Construction</span>
                    <span className="font-semibold text-zinc-800">{style.fabricType || "Pique"}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">GSM</span>
                    <span className="font-semibold text-zinc-800">{style.gsm ? `${style.gsm} GSM` : "Standard"}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Colorway</span>
                    <span className="font-semibold text-zinc-800">{style.color || "As Specified"}</span>
                  </div>
                </div>

                {style.garmentDescription && (
                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/60 text-xs">
                    <span className="font-bold text-zinc-700 block mb-1">Garment Notes:</span>
                    <p className="text-zinc-600 leading-relaxed">{style.garmentDescription}</p>
                  </div>
                )}

                {style.sizeBreakdown && (
                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/60 space-y-1.5">
                    <span className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider block">
                      Size Breakdown Matrix
                    </span>
                    <div className="flex flex-wrap gap-2 font-mono">
                      {Object.entries(style.sizeBreakdown).map(([size, qty]: any) => (
                        <div key={size} className="px-3 py-1 rounded-lg bg-white border border-zinc-200 text-center text-xs">
                          <span className="text-[10px] text-zinc-400 block">{size}</span>
                          <span className="font-bold text-zinc-900">{qty}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Attached Tech Packs */}
          <div className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-black text-zinc-950">Buyer Attached Tech Packs &amp; Artwork</h3>
            {inquiry.attachments?.length === 0 ? (
              <p className="text-xs text-zinc-400 py-4 text-center">No documents attached by buyer.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {inquiry.attachments?.map((att: any) => (
                  <div
                    key={att.id}
                    className="p-3.5 rounded-2xl border border-zinc-200 bg-zinc-50 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-5 h-5 text-[#3D5A2B] shrink-0" />
                      <div className="truncate">
                        <p className="text-xs font-bold text-zinc-900 truncate">{att.fileName}</p>
                        <span className="text-[10px] text-zinc-400 font-mono">
                          {(att.fileSize / 1024).toFixed(1)} KB
                        </span>
                      </div>
                    </div>
                    <a
                      href={`/api/documents/${att.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 3: SPLIT MESSAGING (INTERNAL vs BUYER) */}
      {/* ------------------------------------------------------------- */}
      {activeTab === "MESSAGES" && (
        <div className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-xs space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-zinc-100">
            <button
              onClick={() => setActiveCommTab("INTERNAL")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeCommTab === "INTERNAL"
                  ? "bg-zinc-950 text-white shadow-xs"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              <Lock className="w-3 h-3 inline mr-1.5 -mt-0.5" />
              Internal Factory Team Notes (Private)
            </button>
            <button
              onClick={() => setActiveCommTab("BUYER")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeCommTab === "BUYER"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              <Globe className="w-3 h-3 inline mr-1.5 -mt-0.5" />
              Direct Buyer Discussion (Shared)
            </button>
          </div>

          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
            {(activeCommTab === "INTERNAL" ? internalComments : buyerComments).length === 0 ? (
              <p className="text-xs text-zinc-400 text-center py-8">
                {activeCommTab === "INTERNAL"
                  ? "No internal factory notes posted yet."
                  : "No messages exchanged with buyer yet."}
              </p>
            ) : (
              (activeCommTab === "INTERNAL" ? internalComments : buyerComments).map((c: any) => (
                <div
                  key={c.id}
                  className={`p-4 rounded-2xl max-w-xl text-xs space-y-1 ${
                    c.isInternal
                      ? "bg-zinc-100 text-zinc-900 border border-zinc-200"
                      : c.authorRole === "BUYER"
                      ? "bg-blue-50 text-blue-950 border border-blue-200 mr-auto"
                      : "bg-emerald-50 text-emerald-950 border border-emerald-200 ml-auto"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-[11px] font-bold opacity-80">
                    <span>{c.authorName} ({c.authorRole})</span>
                    <span className="font-mono text-[10px]">{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed">{c.message}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handlePostComment} className="flex gap-2 pt-2 border-t border-zinc-100">
            <input
              type="text"
              value={commentMessage}
              onChange={(e) => setCommentMessage(e.target.value)}
              placeholder={
                activeCommTab === "INTERNAL"
                  ? "Post private note for factory team..."
                  : "Type message to buyer..."
              }
              className="flex-1 px-4 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium text-zinc-900"
            />
            <button
              type="submit"
              disabled={isPostingComment || !commentMessage.trim()}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#011207] text-white hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              {isPostingComment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Send
            </button>
          </form>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 4: AUDIT TIMELINE */}
      {/* ------------------------------------------------------------- */}
      {activeTab === "TIMELINE" && (
        <div className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-black text-zinc-950">Inquiry Audit Trail &amp; Milestones</h3>
          <div className="space-y-3 relative pl-4 border-l-2 border-zinc-200">
            {initialEvents.map((event: any) => (
              <div key={event.id} className="relative space-y-0.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#3D5A2B] absolute -left-[21px] top-1" />
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-zinc-900">{event.action.replace(/_/g, " ")}</span>
                  <span className="text-[10px] text-zinc-400 font-mono">
                    {new Date(event.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-zinc-500">
                  By {event.actorName || "User"} ({event.actorRole || "System"})
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: OWNER APPROVAL & DISPATCH DIALOG */}
      {/* ------------------------------------------------------------- */}
      {showApprovalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-zinc-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-zinc-950">Owner Approval &amp; Quotation Dispatch</h3>
                  <p className="text-xs text-zinc-500">Final signoff before sending quotation to buyer.</p>
                </div>
              </div>
              <button onClick={() => setShowApprovalModal(false)} className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2.5 text-xs">
              <div className="flex justify-between pb-1.5 border-b border-zinc-200/60 font-mono">
                <span className="text-zinc-500">Quoted Price:</span>
                <span className="font-extrabold text-emerald-800 text-sm">
                  ${Number(quotedPrice || suggestedSellingPrice).toFixed(2)} {currency}
                </span>
              </div>
              <div className="flex justify-between pb-1.5 border-b border-zinc-200/60 font-mono">
                <span className="text-zinc-500">Internal Raw Cost:</span>
                <span className="font-bold text-zinc-700">${rawCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between pb-1.5 border-b border-zinc-200/60 font-mono">
                <span className="text-zinc-500">Estimated Margin:</span>
                <span className="font-bold text-emerald-700">+{marginPct}%</span>
              </div>
              <div className="flex justify-between font-mono">
                <span className="text-zinc-500">Lead Time &amp; MOQ:</span>
                <span className="font-bold text-zinc-800">{leadTimeDays} days • {moq ? `${moq} pcs` : "Flexible"}</span>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="block font-bold text-zinc-700">Owner Closing Remarks (Optional)</label>
              <textarea
                rows={2}
                value={ownerSignoffNotes}
                onChange={(e) => setOwnerSignoffNotes(e.target.value)}
                placeholder="Remarks appended to official quotation..."
                className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowApprovalModal(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleOwnerApproveAndSend}
                disabled={isApproving}
                className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isApproving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Confirm &amp; Send to Buyer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: DECLINE INQUIRY DIALOG */}
      {/* ------------------------------------------------------------- */}
      {showDeclineModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-zinc-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2 text-red-600">
                <XCircle className="w-5 h-5" />
                <h3 className="text-sm font-black text-zinc-950">Decline Sourcing RFQ</h3>
              </div>
              <button onClick={() => setShowDeclineModal(false)} className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="block font-bold text-zinc-700">Decline Reason</label>
                <select
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-medium text-zinc-900"
                >
                  <option value="Capacity unavailable for requested timeline">Capacity unavailable for requested timeline</option>
                  <option value="MOQ mismatch / quantity too low">MOQ mismatch / quantity too low</option>
                  <option value="Product outside factory capabilities">Product outside factory capabilities</option>
                  <option value="Delivery timeline impossible to meet">Delivery timeline impossible to meet</option>
                  <option value="Material / Yarn unavailable in local market">Material / Yarn unavailable in local market</option>
                  <option value="Commercial / payment terms unsuitable">Commercial / payment terms unsuitable</option>
                  <option value="Other">Other Reason</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-zinc-700">Additional Notes for Buyer (Optional)</label>
                <textarea
                  rows={3}
                  value={declineNotes}
                  onChange={(e) => setDeclineNotes(e.target.value)}
                  placeholder="Explain why the factory cannot quote on this inquiry..."
                  className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 font-medium"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeclineModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeclineInquiry}
                  disabled={isDeclining}
                  className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-red-600 text-white hover:bg-red-700 shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isDeclining ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                  Confirm Decline
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
