"use client";

import { confirmAction } from "@/lib/confirm-action";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, Clock, CheckCircle2, FileText, MessageSquare, Send, Loader2, Package, ChevronRight, DollarSign, Download, X, Check, FileCheck2 } from "lucide-react";
import { toast } from "react-hot-toast";
import {
  buyerAcceptSupplierResponse,
  buyerRequestSupplierChanges,
  addInquiryComment,
  convertInquiryToOrder,
} from "@/app/actions/inquiry";
import { PortalToggle } from "@/components/PortalToggle";

import { prices, sizes } from "@/lib/workflow-data";

type Workspace = NonNullable<Awaited<ReturnType<typeof import("@/app/actions/inquiry").getBuyerInquiryById>>["data"]>;
type Recipient = Workspace["recipients"][number];

interface Props {
  inquiry: Workspace;
  currentUserId: string;
  hasFactoryOrg?: boolean;
  userRole?: string | null;
  orgName?: string;
}

export default function BuyerInquiryDetailClient({
  inquiry: initialInquiry,

  hasFactoryOrg,
  userRole,

}: Props) {
  const router = useRouter();
  const [inquiry, setInquiry] = useState(initialInquiry);
  const [activeTab, setActiveTab] = useState<"COMPARISON" | "STYLES" | "ATTACHMENTS" | "MESSAGES" | "TIMELINE">("COMPARISON");

  // Selected supplier for detail modal or message scoping
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>(
    inquiry.recipients?.[0]?.id || ""
  );

  // Inspector modal for a specific supplier's quotation
  const [inspectingRecipient, setInspectingRecipient] = useState<Recipient | null>(null);

  // Change Request Modal state
  const [showChangeModal, setShowChangeModal] = useState(false);
  const [targetChangeRecipient, setTargetChangeRecipient] = useState<Recipient | null>(null);
  const [changeNotes, setChangeNotes] = useState("");
  const [changePrice, setChangePrice] = useState("");
  const [changeQty, setChangeQty] = useState("");
  const [changeDelivery, setChangeDelivery] = useState("");
  const [isSubmittingChange, setIsSubmittingChange] = useState(false);

  // Acceptance state
  const [isAccepting, setIsAccepting] = useState(false);

  // Order Conversion state
  const [isConverting, setIsConverting] = useState(false);

  // Messaging state
  const [commentMessage, setCommentMessage] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);

  // File Preview state

  const selectedRecipient = inquiry.recipients?.find((r) => r.id === selectedRecipientId) || inquiry.recipients?.[0];
  const acceptedSupplier = inquiry.recipients.find(r => r.status === "ACCEPTED" && r.latestResponse && (r.latestResponse.quotedPrice ?? 0) > 0);
  const isMasterAccepted = inquiry.status === "ACCEPTED" || inquiry.status === "CLOSED";

  // Quotes comparison list
  const quoteComparison = inquiry.quoteComparison || [];

  // Handler: Accept a Supplier's Quotation
  const handleAcceptQuotation = async (recipient: Recipient) => {
    const latestResp = recipient.latestResponse;
    if (!latestResp) {
      toast.error("No quotation response found to accept.");
      return;
    }

    if (
      !await confirmAction(`Are you ready to accept the quotation from ${recipient.supplierOrg.name} ($${latestResp.quotedPrice} ${latestResp.currency}) and proceed with this supplier?`, "Accept quotation", false)
    )
      return;

    setIsAccepting(true);
    try {
      const res = await buyerAcceptSupplierResponse({
        recipientId: recipient.id,
        responseId: latestResp.id,
      });
      if (res.error) throw new Error(res.error);

      toast.success(`Quotation from ${recipient.supplierOrg.name} accepted!`);
      setInquiry((prev) => ({
        ...prev,
        status: "ACCEPTED",
        recipients: prev.recipients.map((r) =>
          r.id === recipient.id ? { ...r, status: "ACCEPTED" } : r
        ),
      }));
      if (inspectingRecipient?.id === recipient.id) {
        setInspectingRecipient(prev => prev ? { ...prev, status: "ACCEPTED" } : null);
      }
      router.refresh();
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to accept quotation");
    } finally {
      setIsAccepting(false);
    }
  };

  // Handler: Open Change Request Modal for a supplier
  const handleOpenChangeModal = (recipient: Recipient) => {
    setTargetChangeRecipient(recipient);
    setChangeNotes("");
    setChangePrice(recipient.latestResponse?.quotedPrice ? String(recipient.latestResponse.quotedPrice) : "");
    setChangeQty("");
    setChangeDelivery("");
    setShowChangeModal(true);
  };

  // Handler: Submit Change Request
  const handleSubmitChangeRequest = async () => {
    if (!targetChangeRecipient) return;
    if (!changeNotes.trim()) {
      toast.error("Please provide revision feedback notes.");
      return;
    }

    setIsSubmittingChange(true);
    try {
      const res = await buyerRequestSupplierChanges({
        recipientId: targetChangeRecipient.id,
        notes: changeNotes,
        requestedPrice: changePrice ? parseFloat(changePrice) : undefined,
        requestedQuantity: changeQty ? parseInt(changeQty) : undefined,
        requestedDeliveryDate: changeDelivery || undefined,
      });
      if (res.error) throw new Error(res.error);

      toast.success(`Revision request sent to ${targetChangeRecipient.supplierOrg.name}`);
      setShowChangeModal(false);
      setInquiry((prev) => ({
        ...prev,
        recipients: prev.recipients.map((r) =>
          r.id === targetChangeRecipient.id ? { ...r, status: "CHANGES_REQUESTED" } : r
        ),
      }));
      router.refresh();
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to submit change request");
    } finally {
      setIsSubmittingChange(false);
    }
  };

  // Handler: Convert Accepted RFQ into Live Production Order
  const handleConvertToOrder = async () => {
    if (!acceptedSupplier) return;
    if (!await confirmAction("Create an active export production order from this accepted quotation?", "Create order", false)) return;
    setIsConverting(true);
    try {
      const res = await convertInquiryToOrder(inquiry.id, acceptedSupplier.id);
      if (res.error || !res.data) throw new Error(res.error || "Failed to convert to order.");
      toast.success("Production Order created successfully!");
      router.push(`/buyer-portal/orders/${res.data.orderId}`);
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to convert to order");
      setIsConverting(false);
    }
  };

  // Handler: Send Message to Supplier
  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentMessage.trim()) return;
    setIsPostingComment(true);

    try {
      const res = await addInquiryComment({
        inquiryId: inquiry.id,
        recipientId: selectedRecipientId || undefined,
        message: commentMessage,
        isInternal: false,
      });
      if (res.error) throw new Error(res.error);

      toast.success("Message sent to supplier");
      const saved = res.data;
      if (saved) setInquiry(prev => ({ ...prev, comments: [...prev.comments, saved] }));
      setCommentMessage("");
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to post message");
    } finally {
      setIsPostingComment(false);
    }
  };

  // Scoped comments for selected supplier
  const scopedComments = inquiry.comments?.filter(
    (c) => !c.recipientId || c.recipientId === selectedRecipientId
  ) || [];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-28">
      {/* Top Header */}
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md md:sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 min-h-16 flex flex-wrap gap-y-3 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/buyer-portal/inquiries"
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
                <span className="text-xs font-semibold text-zinc-700">
                  {inquiry.recipients?.length || 1} Suppliers Contacted
                </span>
              </div>
              <h1 className="text-base font-extrabold text-zinc-950 truncate max-w-md">{inquiry.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {hasFactoryOrg && (
              <div className="hidden sm:block">
                <PortalToggle role={userRole} />
              </div>
            )}

            {inquiry.status === "ACCEPTED" && acceptedSupplier && !inquiry.convertedOrderId && (
              <button
                onClick={handleConvertToOrder}
                disabled={isConverting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                {isConverting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCheck2 className="w-4 h-4" />}
                Create Production Order
              </button>
            )}

            {inquiry.convertedOrderId && (
              <Link
                href={`/buyer-portal/orders/${inquiry.convertedOrderId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-zinc-950 text-white hover:bg-zinc-800 transition-all shadow-xs"
              >
                Track Live Production Order <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {/* Status Callout Banner */}
        {isMasterAccepted ? (
          <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-black text-emerald-950">Quotation Formally Accepted</h3>
                <p className="text-xs text-emerald-800 mt-0.5 max-w-2xl leading-relaxed">
                  {inquiry.convertedOrderId ? "Your production order is ready to track." : acceptedSupplier
                      ? "You can now create a production order from the accepted quotation."
                      : "The supplier needs to verify the quotation before a production order can be created."}
                </p>
                {inquiry.convertedOrderId && (
                  <div className="mt-3">
                    <Link
                      href={`/buyer-portal/orders/${inquiry.convertedOrderId}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900 underline underline-offset-4 hover:text-emerald-700"
                    >
                      View Live Order Milestones &amp; Stage Tracking →
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {!inquiry.convertedOrderId && (
              <button
                onClick={handleConvertToOrder}
                disabled={isConverting}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shrink-0"
              >
                Create Order Now
              </button>
            )}
          </div>
        ) : (
          /* Multi-Supplier Summary Ribbon */
          <div className="p-5 rounded-3xl bg-white border border-zinc-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-2xl bg-zinc-950 text-white flex items-center justify-center shrink-0 font-mono font-bold text-sm">
                {inquiry.recipients?.length || 1}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-zinc-950">
                    {inquiry.recipients?.length || 1} Manufacturing Partners Contacted
                  </h3>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded-md">
                    {quoteComparison.length} Quotations Received
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Compare supplier prices, minimum order quantities, and production lead times side-by-side.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-500">
                Delivery: <span className="font-bold text-zinc-900">{inquiry.destinationCountry || "Standard Port"}</span>
              </span>
              <span className="text-zinc-300">•</span>
              <span className="text-xs font-medium text-zinc-500">
                Terms: <span className="font-bold text-zinc-900">{inquiry.incoterm || "FOB"}</span>
              </span>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200 pb-px">
          {[
            { id: "COMPARISON", label: `Quote Comparison (${quoteComparison.length})`, icon: DollarSign },
            { id: "STYLES", label: `Styles & Specs (${inquiry.styles?.length || 0})`, icon: Package },
            { id: "ATTACHMENTS", label: `Tech Packs & Files (${inquiry.attachments?.length || 0})`, icon: FileText },
            { id: "MESSAGES", label: `Supplier Discussion (${scopedComments.length})`, icon: MessageSquare },
            { id: "TIMELINE", label: "Activity Timeline", icon: Clock },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  isActive
                    ? "border-emerald-600 text-emerald-800 bg-emerald-50/50 rounded-t-xl"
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
        {/* TAB 1: QUOTE COMPARISON TABLE & SUPPLIER STATUS BOARD */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "COMPARISON" && (
          <div className="space-y-6">
            {/* Quote Comparison Matrix */}
            <div className="bg-white rounded-3xl border border-zinc-200/80 overflow-hidden shadow-xs">
              <div className="p-5 border-b border-zinc-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-zinc-950">Supplier Quotation Matrix</h3>
                  <p className="text-xs text-zinc-500">Side-by-side commercial comparison across all responding factories.</p>
                </div>
                <span className="text-xs font-mono text-zinc-400">
                  Total Target Quantity: {inquiry.targetTotalQty?.toLocaleString() || 0} pcs
                </span>
              </div>

              {quoteComparison.length === 0 ? (
                <div className="p-12 text-center text-zinc-500 text-xs space-y-2">
                  <div className="w-10 h-10 rounded-2xl bg-zinc-100 flex items-center justify-center mx-auto text-zinc-400">
                    <Clock className="w-5 h-5" />
                  </div>
                  <p className="font-bold text-zinc-800">Awaiting Supplier Responses</p>
                  <p className="text-zinc-400 max-w-sm mx-auto">
                    The contacted manufacturing facilities have received this inquiry and are preparing their costing and quotations.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-zinc-50/80 border-b border-zinc-200 text-zinc-600 font-bold uppercase tracking-wider text-[11px]">
                        <th className="py-3.5 px-4">Supplier Factory</th>
                        <th className="py-3.5 px-4">Quoted Price</th>
                        <th className="py-3.5 px-4">MOQ</th>
                        <th className="py-3.5 px-4">Production Lead Time</th>
                        <th className="py-3.5 px-4">Sample Time</th>
                        <th className="py-3.5 px-4">Terms</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {inquiry.recipients?.map((rec) => {
                        const resp = rec.latestResponse;
                        const isQuoted = resp !== null && resp !== undefined;
                        const isAcceptedThis = rec.status === "ACCEPTED";
                        const isDeclined = rec.status === "DECLINED";

                        return (
                          <tr
                            key={rec.id}
                            className={`hover:bg-zinc-50/60 transition-colors ${
                              isAcceptedThis ? "bg-emerald-50/40" : ""
                            }`}
                          >
                            <td className="py-4 px-4 font-bold text-zinc-950">
                              <div className="flex items-center gap-2">
                                <Building2 className="w-4 h-4 text-zinc-400 shrink-0" />
                                <div>
                                  <span className="block text-xs font-extrabold text-zinc-900">
                                    {rec.supplierOrg?.name}
                                  </span>
                                  <span className="text-[11px] text-zinc-400 font-medium">
                                    {rec.supplierOrg?.location || "Factory"}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-4 px-4">
                              {isQuoted && resp.quotedPrice ? (
                                <span className="font-mono text-sm font-black text-emerald-800 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                                  ${resp.quotedPrice?.toFixed(2)} {resp.currency || "USD"}
                                </span>
                              ) : isDeclined ? (
                                <span className="text-zinc-400 font-mono italic">Declined</span>
                              ) : (
                                <span className="text-zinc-400 font-mono italic">Pending Quote</span>
                              )}
                            </td>

                            <td className="py-4 px-4 font-mono font-medium text-zinc-700">
                              {resp?.moq ? `${resp.moq.toLocaleString()} pcs` : "—"}
                            </td>

                            <td className="py-4 px-4 font-medium text-zinc-700">
                              {resp?.leadTimeDays ? `${resp.leadTimeDays} days` : "—"}
                            </td>

                            <td className="py-4 px-4 font-medium text-zinc-700">
                              {resp?.sampleLeadTimeDays ? `${resp.sampleLeadTimeDays} days` : "—"}
                            </td>

                            <td className="py-4 px-4 text-zinc-600">
                              {resp?.deliveryTerms || inquiry.incoterm || "FOB"}
                            </td>

                            <td className="py-4 px-4">
                              {isAcceptedThis ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                                  <Check className="w-3 h-3" /> Accepted
                                </span>
                              ) : isDeclined ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-500 border border-zinc-200">
                                  Declined
                                </span>
                              ) : isQuoted ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  Quotation V{resp.version} Ready
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600">
                                  {rec.status}
                                </span>
                              )}
                            </td>

                            <td className="py-4 px-4 text-right space-x-2 whitespace-nowrap">
                              {isQuoted && (
                                <button
                                  onClick={() => setInspectingRecipient(rec)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 transition-colors"
                                >
                                  Inspect Quote
                                </button>
                              )}

                              {isQuoted && !isMasterAccepted && (
                                <button
                                  onClick={() => handleAcceptQuotation(rec)}
                                  disabled={isAccepting}
                                  className="px-3 py-1.5 rounded-lg text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-xs cursor-pointer disabled:opacity-50"
                                >
                                  Accept Quote
                                </button>
                              )}

                              {isQuoted && !isMasterAccepted && (
                                <button
                                  onClick={() => handleOpenChangeModal(rec)}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-700 transition-colors"
                                >
                                  Request Revision
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Individual Supplier Response Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {inquiry.recipients?.map((rec) => {
                const resp = rec.latestResponse;
                const isAcceptedThis = rec.status === "ACCEPTED";
                const isDeclined = rec.status === "DECLINED";

                return (
                  <div
                    key={rec.id}
                    className={`bg-white rounded-3xl border p-5 space-y-4 shadow-xs ${
                      isAcceptedThis ? "border-emerald-500 ring-2 ring-emerald-500/10" : "border-zinc-200/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-zinc-500" />
                          <h4 className="text-sm font-black text-zinc-950">{rec.supplierOrg?.name}</h4>
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          {rec.supplierOrg?.location} • {rec.supplierOrg?.productType}
                        </p>
                      </div>

                      {resp && (
                        <div className="text-right">
                          <span className="font-mono text-lg font-black text-emerald-800">
                            ${resp.quotedPrice?.toFixed(2)}
                          </span>
                          <span className="text-[11px] text-zinc-400 block font-mono">
                            {resp.currency || "USD"} / pc
                          </span>
                        </div>
                      )}
                    </div>

                    {resp ? (
                      <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/60 space-y-2 text-xs">
                        <div className="grid grid-cols-3 gap-2 pb-2 border-b border-zinc-200/60 font-mono">
                          <div>
                            <span className="text-[10px] text-zinc-400 uppercase block">MOQ</span>
                            <span className="font-bold text-zinc-800">{resp.moq ? `${resp.moq.toLocaleString()} pcs` : "Flexible"}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-zinc-400 uppercase block">Lead Time</span>
                            <span className="font-bold text-zinc-800">{resp.leadTimeDays ? `${resp.leadTimeDays} days` : "—"}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-zinc-400 uppercase block">Sample Time</span>
                            <span className="font-bold text-zinc-800">{resp.sampleLeadTimeDays ? `${resp.sampleLeadTimeDays} days` : "—"}</span>
                          </div>
                        </div>

                        {resp.supplierNotes && (
                          <p className="text-zinc-600 text-[11px] leading-relaxed italic bg-white p-2 rounded-lg border border-zinc-100">
                            &quot;{resp.supplierNotes}&quot;
                          </p>
                        )}

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] text-zinc-400 font-mono">
                            Quote Version V{resp.version} • Submitted {resp.submittedAt ? new Date(resp.submittedAt).toLocaleDateString() : ""}
                          </span>
                          <button
                            onClick={() => setInspectingRecipient(rec)}
                            className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                          >
                            View Style Quotations →
                          </button>
                        </div>
                      </div>
                    ) : isDeclined ? (
                      <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-500 space-y-1">
                        <p className="font-bold text-zinc-700">Factory Declined RFQ</p>
                        <p className="text-[11px]">Reason: {rec.declineReason || "Capacity unavailable"}</p>
                        {rec.declineNotes && <p className="italic text-[11px]">&quot;{rec.declineNotes}&quot;</p>}
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/60 text-xs text-zinc-400 flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-500" />
                        <span>Factory received inquiry. Costing in progress.</span>
                      </div>
                    )}

                    {resp && !isMasterAccepted && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleAcceptQuotation(rec)}
                          disabled={isAccepting}
                          className="flex-1 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-2xs"
                        >
                          Accept Quotation
                        </button>
                        <button
                          onClick={() => handleOpenChangeModal(rec)}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-700"
                        >
                          Request Revision
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 2: STYLES & TECHNICAL SPECIFICATIONS */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "STYLES" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6">
              {inquiry.styles?.map((style, idx: number) => (
                <div
                  key={style.id || idx}
                  className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-xs space-y-5"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-xl bg-zinc-950 text-white font-mono font-bold text-xs flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-black text-zinc-950">
                          {style.productName || "Garment Item"}
                        </h3>
                        <span className="font-mono text-xs text-zinc-400 font-semibold">
                          Style Code: {style.buyerStyleCode}
                        </span>
                      </div>
                    </div>

                    <div className="text-right font-mono">
                      <span className="text-base font-black text-emerald-800">
                        {style.quantity?.toLocaleString() || 0} pcs
                      </span>
                      {style.targetPrice && (
                        <span className="text-xs text-zinc-400 block">
                          Target: ${style.targetPrice.toFixed(2)}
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
                      <span className="font-semibold text-zinc-800">{style.fabricType || "Single Jersey"}</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Weight / GSM</span>
                      <span className="font-semibold text-zinc-800">{style.gsm ? `${style.gsm} GSM` : "Standard"}</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Colorway</span>
                      <span className="font-semibold text-zinc-800">{style.color || "As Specified"}</span>
                    </div>
                  </div>

                  {style.garmentDescription && (
                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/60 text-xs">
                      <span className="font-bold text-zinc-700 block mb-1">Garment Specifications:</span>
                      <p className="text-zinc-600 leading-relaxed">{style.garmentDescription}</p>
                    </div>
                  )}

                  {/* Size Matrix */}
                  {style.sizeBreakdown != null && (
                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/60 space-y-2">
                      <span className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider block">
                        Size Breakdown Matrix (pcs)
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(sizes(style.sizeBreakdown)).map(([size, qty]) => (
                          <div key={size} className="px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-center font-mono">
                            <span className="text-[10px] text-zinc-400 block">{size}</span>
                            <span className="text-xs font-bold text-zinc-900">{qty}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 3: ATTACHMENTS & TECH PACKS */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "ATTACHMENTS" && (
          <div className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-black text-zinc-950">Tech Packs, Measurement Charts &amp; Specifications</h3>
            {inquiry.attachments?.length === 0 ? (
              <p className="text-xs text-zinc-400 py-6 text-center">No documents attached to this inquiry.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {inquiry.attachments?.map((att) => (
                  <div
                    key={att.id}
                    className="p-4 rounded-2xl border border-zinc-200 bg-zinc-50/50 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-5 h-5 text-emerald-600 shrink-0" />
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
                      className="p-2 rounded-xl bg-white border border-zinc-200 text-zinc-600 hover:text-emerald-700 hover:border-emerald-300 transition-colors"
                      title="Download / View"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 4: STRUCTURED MESSAGES & SUPPLIER NEGOTIATION */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "MESSAGES" && (
          <div className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-xs space-y-6">
            {/* Supplier Selector for Scoped Chat */}
            {inquiry.recipients?.length > 1 && (
              <div className="flex items-center gap-2 pb-4 border-b border-zinc-100 overflow-x-auto">
                <span className="text-xs font-bold text-zinc-500 whitespace-nowrap">Supplier Channel:</span>
                {inquiry.recipients?.map((rec) => (
                  <button
                    key={rec.id}
                    onClick={() => setSelectedRecipientId(rec.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                      selectedRecipientId === rec.id
                        ? "bg-zinc-950 text-white shadow-xs"
                        : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                    }`}
                  >
                    {rec.supplierOrg?.name}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {scopedComments.length === 0 ? (
                <p className="text-xs text-zinc-400 text-center py-8">
                  No messages yet. Send a question or revision note directly to {selectedRecipient?.supplierOrg?.name || "the factory"}.
                </p>
              ) : (
                scopedComments.map((c) => {
                  const isMe = c.authorRole === "BUYER";
                  return (
                    <div
                      key={c.id}
                      className={`p-4 rounded-2xl max-w-xl text-xs space-y-1 ${
                        isMe
                          ? "bg-emerald-50 text-emerald-950 border border-emerald-200 ml-auto"
                          : "bg-zinc-100 text-zinc-900 mr-auto"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[11px] font-bold opacity-80">
                        <span>{c.authorName} ({c.authorRole})</span>
                        <span className="font-mono text-[10px]">{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="whitespace-pre-line leading-relaxed">{c.message}</p>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handlePostComment} className="flex gap-2 pt-2 border-t border-zinc-100">
              <input
                type="text"
                value={commentMessage}
                onChange={(e) => setCommentMessage(e.target.value)}
                placeholder={`Type a message to ${selectedRecipient?.supplierOrg?.name || "factory"}...`}
                aria-label="Message to supplier" className="min-w-0 flex-1 px-4 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium text-zinc-900"
              />
              <button
                type="submit"
                disabled={isPostingComment || !commentMessage.trim()}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {isPostingComment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Send
              </button>
            </form>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 5: ACTIVITY TIMELINE */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "TIMELINE" && (
          <div className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-black text-zinc-950">Inquiry Audit Trail &amp; Milestones</h3>
            <div className="space-y-3 relative pl-4 border-l-2 border-zinc-200">
              {inquiry.activityEvents?.map((event) => (
                <div key={event.id} className="relative space-y-0.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-600 absolute -left-[21px] top-1" />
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
      </main>

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: INSPECT DETAILED SUPPLIER QUOTATION */}
      {/* ------------------------------------------------------------- */}
      {inspectingRecipient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-zinc-200 max-w-2xl w-full p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-zinc-950">
                    {inspectingRecipient.supplierOrg?.name} — Formal Quotation
                  </h3>
                  <p className="text-xs text-zinc-500 font-mono">
                    Version V{inspectingRecipient.latestResponse?.version || 1} • {inspectingRecipient.supplierOrg?.location}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectingRecipient(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectingRecipient.latestResponse ? (
              <div className="space-y-4 text-xs">
                {/* Commercial Summary Banner */}
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-800 tracking-wider">Primary Quoted Price</span>
                    <h2 className="text-2xl font-black text-emerald-950 font-mono">
                      ${inspectingRecipient.latestResponse.quotedPrice?.toFixed(2)}{" "}
                      <span className="text-sm font-semibold">{inspectingRecipient.latestResponse.currency || "USD"}</span>
                    </h2>
                  </div>
                  <div className="text-right text-[11px] text-emerald-900 font-mono space-y-0.5">
                    <p>MOQ: {inspectingRecipient.latestResponse.moq ? `${inspectingRecipient.latestResponse.moq.toLocaleString()} pcs` : "Flexible"}</p>
                    <p>Lead Time: {inspectingRecipient.latestResponse.leadTimeDays || 45} days</p>
                    <p>Sample Time: {inspectingRecipient.latestResponse.sampleLeadTimeDays || 10} days</p>
                  </div>
                </div>

                {/* Style Breakdown List */}
                <div className="space-y-2">
                  <span className="font-bold text-zinc-800 block">Style-by-Style Quotation Breakdown:</span>
                  {inquiry.styles?.map((s, idx: number) => {
                    const styleQuote = prices(inspectingRecipient.latestResponse?.styleQuotes).find(
                      (sq) => sq.buyerStyleCode === s.buyerStyleCode || sq.styleId === s.id
                    );
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/60 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-zinc-900 block">{s.productName} ({s.buyerStyleCode})</span>
                          <span className="text-[11px] text-zinc-500">{s.fabricComposition} • {s.quantity?.toLocaleString()} pcs</span>
                        </div>
                        <div className="text-right font-mono">
                          <span className="font-bold text-emerald-800 text-sm">
                            ${styleQuote?.unitPrice ? styleQuote.unitPrice.toFixed(2) : inspectingRecipient.latestResponse.quotedPrice?.toFixed(2)}
                          </span>
                          <span className="text-[10px] text-zinc-400 block">
                            {styleQuote?.status || "QUOTED"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {inspectingRecipient.latestResponse.supplierNotes && (
                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1">
                    <span className="font-bold text-zinc-700 block">Factory Quotation Remarks:</span>
                    <p className="text-zinc-600 italic leading-relaxed">
                      &quot;{inspectingRecipient.latestResponse.supplierNotes}&quot;
                    </p>
                  </div>
                )}

                {/* Actions inside inspector */}
                {!isMasterAccepted && (
                  <div className="flex items-center gap-3 pt-3 border-t border-zinc-100">
                    <button
                      onClick={() => {
                        handleOpenChangeModal(inspectingRecipient);
                        setInspectingRecipient(null);
                      }}
                      className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50"
                    >
                      Request Revision
                    </button>
                    <button
                      onClick={() => handleAcceptQuotation(inspectingRecipient)}
                      disabled={isAccepting}
                      className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" /> Accept This Quotation
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: REQUEST REVISION / CHANGES FROM SUPPLIER */}
      {/* ------------------------------------------------------------- */}
      {showChangeModal && targetChangeRecipient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-zinc-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 className="text-sm font-black text-zinc-950">
                  Request Revision from {targetChangeRecipient.supplierOrg?.name}
                </h3>
                <p className="text-xs text-zinc-500">Provide feedback for quotation adjustments.</p>
              </div>
              <button
                onClick={() => setShowChangeModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="block font-bold text-zinc-700">
                  Revision Notes &amp; Feedback <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={changeNotes}
                  onChange={(e) => setChangeNotes(e.target.value)}
                  placeholder="e.g. Please revise quotation for 10,000 pcs instead of 6,000 pcs, and confirm if 220 GSM single jersey is available in vintage black."
                  className="w-full p-3 rounded-xl bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium text-zinc-900 leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block font-bold text-zinc-700">Target Price ($ USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={changePrice}
                    onChange={(e) => setChangePrice(e.target.value)}
                    placeholder="e.g. 6.20"
                    className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-900"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-zinc-700">Target Delivery Date</label>
                  <input
                    type="date"
                    value={changeDelivery}
                    onChange={(e) => setChangeDelivery(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-900"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-relaxed">
                <span className="font-bold">Version History Preserved:</span> The previous quotation will be saved as V1. The factory will submit revised quotation V2 for your review.
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChangeModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmitChangeRequest}
                  disabled={isSubmittingChange || !changeNotes.trim()}
                  className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingChange ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Submit Revision Request
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
