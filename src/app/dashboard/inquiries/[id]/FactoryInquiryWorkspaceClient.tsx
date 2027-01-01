"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock, AlertCircle, FileText, Download, MessageSquare, Send, Loader2, Package, Calculator, UserCheck, Check, X, Lock, Globe, XCircle, FileCheck2 } from "lucide-react";
import { toast } from "react-hot-toast";
import {
  assignInquiryRecipient,
  saveSupplierResponseDraft,
  submitSupplierResponseForApproval,
  approveAndSubmitSupplierResponse,
  declineInquiryRecipient,
  addInquiryComment,
  convertInquiryToOrder,
  reopenLegacyInquiry,
} from "@/app/actions/inquiry";

import { fields, prices, sizes } from "@/lib/workflow-data";

type Workspace = NonNullable<Awaited<ReturnType<typeof import("@/app/actions/inquiry").getFactoryInquiryWorkspace>>["data"]>;

interface Props {
  inquiry: Workspace["inquiry"];
  recipientId: string;
  recipient: Workspace["recipient"];
  responses: Workspace["responses"];
  comments: Workspace["comments"];
  activityEvents: Workspace["activityEvents"];
  teams: { id: string; name: string; seats: { userId: string }[] }[];
  teamId: string;
  management: boolean;
  teamMembers: Array<{ id: string; name: string; email: string; role: string }>;
  existingCostings: Workspace["costingSheets"];
  existingQuotations: Workspace["quotations"];
  currentUser: { canApprove: boolean; id: string; name: string; role: string };
}

