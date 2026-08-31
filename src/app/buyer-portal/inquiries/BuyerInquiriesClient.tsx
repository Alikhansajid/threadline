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
        activeTab === "IN_REVIEW" &&
        !["SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS", "AWAITING_APPROVAL"].includes(inq.status)
      )
        return false;
      if (
        activeTab === "RESPONSES" &&
        !["APPROVED", "SENT_TO_BUYER"].includes(inq.status)
      )
        return false;
      if (
        activeTab === "CHANGES" &&
        !["CHANGES_REQUESTED", "BUYER_CHANGE_REQUESTED"].includes(inq.status)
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
        const matchFactory = inq.organization?.name?.toLowerCase().includes(q);
        const matchCategory = inq.productCategory?.toLowerCase().includes(q);
        if (!matchNum && !matchTitle && !matchFactory && !matchCategory) return false;
      }

      return true;
    });
  }, [inquiries, activeTab, search]);

  const metrics = useMemo(() => {
    return {
      total: inquiries.length,
      drafts: inquiries.filter((i) => i.status === "DRAFT").length,
      inReview: inquiries.filter((i) =>
        ["SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS", "AWAITING_APPROVAL"].includes(i.status)
      ).length,
      responses: inquiries.filter((i) =>
        ["APPROVED", "SENT_TO_BUYER"].includes(i.status)
      ).length,
      accepted: inquiries.filter((i) => ["ACCEPTED", "CLOSED"].includes(i.status)).length,
    };
  }, [inquiries]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "DRAFT":
        return {
          label: "Draft",
          classes: "bg-zinc-100 text-zinc-700 border-zinc-200",
          dot: "bg-zinc-400",
        };
      case "SUBMITTED":
        return {
          label: "Submitted",
          classes: "bg-blue-50 text-blue-700 border-blue-200",
          dot: "bg-blue-500",
        };
      case "ASSIGNED":
      case "IN_PROGRESS":
      case "UNDER_REVIEW":
        return {
          label: "In Progress",
          classes: "bg-amber-50 text-amber-700 border-amber-200",
          dot: "bg-amber-500",
        };
      case "AWAITING_APPROVAL":
        return {
          label: "Factory Review",
          classes: "bg-purple-50 text-purple-700 border-purple-200",
          dot: "bg-purple-500",
        };
      case "APPROVED":
      case "SENT_TO_BUYER":
        return {
          label: "Quotation Ready",
          classes: "bg-emerald-50 text-emerald-800 border-emerald-300 ring-2 ring-emerald-500/20",
          dot: "bg-emerald-500 animate-pulse",
        };
      case "BUYER_CHANGE_REQUESTED":
      case "CHANGES_REQUESTED":
        return {
          label: "Changes Requested",
          classes: "bg-orange-50 text-orange-700 border-orange-200",
          dot: "bg-orange-500",
        };
      case "ACCEPTED":
        return {
          label: "Accepted",
          classes: "bg-teal-50 text-teal-800 border-teal-200",
          dot: "bg-teal-600",
        };
      case "CLOSED":
        return {
          label: "Order Converted",
          classes: "bg-zinc-900 text-zinc-100 border-zinc-700",
          dot: "bg-emerald-400",
        };
      default:
        return {
          label: status,
          classes: "bg-zinc-100 text-zinc-700 border-zinc-200",
          dot: "bg-zinc-400",
        };
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans relative selection:bg-emerald-500/20 selection:text-emerald-900">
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
            <nav className="flex items-center gap-1 bg-zinc-100/90 p-1 rounded-xl border border-zinc-200/80 ml-6">
              <Link
                href="/buyer-portal"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 hover:text-zinc-950 transition-colors"
              >
                Orders & Production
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
            <h1 className="text-2xl font-extrabold text-zinc-950 tracking-tight">My Product Inquiries & RFQs</h1>
            <p className="text-sm text-zinc-500 mt-1">
              Submit style requests, receive formal factory quotations, and transition directly into bulk production.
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
            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">In Review</span>
            <p className="text-2xl font-black text-amber-600 mt-1">{metrics.inReview}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-emerald-200 bg-emerald-50/30 shadow-xs">
            <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">Quotations Ready</span>
            <p className="text-2xl font-black text-emerald-700 mt-1">{metrics.responses}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-xs">
            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Accepted</span>
            <p className="text-2xl font-black text-teal-700 mt-1">{metrics.accepted}</p>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 mb-6">
          {/* Tab Navigation */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {[
              { id: "ALL", label: "All Inquiries" },
              { id: "DRAFTS", label: "Drafts" },
              { id: "IN_REVIEW", label: "In Review" },
              { id: "RESPONSES", label: "Quotations Ready" },
              { id: "CHANGES", label: "Changes" },
              { id: "ACCEPTED", label: "Accepted" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-zinc-950 text-white shadow-xs"
                    : "bg-white text-zinc-600 border border-zinc-200/80 hover:bg-zinc-50"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by INQ #, title, factory..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-white border border-zinc-200/80 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-xs"
            />
          </div>
        </div>

        {/* Inquiry Cards / Table */}
        {filteredInquiries.length === 0 ? (
          <div className="bg-white rounded-3xl border border-zinc-200/80 p-12 text-center shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-100">
              <Inbox className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-zinc-950">No inquiries found</h3>
            <p className="text-xs text-zinc-500 max-w-md mx-auto mt-1.5">
              {search
                ? "No inquiries matched your search criteria."
                : "You haven't initiated any inquiries yet. Send your first garment RFQ to connect with factories."}
            </p>
            <div className="mt-6">
              <Link
                href="/buyer-portal/inquiries/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm"
              >
                <Plus className="w-4 h-4" /> Create First Inquiry
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredInquiries.map((inq) => {
              const status = getStatusBadge(inq.status);
              const latestSnapshot = inq.approvalSnapshots?.[0];
              const isApproved = inq.status === "SENT_TO_BUYER" || inq.status === "APPROVED";

              return (
                <div
                  key={inq.id}
                  className={`bg-white rounded-2xl border transition-all hover:shadow-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-5 ${
                    isApproved
                      ? "border-emerald-300 ring-1 ring-emerald-500/20 shadow-xs"
                      : "border-zinc-200/90 shadow-xs"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-11 h-11 rounded-2xl bg-zinc-50 border border-zinc-200 flex items-center justify-center text-zinc-700 shrink-0 mt-0.5">
                      <FileText className="w-5 h-5 text-zinc-600" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-xs font-black text-zinc-950 tracking-wider">
                          {inq.inquiryNumber}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${status.classes}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                          {status.label}
                        </span>
                        {inq.priority === "URGENT" && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-50 text-red-700 border border-red-200">
                            URGENT
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-zinc-950 mt-1">
                        {inq.title || "Untitled Garment Inquiry"}
                      </h3>

                      <div className="flex items-center gap-4 text-xs text-zinc-500 mt-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-zinc-700 font-medium">
                          <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                          {inq.organization?.name || "Factory Organization"}
                        </span>
                        <span>•</span>
                        <span>
                          {inq.styles?.length || 1} Style{inq.styles?.length !== 1 ? "s" : ""}
                        </span>
                        <span>•</span>
                        <span>
                          Target: {Number(inq.targetTotalQty || 0).toLocaleString()} pcs
                        </span>
                        {inq.requiredExFactoryDate && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 text-zinc-600">
                              <Clock className="w-3.5 h-3.5 text-zinc-400" />
                              Ex-Factory: {new Date(inq.requiredExFactoryDate).toLocaleDateString()}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Approved Quote or Action */}
                  <div className="flex items-center gap-4 shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-zinc-100 justify-between md:justify-end">
                    {latestSnapshot && (
                      <div className="text-right mr-2">
                        <span className="text-[10px] font-semibold text-emerald-800 uppercase tracking-wider">
                          Factory Quotation
                        </span>
                        <p className="text-base font-black text-emerald-600">
                          ${latestSnapshot.approvedPrice?.toFixed(2)}{" "}
                          <span className="text-xs font-semibold text-zinc-500">{latestSnapshot.currency}</span>
                        </p>
                      </div>
                    )}

                    {inq.status === "DRAFT" ? (
                      <Link
                        href={`/buyer-portal/inquiries/new?draftId=${inq.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit Draft
                      </Link>
                    ) : (
                      <Link
                        href={`/buyer-portal/inquiries/${inq.id}`}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                          isApproved
                            ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-600/20"
                            : "bg-zinc-950 text-white hover:bg-zinc-800"
                        }`}
                      >
                        {isApproved ? "Review Quotation" : "View Details"}
                        <ArrowRight className="w-3.5 h-3.5" />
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
