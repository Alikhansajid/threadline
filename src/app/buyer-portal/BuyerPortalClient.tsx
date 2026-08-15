"use client";

import { useState, useEffect } from "react";
import { Building2, MapPin, ChevronDown, ChevronUp, Clock, RefreshCw } from "lucide-react";
import { relativeTime } from "@/lib/relativeTime";
import { recordBuyerView } from "@/app/actions/recordBuyerView";

export default function BuyerPortalClient({ groupedByOrg }: { groupedByOrg: any }) {
  const [expandedOrders, setExpandedOrders] = useState<{ [orderId: string]: boolean }>({});
  const [, setTick] = useState(0);

  const toggleExpand = (orderId: string) => {
    setExpandedOrders((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  // Record buyer views on mount (once per page load)
  useEffect(() => {
    const allOrderIds: string[] = [];
    for (const { items } of Object.values(groupedByOrg) as any[]) {
      for (const { order } of items) {
        allOrderIds.push(order.id);
      }
    }
    // Fire-and-forget view recording for each order
    allOrderIds.forEach((id) => recordBuyerView(id));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Refresh relative time display every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8 font-sans">
      {Object.values(groupedByOrg).map(({ org, items }: any) => (
        <div key={org.id} className="space-y-4">
          {/* Supplier Section Header */}
          <div className="flex items-center gap-3 pb-3 border-b border-zinc-200">
            <div className="p-2 rounded-lg bg-zinc-950 text-emerald-400 border border-zinc-800">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold text-zinc-950 text-base flex items-center gap-2 truncate">
                <span className="truncate">{org.name}</span>
              </h2>
              {org.location && (
                <p className="text-xs text-zinc-500 font-mono flex items-center gap-1 truncate mt-0.5">
                  <MapPin className="h-3 w-3 shrink-0 text-emerald-600" />
                  <span className="truncate">{org.location}</span>
                </p>
              )}
            </div>
            <span className="ml-auto text-xs font-mono font-semibold px-2.5 py-1 rounded bg-zinc-100 text-zinc-700 border border-zinc-200">
              {items.length} ORDER{items.length !== 1 ? "S" : ""} LOGGED
            </span>
          </div>

          {/* Orders Cards Grid */}
          <div className="space-y-4">
            {items.map(({ order }: any) => {
              const totalUnits = order.lineItems.reduce((acc: number, item: any) => acc + item.totalQty, 0);
              
              let completedUnits = 0;
              order.lineItems.forEach((item: any) => {
                const finalStage = order.stages[order.stages.length - 1];
                if (finalStage) {
                  const finalLogs = item.stageProgress.filter((p: any) => p.orderStageId === finalStage.id);
                  const itemDone = finalLogs.reduce((sum: number, l: any) => sum + l.quantity, 0);
                  completedUnits += Math.min(itemDone, item.totalQty);
                }
              });

              const percentComplete = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;
              const deadlineDate = new Date(order.deadline);
              const daysLeft = Math.ceil((deadlineDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24));
              const isOverdue = daysLeft < 0;

              const isExpanded = !!expandedOrders[order.id];

              return (
                <div
                  key={order.id}
                  className="bg-white rounded-xl border border-zinc-200 shadow-xs overflow-hidden transition-all hover:border-zinc-300"
                >
                  <div className="p-6 space-y-4">
                    {/* Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-xs text-zinc-500 font-semibold">
                            PO #{order.poNumber || "N/A"}
                          </span>
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                          </span>
                          <span className="font-mono text-[10px] text-emerald-600 font-bold uppercase">LIVE</span>
                        </div>
                        <h3 className="font-bold text-zinc-950 text-lg">{order.buyerName}</h3>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded font-mono text-xs font-bold uppercase border ${
                            isOverdue
                              ? "bg-red-50 text-red-600 border-red-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {isOverdue ? "OVERDUE" : `DUE IN ${daysLeft} DAYS`}
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-zinc-700">Overall Production Progress</span>
                        <span className="font-mono text-emerald-600">
                          {percentComplete}% — {completedUnits.toLocaleString()} / {totalUnits.toLocaleString()} units complete
                        </span>
                      </div>
                      <div className="w-full bg-zinc-100 rounded-full h-2.5 overflow-hidden border border-zinc-200">
                        <div
                          className="bg-emerald-500 h-2.5 rounded-full transition-all duration-500"
                          style={{ width: `${percentComplete}%` }}
                        />
                      </div>
                    </div>

                    {/* Last Updated Indicator */}
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-mono">
                      <RefreshCw className="h-3 w-3 text-emerald-500" />
                      <span>Last updated: <span className="text-zinc-600 font-semibold">{relativeTime(order.updatedAt)}</span></span>
                    </div>

                    {/* Expand Toggle Button */}
                    <button
                      onClick={() => toggleExpand(order.id)}
                      className="w-full pt-2 flex items-center justify-center gap-1.5 text-xs font-mono font-bold text-zinc-700 hover:text-zinc-950 border-t border-zinc-100 transition-colors"
                    >
                      {isExpanded ? "HIDE DETAILED STAGES" : "VIEW DETAILED PRODUCTION BREAKDOWN"}
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  </div>

                  {/* Expandable Breakdown */}
                  {isExpanded && (
                    <div className="bg-zinc-950 p-6 border-t border-zinc-800 text-zinc-100 space-y-6">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-white text-sm">Stage Progress by Style</h4>
                        <span className="text-[10px] font-mono text-emerald-400 uppercase">TELEMETRY DETAIL</span>
                      </div>
                      <div className="space-y-4">
                        {order.lineItems.map((item: any) => (
                          <div key={item.id} className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 space-y-3">
                            <div className="flex justify-between items-center">
                              <div>
                                <span className="font-bold text-white text-sm">{item.styleName}</span>
                                <span className="text-xs font-mono text-zinc-400 ml-2">Code: {item.itemCode}</span>
                              </div>
                              <span className="text-xs font-mono font-semibold px-2.5 py-1 bg-zinc-800 text-zinc-300 rounded border border-zinc-700">
                                TOTAL: {item.totalQty.toLocaleString()} PCS
                              </span>
                            </div>

                            {/* Stages breakdown for this line item */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                              {order.stages.map((stage: any) => {
                                const logs = item.stageProgress.filter((p: any) => p.orderStageId === stage.id);
                                const stageDone = logs.reduce((sum: number, l: any) => sum + l.quantity, 0);
                                const stagePercent = Math.min(100, Math.round((stageDone / item.totalQty) * 100));

                                return (
                                  <div
                                    key={stage.id}
                                    className="p-3 bg-zinc-950 rounded-lg border border-zinc-800 space-y-1.5"
                                  >
                                    <div className="flex justify-between text-xs font-mono font-semibold">
                                      <span className="text-zinc-300">{stage.name}</span>
                                      <span className="text-emerald-400">{stagePercent}%</span>
                                    </div>
                                    <p className="text-[10px] font-mono text-zinc-500">
                                      {stageDone.toLocaleString()} / {item.totalQty.toLocaleString()} units
                                    </p>
                                    <div className="w-full bg-zinc-800 rounded-full h-1.5 overflow-hidden">
                                      <div
                                        className="h-1.5 rounded-full"
                                        style={{
                                          width: `${stagePercent}%`,
                                          backgroundColor: stage.color || "#10B981",
                                        }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