export default function FactoryInquiryWorkspaceClient({
  inquiry,
  recipientId,
  recipient: initialRecipient,
  responses: initialResponses,
  comments: initialComments,
  activityEvents: initialEvents,
  teams, teamId, management, teamMembers,

  currentUser,
}: Props) {
  const router = useRouter();
  const [recipient, setRecipient] = useState(initialRecipient);
  const responses = initialResponses;
  const [comments, setComments] = useState(initialComments);

  const latestResponse = responses[0] || null;

  // Assignment state
  const [selectedTeam, setSelectedTeam] = useState(teamId);
  const [assignedUserId, setAssignedUserId] = useState<string>(recipient.assignedUserId || "");
  const [isAssigning, setIsAssigning] = useState(false);

  // Active Workspace View
  const [activeTab, setActiveTab] = useState<"COSTING_RESPONSE" | "BUYER_SPECS" | "MESSAGES" | "TIMELINE">("COSTING_RESPONSE");

  // -------------------------------------------------------------
  // INTERNAL COSTING STATE (Strictly Private to Factory)
  // -------------------------------------------------------------
  const costs = fields(latestResponse?.internalCosting);
  const [fabricCost, setFabricCost] = useState<number | "">(typeof costs.fabricCost === "number" ? costs.fabricCost : 2.85);
  const [trimsCost, setTrimsCost] = useState<number | "">(typeof costs.trimsCost === "number" ? costs.trimsCost : 0.65);
  const [laborCmCost, setLaborCmCost] = useState<number | "">(typeof costs.laborCmCost === "number" ? costs.laborCmCost : 1.40);
  const [washFinishCost, setWashFinishCost] = useState<number | "">(typeof costs.washFinishCost === "number" ? costs.washFinishCost : 0.45);
  const [overheadsCost, setOverheadsCost] = useState<number | "">(typeof costs.overheadsCost === "number" ? costs.overheadsCost : 0.35);
  const [marginPct, setMarginPct] = useState<number | "">(typeof costs.marginPct === "number" ? costs.marginPct : 15);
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
  const [currency] = useState<string>(latestResponse?.currency || inquiry.currency || "USD");
  const [moq, setMoq] = useState<number | "">(latestResponse?.moq ?? (inquiry.styles?.[0]?.requestedMoq || 1000));
  const [leadTimeDays, setLeadTimeDays] = useState<number | "">(latestResponse?.leadTimeDays ?? 45);
  const [sampleLeadTimeDays, setSampleLeadTimeDays] = useState<number | "">(latestResponse?.sampleLeadTimeDays ?? 10);
  const [paymentTerms] = useState<string>(
    latestResponse?.paymentTerms || inquiry.paymentTerms || "L/C at sight / 30 Days TT"
  );
  const [deliveryTerms, setDeliveryTerms] = useState<string>(
    latestResponse?.deliveryTerms || inquiry.incoterm || "FOB"
  );
  const [validityDays, setValidityDays] = useState<number>(latestResponse?.validityDays ?? 30);
  const [supplierNotes, setSupplierNotes] = useState<string>(latestResponse?.supplierNotes || "");

  // Style-by-style quote state
  const initialStyleQuotes = inquiry.styles?.map((s) => {
    const existing = prices(latestResponse?.styleQuotes).find(
      (sq) => sq.buyerStyleCode === s.buyerStyleCode || sq.styleId === s.id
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

  const [styleQuotes, setStyleQuotes] = useState<(Omit<typeof initialStyleQuotes[number], "unitPrice"> & {unitPrice: number | ""})[]>(initialStyleQuotes);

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
  const conversionDialog = useRef<HTMLDialogElement>(null);
  const [conversionError, setConversionError] = useState("");
  const [isConverting, setIsConverting] = useState(false);

  // Split Messaging State
  const [activeCommTab, setActiveCommTab] = useState<"INTERNAL" | "BUYER">("INTERNAL");
  const [commentMessage, setCommentMessage] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);

  const isOwner = currentUser.canApprove;
  const isMarketingOrMerch = currentUser.role !== "PRODUCTION_DEPARTMENT";

  const isAccepted = recipient.status === "ACCEPTED";
  const reopeningDialog = useRef<HTMLDialogElement>(null);
  const [reopening, setReopening] = useState(false);
  const [reopenError, setReopenError] = useState("");
  const acceptedQuote = responses.find(response => response.status === "ACCEPTED");
  const canConvert = isAccepted && inquiry.status === "ACCEPTED" && !inquiry.convertedOrderId &&
    !!acceptedQuote?.approvedAt && !!acceptedQuote.approvedByUserId && (acceptedQuote.quotedPrice ?? 0) > 0 && inquiry.styles.length > 0;
  const handleReopen = async () => {
    if (reopening) return;
    setReopening(true);
    setReopenError("");
    try {
      const result = await reopenLegacyInquiry(recipientId);
      if (!result.success) throw new Error(result.error);
      reopeningDialog.current?.close();
      toast.success("Inquiry reopened. Review all style prices before submitting.");
      router.refresh();
    } catch (error) {
      setReopenError(error instanceof Error ? error.message : "Could not reopen inquiry.");
      setReopening(false);
    }
  };
  const isChangesRequested = recipient.status === "CHANGES_REQUESTED" || recipient.status === "BUYER_CHANGE_REQUESTED";

  // Assignment Handler
  const handleAssign = async (userId: string) => {
    setAssignedUserId(userId);
    setIsAssigning(true);
    try {
      const res = await assignInquiryRecipient({ recipientId, assignedUserId: userId, teamId: selectedTeam, previous: initialRecipient.assignedUserId ?? "", previousTeam: teamId });
      if (res.error) throw new Error(res.error);
      toast.success("Inquiry assigned successfully!");
      const member = teamMembers.find((m) => m.id === userId);
      setRecipient((prev) => ({
        ...prev,
        assignedUserId: userId,
        assignedUser: member ? { id: userId, lastName: null, firstName: member.name, email: member.email } : prev.assignedUser,
        status: prev.status === "PENDING" ? "IN_PROGRESS" : prev.status,
      }));
      router.refresh();
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to assign inquiry");
    } finally {
      setIsAssigning(false);
    }
  };

  const buildDraftPayload = () => ({
    recipientId,
    previousRevision: latestResponse ? new Date(latestResponse.updatedAt).toISOString() : "",
    quotedPrice: Number(quotedPrice) || suggestedSellingPrice,
    currency,
    moq: Number(moq) || undefined,
    leadTimeDays: Number(leadTimeDays) || undefined,
    sampleLeadTimeDays: Number(sampleLeadTimeDays) || undefined,
    paymentTerms,
    deliveryTerms,
    validityDays: Number(validityDays) || 30,
    supplierNotes,
    styleQuotes: styleQuotes.map(row => ({ ...row, unitPrice: Number(row.unitPrice) })),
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
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to save draft");
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Handler: Employee submits for Management Approval
  const handleSubmitForApproval = async () => {
    setIsSubmittingApproval(true);
    try {
      // 1. Save draft first
      const saved = await saveSupplierResponseDraft(buildDraftPayload());
      if (saved.error || !saved.data) throw new Error(saved.error || "Save the quotation first.");

      // 2. Submit for approval
      const res = await submitSupplierResponseForApproval({ recipientId, revision: saved.data.revision, responseId: saved.data.id });
      if (res.error) throw new Error(res.error);
      toast.success("Submitted for Management Review & Signoff!");
      setRecipient((prev) => ({ ...prev, status: "AWAITING_APPROVAL" }));
      router.refresh();
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to submit for approval");
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  // Handler: Owner approves and sends to Buyer
  const handleOwnerApproveAndSend = async () => {
    setIsApproving(true);
    try {
      // 1. Save latest draft
      const saved = await saveSupplierResponseDraft(buildDraftPayload());
      if (saved.error || !saved.data) throw new Error(saved.error || "Save the quotation first.");

      // 2. Approve and submit
      const res = await approveAndSubmitSupplierResponse({
        recipientId,
        revision: saved.data.revision, responseId: saved.data.id,
        ownerNotes: ownerSignoffNotes || supplierNotes,
      });
      if (res.error) throw new Error(res.error);

      toast.success("Quotation approved and dispatched to Buyer!");
      setShowApprovalModal(false);
      setRecipient((prev) => ({ ...prev, status: "SUBMITTED" }));
      router.refresh();
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to approve quotation");
    } finally {
      setIsApproving(false);
    }
  };

  // Handler: Decline Inquiry
  const handleDeclineInquiry = async () => {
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
      setRecipient((prev) => ({
        ...prev,
        status: "DECLINED",
        declineReason,
        declineNotes,
      }));
      router.refresh();
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to decline inquiry");
    } finally {
      setIsDeclining(false);
    }
  };

  // Handler: Convert Accepted RFQ to Order
  const handleConvertToOrder = async () => {
    if (isConverting || !conversionDialog.current?.open) return;
    setConversionError("");
    setIsConverting(true);
    try {
      const res = await convertInquiryToOrder(inquiry.id, recipientId);
      if (res.error || !res.data) throw new Error(res.error || "Failed to convert to order.");
      conversionDialog.current?.close();
      toast.success("Production order created.");
      router.push(`/dashboard/orders/${res.data.orderId}`);
    } catch (err) {
      setConversionError((err instanceof Error && err.message) || "Failed to convert to order");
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
      const saved = res.data;
      if (saved) setComments(prev => [...prev, { ...saved, inquiryId: inquiry.id, authorUserId: currentUser.id }]);
      setCommentMessage("");
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to post message");
    } finally {
      setIsPostingComment(false);
    }
  };

  const internalComments = comments.filter((c) => c.isInternal);
  const buyerComments = comments.filter((c) => !c.isInternal);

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
            {teamMembers.length > 0 && !inquiry.convertedOrderId && recipient.status !== "CLOSED" && recipient.status !== "DECLINED" && (
              <div className="flex max-w-full flex-wrap items-center gap-1.5 bg-zinc-50 px-3 py-1.5 rounded-xl border border-zinc-200">
                {management && teams.length > 0 && <select aria-label="Responsible team" value={selectedTeam}
                  onChange={e => { setSelectedTeam(e.target.value); setAssignedUserId(""); }} disabled={isAssigning}>
                  <option value="">No team</option>
                  {teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
                </select>}
                <UserCheck className="w-3.5 h-3.5 text-zinc-500" />
                <select
                  aria-label="Responsible merchandiser" value={assignedUserId}
                  onChange={(e) => handleAssign(e.target.value)}
                  disabled={isAssigning}
                  className="min-w-0 max-w-full flex-1 text-xs font-bold bg-transparent border-none focus:outline-hidden text-zinc-800 cursor-pointer"
                >
                  <option disabled value="">Assign Merchandiser...</option>
                  {teamMembers.filter(m => !selectedTeam || teams.some(t => t.id === selectedTeam && t.seats.some(s => s.userId === m.id))).map((m) => (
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
            {!isAccepted && !inquiry.convertedOrderId && recipient.status !== "CLOSED" && recipient.status !== "DECLINED" && (
              <button
                onClick={handleSaveDraft}
                disabled={isSavingDraft}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                {isSavingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save Draft"}
              </button>
            )}

            {/* Submit for Management Review (Merchandiser) */}
            {!isAccepted && !inquiry.convertedOrderId && !isOwner && isMarketingOrMerch && recipient.status !== "AWAITING_APPROVAL" && recipient.status !== "CLOSED" && recipient.status !== "DECLINED" && (
              <button
                onClick={handleSubmitForApproval}
                disabled={isSubmittingApproval}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-purple-700 text-white hover:bg-purple-800 transition-all shadow-xs cursor-pointer"
              >
                Submit for Management Approval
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

            {canConvert && (
              <dialog
                ref={conversionDialog}
                aria-labelledby="convert-order-title"
                aria-describedby="convert-order-description"
                onCancel={(event) => { if (isConverting) event.preventDefault(); }}
                className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-zinc-200 bg-white p-0 text-zinc-950 shadow-2xl backdrop:bg-zinc-950/50 backdrop:backdrop-blur-sm"
              >
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="rounded-2xl bg-teal-50 p-3 text-teal-700">
                      <FileCheck2 className="size-6" aria-hidden="true" />
                    </div>
                    <button type="button" aria-label="Close confirmation" disabled={isConverting}
                      onClick={() => conversionDialog.current?.close()}
                      className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-40">
                      <X className="size-5" />
                    </button>
                  </div>
                  <div>
                    <h2 id="convert-order-title" className="text-xl font-bold tracking-tight">Create production order?</h2>
                    <p id="convert-order-description" className="mt-2 text-sm leading-6 text-zinc-600">
                      This will create a production order from the accepted quotation and open the new order.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-4 wrap-anywhere">
                    <p className="font-mono text-xs font-semibold text-teal-800">{inquiry.inquiryNumber}</p>
                    {inquiry.title && <p className="mt-1 text-sm font-semibold">{inquiry.title}</p>}
                  </div>
                  {conversionError && <p role="alert" className="text-sm text-red-700">{conversionError}</p>}
                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <button type="button" disabled={isConverting} onClick={() => conversionDialog.current?.close()}
                      className="rounded-xl border border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">
                      Cancel
                    </button>
                    <button type="button" disabled={isConverting} onClick={handleConvertToOrder}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60">
                      {isConverting && <Loader2 className="size-4 motion-safe:animate-spin" />}
                      {isConverting ? "Creating..." : "Create order"}
                    </button>
                  </div>
                </div>
              </dialog>
            )}
            {/* Convert to Order if Accepted */}
            {canConvert && (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  setConversionError("");
                  conversionDialog.current?.showModal();
                }}
                disabled={isConverting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-teal-700 text-white hover:bg-teal-800 shadow-sm transition-all cursor-pointer"
              >
                {isConverting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCheck2 className="w-3.5 h-3.5" />}
                Convert to Production Order
              </button>
            )}
          </div>
        </div>

        {isAccepted && !inquiry.convertedOrderId && !canConvert && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="status">
            <p className="font-bold">Quotation review required</p>
            <p className="mt-1">This inquiry is marked accepted, but {acceptedQuote ? "the approval, price or style details are incomplete." : "no accepted supplier response is linked."} Production cannot start until the quotation is verified.</p>
            {recipient.canReopen ? (
              <button type="button" className="mt-3 rounded-xl bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                onClick={() => reopeningDialog.current?.showModal()}>Review reopening options</button>
            ) : <p className="mt-1">Ask office management to review the quotation history.</p>}
          </div>
        )}
        {recipient.canReopen && (
          <dialog ref={reopeningDialog} aria-labelledby="reopen-title" onCancel={e => { if (reopening) e.preventDefault(); }}
            className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-6 text-sm text-zinc-700 shadow-2xl backdrop:bg-zinc-950/50 backdrop:backdrop-blur-sm">
            <h2 id="reopen-title" className="text-lg font-bold text-zinc-950">Reopen {inquiry.inquiryNumber} for pricing?</h2>
            <p className="my-4 leading-6">This returns the inquiry to In progress. The previous approval and acceptance stay in the history. Review the price for each style, then obtain fresh management approval and buyer acceptance before creating an order.</p>
            {reopenError && <p role="alert" className="mb-3 text-red-700">{reopenError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" disabled={reopening} onClick={() => reopeningDialog.current?.close()} className="rounded-xl border px-4 py-2">Cancel</button>
              <button type="button" disabled={reopening} onClick={handleReopen} className="rounded-xl bg-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-60">
                {reopening ? "Reopening..." : "Reopen for pricing"}
              </button>
            </div>
          </dialog>
        )}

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
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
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
            {inquiry.styles?.map((style, idx: number) => (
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

                {style.sizeBreakdown != null && (
                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/60 space-y-1.5">
                    <span className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider block">
                      Size Breakdown Matrix
                    </span>
                    <div className="flex flex-wrap gap-2 font-mono">
                      {Object.entries(sizes(style.sizeBreakdown)).map(([size, qty]) => (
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
                {inquiry.attachments?.map((att) => (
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
              (activeCommTab === "INTERNAL" ? internalComments : buyerComments).map((c) => (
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
            {initialEvents.map((event) => (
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
                  <h3 className="text-sm font-black text-zinc-950">Management Approval &amp; Quotation Dispatch</h3>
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
              <label className="block font-bold text-zinc-700">Management Closing Remarks (Optional)</label>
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
