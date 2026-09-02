"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  FileText,
  Plus,
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  Building2,
  ArrowRight,
  Sparkles,
  Inbox,
  Filter,
  Eye,
  Edit3,
  Layers,
  DollarSign,
  Send,
  RotateCcw,
} from "lucide-react";

import { PortalToggle } from "@/components/PortalToggle";

interface Props {
  initialInquiries: any[];
  buyerProfile: {
    id: string;
    userId: string;
    email: string;
    companyName: string;
    firstName: string;
    lastName: string;
  };
  hasFactoryOrg?: boolean;
  userRole?: string | null;
  orgName?: string;
}

export default function BuyerInquiriesClient({
  initialInquiries,
  buyerProfile,
  hasFactoryOrg,
  userRole,
  orgName,
}: Props) {
  const [inquiries, setInquiries] = useState<any[]>(initialInquiries);
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");

  const filteredInquiries = useMemo(() => {
    return inquiries.filter((inq) => {
      // Tab filter
      if (activeTab === "DRAFTS" && inq.status !== "DRAFT") return false;
      if (
        activeTab === "AWAITING_QUOTES" &&
        (inq.status === "DRAFT" || inq.respondedCount > 0 || inq.status === "ACCEPTED" || inq.status === "CLOSED")
      )
        return false;
      if (
        activeTab === "QUOTES_RECEIVED" &&
        (inq.respondedCount === 0 || inq.status === "ACCEPTED" || inq.status === "CLOSED")
      )
        return false;
      if (
        activeTab === "ACCEPTED" &&
        !["ACCEPTED", "CLOSED"].includes(inq.status)
      )
        return false;

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchNum = inq.inquiryNumber?.toLowerCase().includes(q);
        const matchTitle = inq.title?.toLowerCase().includes(q);
        const matchCategory = inq.productCategory?.toLowerCase().includes(q);
        const matchFactory = inq.recipients?.some((r: any) =>
          r.supplierOrg?.name?.toLowerCase().includes(q)
        );
        if (!matchNum && !matchTitle && !matchCategory && !matchFactory) return false;
      }

      return true;
    });
  }, [inquiries, activeTab, search]);

  const metrics = useMemo(() => {
    return {
      total: inquiries.length,
      drafts: inquiries.filter((i) => i.status === "DRAFT").length,
      awaitingQuotes: inquiries.filter(
        (i) => i.status !== "DRAFT" && (!i.respondedCount || i.respondedCount === 0) && !["ACCEPTED", "CLOSED"].includes(i.status)
      ).length,
      quotesReceived: inquiries.filter(
        (i) => i.respondedCount > 0 && !["ACCEPTED", "CLOSED"].includes(i.status)
      ).length,
      accepted: inquiries.filter((i) => ["ACCEPTED", "CLOSED"].includes(i.status)).length,
    };
  }, [inquiries]);

  const getStatusBadge = (status: string, respondedCount: number = 0, totalCount: number = 0) => {
    if (status === "DRAFT") {
      return {
        label: "Draft",
        classes: "bg-zinc-100 text-zinc-700 border-zinc-200",
        dot: "bg-zinc-400",
      };
    }
    if (status === "ACCEPTED") {
      return {
        label: "Quotation Accepted",
        classes: "bg-teal-50 text-teal-800 border-teal-200",
        dot: "bg-teal-600",
      };
    }
    if (status === "CLOSED") {
      return {
        label: "Order Converted",
        classes: "bg-zinc-900 text-zinc-100 border-zinc-700",
        dot: "bg-emerald-400",
      };
    }
    if (respondedCount > 0) {
      return {
        label: `${respondedCount}/${totalCount} Quoted`,
        classes: "bg-emerald-50 text-emerald-800 border-emerald-300 ring-2 ring-emerald-500/20",
        dot: "bg-emerald-500 animate-pulse",
      };
    }
    return {
      label: "Awaiting Quotes",
      classes: "bg-blue-50 text-blue-700 border-blue-200",
      dot: "bg-blue-500",
    };
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans relative selection:bg-emerald-500/20 selection:text-emerald-900 pb-28">
      {/* Background Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb0a_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb0a_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />

      {/* Header Bar */}
      <header className="w-full border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-[1px] shadow-sm">
                <div className="w-full h-full bg-white rounded-[11px] flex items-center justify-center">
                  <img src="/favicon.jpeg" alt="Threadline" className="w-4 h-4 rounded-md object-contain" />
                </div>
              </div>
              <span className="text-lg font-extrabold tracking-tight text-zinc-950">Threadline</span>
            </Link>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
              Buyer Portal
            </span>

            {/* Navigation Tabs */}
            <nav className="hidden sm:flex items-center gap-1 bg-zinc-100/90 p-1 rounded-xl border border-zinc-200/80 ml-6">
              <Link
                href="/buyer-portal"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 hover:text-zinc-950 transition-colors"
              >
                Orders &amp; Production
              </Link>
              <Link
                href="/buyer-portal/inquiries"
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-zinc-900 shadow-xs border border-zinc-200/70"
              >
                My Inquiries / RFQs
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {hasFactoryOrg && (
              <div className="hidden sm:block">
                <PortalToggle role={userRole} />
              </div>
            )}
            <Link
              href="/buyer-portal/inquiries/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm shadow-emerald-600/20 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              New Inquiry / RFQ
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-8 relative">
        {/* Title Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-extrabold text-zinc-950 tracking-tight">Apparel Sourcing Inquiries &amp; RFQs</h1>
            <p className="text-sm text-zinc-500 mt-1">
              Manage RFQs sent to multiple garment manufacturers, compare quotation matrices, and convert accepted quotes into production orders.
            </p>
          </div>
          <Link
            href="/buyer-portal/inquiries/new"
            className="md:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" /> Create New Inquiry
          </Link>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 mb-8">
          <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-xs">
            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Total RFQs</span>
            <p className="text-2xl font-black text-zinc-950 mt-1">{metrics.total}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-xs">
            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Drafts</span>
            <p className="text-2xl font-black text-zinc-600 mt-1">{metrics.drafts}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-xs">
            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Awaiting Quotes</span>
            <p className="text-2xl font-black text-blue-600 mt-1">{metrics.awaitingQuotes}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-xs">
            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Quotes Received</span>
            <p className="text-2xl font-black text-emerald-600 mt-1">{metrics.quotesReceived}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-xs">
            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Accepted / Ordered</span>
            <p className="text-2xl font-black text-teal-700 mt-1">{metrics.accepted}</p>
          </div>
        </div>

        {/* Filter Bar & Search */}
        <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-xs mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0">
            {[
              { id: "ALL", label: "All Inquiries" },
              { id: "QUOTES_RECEIVED", label: `Quotes Ready (${metrics.quotesReceived})` },
              { id: "AWAITING_QUOTES", label: "Awaiting Quotes" },
              { id: "DRAFTS", label: `Drafts (${metrics.drafts})` },
              { id: "ACCEPTED", label: `Accepted (${metrics.accepted})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === t.id
                    ? "bg-zinc-950 text-white shadow-xs"
                    : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by RFQ #, style, supplier..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
            />
          </div>
        </div>

        {/* Inquiries List Cards */}
        {filteredInquiries.length === 0 ? (
          <div className="bg-white rounded-3xl border border-zinc-200/80 p-12 text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-zinc-100 flex items-center justify-center mx-auto text-zinc-400 mb-3">
              <Inbox className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900">No Inquiries Found</h3>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
              {search ? "No inquiries matched your search criteria." : "You have not submitted any inquiries in this category yet."}
            </p>
            <div className="mt-5">
              <Link
                href="/buyer-portal/inquiries/new"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Create New Sourcing RFQ
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredInquiries.map((inq) => {
              const badge = getStatusBadge(inq.status, inq.respondedCount, inq.totalRecipientsCount);
              const isDraft = inq.status === "DRAFT";

              return (
                <div
                  key={inq.id}
                  className="bg-white rounded-2xl border border-zinc-200/90 p-5 hover:border-emerald-500/50 hover:shadow-md transition-all shadow-xs space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-black text-zinc-950 px-2.5 py-1 bg-zinc-100 rounded-lg">
                        {inq.inquiryNumber}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${badge.classes}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                        {badge.label}
                      </span>
                      <span className="text-xs font-semibold text-zinc-400">•</span>
                      <span className="text-xs font-medium text-zinc-500 font-mono">
                        {new Date(inq.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {isDraft ? (
                        <Link
                          href={`/buyer-portal/inquiries/new?draftId=${inq.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-zinc-100 text-zinc-800 hover:bg-zinc-200 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Continue Draft
                        </Link>
                      ) : (
                        <Link
                          href={`/buyer-portal/inquiries/${inq.id}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-950 text-white hover:bg-zinc-800 transition-all shadow-2xs"
                        >
                          {inq.respondedCount > 1 ? (
                            <>Compare Quotes ({inq.respondedCount}) <ArrowRight className="w-3.5 h-3.5" /></>
                          ) : (
                            <>View RFQ Details <ArrowRight className="w-3.5 h-3.5" /></>
                          )}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-zinc-950">{inq.title}</h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Category: <span className="font-semibold text-zinc-700">{inq.productCategory || "Apparel"}</span> • Total Quantity:{" "}
                      <span className="font-bold text-zinc-900">{inq.targetTotalQty?.toLocaleString() || 0} pcs</span> • Styles:{" "}
                      <span className="font-semibold text-zinc-700">{inq.styles?.length || 1}</span>
                      {inq.requiredExFactoryDate && (
                        <> • Ex-Factory: <span className="font-semibold text-zinc-700">{new Date(inq.requiredExFactoryDate).toLocaleDateString()}</span></>
                      )}
                    </p>
                  </div>

                  {/* Contacted Suppliers Status Row */}
                  <div className="p-3 rounded-xl bg-zinc-50/80 border border-zinc-200/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" /> Contacted Suppliers:
                      </span>
                      {inq.recipients && inq.recipients.length > 0 ? (
                        inq.recipients.map((rec: any) => {
                          const isQuoted = rec.status === "SUBMITTED" || rec.status === "ACCEPTED";
                          const isDeclined = rec.status === "DECLINED";
                          return (
                            <span
                              key={rec.id}
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold border ${
                                isQuoted
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : isDeclined
                                  ? "bg-zinc-100 text-zinc-500 border-zinc-200 line-through"
                                  : "bg-white text-zinc-700 border-zinc-200"
                              }`}
                            >
                              {rec.supplierOrg?.name || "Factory"}
                              {isQuoted && <span className="text-[10px] font-bold text-emerald-700">(Quoted)</span>}
                              {isDeclined && <span className="text-[10px] text-zinc-400">(Declined)</span>}
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-zinc-500 font-medium">Pending assignment</span>
                      )}
                    </div>

                    {inq.convertedOrderId && (
                      <Link
                        href={`/buyer-portal/orders/${inq.convertedOrderId}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900"
                      >
                        Live Order Tracking →
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
