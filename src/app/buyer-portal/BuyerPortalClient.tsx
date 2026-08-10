"use client";

import { useState } from "react";
import { Building2, MapPin, ChevronDown, ChevronUp, Clock, Calendar, CheckCircle2 } from "lucide-react";

export default function BuyerPortalClient({ groupedByOrg }: { groupedByOrg: any }) {
  const [expandedOrders, setExpandedOrders] = useState<{ [orderId: string]: boolean }>({});

  const toggleExpand = (orderId: string) => {
    setExpandedOrders((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  return (
    <div className="space-y-8">
      {Object.values(groupedByOrg).map(({ org, items }: any) => (
        <div key={org.id} className="space-y-4">
          {/* Supplier Section Header */}
          <div className="flex items-center gap-3 pb-2 border-b border-slate-200">
            <div className="p-2 rounded-lg bg-slate-200 text-slate-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold text-slate-900 text-lg flex items-center gap-2 truncate">
                <span className="truncate">{org.name}</span>
              </h2>
              {org.location && (
                <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{org.location}</span>
                </p>
              )}
            </div>
            <span className="ml-auto text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
              {items.length} Order{items.length !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Orders Cards Grid */}
          <div className="space-y-4">
            {items.map(({ order }: any) => {
              const totalUnits = order.lineItems.reduce((acc: number, item: any) => acc + item.totalQty, 0);
              
              // Calculate overall completed units across all line items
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
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden transition-all hover:border-slate-300"
                >
                  <div className="p-6 space-y-4">
                    {/* Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-semibold uppercase text-blue-600 tracking-wider">
                          PO #{order.poNumber || "N/A"}
                        </span>
                        <h3 className="font-bold text-slate-900 text-xl">{order.buyerName}</h3>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                            isOverdue
                              ? "bg-red-100 text-red-700 border border-red-200"
                              : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {isOverdue ? "OVERDUE" : `Due in ${daysLeft} days`}
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-sm font-semibold">
                        <span className="text-slate-700">Overall Progress</span>
                        <span className="text-blue-600">
                          {percentComplete}% — {completedUnits.toLocaleString()} / {totalUnits.toLocaleString()} units complete
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
                        <div
                          className="bg-blue-600 h-3 rounded-full transition-all duration-500"
                          style={{ width: `${percentComplete}%` }}
                        />
                      </div>
                    </div>

                    {/* Expand Toggle Button */}
                    <button
                      onClick={() => toggleExpand(order.id)}
                      className="w-full pt-2 flex items-center justify-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 border-t border-slate-100 transition-colors"
                    >
                      {isExpanded ? "Hide Detailed Stages" : "View Detailed Production Breakdown"}
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  </div>

                  {/* Expandable Breakdown */}
                  {isExpanded && (
                    <div className="bg-slate-50 p-6 border-t border-slate-200 space-y-6">
                      <h4 className="font-bold text-slate-900 text-base">Stage Progress by Style</h4>
                      <div className="space-y-4">
                        {order.lineItems.map((item: any) => (
                          <div key={item.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                            <div className="flex justify-between items-center">
                              <div>
                                <span className="font-bold text-slate-900">{item.styleName}</span>
                                <span className="text-xs text-slate-500 ml-2">Code: {item.itemCode}</span>
                              </div>
                              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg">
                                Total: {item.totalQty.toLocaleString()} pcs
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
                                    className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1"
                                  >
                                    <div className="flex justify-between text-xs font-semibold">
                                      <span className="text-slate-700">{stage.name}</span>
                                      <span className="text-blue-600">{stagePercent}%</span>
                                    </div>
                                    <p className="text-[11px] text-slate-500">
                                      {stageDone.toLocaleString()} / {item.totalQty.toLocaleString()} units
                                    </p>
                                    <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                      <div
                                        className="h-1.5 rounded-full"
                                        style={{
                                          width: `${stagePercent}%`,
                                          backgroundColor: stage.color || "#2563EB",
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
