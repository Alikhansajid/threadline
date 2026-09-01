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
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  assignInquiry,
  submitInquiryForApproval,
  requestInquiryChanges,
  approveInquiry,
  addInquiryComment,
  convertInquiryToOrder,
} from "@/app/actions/inquiry";

interface Props {
  inquiry: any;
  teamMembers: Array<{ id: string; name: string; email: string; role: string }>;
  existingCostings: any[];
  existingQuotations: any[];
  currentUser: { id: string; name: string; role: string };
}

export default function FactoryInquiryWorkspaceClient({
  inquiry: initialInquiry,
  teamMembers,
  existingCostings,
  existingQuotations,
  currentUser,
}: Props) {
  const router = useRouter();
  const [inquiry, setInquiry] = useState(initialInquiry);

  // File Preview Modal state
  const [previewFile, setPreviewFile] = useState<{ url: string; name: string; type?: string } | null>(null);

  // Assignment state
  const [assignedUserId, setAssignedUserId] = useState<string>(inquiry.assignedUserId || "");
  const [isAssigning, setIsAssigning] = useState(false);

  // Approval state
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [ownerNotes, setOwnerNotes] = useState("");
  const [selectedQuotationId, setSelectedQuotationId] = useState<string>(
    inquiry.quotations?.[0]?.id || existingQuotations[0]?.id || ""
  );
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);

  // Conversion state
  const [isConverting, setIsConverting] = useState(false);

  // Split Messaging state
  const [activeCommTab, setActiveCommTab] = useState<"INTERNAL" | "BUYER" | "TIMELINE">("INTERNAL");
  const [commentMessage, setCommentMessage] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);

  const isOwner = currentUser.role === "OWNER";
  const isMarketingOrMerch = currentUser.role === "MARKETING_DEPARTMENT" || isOwner;
  const isAwaitingApproval = inquiry.status === "AWAITING_APPROVAL";
  const isAccepted = inquiry.status === "ACCEPTED";
  const isClosed = inquiry.status === "CLOSED";

  // Assignment Handler
  const handleAssign = async (userId: string) => {
    setAssignedUserId(userId);
    setIsAssigning(true);
    try {
      const res = await assignInquiry({ inquiryId: inquiry.id, assignedUserId: userId });
      if (res.error) throw new Error(res.error);
      toast.success("Inquiry assigned successfully!");
      const member = teamMembers.find((m) => m.id === userId);
      setInquiry((prev: any) => ({
        ...prev,
        assignedUserId: userId,
        assignedUser: member ? { firstName: member.name, email: member.email } : prev.assignedUser,
        status: prev.status === "SUBMITTED" ? "ASSIGNED" : prev.status,
      }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to assign inquiry");
    } finally {
      setIsAssigning(false);
    }
  };

  // Submit for Approval
  const handleSubmitForApproval = async () => {
    if (!confirm("Are you sure costing and quotation are ready for Owner review?")) return;
    setIsSubmittingApproval(true);
    try {
      const res = await submitInquiryForApproval(inquiry.id);
      if (res.error) throw new Error(res.error);
      toast.success("Submitted for Owner Approval!");
      setInquiry((prev: any) => ({ ...prev, status: "AWAITING_APPROVAL" }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to submit for approval");
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  // Owner Approve & Send
  const handleOwnerApprove = async () => {
    if (!selectedQuotationId) {
      toast.error("Please select a quotation revision to approve.");
      return;
    }
    setIsApproving(true);
    try {
      const res = await approveInquiry({
        inquiryId: inquiry.id,
        quotationId: selectedQuotationId,
        ownerNotes,
      });
      if (res.error) throw new Error(res.error);
      toast.success("Quotation approved and dispatched to Buyer!");
      setShowApprovalModal(false);
      setInquiry((prev: any) => ({ ...prev, status: "SENT_TO_BUYER" }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to approve quotation");
    } finally {
      setIsApproving(false);
    }
  };

  // Owner Request Changes
  const handleOwnerRequestChanges = async () => {
    if (!rejectReason.trim()) {
      toast.error("Please provide internal feedback for the employee.");
      return;
    }
    setIsRejecting(true);
    try {
      const res = await requestInquiryChanges({
        inquiryId: inquiry.id,
        notes: rejectReason,
      });
      if (res.error) throw new Error(res.error);
      toast.success("Returned to employee with feedback.");
      setShowRejectModal(false);
      setInquiry((prev: any) => ({ ...prev, status: "CHANGES_REQUESTED" }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to request changes");
    } finally {
      setIsRejecting(false);
    }
  };

  // Convert to Order
  const handleConvertToOrder = async () => {
    if (!confirm("Convert this accepted RFQ into an active export production order?")) return;
    setIsConverting(true);
    try {
      const res = await convertInquiryToOrder(inquiry.id);
      if (res.error || !res.data) throw new Error(res.error || "Failed to convert inquiry to order.");
      toast.success("Successfully converted to Production Order!");
      router.push(`/dashboard/orders/${res.data.orderId}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to convert to order");
      setIsConverting(false);
    }
  };

  // Add Comment (Internal vs Buyer)
  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentMessage.trim()) return;
    setIsPostingComment(true);
    const isInternal = activeCommTab === "INTERNAL";

    try {
      const res = await addInquiryComment({
        inquiryId: inquiry.id,
        message: commentMessage,
        isInternal,
      });
      if (res.error) throw new Error(res.error);
      toast.success(isInternal ? "Internal note added" : "Message sent to buyer");
      setInquiry((prev: any) => ({
        ...prev,
        comments: [
          ...prev.comments,
          {
            id: `temp-${Date.now()}`,
            authorUserId: currentUser.id,
            authorName: currentUser.name,
            authorRole: currentUser.role,
            message: commentMessage,
            isInternal,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      setCommentMessage("");
    } catch (err: any) {
      toast.error(err.message || "Failed to post comment");
    } finally {
      setIsPostingComment(false);
    }
  };

  const internalComments = inquiry.comments?.filter((c: any) => c.isInternal) || [];
  const buyerComments = inquiry.comments?.filter((c: any) => !c.isInternal) || [];

  return (
    <div className="space-y-6 pb-20">
      {/* Top Header & Actions Bar */}
      <div className="bg-white p-5 rounded-2xl border border-[#D4E4C1] shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/inquiries"
              className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-black text-zinc-950">{inquiry.inquiryNumber}</span>
                <span className="text-xs text-zinc-400">•</span>
                <span className="text-xs font-bold text-emerald-800">{inquiry.buyerName}</span>
                <span className="text-xs text-zinc-400">•</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
                  {inquiry.status.replace(/_/g, " ")}
                </span>
                {inquiry.priority === "URGENT" && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                    URGENT
                  </span>
                )}
              </div>
              <h1 className="text-lg font-extrabold text-zinc-950 mt-0.5">{inquiry.title}</h1>
            </div>
          </div>

          {/* Action Area */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Assignee Picker */}
            <div className="flex items-center gap-1.5 bg-zinc-50 px-3 py-1.5 rounded-xl border border-zinc-200">
              <UserCheck className="w-4 h-4 text-zinc-500" />
              <span className="text-xs font-bold text-zinc-600">Assign:</span>
              <select
                value={assignedUserId}
                disabled={!isMarketingOrMerch || isAssigning}
                onChange={(e) => handleAssign(e.target.value)}
                className="text-xs font-semibold bg-transparent border-0 focus:ring-0 p-0 text-zinc-900 cursor-pointer"
              >
                <option value="">Choose Employee</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role.replace(/_/g, " ")})
                  </option>
                ))}
              </select>
            </div>

            {/* Employee Actions */}
            {isMarketingOrMerch && !isAwaitingApproval && !isAccepted && !isClosed && (
              <>
                <Link
                  href={`/dashboard/costing/new?inquiryId=${inquiry.id}&customer=${encodeURIComponent(
                    inquiry.buyerName
                  )}&style=${encodeURIComponent(
                    inquiry.styles?.[0]?.buyerStyleCode || "STYLE-1"
                  )}&qty=${inquiry.targetTotalQty || 1000}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#E2F0CC] text-[#011207] hover:bg-[#D4E4C1] transition-colors"
                >
                  <Calculator className="w-3.5 h-3.5 text-[#3D5A2B]" /> Create Costing
                </Link>

                <button
                  onClick={handleSubmitForApproval}
                  disabled={isSubmittingApproval}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-[#011207] text-white hover:bg-zinc-800 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {isSubmittingApproval ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Submit for Owner Signoff
                </button>
              </>
            )}

            {/* Owner Review Controls */}
            {isOwner && isAwaitingApproval && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowRejectModal(true)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 cursor-pointer"
                >
                  Request Changes
                </button>
                <button
                  onClick={() => setShowApprovalModal(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 active:scale-95 cursor-pointer"
                >
                  <Check className="w-4 h-4" /> Approve & Send Quotation
                </button>
              </div>
            )}

            {/* Downstream Conversion */}
            {isAccepted && (
              <button
                onClick={handleConvertToOrder}
                disabled={isConverting}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-extrabold bg-teal-600 text-white hover:bg-teal-700 shadow-sm shadow-teal-600/20 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isConverting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Convert to Production Order
              </button>
            )}

            {isClosed && inquiry.convertedOrderId && (
              <Link
                href={`/dashboard/orders/${inquiry.convertedOrderId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-950 text-white hover:bg-zinc-800"
              >
                View Production Order →
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Workspace Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Panel: Buyer Specifications (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Requested Styles List */}
          <div className="bg-white rounded-2xl border border-[#D4E4C1] p-5 shadow-2xs">
            <h2 className="text-xs font-extrabold text-[#011207] uppercase tracking-wider mb-4 flex items-center justify-between">
              <span>Requested Product Styles ({inquiry.styles?.length || 0})</span>
              <span className="text-[#3D5A2B] font-bold">
                Total: {Number(inquiry.targetTotalQty || 0).toLocaleString()} pcs
              </span>
            </h2>

            <div className="space-y-4">
              {inquiry.styles?.map((style: any, idx: number) => (
                <div key={style.id || idx} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-200/60 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-zinc-950">{style.buyerStyleCode}</span>
                      <span className="font-bold text-zinc-800">{style.productName}</span>
                    </div>
                    <span className="font-extrabold text-emerald-700">
                      {Number(style.quantity || 0).toLocaleString()} pcs
                    </span>
                  </div>

                  <p className="text-zinc-600 mb-2">{style.garmentDescription}</p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-zinc-500 bg-white p-2.5 rounded-lg border border-zinc-100 mb-2">
                    <div>
                      <span className="font-semibold text-zinc-700">Fabric:</span> {style.fabricComposition || "—"}
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-700">Type:</span> {style.fabricType || "—"}
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-700">GSM:</span> {style.gsm || "—"}
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-700">Color:</span> {style.color || "—"}
                    </div>
                  </div>

                  {/* Size Breakdown */}
                  {style.sizeBreakdown && typeof style.sizeBreakdown === "object" && (
                    <div className="text-[10px] text-zinc-500 pt-1 flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-zinc-700">Sizes:</span>
                      {Object.entries(style.sizeBreakdown).map(([size, qty]: any) => (
                        <span key={size} className="bg-zinc-200/70 px-2 py-0.5 rounded font-mono">
                          {size}: <strong>{qty}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Commercial & Logistics Requirements */}
          <div className="bg-white rounded-2xl border border-[#D4E4C1] p-5 shadow-2xs grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Incoterm</span>
              <p className="font-bold text-zinc-900 mt-0.5">{inquiry.incoterm || "FOB"}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Payment Terms</span>
              <p className="font-bold text-zinc-900 mt-0.5">{inquiry.paymentTerms || "Standard"}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Required Ex-Factory</span>
              <p className="font-bold text-zinc-900 mt-0.5">
                {inquiry.requiredExFactoryDate
                  ? new Date(inquiry.requiredExFactoryDate).toLocaleDateString()
                  : "Flexible"}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Destination</span>
              <p className="font-bold text-zinc-900 mt-0.5">
                {inquiry.destinationCountry} {inquiry.destinationPort ? `(${inquiry.destinationPort})` : ""}
              </p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Buyer Email</span>
              <p className="font-bold text-zinc-900 mt-0.5">{inquiry.buyerEmail}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Currency</span>
              <p className="font-bold text-zinc-900 mt-0.5">{inquiry.currency}</p>
            </div>
          </div>

          {/* Buyer Attachments */}
          {inquiry.attachments && inquiry.attachments.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#D4E4C1] p-5 shadow-2xs">
              <h3 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider mb-3">
                Buyer Attachments & Tech Packs
              </h3>
              <div className="space-y-2">
                {inquiry.attachments.map((att: any) => {
                  const fileUrl = att.id
                    ? `/api/documents/inquiries/${att.id}`
                    : att.r2Key?.startsWith("http")
                    ? att.r2Key
                    : `/uploads/${att.r2Key}`;

                  return (
                    <div
                      key={att.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs hover:border-[#8BC53D]/50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-zinc-900 truncate" title={att.fileName}>
                            {att.fileName}
                          </p>
                          <p className="text-[10px] text-zinc-400 font-mono">
                            {(att.fileSize / 1024).toFixed(0)} KB • {att.fileType?.split("/")[1]?.toUpperCase() || "FILE"}
                          </p>
                        </div>
                      </div>

                      {/* Action buttons: Preview & Download */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewFile({ url: fileUrl, name: att.fileName, type: att.fileType })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-100 font-semibold text-zinc-700 text-[11px] transition-colors shadow-2xs cursor-pointer"
                          title="Preview Document"
                        >
                          <Eye className="w-3.5 h-3.5 text-zinc-600" />
                          <span>Preview</span>
                        </button>
                        <a
                          href={fileUrl}
                          download={att.fileName}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#8BC53D] hover:bg-[#7cb434] font-bold text-[#011207] text-[11px] transition-colors shadow-2xs cursor-pointer"
                          title="Download Document"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Factory Workspace, Economics & Segregated Messaging (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Linked Costings & Economics (INTERNAL ONLY) */}
          <div className="bg-white rounded-2xl border border-[#D4E4C1] p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-zinc-400" /> Factory Costing Sheets (Internal)
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                Hidden from Buyer
              </span>
            </div>

            {inquiry.costingSheets?.length === 0 ? (
              <div className="text-center py-4 bg-zinc-50 rounded-xl border border-dashed border-zinc-200">
                <p className="text-xs text-zinc-500">No costing sheet linked yet.</p>
                <Link
                  href={`/dashboard/costing/new?inquiryId=${inquiry.id}&customer=${encodeURIComponent(
                    inquiry.buyerName
                  )}&style=${encodeURIComponent(
                    inquiry.styles?.[0]?.buyerStyleCode || "STYLE-1"
                  )}&qty=${inquiry.targetTotalQty || 1000}`}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#3D5A2B] hover:underline"
                >
                  <Calculator className="w-3.5 h-3.5" /> Launch Costing Engine →
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {inquiry.costingSheets?.map((sheet: any) => (
                  <div
                    key={sheet.id}
                    className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs flex items-center justify-between"
                  >
                    <div>
                      <span className="font-mono font-bold text-zinc-900">{sheet.sheetNumber}</span>
                      <p className="text-[11px] text-zinc-500">{sheet.styleDescription}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-zinc-900">${sheet.totalCost?.toFixed(2)} / pc</p>
                      <span className="text-[10px] font-extrabold text-emerald-700">
                        {sheet.profitPct ? `${(sheet.profitPct * 100).toFixed(1)}% Margin` : "Draft"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Linked Quotations */}
          <div className="bg-white rounded-2xl border border-[#D4E4C1] p-5 shadow-2xs">
            <h3 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider mb-3">
              Generated Quotations & Versioning
            </h3>
            {inquiry.quotations?.length === 0 ? (
              <p className="text-xs text-zinc-500 py-3 text-center">No quotation generated yet.</p>
            ) : (
              <div className="space-y-3">
                {inquiry.quotations?.map((quote: any) => (
                  <div key={quote.id} className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-zinc-950">{quote.quotationNumber}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {quote.status}
                      </span>
                    </div>
                    {quote.revisions?.map((rev: any) => (
                      <div key={rev.revisionNumber} className="bg-white p-2.5 rounded-lg border border-zinc-100">
                        <span className="text-[11px] font-bold text-zinc-700">Revision #{rev.revisionNumber}</span>
                        <div className="mt-1 space-y-1">
                          {rev.slabs?.map((s: any, idx: number) => (
                            <div key={idx} className="flex items-center justify-between text-[11px]">
                              <span className="text-zinc-500">
                                {s.minQuantity.toLocaleString()} {s.maxQuantity ? `- ${s.maxQuantity.toLocaleString()}` : "+"} pcs:
                              </span>
                              <span className="font-bold text-emerald-700">${s.unitPriceUSD.toFixed(2)} USD</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Segregated Communication & Audit Box */}
          <div className="bg-white rounded-2xl border border-[#D4E4C1] p-5 shadow-2xs flex flex-col h-[520px]">
            {/* Tabs */}
            <div className="flex items-center gap-1 pb-3 border-b border-zinc-100">
              <button
                onClick={() => setActiveCommTab("INTERNAL")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  activeCommTab === "INTERNAL"
                    ? "bg-zinc-950 text-white shadow-xs"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                <Lock className="w-3 h-3 text-amber-400" /> Internal Notes ({internalComments.length})
              </button>
              <button
                onClick={() => setActiveCommTab("BUYER")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  activeCommTab === "BUYER"
                    ? "bg-zinc-950 text-white shadow-xs"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                <Globe className="w-3 h-3 text-emerald-400" /> Buyer Chat ({buyerComments.length})
              </button>
              <button
                onClick={() => setActiveCommTab("TIMELINE")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  activeCommTab === "TIMELINE"
                    ? "bg-zinc-950 text-white shadow-xs"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                <Clock className="w-3 h-3" /> Timeline
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1 text-xs">
              {activeCommTab === "INTERNAL" && (
                <>
                  <div className="p-2.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200/80 text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5 inline mr-1 text-amber-700" />
                    Internal notes are strictly confidential to the factory team and never exposed to the buyer.
                  </div>
                  {internalComments.length === 0 ? (
                    <p className="text-zinc-400 text-center py-8">No internal notes posted yet.</p>
                  ) : (
                    internalComments.map((c: any) => (
                      <div key={c.id} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/90 text-xs">
                        <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-1">
                          <span className="font-bold text-zinc-800">{c.authorName} ({c.authorRole})</span>
                          <span>{new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                        <p className="text-zinc-800">{c.message}</p>
                      </div>
                    ))
                  )}
                </>
              )}

              {activeCommTab === "BUYER" && (
                <>
                  {buyerComments.length === 0 ? (
                    <p className="text-zinc-400 text-center py-8">No messages exchanged with buyer yet.</p>
                  ) : (
                    buyerComments.map((c: any) => {
                      const isFactory = c.authorRole !== "BUYER";
                      return (
                        <div key={c.id} className={`flex flex-col ${isFactory ? "items-end" : "items-start"}`}>
                          <div className="flex items-center gap-1.5 mb-1 text-[10px] text-zinc-400">
                            <span className="font-bold text-zinc-700">{c.authorName}</span>
                            <span>•</span>
                            <span>{new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          </div>
                          <div
                            className={`p-3 rounded-2xl max-w-[85%] text-xs ${
                              isFactory
                                ? "bg-emerald-600 text-white rounded-br-xs"
                                : "bg-zinc-100 text-zinc-800 rounded-bl-xs"
                            }`}
                          >
                            {c.message}
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {activeCommTab === "TIMELINE" && (
                <div className="space-y-3">
                  {inquiry.activityEvents?.map((event: any) => (
                    <div key={event.id} className="flex items-start gap-2.5 text-xs">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                      <div>
                        <p className="font-bold text-zinc-900">{event.action.replace(/_/g, " ")}</p>
                        <span className="text-[10px] text-zinc-400">
                          {event.actorName} ({event.actorRole}) • {new Date(event.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Input Form (if Internal or Buyer tab) */}
            {activeCommTab !== "TIMELINE" && (
              <form onSubmit={handlePostComment} className="pt-3 border-t border-zinc-100 flex gap-2">
                <input
                  type="text"
                  placeholder={
                    activeCommTab === "INTERNAL" ? "Add private internal note..." : "Send message to buyer..."
                  }
                  value={commentMessage}
                  onChange={(e) => setCommentMessage(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden font-medium"
                />
                <button
                  type="submit"
                  disabled={isPostingComment || !commentMessage.trim()}
                  className="p-2 rounded-xl bg-[#011207] text-white hover:bg-zinc-800 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  {isPostingComment ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Owner Signoff & Approval Modal */}
      {showApprovalModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-zinc-200 space-y-4">
            <h3 className="text-base font-extrabold text-zinc-950">Approve & Send Quotation to Buyer</h3>
            <p className="text-xs text-zinc-500">
              Creating an approved response generates an immutable snapshot and dispatches quotation details to the overseas buyer.
            </p>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Select Quotation Version</label>
              <select
                value={selectedQuotationId}
                onChange={(e) => setSelectedQuotationId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              >
                {inquiry.quotations?.map((q: any) => (
                  <option key={q.id} value={q.id}>
                    {q.quotationNumber} — Rev #{q.revisions?.[0]?.revisionNumber || 1} (${q.revisions?.[0]?.slabs?.[0]?.unitPriceUSD?.toFixed(2)} USD)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Owner Message / Notes to Buyer</label>
              <textarea
                rows={3}
                placeholder="e.g. Quotation approved based on 100% combed ringspun cotton with bio-wash. Production lead time 45 days ex-factory..."
                value={ownerNotes}
                onChange={(e) => setOwnerNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowApprovalModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleOwnerApprove}
                disabled={isApproving}
                className="px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
              >
                {isApproving ? "Dispatched..." : "Signoff & Send to Buyer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Owner Request Changes Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-zinc-200 space-y-4">
            <h3 className="text-base font-extrabold text-zinc-950">Return for Revisions</h3>
            <p className="text-xs text-zinc-500">
              Provide internal feedback to the assigned employee (merchandiser) explaining what needs adjustment.
            </p>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Revision Instructions *</label>
              <textarea
                rows={3}
                placeholder="e.g. Target profit margin is too low at 8%, please re-negotiate knitting rate or adjust wastage assumptions to achieve 12%..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleOwnerRequestChanges}
                disabled={isRejecting || !rejectReason.trim()}
                className="px-5 py-2 rounded-xl text-xs font-extrabold bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-50"
              >
                {isRejecting ? "Submitting..." : "Send Revision Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attachment Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-[#011207]/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-5xl h-[85vh] rounded-2xl shadow-2xl border border-zinc-200 flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 bg-[#F8FBF4]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-zinc-950 truncate" title={previewFile.name}>
                    {previewFile.name}
                  </h3>
                  <p className="text-[11px] text-zinc-500 font-mono">Attachment Preview</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.name}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#8BC53D] hover:bg-[#7cb434] text-[#011207] font-bold text-xs transition-colors shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
                  title="Close Preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 bg-zinc-100 p-2 sm:p-4 overflow-hidden flex items-center justify-center">
              {previewFile.name.toLowerCase().endsWith(".pdf") || previewFile.type?.includes("pdf") ? (
                <iframe
                  src={`${previewFile.url}#toolbar=1`}
                  className="w-full h-full rounded-xl bg-white shadow-sm border border-zinc-200"
                  title={previewFile.name}
                />
              ) : previewFile.name.toLowerCase().match(/\.(jpg|jpeg|png|webp|gif|svg)$/i) || previewFile.type?.startsWith("image/") ? (
                <div className="w-full h-full flex items-center justify-center p-4 overflow-auto bg-white rounded-xl border border-zinc-200">
                  <img
                    src={previewFile.url}
                    alt={previewFile.name}
                    className="max-w-full max-h-full object-contain rounded-lg shadow-sm"
                  />
                </div>
              ) : (
                <div className="text-center p-8 bg-white rounded-2xl border border-zinc-200 max-w-md shadow-sm">
                  <FileText className="w-12 h-12 text-zinc-400 mx-auto mb-3" />
                  <h4 className="font-bold text-sm text-zinc-900 mb-1">{previewFile.name}</h4>
                  <p className="text-xs text-zinc-500 mb-4">
                    In-browser inline preview is not available for this file type. You can download the file to view it locally.
                  </p>
                  <a
                    href={previewFile.url}
                    download={previewFile.name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8BC53D] hover:bg-[#7cb434] text-[#011207] font-bold text-xs shadow-xs"
                  >
                    <Download className="w-4 h-4" />
                    Download File
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
