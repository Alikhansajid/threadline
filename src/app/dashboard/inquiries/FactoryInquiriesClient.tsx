"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Inbox,
  Search,
  Filter,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  Building2,
  ArrowRight,
  Sparkles,
  FileText,
  Calendar,
  Layers,
  ChevronRight,
} from "lucide-react";

interface Props {
  initialInquiries: any[];
  teamMembers: Array<{ id: string; name: string; email: string; role: string }>;
  userRole: string;
}

export default function FactoryInquiriesClient({
  initialInquiries,
  teamMembers,
  userRole,
}: Props) {
  const [inquiries, setInquiries] = useState<any[]>(initialInquiries);
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");

  const filteredInquiries = useMemo(() => {
    return inquiries.filter((inq) => {
      // Tab filter
      if (activeTab === "UNASSIGNED" && inq.assignedUserId) return false;
      if (
        activeTab === "IN_PROGRESS" &&
        !["ASSIGNED", "IN_PROGRESS", "UNDER_REVIEW"].includes(inq.status)
      )
        return false;
      if (activeTab === "AWAITING_APPROVAL" && inq.status !== "AWAITING_APPROVAL") return false;
      if (activeTab === "CHANGES" && inq.status !== "CHANGES_REQUESTED" && inq.status !== "BUYER_CHANGE_REQUESTED")
        return false;
      if (activeTab === "SENT" && inq.status !== "SENT_TO_BUYER" && inq.status !== "APPROVED")
        return false;
      if (activeTab === "ACCEPTED" && inq.status !== "ACCEPTED") return false;
      if (activeTab === "CLOSED" && inq.status !== "CLOSED") return false;

      // Assignee filter
      if (assigneeFilter !== "ALL") {
        if (assigneeFilter === "UNASSIGNED" && inq.assignedUserId) return false;
        if (assigneeFilter !== "UNASSIGNED" && inq.assignedUserId !== assigneeFilter) return false;
      }

      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchNum = inq.inquiryNumber?.toLowerCase().includes(q);
        const matchBuyer = inq.buyerName?.toLowerCase().includes(q);
        const matchTitle = inq.title?.toLowerCase().includes(q);
        const matchCategory = inq.productCategory?.toLowerCase().includes(q);
        if (!matchNum && !matchBuyer && !matchTitle && !matchCategory) return false;
      }

      return true;
    });
  }, [inquiries, activeTab, assigneeFilter, search]);

  const metrics = useMemo(() => {
    return {
      total: inquiries.length,
      unassigned: inquiries.filter((i) => !i.assignedUserId && i.status !== "CLOSED").length,
      inProgress: inquiries.filter((i) =>
        ["ASSIGNED", "IN_PROGRESS", "UNDER_REVIEW"].includes(i.status)
      ).length,
      awaitingApproval: inquiries.filter((i) => i.status === "AWAITING_APPROVAL").length,
      sentToBuyer: inquiries.filter((i) => ["SENT_TO_BUYER", "APPROVED"].includes(i.status)).length,
      accepted: inquiries.filter((i) => i.status === "ACCEPTED").length,
    };
  }, [inquiries]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "SUBMITTED":
        return {
          label: "New Submission",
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
          label: "Awaiting Owner Signoff",
          classes: "bg-purple-50 text-purple-800 border-purple-300 ring-2 ring-purple-500/20 font-black",
          dot: "bg-purple-600 animate-pulse",
        };
      case "CHANGES_REQUESTED":
        return {
          label: "Owner Requested Changes",
          classes: "bg-red-50 text-red-700 border-red-200",
          dot: "bg-red-500",
        };
      case "BUYER_CHANGE_REQUESTED":
        return {
          label: "Buyer Requested Changes",
          classes: "bg-orange-50 text-orange-700 border-orange-200",
          dot: "bg-orange-500",
        };
      case "SENT_TO_BUYER":
      case "APPROVED":
        return {
          label: "Quotation Sent",
          classes: "bg-emerald-50 text-emerald-800 border-emerald-300",
          dot: "bg-emerald-500",
        };
      case "ACCEPTED":
        return {
          label: "Accepted by Buyer",
          classes: "bg-teal-50 text-teal-800 border-teal-300 ring-2 ring-teal-500/20 font-black",
          dot: "bg-teal-600",
        };
      case "CLOSED":
        return {
          label: "Converted to Order",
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
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#011207] tracking-tight">Buyer Inquiries & RFQs</h1>
          <p className="text-sm text-[#3D5A2B] mt-1">
            Evaluate overseas garment RFQs, assign merchandising tasks, build costings, and issue owner-approved quotations.
          </p>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-[#D4E4C1] shadow-2xs">
          <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Total Active</span>
          <p className="text-2xl font-black text-zinc-950 mt-1">{metrics.total}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-red-200 bg-red-50/20 shadow-2xs">
          <span className="text-[11px] font-semibold text-red-700 uppercase tracking-wider">Unassigned</span>
          <p className="text-2xl font-black text-red-600 mt-1">{metrics.unassigned}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#D4E4C1] shadow-2xs">
          <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">In Progress</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{metrics.inProgress}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-purple-200 bg-purple-50/30 shadow-2xs">
          <span className="text-[11px] font-semibold text-purple-800 uppercase tracking-wider">Awaiting Owner</span>
          <p className="text-2xl font-black text-purple-700 mt-1">{metrics.awaitingApproval}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#D4E4C1] shadow-2xs">
          <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Quoted</span>
          <p className="text-2xl font-black text-emerald-700 mt-1">{metrics.sentToBuyer}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-teal-200 bg-teal-50/30 shadow-2xs">
          <span className="text-[11px] font-semibold text-teal-800 uppercase tracking-wider">Accepted</span>
          <p className="text-2xl font-black text-teal-700 mt-1">{metrics.accepted}</p>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="space-y-4">
        {/* Search & Assignee Select */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by INQ #, buyer name, style..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-white border border-[#D4E4C1] focus:outline-hidden focus:ring-2 focus:ring-[#8BC53D]/30 focus:border-[#8BC53D] shadow-2xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-zinc-500 whitespace-nowrap">Assignee:</span>
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs bg-white border border-[#D4E4C1] font-medium"
            >
              <option value="ALL">All Team Members</option>
              <option value="UNASSIGNED">Unassigned Only</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role.replace(/_/g, " ")})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tab Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: "ALL", label: "All Inquiries" },
            { id: "UNASSIGNED", label: `Unassigned (${metrics.unassigned})` },
            { id: "IN_PROGRESS", label: "In Progress" },
            { id: "AWAITING_APPROVAL", label: `Awaiting Signoff (${metrics.awaitingApproval})` },
            { id: "CHANGES", label: "Changes Requested" },
            { id: "SENT", label: "Quotation Sent" },
            { id: "ACCEPTED", label: `Accepted (${metrics.accepted})` },
            { id: "CLOSED", label: "Order Converted" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#011207] text-white shadow-xs"
                  : "bg-white text-zinc-600 border border-[#D4E4C1] hover:bg-[#E2F0CC]/40"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inquiry List */}
      {filteredInquiries.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#D4E4C1] p-12 text-center shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-[#E2F0CC] text-[#3D5A2B] flex items-center justify-center mx-auto mb-4 border border-[#D4E4C1]">
            <Inbox className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-zinc-950">No inquiries found</h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto mt-1.5">
            {search
              ? "No inquiries matched your search filter."
              : "When overseas buyers submit new RFQs, they will appear here in the factory inbox for assignment and costing."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredInquiries.map((inq) => {
            const status = getStatusBadge(inq.status);
            const isAwaitingOwner = inq.status === "AWAITING_APPROVAL";
            const isAccepted = inq.status === "ACCEPTED";

            return (
              <div
                key={inq.id}
                className={`bg-white rounded-2xl border transition-all hover:shadow-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-5 ${
                  isAwaitingOwner
                    ? "border-purple-300 ring-1 ring-purple-500/20 bg-purple-50/10"
                    : isAccepted
                    ? "border-teal-300 ring-1 ring-teal-500/20 bg-teal-50/10"
                    : "border-[#D4E4C1]"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-2xl bg-zinc-50 border border-zinc-200 flex items-center justify-center text-zinc-700 shrink-0 mt-0.5">
                    <FileText className="w-5 h-5 text-[#3D5A2B]" />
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

                    <h3 className="text-sm font-bold text-zinc-950 mt-1">{inq.title}</h3>

                    <div className="flex items-center gap-3.5 text-xs text-zinc-500 mt-2 flex-wrap">
                      <span className="font-semibold text-zinc-900 flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                        {inq.buyerName}
                      </span>
                      <span>•</span>
                      <span>
                        {inq.styles?.length || 1} Style{inq.styles?.length !== 1 ? "s" : ""}
                      </span>
                      <span>•</span>
                      <span>Target: {Number(inq.targetTotalQty || 0).toLocaleString()} pcs</span>
                      {inq.requiredExFactoryDate && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-zinc-700">
                            <Clock className="w-3.5 h-3.5 text-zinc-400" />
                            Ex-Factory: {new Date(inq.requiredExFactoryDate).toLocaleDateString()}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Side: Assignee & Action */}
                <div className="flex items-center gap-4 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-zinc-100 justify-between md:justify-end">
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Assignee</span>
                    <p className="text-xs font-bold text-zinc-800 mt-0.5">
                      {inq.assignedUser ? (
                        `${inq.assignedUser.firstName || ""} ${inq.assignedUser.lastName || ""}`.trim() || inq.assignedUser.email
                      ) : (
                        <span className="text-red-500 font-semibold">Unassigned</span>
                      )}
                    </p>
                  </div>

                  <Link
                    href={`/dashboard/inquiries/${inq.id}`}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                      isAwaitingOwner
                        ? "bg-purple-700 text-white hover:bg-purple-800 shadow-purple-600/20"
                        : isAccepted
                        ? "bg-teal-700 text-white hover:bg-teal-800"
                        : "bg-[#011207] text-white hover:bg-zinc-800"
                    }`}
                  >
                    {isAwaitingOwner ? "Review & Signoff" : isAccepted ? "Convert Order" : "Open Workspace"}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
