"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  Search,
  X,
  Check,
  Package,
  SlidersHorizontal,
  Calendar,
} from "lucide-react";
import { relativeTime } from "@/lib/relativeTime";

export interface SerializedCompletedOrder {
  id: string;
  poNumber: string | null;
  buyerName: string;
  displayBuyer: string;
  incoterms: string | null;
  portOfLoading: string | null;
  paymentTerms: string | null;
  deadline: string;
  createdAt: string;
  styles: string;
  totalQty: number;
  startedOn: string;
  completedOn: string | null;
  leadTimeDays: number;
  isOnTime: boolean;
  daysDiff: number;
  completedBy: string | null;
}

interface CompletedOrdersSectionProps {
  orders: SerializedCompletedOrder[];
}

export function CompletedOrdersSection({ orders }: CompletedOrdersSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [fulfillmentFilter, setFulfillmentFilter] = useState<"ALL" | "ON_TIME" | "DELAYED">("ALL");
  const [leadTimeFilter, setLeadTimeFilter] = useState<"ALL" | "FAST" | "MEDIUM" | "SLOW">("ALL");
  const [sortBy, setSortBy] = useState<"NEWEST" | "OLDEST" | "FASTEST" | "SLOWEST" | "QTY">("NEWEST");

  // 300ms Debounce for search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim().toLowerCase());
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Filtered & Sorted Orders
  const filteredOrders = useMemo(() => {
    let result = [...orders];

    // 1. Text search across PO, Buyer, Style, Port, Incoterms
    if (debouncedQuery) {
      result = result.filter((o) => {
        const po = (o.poNumber || "").toLowerCase();
        const buyer = o.displayBuyer.toLowerCase();
        const style = o.styles.toLowerCase();
        const port = (o.portOfLoading || "").toLowerCase();
        const inco = (o.incoterms || "").toLowerCase();
        const terms = (o.paymentTerms || "").toLowerCase();

        return (
          po.includes(debouncedQuery) ||
          buyer.includes(debouncedQuery) ||
          style.includes(debouncedQuery) ||
          port.includes(debouncedQuery) ||
          inco.includes(debouncedQuery) ||
          terms.includes(debouncedQuery)
        );
      });
    }

    // 2. Fulfillment status filter
    if (fulfillmentFilter === "ON_TIME") {
      result = result.filter((o) => o.isOnTime);
    } else if (fulfillmentFilter === "DELAYED") {
      result = result.filter((o) => !o.isOnTime);
    }

    // 3. Lead time filter
    if (leadTimeFilter === "FAST") {
      result = result.filter((o) => o.leadTimeDays <= 14);
    } else if (leadTimeFilter === "MEDIUM") {
      result = result.filter((o) => o.leadTimeDays > 14 && o.leadTimeDays <= 30);
    } else if (leadTimeFilter === "SLOW") {
      result = result.filter((o) => o.leadTimeDays > 30);
    }

    // 4. Sorting
    result.sort((a, b) => {
      if (sortBy === "NEWEST") {
        return new Date(b.completedOn || b.createdAt).getTime() - new Date(a.completedOn || a.createdAt).getTime();
      }
      if (sortBy === "OLDEST") {
        return new Date(a.completedOn || a.createdAt).getTime() - new Date(b.completedOn || b.createdAt).getTime();
      }
      if (sortBy === "FASTEST") {
        return a.leadTimeDays - b.leadTimeDays;
      }
      if (sortBy === "SLOWEST") {
        return b.leadTimeDays - a.leadTimeDays;
      }
      if (sortBy === "QTY") {
        return b.totalQty - a.totalQty;
      }
      return 0;
    });

    return result;
  }, [orders, debouncedQuery, fulfillmentFilter, leadTimeFilter, sortBy]);

  // Aggregate metrics for matching orders
  const metrics = useMemo(() => {
    const totalPcs = filteredOrders.reduce((sum, o) => sum + o.totalQty, 0);
    const avgCycle =
      filteredOrders.length > 0
        ? Math.round(filteredOrders.reduce((sum, o) => sum + o.leadTimeDays, 0) / filteredOrders.length)
        : 0;
    const onTimeCount = filteredOrders.filter((o) => o.isOnTime).length;
    const onTimeRate =
      filteredOrders.length > 0 ? Math.round((onTimeCount / filteredOrders.length) * 100) : 100;

    return { totalPcs, avgCycle, onTimeRate };
  }, [filteredOrders]);

  const hasActiveFilters =
    searchQuery !== "" || fulfillmentFilter !== "ALL" || leadTimeFilter !== "ALL" || sortBy !== "NEWEST";

  const clearFilters = () => {
    setSearchQuery("");
    setDebouncedQuery("");
    setFulfillmentFilter("ALL");
    setLeadTimeFilter("ALL");
    setSortBy("NEWEST");
  };

  return (
    <div className="bg-white border border-[#D4E4C1] rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
      {/* ─── Header & Telemetry (Mobile Responsive) ─── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E2F0CC] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100 shadow-2xs shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight flex flex-wrap items-center gap-2">
                <span>Completed & Dispatched Orders</span>
                <span className="bg-emerald-50 text-emerald-700 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border border-emerald-200">
                  {orders.length} Fulfilled
                </span>
              </h2>
              <p className="text-xs text-zinc-500 font-mono">
                Production lifecycle archive, turnaround cycle times, and fulfillment verification
              </p>
            </div>
          </div>
        </div>

        {/* Quick KPI pills */}
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-[#F8FBF4] border border-[#D4E4C1] text-zinc-700 flex items-center gap-1.5 shrink-0">
            <Package className="w-3.5 h-3.5 text-emerald-600" />
            <span>Volume: <strong className="text-zinc-950">{metrics.totalPcs.toLocaleString()}</strong> pcs</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#F8FBF4] border border-[#D4E4C1] text-zinc-700 flex items-center gap-1.5 shrink-0">
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Avg Cycle: <strong className="text-zinc-950">{metrics.avgCycle}d</strong></span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-1.5 shrink-0">
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span>On-Time: <strong>{metrics.onTimeRate}%</strong></span>
          </div>
        </div>
      </div>

      {/* ─── Search Bar & Filter Controls (Filters MOVED UNDER Search Bar) ─── */}
      <div className="space-y-3">
        {/* ROW 1: Full-Width Search Input */}
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search completed orders by PO #, buyer, style, port, terms..."
            className="w-full pl-10 pr-9 py-2.5 bg-[#F8FBF4] border border-[#D4E4C1] rounded-xl text-xs sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 font-medium transition-all shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 p-1 cursor-pointer rounded-full"
              title="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {debouncedQuery !== searchQuery && (
            <span className="absolute right-10 top-1/2 -translate-y-1/2 text-[10px] text-zinc-400 font-mono animate-pulse">
              filtering...
            </span>
          )}
        </div>

        {/* ROW 2: Filters Directly Under the Search Bar */}
        <div className="flex flex-col sm:flex-row flex-wrap sm:items-center justify-between gap-3 pt-1">
          {/* Left: Fulfillment Filter Pills */}
          <div className="flex items-center gap-1 bg-[#F8FBF4] p-1 rounded-xl border border-[#D4E4C1] w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setFulfillmentFilter("ALL")}
              className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                fulfillmentFilter === "ALL"
                  ? "bg-white text-zinc-900 shadow-2xs border border-zinc-200/80"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              All Orders
            </button>
            <button
              type="button"
              onClick={() => setFulfillmentFilter("ON_TIME")}
              className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                fulfillmentFilter === "ON_TIME"
                  ? "bg-emerald-600 text-white shadow-2xs"
                  : "text-emerald-700 hover:text-emerald-900"
              }`}
            >
              ✓ On-Time
            </button>
            <button
              type="button"
              onClick={() => setFulfillmentFilter("DELAYED")}
              className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                fulfillmentFilter === "DELAYED"
                  ? "bg-amber-600 text-white shadow-2xs"
                  : "text-amber-700 hover:text-amber-900"
              }`}
            >
              ⚠ Delayed
            </button>
          </div>

          {/* Right: Lead Time & Sort Dropdowns */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              value={leadTimeFilter}
              onChange={(e) => setLeadTimeFilter(e.target.value as any)}
              className="flex-1 sm:flex-none py-2 px-3 bg-[#F8FBF4] border border-[#D4E4C1] rounded-xl text-xs text-zinc-700 font-medium focus:outline-none focus:border-emerald-600 cursor-pointer shadow-2xs"
            >
              <option value="ALL">All Lead Times</option>
              <option value="FAST">Fast Cycle (≤ 14d)</option>
              <option value="MEDIUM">Standard (15-30d)</option>
              <option value="SLOW">Extended (&gt; 30d)</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="flex-1 sm:flex-none py-2 px-3 bg-[#F8FBF4] border border-[#D4E4C1] rounded-xl text-xs text-zinc-700 font-medium focus:outline-none focus:border-emerald-600 cursor-pointer shadow-2xs"
            >
              <option value="NEWEST">Completed (Newest)</option>
              <option value="OLDEST">Completed (Oldest)</option>
              <option value="FASTEST">Fastest Turnaround</option>
              <option value="SLOWEST">Longest Cycle</option>
              <option value="QTY">Highest Units</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="w-full sm:w-auto text-center py-2 px-3 text-xs text-emerald-700 hover:text-emerald-900 font-bold hover:underline inline-flex items-center justify-center gap-1 cursor-pointer bg-emerald-50 rounded-xl border border-emerald-200"
                title="Clear all filters"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Filter status bar */}
        <div className="flex items-center justify-between text-xs text-zinc-500 font-mono px-1 pt-1">
          <span>
            Showing <strong className="text-zinc-900">{filteredOrders.length}</strong> of{" "}
            <strong>{orders.length}</strong> completed order{orders.length !== 1 ? "s" : ""}
            {debouncedQuery && <span> matching &ldquo;{debouncedQuery}&rdquo;</span>}
          </span>
        </div>
      </div>

      {/* ─── Orders Display (Desktop Table + Mobile Responsive Cards) ─── */}
      {filteredOrders.length === 0 ? (
        <div className="text-center py-12 px-4 rounded-xl bg-[#F8FBF4] border border-dashed border-[#D4E4C1]">
          <CheckCircle2 className="h-10 w-10 text-zinc-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-zinc-800">No Matching Completed Orders</h3>
          <p className="text-xs text-zinc-500 font-mono max-w-md mx-auto mt-1 mb-4">
            {hasActiveFilters
              ? "No orders match your current search query or filter criteria. Try resetting or adjusting your filters."
              : "Completed orders will automatically appear here once all line items reach 100% at the final dispatch milestone."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-2xs cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* DESKTOP TABLE VIEW (Visible on screens >= md) */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-[#D4E4C1]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FBF4] border-b border-[#D4E4C1] text-zinc-600 font-mono uppercase text-[11px]">
                  <th className="py-3.5 px-4 font-bold">Order / PO #</th>
                  <th className="py-3.5 px-4 font-bold">Buyer</th>
                  <th className="py-3.5 px-4 font-bold">Styles & Volume</th>
                  <th className="py-3.5 px-4 font-bold">Started On</th>
                  <th className="py-3.5 px-4 font-bold">Completed On</th>
                  <th className="py-3.5 px-4 font-bold">Lead Time</th>
                  <th className="py-3.5 px-4 font-bold">Fulfillment</th>
                  <th className="py-3.5 px-4 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2F0CC] bg-white">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F8FBF4]/80 transition-colors group">
                    {/* Order / PO # */}
                    <td className="py-4 px-4 font-mono font-bold text-zinc-900">
                      <Link href={`/dashboard/orders/${order.id}`} className="hover:text-emerald-600 transition-colors">
                        {order.poNumber ? `PO #${order.poNumber}` : order.buyerName}
                      </Link>
                      {order.incoterms && (
                        <span className="block text-[10px] text-zinc-400 font-normal mt-0.5">
                          {order.incoterms} {order.portOfLoading ? `• ${order.portOfLoading}` : ""}
                        </span>
                      )}
                    </td>

                    {/* Buyer */}
                    <td className="py-4 px-4">
                      <span className="font-semibold text-zinc-900">{order.displayBuyer}</span>
                    </td>

                    {/* Styles & Volume */}
                    <td className="py-4 px-4">
                      <div className="max-w-[220px]">
                        <span className="font-medium text-zinc-800 block truncate" title={order.styles}>
                          {order.styles || "Garments"}
                        </span>
                        <span className="font-mono font-bold text-emerald-700 text-[11px]">
                          {order.totalQty.toLocaleString()} units
                        </span>
                      </div>
                    </td>

                    {/* Started On */}
                    <td className="py-4 px-4 font-mono text-zinc-700">
                      <div className="space-y-0.5">
                        <span className="font-bold text-zinc-900 block">
                          {new Date(order.startedOn).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <span className="text-[10px] text-zinc-400 block">
                          {relativeTime(order.createdAt)}
                        </span>
                      </div>
                    </td>

                    {/* Completed On */}
                    <td className="py-4 px-4 font-mono text-zinc-700">
                      <div className="space-y-0.5">
                        <span className="font-bold text-emerald-700 block">
                          {order.completedOn
                            ? new Date(order.completedOn).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })
                            : "—"}
                        </span>
                        {order.completedBy && (
                          <span className="text-[10px] text-zinc-400 block truncate max-w-[140px]" title={order.completedBy}>
                            by {order.completedBy}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Lead Time */}
                    <td className="py-4 px-4 font-mono">
                      <span className="inline-flex items-center gap-1 font-bold text-zinc-900 px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200">
                        <Clock className="w-3 h-3 text-zinc-500" />
                        <span>{order.leadTimeDays}d cycle</span>
                      </span>
                    </td>

                    {/* Fulfillment */}
                    <td className="py-4 px-4 font-mono">
                      {order.isOnTime ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <Check className="w-3 h-3" />
                          <span>{order.daysDiff > 0 ? `${order.daysDiff}d ahead` : "On Schedule"}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          <AlertTriangle className="w-3 h-3" />
                          <span>+{order.daysDiff}d delayed</span>
                        </span>
                      )}
                    </td>

                    {/* Action */}
                    <td className="py-4 px-4 text-right">
                      <Link
                        href={`/dashboard/orders/${order.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#D4E4C1] text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300 font-bold transition-all text-xs shadow-2xs cursor-pointer"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* MOBILE CARDS VIEW (Visible on screens < md) */}
          <div className="block md:hidden space-y-3">
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className="bg-[#F8FBF4] border border-[#D4E4C1] rounded-xl p-4 space-y-3 shadow-2xs"
              >
                {/* Header: PO # / Buyer & Fulfillment Pill */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-zinc-900 text-sm">
                      {order.poNumber ? `PO #${order.poNumber}` : order.buyerName}
                    </h4>
                    <p className="text-xs text-zinc-600 font-medium mt-0.5">
                      Buyer: <strong className="text-zinc-900">{order.displayBuyer}</strong>
                    </p>
                    {order.incoterms && (
                      <span className="text-[10px] text-zinc-400 font-mono block mt-0.5">
                        {order.incoterms} {order.portOfLoading ? `• ${order.portOfLoading}` : ""}
                      </span>
                    )}
                  </div>

                  <div>
                    {order.isOnTime ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                        <Check className="w-3 h-3" />
                        <span>{order.daysDiff > 0 ? `${order.daysDiff}d early` : "On Schedule"}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-mono">
                        <AlertTriangle className="w-3 h-3" />
                        <span>+{order.daysDiff}d delayed</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Garments & Units */}
                <div className="p-2.5 bg-white rounded-lg border border-[#E2F0CC] flex items-center justify-between text-xs">
                  <span className="text-zinc-700 font-medium truncate max-w-[200px]" title={order.styles}>
                    {order.styles || "Garments"}
                  </span>
                  <span className="font-mono font-bold text-emerald-700 text-xs shrink-0">
                    {order.totalQty.toLocaleString()} units
                  </span>
                </div>

                {/* Timeline Grid */}
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-zinc-600 pt-1 border-t border-[#E2F0CC]">
                  <div>
                    <span className="text-zinc-400 block text-[10px]">STARTED ON</span>
                    <strong className="text-zinc-900">
                      {new Date(order.startedOn).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </strong>
                  </div>
                  <div>
                    <span className="text-zinc-400 block text-[10px]">COMPLETED ON</span>
                    <strong className="text-emerald-700">
                      {order.completedOn
                        ? new Date(order.completedOn).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                        : "—"}
                    </strong>
                    {order.completedBy && (
                      <span className="block text-[9px] text-zinc-400 truncate">by {order.completedBy}</span>
                    )}
                  </div>
                </div>

                {/* Bottom Row: Lead Time Badge & Details Button */}
                <div className="flex items-center justify-between pt-2 border-t border-[#E2F0CC]">
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] text-zinc-800 px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200">
                    <Clock className="w-3 h-3 text-zinc-500" />
                    <span>{order.leadTimeDays}d cycle</span>
                  </span>

                  <Link
                    href={`/dashboard/orders/${order.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition-colors shadow-2xs"
                  >
                    <span>Details</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
