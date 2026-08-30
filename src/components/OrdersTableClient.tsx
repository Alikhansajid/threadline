"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Package,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Eye,
  RefreshCw,
  Search,
  X,
  Check,
  ArrowRight,
  Plus,
} from "lucide-react";
import { relativeTime } from "@/lib/relativeTime";

export interface SerializedPipelineOrder {
  id: string;
  poNumber: string | null;
  buyerName: string;
  displayBuyer: string;
  deadline: string;
  createdAt: string;
  updatedAt: string;
  buyerViewCount: number;
  showBuyer: boolean;
  showDeadline: boolean;
  styles: string;
  totalQty: number;
  shippedQty: number;
  isCompleted: boolean;
  startedOn: string;
  completedOn: string | null;
  leadTimeDays: number | null;
  isOnTime: boolean;
  daysDiff: number;
  completedBy: string | null;
}

interface OrdersTableClientProps {
  orders: SerializedPipelineOrder[];
  initialTab?: string;
}

export function OrdersTableClient({
  orders,
  initialTab = "all",
}: OrdersTableClientProps) {
  const [currentTab, setCurrentTab] = useState<"all" | "active" | "completed">(
    initialTab === "active" || initialTab === "completed" ? initialTab : "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // 300ms Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim().toLowerCase());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const activeCount = useMemo(() => orders.filter((o) => !o.isCompleted).length, [orders]);
  const completedCount = useMemo(() => orders.filter((o) => o.isCompleted).length, [orders]);

  const filteredOrders = useMemo(() => {
    let result = [...orders];

    // 1. Tab filter
    if (currentTab === "active") {
      result = result.filter((o) => !o.isCompleted);
    } else if (currentTab === "completed") {
      result = result.filter((o) => o.isCompleted);
    }

    // 2. Debounced search
    if (debouncedQuery) {
      result = result.filter((o) => {
        const po = (o.poNumber || "").toLowerCase();
        const buyer = o.displayBuyer.toLowerCase();
        const style = o.styles.toLowerCase();

        return (
          po.includes(debouncedQuery) ||
          buyer.includes(debouncedQuery) ||
          style.includes(debouncedQuery)
        );
      });
    }

    return result;
  }, [orders, currentTab, debouncedQuery]);

  return (
    <div className="space-y-4">
      {/* ─── Search Bar (Full Width) ─── */}
      <div className="relative w-full">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            currentTab === "completed"
              ? "Search completed orders by PO #, buyer, or style..."
              : "Search all orders by PO #, buyer, or style..."
          }
          className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all font-medium shadow-2xs"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer rounded-full"
            title="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ─── Filter Tabs Underneath Search Bar ─── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentTab("all")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              currentTab === "all"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            All Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setCurrentTab("active")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              currentTab === "active"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            In Progress ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setCurrentTab("completed")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              currentTab === "completed"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Completed & Shipped ({completedCount})</span>
          </button>
        </div>
      </div>

      {/* Live search result indicator */}
      {debouncedQuery && (
        <div className="flex items-center justify-between text-xs text-slate-500 font-mono px-1">
          <span>
            Found <strong className="text-slate-900">{filteredOrders.length}</strong> matching &ldquo;{debouncedQuery}&rdquo;
          </span>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="text-emerald-600 hover:text-emerald-700 font-bold hover:underline cursor-pointer"
          >
            Clear Search
          </button>
        </div>
      )}

      {/* ─── Table Container ─── */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 p-12 rounded-2xl flex flex-col items-center justify-center text-center shadow-sm">
          <div className="h-16 w-16 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 text-2xl mb-6">
            <Package className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">
            {debouncedQuery
              ? "No matching orders found"
              : currentTab === "completed"
              ? "No completed orders yet"
              : "No orders found"}
          </h2>
          <p className="text-slate-500 max-w-sm mb-6 text-xs">
            {debouncedQuery
              ? `No orders match "${debouncedQuery}". Try checking for typos or searching by a different term.`
              : currentTab === "completed"
              ? "Orders will automatically appear here once all line items reach 100% at the final shipping milestone."
              : "Create your first order to start tracking your production pipeline in real-time."}
          </p>
          {debouncedQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-all cursor-pointer"
            >
              Clear Search
            </button>
          ) : (
            currentTab !== "completed" && (
              <Link
                href="/dashboard/orders/new"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-all shadow-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Create First Order</span>
              </Link>
            )
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Buyer & PO #</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Style / Product</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Total Qty</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">Started On</th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">
                    {currentTab === "completed" ? "Completed On" : "Deadline / Completed"}
                  </th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs">
                    {currentTab === "completed" ? "Lead Time" : "Progress"}
                  </th>
                  <th className="px-6 py-5 font-semibold text-slate-500 uppercase tracking-wider text-xs text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => {
                  const isShipped = order.isCompleted;
                  const isOverdue = !isShipped && new Date(order.deadline) < new Date();
                  const pct = order.totalQty > 0 ? Math.round((order.shippedQty / order.totalQty) * 100) : 0;

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50 transition-colors group cursor-pointer"
                    >
                      {/* Buyer & PO # */}
                      <td className="px-6 py-6">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          <div className="font-bold text-slate-900">{order.displayBuyer}</div>
                          <div className="text-xs text-slate-400 font-mono mt-0.5">
                            {order.poNumber ? `PO #${order.poNumber}` : "No PO #"}
                          </div>
                          {order.buyerViewCount > 0 && order.showBuyer && (
                            <div className="flex items-center gap-1 mt-1 text-[10px] text-emerald-600 font-mono">
                              <Eye className="h-3 w-3" />
                              <span>{order.buyerViewCount} buyer view{order.buyerViewCount !== 1 ? "s" : ""}</span>
                            </div>
                          )}
                        </Link>
                      </td>

                      {/* Style / Product */}
                      <td className="px-6 py-6 text-slate-600">
                        <Link href={`/dashboard/orders/${order.id}`} className="block truncate max-w-[200px]" title={order.styles}>
                          {order.styles || "No styles"}
                        </Link>
                      </td>

                      {/* Total Qty */}
                      <td className="px-6 py-6 font-bold text-slate-900">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          {order.totalQty.toLocaleString()} <span className="text-slate-500 font-normal text-xs">units</span>
                        </Link>
                      </td>

                      {/* Started On */}
                      <td className="px-6 py-6 font-mono text-slate-600 text-xs">
                        <Link href={`/dashboard/orders/${order.id}`} className="block space-y-0.5">
                          <span className="font-semibold text-slate-900 block">
                            {new Date(order.startedOn).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            {relativeTime(order.createdAt)}
                          </span>
                        </Link>
                      </td>

                      {/* Deadline / Completed On */}
                      <td className="px-6 py-6 font-mono text-slate-600 text-xs">
                        <Link href={`/dashboard/orders/${order.id}`} className="block">
                          {isShipped && order.completedOn ? (
                            <div className="space-y-0.5">
                              <span className="font-bold text-emerald-700 block">
                                {new Date(order.completedOn).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                              </span>
                              <span className="text-[10px] text-emerald-600 font-bold block">
                                {order.isOnTime
                                  ? order.daysDiff > 0
                                    ? `✓ ${order.daysDiff}d early`
                                    : "✓ On Schedule"
                                  : `⚠ +${order.daysDiff}d delayed`}
                              </span>
                            </div>
                          ) : (
                            <span className={`flex items-center space-x-1.5 ${isOverdue && order.showDeadline ? "text-red-600 font-semibold" : "text-slate-600"}`}>
                              {isOverdue && order.showDeadline && <AlertTriangle className="h-3.5 w-3.5" />}
                              <span>
                                {order.showDeadline
                                  ? new Date(order.deadline).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    })
                                  : "—"}
                              </span>
                            </span>
                          )}
                        </Link>
                      </td>

                      {/* Lead Time / Progress */}
                      <td className="px-6 py-6">
                        <Link href={`/dashboard/orders/${order.id}`} className="block max-w-[200px]">
                          {isShipped ? (
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-xs text-zinc-800 px-2.5 py-1 rounded bg-zinc-100 border border-zinc-200">
                              <Clock className="w-3 h-3 text-zinc-500" />
                              <span>{order.leadTimeDays} days cycle</span>
                            </span>
                          ) : (
                            <div className="flex items-center gap-3">
                              <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    isOverdue ? "bg-red-500" : "bg-blue-500"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                ></div>
                              </div>
                              <span className={`text-xs font-semibold ${
                                isOverdue ? "text-red-600" : "text-blue-600"
                              }`}>
                                {pct}%
                              </span>
                            </div>
                          )}
                        </Link>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-6 text-right">
                        <Link href={`/dashboard/orders/${order.id}`} className="inline-block">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                            isShipped
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 font-bold"
                              : isOverdue
                              ? "bg-red-50 text-red-600 border-red-100"
                              : "bg-blue-50 text-blue-600 border-blue-100"
                          }`}>
                            {isShipped ? "Completed & Shipped" : isOverdue ? "Overdue" : "In Progress"}
                          </span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="block md:hidden divide-y divide-slate-100">
            {filteredOrders.map((order) => {
              const isShipped = order.isCompleted;
              const isOverdue = !isShipped && new Date(order.deadline) < new Date();

              return (
                <Link
                  key={order.id}
                  href={`/dashboard/orders/${order.id}`}
                  className="block p-4 hover:bg-slate-50 active:bg-slate-100 transition-colors space-y-2"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{order.displayBuyer}</h4>
                      <p className="text-xs text-slate-500 font-semibold mt-0.5">
                        PO: {order.poNumber || "N/A"}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                      isShipped
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : isOverdue
                        ? "bg-red-50 text-red-600 border-red-100"
                        : "bg-blue-50 text-blue-600 border-blue-100"
                    }`}>
                      {isShipped ? "Shipped" : isOverdue ? "Overdue" : "In Progress"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-1">
                    {order.styles || "No styles"} &bull; <strong className="text-slate-900">{order.totalQty.toLocaleString()} units</strong>
                  </p>
                  <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 gap-2 font-mono">
                    <span>Started: {new Date(order.startedOn).toLocaleDateString()}</span>
                    {isShipped && order.completedOn ? (
                      <span className="text-emerald-700 font-bold">Completed: {new Date(order.completedOn).toLocaleDateString()} ({order.leadTimeDays}d)</span>
                    ) : (
                      <span>Deadline: {order.showDeadline ? new Date(order.deadline).toLocaleDateString() : "—"}</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
