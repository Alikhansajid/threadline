"use client";

import React, { useState, useEffect } from "react";
import { X, ArrowRight, GitCompare, RefreshCw } from "lucide-react";
import { compareSampleRevisions } from "@/app/actions/sample";
import toast from "react-hot-toast";

interface SampleRevisionCompareModalProps {
  sampleId: string;
  revisionsCount: number;
  initialRevA?: number;
  initialRevB?: number;
  onClose: () => void;
}

export function SampleRevisionCompareModal({
  sampleId,
  revisionsCount,
  initialRevA = 1,
  initialRevB = 2,
  onClose,
}: SampleRevisionCompareModalProps) {
  const [revA, setRevA] = useState<number>(initialRevA);
  const [revB, setRevB] = useState<number>(initialRevB > revisionsCount ? revisionsCount : initialRevB);
  const key = JSON.stringify([sampleId,revA,revB]);
  type Comparison = Awaited<ReturnType<typeof compareSampleRevisions>>["comparison"];
  const [result,setResult] = useState<{key:string;data?:Comparison}>();
  const loading = result?.key !== key;
  const data = loading ? null : result?.data;
  useEffect(() => {
    let active = true;
    compareSampleRevisions(sampleId,revA,revB).then(res => {
      if (!active) return;
      if (res.error) toast.error(res.error);
      setResult({key,data:res.comparison});
    }).catch(() => {
      if (active) { setResult({key}); toast.error("Could not compare revisions."); }
    });
    return () => { active = false; };
  }, [sampleId,revA,revB,key]);

  const revOptions = Array.from({ length: revisionsCount }, (_, i) => i + 1);

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-zinc-950/70 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-zinc-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 border border-purple-200 flex items-center justify-center text-purple-700">
              <GitCompare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-zinc-950">
                  Compare Sample Revisions
                </h2>
                {data?.styleCode && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-zinc-200 text-zinc-800">
                    {data.styleCode}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500">
                Side-by-side Point of Measure (POM) deltas, feedback differences, and defect logs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/50 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Revision Selectors Bar */}
        <div className="px-6 py-3 bg-zinc-100 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-zinc-600">Base Version:</label>
            <select
              value={revA}
              onChange={(e) => setRevA(Number(e.target.value))}
              className="text-xs font-bold px-3 py-1.5 rounded-lg border border-zinc-300 bg-white"
            >
              {revOptions.map((n) => (
                <option key={n} value={n}>
                  Revision V{n}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 font-mono text-zinc-400 font-bold text-xs">
            <ArrowRight className="w-4 h-4 text-zinc-600" />
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-zinc-600">Compared Version:</label>
            <select
              value={revB}
              onChange={(e) => setRevB(Number(e.target.value))}
              className="text-xs font-bold px-3 py-1.5 rounded-lg border border-zinc-300 bg-white"
            >
              {revOptions.map((n) => (
                <option key={n} value={n}>
                  Revision V{n}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="py-16 text-center text-xs text-zinc-400 flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-purple-600" />
              <span>Analyzing revision differences...</span>
            </div>
          ) : !data ? (
            <div className="text-center py-12 text-xs text-zinc-500">No comparison data available.</div>
          ) : (
            <>
              {/* Revision Metadata Cards Comparison */}
              <div className="grid grid-cols-2 gap-4">
                {/* Rev A Card */}
                <div className="border border-zinc-200 rounded-xl p-4 bg-zinc-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-zinc-950">Revision V{data.revA?.revisionNumber}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-zinc-200 text-zinc-800">
                      {data.revA?.status}
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-zinc-600">
                    <p>Created: <strong className="text-zinc-800 font-mono">{new Date(data.revA?.createdAt).toLocaleDateString()}</strong></p>
                    {data.revA?.courierAwb && (
                      <p>AWB: <strong className="text-zinc-800 font-mono">{data.revA.courierCarrier} ({data.revA.courierAwb})</strong></p>
                    )}
                    {data.revA?.reasonCategory && (
                      <p>Reason: <strong className="text-red-700">{data.revA.reasonCategory}</strong></p>
                    )}
                  </div>
                  {data.revA?.feedbackComments && (
                    <div className="text-[11px] bg-white p-2.5 rounded-lg border border-zinc-200 text-zinc-700 italic">
                      &quot;{data.revA.feedbackComments}&quot;
                    </div>
                  )}
                </div>

                {/* Rev B Card */}
                <div className="border border-zinc-200 rounded-xl p-4 bg-purple-50/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-zinc-950">Revision V{data.revB?.revisionNumber}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-purple-100 text-purple-800 border border-purple-200">
                      {data.revB?.status}
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-zinc-600">
                    <p>Created: <strong className="text-zinc-800 font-mono">{new Date(data.revB?.createdAt).toLocaleDateString()}</strong></p>
                    {data.revB?.courierAwb && (
                      <p>AWB: <strong className="text-zinc-800 font-mono">{data.revB.courierCarrier} ({data.revB.courierAwb})</strong></p>
                    )}
                    {data.revB?.reasonCategory && (
                      <p>Reason: <strong className="text-red-700">{data.revB.reasonCategory}</strong></p>
                    )}
                  </div>
                  {data.revB?.feedbackComments && (
                    <div className="text-[11px] bg-white p-2.5 rounded-lg border border-zinc-200 text-zinc-700 italic">
                      &quot;{data.revB.feedbackComments}&quot;
                    </div>
                  )}
                </div>
              </div>

              {/* Point of Measure (POM) Comparison Table */}
              <div className="border border-zinc-200 rounded-xl overflow-hidden shadow-xs">
                <div className="p-3 bg-zinc-100 border-b border-zinc-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">
                    Point of Measure (POM) Comparison Matrix
                  </h3>
                  <span className="text-[11px] text-zinc-500 font-mono">
                    {data.pomComparison?.length || 0} Measurement Points
                  </span>
                </div>

                {data.pomComparison?.length === 0 ? (
                  <div className="py-8 text-center text-xs text-zinc-400">
                    No measurement points recorded on these revisions.
                  </div>
                ) : (
                  <table className="w-full text-xs font-mono">
                    <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                      <tr>
                        <th className="p-2.5 text-left font-sans">Point of Measure</th>
                        <th className="p-2.5 text-center">V{revA} Required</th>
                        <th className="p-2.5 text-center">V{revA} Sample</th>
                        <th className="p-2.5 text-center">V{revB} Required</th>
                        <th className="p-2.5 text-center">V{revB} Sample</th>
                        <th className="p-2.5 text-right font-sans">Variance Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 font-sans">
                      {data.pomComparison.map((pom, idx) => {
                        const delta = pom.delta;
                        const hasChange = delta !== undefined && delta !== 0;

                        return (
                          <tr key={idx} className={hasChange ? "bg-amber-50/30" : "hover:bg-zinc-50"}>
                            <td className="p-2.5 font-bold text-zinc-900">{pom.pointOfMeasure}</td>
                            <td className="p-2.5 text-center font-mono text-zinc-600">{pom.requiredA ?? "—"} cm</td>
                            <td className="p-2.5 text-center font-mono font-bold text-zinc-900">{pom.actualA ?? "—"} cm</td>
                            <td className="p-2.5 text-center font-mono text-zinc-600">{pom.requiredB ?? "—"} cm</td>
                            <td className="p-2.5 text-center font-mono font-bold text-purple-700">{pom.actualB ?? "—"} cm</td>
                            <td className="p-2.5 text-right font-mono font-bold">
                              {delta !== undefined ? (
                                delta > 0 ? (
                                  <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                    +{delta} cm
                                  </span>
                                ) : delta < 0 ? (
                                  <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                                    {delta} cm
                                  </span>
                                ) : (
                                  <span className="text-zinc-400">0.0 cm</span>
                                )
                              ) : (
                                <span className="text-zinc-300">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-zinc-50 border-t border-zinc-200 flex items-center justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold text-white bg-zinc-950 hover:bg-zinc-800 rounded-xl transition-colors"
          >
            Close Comparison
          </button>
        </div>
      </div>
    </div>
  );
}
