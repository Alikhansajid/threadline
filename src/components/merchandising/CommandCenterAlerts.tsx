"use client";

import React, { useState, useEffect } from "react";
import { AlertOctagon, ChevronRight, RefreshCw, CheckCircle2, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { getMerchandisingCommandCenterAlerts } from "@/app/actions/merchandising";

interface CommandCenterAlertsProps {
  onOpenOrder360: (orderId: string) => void;
  onNavigateToTab: (tab: "ta" | "sample" | "quote" | "bom" | "packing" | "audit") => void;
}

export function CommandCenterAlerts({ onOpenOrder360, onNavigateToTab }: CommandCenterAlertsProps) {
  const router = useRouter();
  const [alerts, setAlerts] = useState<NonNullable<Awaited<ReturnType<typeof getMerchandisingCommandCenterAlerts>>["alerts"]>>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>("ALL");

  const loadAlerts = async () => {
    setLoading(true);
    const res = await getMerchandisingCommandCenterAlerts();
    setLoading(false);
    if (res?.alerts) {
      setAlerts(res.alerts);
    }
  };

  useEffect(() => {
    let active = true;
    getMerchandisingCommandCenterAlerts().then(res => {
      if (active && res.alerts) setAlerts(res.alerts);
    }).catch(() => { if (active) setAlerts([]); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredAlerts = alerts.filter((a) => {
    if (filterCategory === "ALL") return true;
    return a.category === filterCategory;
  });

  const criticalCount = alerts.filter((a) => a.severity === "CRITICAL").length;
  const highCount = alerts.filter((a) => a.severity === "HIGH").length;

  return (
    <div className="bg-white border border-zinc-200 rounded-2xl p-5 shadow-xs mb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-zinc-950 tracking-tight">
                Command Center — What Needs Attention Today
              </h2>
              {criticalCount > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-red-600 text-white animate-pulse">
                  {criticalCount} Critical
                </span>
              )}
              {highCount > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500 text-white">
                  {highCount} At Risk
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500">
              Live operational bottlenecks across T&A, sample approvals, material shortages, and delivery dates
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl text-xs font-bold text-zinc-600">
            {[
              { id: "ALL", label: "All" },
              { id: "TA", label: "T&A" },
              { id: "SAMPLE", label: "Samples" },
              { id: "MATERIAL", label: "Materials" },
              { id: "SHIPMENT", label: "Shipment" },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setFilterCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  filterCategory === cat.id
                    ? "bg-white text-zinc-950 shadow-xs"
                    : "hover:text-zinc-950"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <button
            onClick={loadAlerts}
            disabled={loading}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors"
            title="Refresh alerts"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-emerald-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* Alerts List */}
      <div className="pt-4">
        {loading ? (
          <div className="py-8 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
            Analyzing merchandising bottlenecks...
          </div>
        ) : filteredAlerts.length === 0 ? (
          <div className="py-6 text-center text-xs text-zinc-500 flex flex-col items-center justify-center gap-1.5">
            <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            <span className="font-bold text-zinc-800">All Operations On Track!</span>
            <span>No overdue milestones, sample bottlenecks, or material shortages detected.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredAlerts.map((alert) => {
              const isCritical = alert.severity === "CRITICAL";
              const isHigh = alert.severity === "HIGH";

              return (
                <div
                  key={alert.id}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between transition-all hover:shadow-sm ${
                    isCritical
                      ? "bg-red-50/40 border-red-200"
                      : isHigh
                      ? "bg-amber-50/40 border-amber-200"
                      : "bg-zinc-50 border-zinc-200"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isCritical ? "bg-red-600 animate-ping" : isHigh ? "bg-amber-500" : "bg-blue-500"
                          }`}
                        />
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-600">
                          {alert.category}
                        </span>
                      </div>
                      {alert.poNumber && (
                        <span className="text-[11px] font-mono font-bold text-zinc-900 bg-white px-2 py-0.5 rounded border border-zinc-200">
                          {alert.poNumber}
                        </span>
                      )}
                    </div>

                    <h3 className="text-xs font-bold text-zinc-950 line-clamp-1">{alert.title}</h3>
                    <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed line-clamp-2">
                      {alert.description}
                    </p>
                  </div>

                  <div className="pt-3 mt-2 border-t border-zinc-200/60 flex items-center justify-between gap-2">
                    {alert.orderId && (
                      <button
                        onClick={() => { if (alert.orderId) onOpenOrder360(alert.orderId); }}
                        className="text-[11px] font-bold text-zinc-700 hover:text-zinc-950 flex items-center gap-1"
                      >
                        Order 360 <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (alert.orderId) router.push(alert.actionUrl);
                        else if (alert.category === "TA") onNavigateToTab("ta");
                        else if (alert.category === "SAMPLE") onNavigateToTab("sample");
                        else if (alert.category === "MATERIAL") onNavigateToTab("bom");
                        else if (alert.category === "SHIPMENT") onNavigateToTab("packing");
                        else if (alert.orderId) onOpenOrder360(alert.orderId);
                      }}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${
                        isCritical
                          ? "bg-red-600 text-white hover:bg-red-700"
                          : isHigh
                          ? "bg-amber-600 text-white hover:bg-amber-700"
                          : "bg-zinc-900 text-white hover:bg-zinc-800"
                      }`}
                    >
                      <span>{alert.actionLabel}</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
