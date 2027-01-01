"use client";


import { ServerPager, useListRoute } from "@/components/ServerPager";
import React, { useState, useEffect } from "react";
import { Search, Layers, Truck, GitCompare, AlertOctagon, ChevronRight } from "lucide-react";
import { getSampleAnalytics } from "@/app/actions/sample";
import { SampleDetailModal } from "./SampleDetailModal";
import { SampleRevisionCompareModal } from "./SampleRevisionCompareModal";

interface SampleLifecycleHubProps {
  total:number;
  initialSampleId?: string | null;
  initialSamples: import("@/lib/document-types").SampleRow[];
  initialOrders: import("@/lib/document-types").OrderRow[];
  initialInquiries: import("@prisma/client").Inquiry[];
  onRefreshData?: () => void;
}

export function SampleLifecycleHub({
  initialSamples, initialSampleId,total,

  onRefreshData,
}: SampleLifecycleHubProps) {
  const samples = initialSamples;
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(initialSamples.find(s=>s.id===initialSampleId)?.id ?? null);
  const [compareSampleData, setCompareSampleData] = useState<{ sampleId: string; count: number } | null>(null);

  // Search and filters
  const {draft:searchQueryInput,search:setQuery,change,params}=useListRoute();
  const typeFilter=params.get("type")||"ALL";
  const statusFilter=params.get("status")||"ALL";
  const setStatusFilter=(status:string)=>change({status,sampleId:"",q:searchQueryInput});
  const setTypeFilter=(type:string)=>change({type,sampleId:"",q:searchQueryInput});
  const setSearchQuery=(value:string)=>setQuery(value);

  // Analytics
  const [analytics, setAnalytics] = useState<Awaited<ReturnType<typeof getSampleAnalytics>> | undefined>(undefined);

  useEffect(() => {
    let active = true;
    getSampleAnalytics().then(res => { if (active) setAnalytics(res); }).catch(() => { if (active) setAnalytics(null); });
    return () => { active = false; };
  }, [initialSamples]);

  const loadAnalytics = async () => {
    const res = await getSampleAnalytics();
    setAnalytics(res);
  };

  // Filtered samples
  const filteredSamples=samples;
  const page={visible:samples,controls:<ServerPager total={total} label="samples"/>};
  const [now] = useState(() => Date.now());
  const alertItems: { id: string; title: string; desc: string; severity: string }[] = [];

  samples.forEach((s) => {
    if (s.status !== "APPROVED" && s.status !== "CANCELLED" && s.status !== "PRODUCTION_RELEASED") {
      if (s.targetDate && new Date(s.targetDate).getTime() < now) {
        alertItems.push({
          id: s.id,
          severity: "CRITICAL",
          title: `${s.sampleType} Overdue`,
          desc: `${s.styleCode} (${s.order?.poNumber || s.buyerName || "PO"}) target date was ${new Date(s.targetDate).toLocaleDateString()}`,
        });
      } else if (s.status === "BUYER_REVIEW" || s.status === "UNDER_BUYER_REVIEW") {
        alertItems.push({
          id: s.id,
          severity: "HIGH",
          title: `${s.sampleType} Awaiting Buyer Review`,
          desc: `${s.styleCode} Revision V${s.currentRevision} delivered to ${s.buyerName || "buyer"}`,
        });
      } else if (s.status === "REVISION_REQUIRED" || s.status === "REJECTED_RESUBMIT") {
        alertItems.push({
          id: s.id,
          severity: "CRITICAL",
          title: `${s.sampleType} Revision Required`,
          desc: `${s.styleCode} V${s.currentRevision} rejected by buyer — new iteration in progress`,
        });
      }
    }
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">

      {analytics===null && <p role="status" className="text-sm text-slate-600">Sample totals unavailable. <button type="button" onClick={()=>void loadAnalytics().catch(()=>setAnalytics(null))} className="underline">Retry</button></p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">Active Samples</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{analytics?.active ?? "\u2014"}</div>
          <span className="text-[10px] text-slate-500 font-mono">In pipeline</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">Awaiting Buyer</span>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{analytics?.awaitingBuyer ?? "\u2014"}</div>
          <span className="text-[10px] text-slate-500 font-mono">Review gate</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">In Development</span>
          <div className="text-2xl font-extrabold text-blue-600 mt-1">{analytics?.inDevelopment ?? "\u2014"}</div>
          <span className="text-[10px] text-slate-500 font-mono">Sampling floor</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">Revision Required</span>
          <div className="text-2xl font-extrabold text-red-600 mt-1">{analytics?.revisionRequired ?? "\u2014"}</div>
          <span className="text-[10px] text-slate-500 font-mono">Resubmissions</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">Approved</span>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">{analytics?.approved ?? "\u2014"}</div>
          <span className="text-[10px] text-slate-500 font-mono">Ready for bulk</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <span className="text-[11px] font-mono text-slate-400 uppercase block">Avg Turnaround</span>
          <div className="text-2xl font-extrabold text-purple-600 mt-1">{analytics?.avgApprovalTimeDays != null ? analytics.avgApprovalTimeDays+"d" : analytics ? "N/A" : "\u2014"}</div>
          <span className="text-[10px] text-slate-500 font-mono">Buyer approval time</span>
        </div>
      </div>

      {/* 2. "Needs Attention" Operational Alerts */}
      {alertItems.length > 0 && (
        <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-4 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <AlertOctagon className="w-4 h-4 text-red-600 animate-pulse" />
            <span>Samples needing attention ({alertItems.length})</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {alertItems.slice(0, 5).map((alert, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedSampleId(alert.id)}
                className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-left hover:border-amber-500 transition-all shrink-0 shadow-xs"
              >
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900">{alert.title}</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-1">{alert.desc}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3. Search, Filter Bar & Quick Actions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search samples" value={searchQueryInput}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search style code, style name, PO #, buyer, color..."
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8BC53D]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {/* Status Filter Pills */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold text-slate-600">
            {[
              { id: "ALL", label: "All" },
              { id: "ACTIVE", label: "Active" },
              { id: "AWAITING_BUYER", label: "Awaiting Buyer" },
              { id: "REVISION_REQUIRED", label: "Revisions" },
              { id: "APPROVED", label: "Approved" },
            ].map((st) => (
              <button
                key={st.id}
                onClick={() => setStatusFilter(st.id)}
                className={`px-3 py-1 rounded-lg transition-all ${
                  statusFilter === st.id ? "bg-white text-slate-950 shadow-xs" : "hover:text-slate-950"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* Sample Type Dropdown */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800"
          >
            <option value="ALL">All Sample Types</option>
            <option value="PROTO">Proto Sample</option>
            <option value="FIT">Fit Sample</option>
            <option value="SIZE_SET">Size Set</option>
            <option value="PP_SAMPLE">PP Sample (Production Gate)</option>
            <option value="TOP">TOP Sample</option>
            <option value="SHIPPING_SAMPLE">Shipping Sample</option>
            <option value="SALESMAN">Salesman Sample (SMS)</option>
            <option value="PHOTO">Photo Shoot Sample</option>
            <option value="WASH_SAMPLE">Wash / Treatment</option>
            <option value="LAB_DIP">Lab Dip / Shade</option>
            <option value="STRIKE_OFF">Strike-Off Print</option>
            <option value="TRIM_APPROVAL">Trim &amp; Accessory</option>
          </select>

        </div>
      </div>

      {/* 4. Interactive Sample Cards Grid */}
      {page.controls}
      {filteredSamples.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4 shadow-xs">
          <Layers className="h-12 w-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-900">No Samples Found</h3>
          <p className="text-slate-500 text-xs max-w-md mx-auto">
            Try a different search or filter, or use &quot;Request Sample&quot; above to start a new sample.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {page.visible.map((sample) => {
            const isSampleApproved = sample.status === "APPROVED" || sample.status === "APPROVED_WITH_COMMENTS" || sample.status === "PRODUCTION_RELEASED";
            const isSampleRejected = sample.status === "REVISION_REQUIRED" || sample.status === "REJECTED" || sample.status === "REJECTED_RESUBMIT";
            const latestRev = sample.revisions?.[0];

            return (
              <div
                key={sample.id}
                className={`bg-white rounded-2xl border transition-all p-5 shadow-xs hover:shadow-md flex flex-col justify-between ${
                  sample.isHold
                    ? "border-red-300 bg-red-50/10"
                    : isSampleApproved
                    ? "border-emerald-200"
                    : isSampleRejected
                    ? "border-red-200"
                    : "border-slate-200"
                }`}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-sm text-slate-950">{sample.styleName}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono">
                        {sample.styleCode} {sample.colorway && <span>· {sample.colorway}</span>}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                          isSampleApproved
                            ? "bg-emerald-100 text-emerald-800"
                            : isSampleRejected
                            ? "bg-red-100 text-red-800"
                            : sample.status === "DISPATCHED" || sample.status === "IN_TRANSIT"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {sample.status}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                        Rev V{sample.currentRevision}
                      </span>
                    </div>
                  </div>

                  {/* Sample Tags & PO Link */}
                  <div className="flex flex-wrap items-center gap-1.5 mb-3">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {sample.sampleType}
                    </span>
                    {sample.isProductionGate && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                        PP Gate
                      </span>
                    )}
                    {sample.order && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        PO #{sample.order.poNumber || "Linked"}
                      </span>
                    )}
                    {sample.buyerName && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">
                        {sample.buyerName}
                      </span>
                    )}
                  </div>

                  {/* Visual Stepper Progression */}
                  <div className="my-3 py-2 border-y border-slate-100">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                      <span>Dev</span>
                      <span>QA</span>
                      <span>Dispatch</span>
                      <span>Delivered</span>
                      <span>Review</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden flex">
                      <div
                        className={`h-full transition-all ${
                          isSampleApproved
                            ? "bg-emerald-500 w-full"
                            : isSampleRejected
                            ? "bg-red-500 w-4/5"
                            : sample.status === "BUYER_REVIEW" || sample.status === "UNDER_BUYER_REVIEW"
                            ? "bg-amber-500 w-4/5"
                            : sample.status === "DISPATCHED" || sample.status === "IN_TRANSIT"
                            ? "bg-blue-500 w-3/5"
                            : sample.status === "READY_FOR_DISPATCH" || sample.status === "INTERNAL_REVIEW"
                            ? "bg-purple-500 w-2/5"
                            : "bg-slate-400 w-1/5"
                        }`}
                      />
                    </div>
                  </div>

                  {/* Tracking Info if Dispatched */}
                  {latestRev?.courierAwb && (
                    <div className="text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between font-mono mb-3">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Truck className="w-3.5 h-3.5 text-blue-600" />
                        <span>{latestRev.courierCarrier}: <strong>{latestRev.courierAwb}</strong></span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {latestRev.deliveredAt ? "Delivered" : "In Transit"}
                      </span>
                    </div>
                  )}

                  {/* Latest Feedback / Defect Tags */}
                  {latestRev?.rejectionTags && latestRev.rejectionTags.length > 0 && (
                    <div className="text-xs bg-red-50/60 p-2.5 rounded-xl border border-red-200 text-red-900 mb-3 space-y-1">
                      <span className="font-bold block text-[10px] uppercase tracking-wider">Defect Tags:</span>
                      <div className="flex flex-wrap gap-1">
                        {latestRev.rejectionTags.map((tag: string, i: number) => (
                          <span key={i} className="text-[10px] font-bold bg-white px-1.5 py-0.2 rounded border border-red-200">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-[11px] font-mono text-slate-500">
                    Due: <strong className="text-slate-800">{sample.targetDate ? new Date(sample.targetDate).toLocaleDateString() : "—"}</strong>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {sample.revisions?.length > 1 && (
                      <button
                        onClick={() => setCompareSampleData({ sampleId: sample.id, count: sample.revisions.length })}
                        className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-purple-700 transition-colors"
                        title="Compare Revisions"
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => setSelectedSampleId(sample.id)}
                      className="px-3.5 py-2 bg-slate-950 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-1 shadow-xs"
                    >
                      <span>Sample 360</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sample 360 Detail Modal */}
      {selectedSampleId && (
        <SampleDetailModal
          sampleId={selectedSampleId}
          onClose={() => setSelectedSampleId(null)}
          onRefreshParent={() => {
            if (onRefreshData) onRefreshData();
            loadAnalytics();
          }}
        />
      )}

      {/* Compare Revisions Modal */}
      {compareSampleData && (
        <SampleRevisionCompareModal
          sampleId={compareSampleData.sampleId}
          revisionsCount={compareSampleData.count}
          onClose={() => setCompareSampleData(null)}
        />
      )}
    </div>
  );
}
