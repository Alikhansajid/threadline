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
  MessageSquare,
  Send,
  Loader2,
  Calendar,
  Sparkles,
  HelpCircle,
  Package,
  Layers,
  ChevronRight,
  ExternalLink,
  DollarSign,
  Download,
  Eye,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  buyerAcceptInquiry,
  buyerRequestChanges,
  addInquiryComment,
} from "@/app/actions/inquiry";
import { PortalToggle } from "@/components/PortalToggle";

interface Props {
  inquiry: any;
  currentUserId: string;
  hasFactoryOrg?: boolean;
  userRole?: string | null;
  orgName?: string;
}

export default function BuyerInquiryDetailClient({
  inquiry: initialInquiry,
  currentUserId,
  hasFactoryOrg,
  userRole,
  orgName,
}: Props) {
  const router = useRouter();
  const [inquiry, setInquiry] = useState(initialInquiry);
  const [previewFile, setPreviewFile] = useState<{ url: string; name: string; type?: string } | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isRequestingChanges, setIsRequestingChanges] = useState(false);
  const [showChangeModal, setShowChangeModal] = useState(false);
  const [changeNotes, setChangeNotes] = useState("");
  const [changePrice, setChangePrice] = useState("");
  const [changeQty, setChangeQty] = useState("");
  const [changeDelivery, setChangeDelivery] = useState("");

  const [message, setMessage] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);

  const latestApproval = inquiry.approvalSnapshots?.[0];
  const isApprovedOrSent = inquiry.status === "SENT_TO_BUYER" || inquiry.status === "APPROVED";
  const isAccepted = inquiry.status === "ACCEPTED" || inquiry.status === "CLOSED";

  const handleAccept = async () => {
    if (!confirm("Are you ready to accept this factory quotation and proceed toward production?")) return;
    setIsAccepting(true);
    try {
      const res = await buyerAcceptInquiry(inquiry.id);
      if (res.error) throw new Error(res.error);
      toast.success("Quotation accepted successfully!");
      setInquiry((prev: any) => ({ ...prev, status: "ACCEPTED" }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to accept quotation");
    } finally {
      setIsAccepting(false);
    }
  };

  const handleSendChangeRequest = async () => {
    if (!changeNotes.trim()) {
      toast.error("Please provide comments describing the requested changes.");
      return;
    }
    setIsRequestingChanges(true);
    try {
      const res = await buyerRequestChanges({
        inquiryId: inquiry.id,
        notes: changeNotes,
        requestedPrice: changePrice ? parseFloat(changePrice) : undefined,
        requestedQuantity: changeQty ? parseInt(changeQty) : undefined,
        requestedDeliveryDate: changeDelivery || undefined,
      });
      if (res.error) throw new Error(res.error);
      toast.success("Change request submitted to factory!");
      setShowChangeModal(false);
      setInquiry((prev: any) => ({ ...prev, status: "BUYER_CHANGE_REQUESTED" }));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to submit change request");
    } finally {
      setIsRequestingChanges(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setIsPostingComment(true);
    try {
      const res = await addInquiryComment({
        inquiryId: inquiry.id,
        message,
        isInternal: false,
      });
      if (res.error) throw new Error(res.error);
      toast.success("Message sent");
      setInquiry((prev: any) => ({
        ...prev,
        comments: [
          ...prev.comments,
          {
            id: `temp-${Date.now()}`,
            authorUserId: currentUserId,
            authorName: prev.buyerName,
            authorRole: "BUYER",
            message,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      setMessage("");
    } catch (err: any) {
      toast.error(err.message || "Failed to post message");
    } finally {
      setIsPostingComment(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-24">
      {/* Top Header */}
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/buyer-portal/inquiries"
              className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-black text-zinc-950">{inquiry.inquiryNumber}</span>
                <span className="text-xs text-zinc-400">•</span>
                <span className="text-xs font-semibold text-zinc-700">{inquiry.organization?.name}</span>
              </div>
              <h1 className="text-base font-extrabold text-zinc-950">{inquiry.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {hasFactoryOrg && (
              <div className="hidden sm:block">
                <PortalToggle role={userRole} />
              </div>
            )}
            {isApprovedOrSent && !isAccepted && (
              <>
                <button
                  onClick={() => setShowChangeModal(true)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  Request Changes
                </button>
                <button
                  onClick={handleAccept}
                  disabled={isAccepting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isAccepting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  Accept Quotation
                </button>
              </>
            )}

            {isAccepted && inquiry.convertedOrderId && (
              <Link
                href={`/buyer-portal/orders/${inquiry.convertedOrderId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-zinc-950 text-white hover:bg-zinc-800 transition-all shadow-xs"
              >
                Track Production Order <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Status Callout Banner */}
        {isAccepted ? (
          <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-black text-emerald-950">Quotation Accepted</h3>
              <p className="text-xs text-emerald-800 mt-0.5">
                You have formally approved the factory quotation. The factory merchandiser will set up the bulk production schedule and issue the formal purchase order.
              </p>
              {inquiry.convertedOrderId && (
                <div className="mt-3">
                  <Link
                    href={`/buyer-portal/orders/${inquiry.convertedOrderId}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900 underline underline-offset-4 hover:text-emerald-700"
                  >
                    View Live Order Milestones →
                  </Link>
                </div>
              )}
            </div>
          </div>
        ) : isApprovedOrSent ? (
          <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-lg shadow-emerald-700/10 relative overflow-hidden">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-white/20 text-emerald-100 backdrop-blur-md mb-3">
                  <Sparkles className="w-3.5 h-3.5" /> Approved Factory Quotation Ready
                </span>
                <h2 className="text-2xl font-black tracking-tight">
                  ${latestApproval?.approvedPrice?.toFixed(2)}{" "}
                  <span className="text-base font-semibold text-emerald-100">{latestApproval?.currency || "USD"}</span>
                </h2>
                <p className="text-xs text-emerald-100/90 mt-1">
                  Terms: {latestApproval?.approvedDeliveryTerms || "FOB"} • Approved by Factory Management
                </p>
                {latestApproval?.ownerNotes && (
                  <p className="text-xs bg-black/20 p-2.5 rounded-xl mt-3 max-w-xl text-emerald-50">
                    "{latestApproval.ownerNotes}"
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowChangeModal(true)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all cursor-pointer"
                >
                  Request Changes
                </button>
                <button
                  onClick={handleAccept}
                  disabled={isAccepting}
                  className="px-6 py-2.5 rounded-xl text-xs font-black bg-white text-emerald-900 hover:bg-emerald-50 shadow-md transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {isAccepting ? "Processing..." : "Accept Quotation"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex items-center gap-3.5 text-xs text-amber-900">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Status: {inquiry.status.replace(/_/g, " ")}.</strong> Your inquiry is currently being evaluated by factory merchandisers. Commercial quotation and pricing will appear here upon management approval.
            </span>
          </div>
        )}

        {/* Two Column Specs & Chat */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left Column: Styles & Specs */}
          <div className="md:col-span-2 space-y-6">
            {/* Styles Breakdown */}
            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs">
              <h2 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider mb-4 flex items-center justify-between">
                <span>Requested Styles ({inquiry.styles?.length || 0})</span>
                <span className="text-emerald-700 font-bold">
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

                    {/* Size Breakdown Matrix */}
                    {style.sizeBreakdown && typeof style.sizeBreakdown === "object" && (
                      <div className="text-[10px] text-zinc-500 pt-1 flex items-center gap-3 flex-wrap">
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

            {/* Commercial & Technical Summary */}
            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Incoterm</span>
                <p className="font-bold text-zinc-900 mt-0.5">{inquiry.incoterm || "FOB"}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Payment Terms</span>
                <p className="font-bold text-zinc-900 mt-0.5">{inquiry.paymentTerms || "Standard"}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Ex-Factory Date</span>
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
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Priority</span>
                <p className="font-bold text-zinc-900 mt-0.5">{inquiry.priority}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Attachments</span>
                <p className="font-bold text-zinc-900 mt-0.5">{inquiry.attachments?.length || 0} Files</p>
              </div>
            </div>

            {/* Attachments List */}
            {inquiry.attachments && inquiry.attachments.length > 0 && (
              <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs">
                <h3 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider mb-3">
                  Technical Documents & Tech Packs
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

                        {/* Action buttons */}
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

          {/* Right Column: Conversation & Timeline */}
          <div className="space-y-6">
            {/* Conversation with Factory */}
            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs flex flex-col h-[480px]">
              <h3 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider pb-3 border-b border-zinc-100 flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                Factory Conversation
              </h3>

              {/* Messages list */}
              <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1 text-xs">
                {inquiry.comments?.length === 0 ? (
                  <p className="text-zinc-400 text-center py-8">No messages yet. Send a note to the factory team.</p>
                ) : (
                  inquiry.comments?.map((comment: any) => {
                    const isMe = comment.authorUserId === currentUserId || comment.authorRole === "BUYER";
                    return (
                      <div
                        key={comment.id}
                        className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                      >
                        <div className="flex items-center gap-1.5 mb-1 text-[10px] text-zinc-400">
                          <span className="font-bold text-zinc-700">{comment.authorName}</span>
                          <span>•</span>
                          <span>{new Date(comment.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                        <div
                          className={`p-3 rounded-2xl max-w-[85%] text-xs ${
                            isMe
                              ? "bg-emerald-600 text-white rounded-br-xs"
                              : "bg-zinc-100 text-zinc-800 rounded-bl-xs"
                          }`}
                        >
                          {comment.message}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Chat Input */}
              <form onSubmit={handlePostComment} className="pt-3 border-t border-zinc-100 flex gap-2">
                <input
                  type="text"
                  placeholder="Ask a question or send note..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
                />
                <button
                  type="submit"
                  disabled={isPostingComment || !message.trim()}
                  className="p-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  {isPostingComment ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            </div>

            {/* Timeline */}
            <div className="bg-white rounded-2xl border border-zinc-200/80 p-5 shadow-xs">
              <h3 className="text-xs font-extrabold text-zinc-950 uppercase tracking-wider mb-3">
                Inquiry Activity Timeline
              </h3>
              <div className="space-y-3">
                {inquiry.activityEvents?.map((event: any) => (
                  <div key={event.id} className="flex items-start gap-2.5 text-xs">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <div>
                      <p className="font-bold text-zinc-900">{event.action.replace(/_/g, " ")}</p>
                      <p className="text-[10px] text-zinc-400">
                        {new Date(event.createdAt).toLocaleDateString()} {new Date(event.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Request Changes Modal */}
      {showChangeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-zinc-200 space-y-4">
            <h3 className="text-base font-extrabold text-zinc-950">Request Changes on Quotation</h3>
            <p className="text-xs text-zinc-500">
              Specify your target revisions for the factory merchandiser and management to re-evaluate.
            </p>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Target Price ($)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 6.95"
                value={changePrice}
                onChange={(e) => setChangePrice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Revised Quantity (pcs)</label>
              <input
                type="number"
                placeholder="e.g. 10000"
                value={changeQty}
                onChange={(e) => setChangeQty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Target Ex-Factory Date</label>
              <input
                type="date"
                value={changeDelivery}
                onChange={(e) => setChangeDelivery(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Comments & Notes *</label>
              <textarea
                rows={3}
                placeholder="Please describe why changes are needed (e.g. target budget is $7.00/pc based on competitor quote)..."
                value={changeNotes}
                onChange={(e) => setChangeNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowChangeModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSendChangeRequest}
                disabled={isRequestingChanges || !changeNotes.trim()}
                className="px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
              >
                {isRequestingChanges ? "Submitting..." : "Submit Revision Request"}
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
                  <p className="text-[11px] text-zinc-500 font-mono">Document Preview</p>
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
