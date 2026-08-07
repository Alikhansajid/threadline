"use client";

import { useState, useMemo, useEffect } from "react";
import { logProductionProgress } from "@/app/actions/progress";
import { CheckCircle2, PlayCircle, Circle, AlertCircle, Loader2, Wrench, Search, Info } from "lucide-react";
import { useRouter } from "next/navigation";

interface OrderStage {
  id: string;
  name: string;
  color: string;
  sequence: number;
  isFinal: boolean;
}

export default function ProgressClient({ initialOrders, userMap = {} }: { initialOrders: any[], userMap?: Record<string, string> }) {
  const router = useRouter();
  
  // Flatten orders to line items since progress is tracked per line item
  const lineItems = useMemo(() => {
    const items: any[] = [];
    initialOrders.forEach(order => {
      order.lineItems.forEach((li: any) => {
        items.push({
          ...li,
          order: {
            id: order.id,
            poNumber: order.poNumber,
            buyerName: order.buyerName,
            stages: order.stages || [],
          }
        });
      });
    });
    return items;
  }, [initialOrders]);

  const [selectedLineItemId, setSelectedLineItemId] = useState<string | null>(lineItems.length > 0 ? lineItems[0].id : null);
  const [searchTerm, setSearchTerm] = useState("");
  
  const selectedItem = lineItems.find(li => li.id === selectedLineItemId);
  const currentOrderStages: OrderStage[] = useMemo(() => selectedItem?.order?.stages || [], [selectedItem]);

  // Yield Report Form State
  const [selectedStageId, setSelectedStageId] = useState<string>("");
  const [quantity, setQuantity] = useState<number | "">("");
  const [operatorUnit, setOperatorUnit] = useState("");
  const [defectRate, setDefectRate] = useState<number | "">("");
  const [stageStatus, setStageStatus] = useState("In Progress (Running)");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    if (currentOrderStages.length > 0) {
      setSelectedStageId(currentOrderStages[0].id);
    } else {
      setSelectedStageId("");
    }
  }, [selectedLineItemId, currentOrderStages]);

  // Filter line items
  const filteredItems = lineItems.filter(item => 
    item.order.buyerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (item.order.poNumber && item.order.poNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
    item.styleName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Helper to calculate stage data for a line item using THAT item's order stages
  const calculateStageData = (item: any) => {
    const itemStages: OrderStage[] = item.order.stages || [];
    const cumulative: Record<string, number> = {};
    itemStages.forEach(s => cumulative[s.id] = 0);
    
    const latestLogs: Record<string, any> = {};

    item.stageProgress.forEach((log: any) => {
      const stageId = log.orderStageId;
      if (cumulative[stageId] !== undefined) {
        cumulative[stageId] += log.quantity;
      }
      if (!latestLogs[stageId] || new Date(log.loggedAt) > new Date(latestLogs[stageId].loggedAt)) {
        latestLogs[stageId] = log;
      }
    });

    const getUnitsAtStage = (stageId: string, index: number) => {
      const nextStage = itemStages[index + 1];
      const currentCumulative = cumulative[stageId] || 0;
      const nextCumulative = nextStage ? cumulative[nextStage.id] || 0 : 0;
      return Math.max(0, currentCumulative - nextCumulative);
    };

    let stagesDone = 0;
    itemStages.forEach(s => {
      if ((cumulative[s.id] || 0) >= item.totalQty) stagesDone++;
    });

    return { itemStages, cumulative, latestLogs, getUnitsAtStage, stagesDone };
  };

  const handle1TapComplete = (stageId: string, remaining: number) => {
    setSelectedStageId(stageId);
    setQuantity(remaining);
    setShowConfirm(true);
  };

  const selectedStageName = currentOrderStages.find(s => s.id === selectedStageId)?.name || "";

  const handleSubmitYield = async () => {
    if (!selectedLineItemId || !selectedStageId || !quantity || quantity <= 0) return;

    setSubmitting(true);
    setError(null);

    const result = await logProductionProgress({
      orderLineItemId: selectedLineItemId,
      orderStageId: selectedStageId,
      quantity: Number(quantity),
      operatorUnit: operatorUnit || undefined,
      defectRate: defectRate !== "" ? Number(defectRate) : undefined,
      stageStatus: stageStatus,
    });

    if (result?.error) {
      setError(result.error);
      setSubmitting(false);
      setShowConfirm(false);
    } else {
      setSubmitting(false);
      setShowConfirm(false);
      setQuantity("");
      setOperatorUnit("");
      setDefectRate("");
      router.refresh();
    }
  };

  if (lineItems.length === 0) {
    return (
      <div className="flex-1 bg-white rounded-2xl flex flex-col items-center justify-center p-12 text-center border border-slate-200 shadow-sm">
        <div className="h-16 w-16 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 mb-6">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">No active orders</h2>
        <p className="text-slate-500 max-w-sm">
          Create an order to start tracking production progress.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 pb-6">
      
      {/* LEFT COLUMN: Order List */}
      <div className="lg:col-span-3 flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm h-full">
        <div className="p-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <h3 className="font-bold text-slate-900 mb-3">Active Production</h3>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search PO or Style..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
            />
          </div>
        </div>
        
        <div className="flex-1 p-3 space-y-3 overflow-y-auto">
          {filteredItems.map(item => {
            const { itemStages, stagesDone, cumulative } = calculateStageData(item);
            const isSelected = item.id === selectedLineItemId;
            const finalStage = itemStages.find(s => s.isFinal);
            const finalQty = finalStage ? cumulative[finalStage.id] || 0 : 0;
            const pct = item.totalQty > 0 ? Math.round((finalQty / item.totalQty) * 100) : 0;
            
            return (
              <button
                key={item.id}
                onClick={() => setSelectedLineItemId(item.id)}
                className={`w-full text-left p-4 rounded-xl border transition-all duration-200 ${
                  isSelected 
                    ? "bg-blue-50/50 border-blue-500 shadow-sm" 
                    : "bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-sm"
                }`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="font-bold text-slate-900 text-sm truncate max-w-[120px]">
                    {item.order.poNumber || "No PO"}
                  </span>
                  <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full uppercase">
                    running
                  </span>
                </div>
                <div className="text-xs text-slate-500 mb-3 truncate">
                  {item.order.buyerName}
                </div>
                <div className="text-[10px] text-slate-400 mb-3">
                  {item.fabricType || "Unknown Fabric"} {item.fabricGsm ? `(${item.fabricGsm} GSM)` : ""}
                </div>
                
                <div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-semibold mb-1">
                    <span>Stages: {stagesDone} / {itemStages.length} Done</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 ${isSelected ? "bg-blue-600" : "bg-blue-500"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* MIDDLE COLUMN: Stage Details */}
      <div className="lg:col-span-6 flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm h-full">
        {selectedItem ? (
          <>
            <div className="p-5 border-b border-slate-200 bg-slate-50 shrink-0 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">
                  {selectedItem.order.poNumber || "No PO"} — {selectedItem.styleName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Order-Specific Stage Pipeline</p>
              </div>
              <div className="bg-white px-4 py-2 rounded-lg border border-slate-200 shadow-sm">
                <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold mr-2">Total</span>
                <span className="text-lg font-bold text-blue-600">{selectedItem.totalQty} <span className="text-sm font-normal text-slate-500">pcs</span></span>
              </div>
            </div>

            <div className="flex-1 p-6 space-y-4 overflow-y-auto">
              {currentOrderStages.map((stage, i) => {
                const { cumulative, getUnitsAtStage, latestLogs } = calculateStageData(selectedItem);
                const currentCumulative = cumulative[stage.id] || 0;
                const pct = selectedItem.totalQty > 0 ? Math.min(100, (currentCumulative / selectedItem.totalQty) * 100) : 0;
                
                const isCompleted = currentCumulative >= selectedItem.totalQty;
                const unitsAtStage = getUnitsAtStage(stage.id, i);
                const isRunning = unitsAtStage > 0 && !isCompleted;
                
                const logData = latestLogs[stage.id];

                return (
                  <div 
                    key={stage.id} 
                    className={`p-4 rounded-xl border transition-all ${
                      isRunning ? "bg-blue-50/50 border-blue-200" : 
                      isCompleted ? "bg-emerald-50/50 border-emerald-200" : 
                      "bg-white border-slate-200"
                    }`}
                  >
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-3">
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : isRunning ? (
                          <PlayCircle className="h-5 w-5 text-blue-500" />
                        ) : (
                          <Circle className="h-5 w-5 text-slate-300" />
                        )}
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: stage.color }} />
                          <h4 className="font-bold text-slate-900 tracking-wide flex items-center gap-2">
                            <span>{i + 1}. {stage.name}</span>
                            {stage.isFinal && (
                              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                                Final
                              </span>
                            )}
                          </h4>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border ${
                          isCompleted ? "bg-emerald-50 text-emerald-600 border-emerald-200" :
                          isRunning ? "bg-blue-50 text-blue-600 border-blue-200" :
                          "bg-slate-50 text-slate-500 border-slate-200"
                        }`}>
                          {isCompleted ? "Completed" : isRunning ? "Running" : "Pending"}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-between text-xs text-slate-500 mb-1.5 font-medium">
                      <span>Completed: <strong className="text-slate-900">{currentCumulative}</strong> / {selectedItem.totalQty}</span>
                      <span>{Math.round(pct)}%</span>
                    </div>
                    
                    <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden mb-3">
                      <div 
                        className={`h-full transition-all duration-1000 ${
                          isCompleted ? "bg-emerald-500" : "bg-blue-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                      <div className="flex justify-between items-end">
                        <div className="text-[10px] text-slate-500 space-y-0.5">
                          {logData?.loggedByUserId && (
                            <p>
                              Last updated by <span className="text-slate-900 font-medium">{userMap[logData.loggedByUserId] || "Unknown"}</span>
                              {" · "}
                              {new Date(logData.loggedAt).toLocaleDateString()}
                            </p>
                          )}
                          {logData?.operatorUnit && <p>Unit/Op: <span className="text-slate-700 font-medium">{logData.operatorUnit}</span></p>}
                          {logData?.defectRate !== null && logData?.defectRate !== undefined && <p>Defect Rate: <span className="text-red-500 font-medium">{logData.defectRate}%</span></p>}
                          {!logData && <p className="opacity-0">Placeholder</p>}
                        </div>
                      
                      {((unitsAtStage > 0) || (i === 0 && currentCumulative === 0)) && !isCompleted && (
                        <button
                          onClick={() => handle1TapComplete(stage.id, selectedItem.totalQty - currentCumulative)}
                          className="text-[10px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-semibold transition-colors border border-slate-200 shadow-sm"
                        >
                          1-Tap Complete ({selectedItem.totalQty - currentCumulative})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400">
            Select an order to view stage details
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Yield Report Form */}
      <div className="lg:col-span-3 flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm h-full">
        <div className="p-5 border-b border-slate-200 bg-slate-50 shrink-0 flex items-center gap-2">
          <Wrench className="h-5 w-5 text-blue-600" />
          <h3 className="font-bold text-slate-900">Report Yield Output</h3>
        </div>

        <div className="flex-1 p-5 relative overflow-y-auto">
          {showConfirm ? (
             <div className="absolute inset-0 bg-white/95 backdrop-blur-sm flex items-center justify-center p-6 z-10 flex-col text-center">
                <AlertCircle className="h-10 w-10 text-amber-500 mb-4" />
                <h4 className="text-lg font-bold text-slate-900 mb-2">Confirm Progress Log</h4>
                <p className="text-sm text-slate-600 mb-6">
                  Confirm: Log <strong className="text-slate-900">{quantity}</strong> units as <strong className="text-blue-600">{selectedStageName}</strong> for <strong className="text-slate-900">{selectedItem?.styleName}</strong>?<br/><br/>
                  This action cannot be undone.
                </p>
                
                {error && (
                  <div className="w-full p-3 bg-red-50 border border-red-200 rounded-lg mb-6">
                    <p className="text-xs text-red-600 font-medium">{error}</p>
                  </div>
                )}
                
                <div className="flex w-full gap-3">
                  <button 
                    onClick={() => { setShowConfirm(false); setError(null); }}
                    disabled={submitting}
                    className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 font-semibold transition-colors disabled:opacity-50 text-sm border border-slate-200 shadow-sm"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleSubmitYield}
                    disabled={submitting}
                    className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm shadow-sm"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm & Commit"}
                  </button>
                </div>
             </div>
          ) : null}

          {selectedItem ? (
            <form 
              onSubmit={(e) => { e.preventDefault(); setShowConfirm(true); }}
              className="space-y-5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                  Select Stage (Order Pipeline)
                </label>
                <select
                  value={selectedStageId}
                  onChange={(e) => setSelectedStageId(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                >
                  {currentOrderStages.map((stage, i) => {
                    const cumulative = calculateStageData(selectedItem).cumulative[stage.id] || 0;
                    const pct = selectedItem.totalQty > 0 ? Math.round((cumulative / selectedItem.totalQty) * 100) : 0;
                    return (
                      <option key={stage.id} value={stage.id}>
                        {i + 1}. {stage.name} ({pct}%)
                      </option>
                    )
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">
                  Quantity Yield (Today)
                </label>
                <p className="text-[10px] text-slate-500 mb-2 leading-tight">Add yield output pieces to current stage tally.</p>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  placeholder="e.g. 150"
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-bold shadow-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                  Operator / Machine Unit <span className="text-slate-400 font-normal lowercase tracking-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={operatorUnit}
                  onChange={(e) => setOperatorUnit(e.target.value)}
                  placeholder="e.g. Stitching Line 3, Cutting Team A"
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                  Defect Rate (%) <span className="text-slate-400 font-normal lowercase tracking-normal">(optional)</span>
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={defectRate}
                  onChange={(e) => setDefectRate(e.target.value !== "" ? Number(e.target.value) : "")}
                  placeholder="e.g. 0.3"
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                  Stage Status
                </label>
                <select
                  value={stageStatus}
                  onChange={(e) => setStageStatus(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                >
                  <option value="In Progress (Running)">In Progress (Running)</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!quantity || quantity <= 0}
                  className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-all shadow-sm"
                >
                  Commit Yield Report &rarr;
                </button>
              </div>
            </form>
          ) : (
            <div className="flex h-full items-center justify-center text-slate-400 text-sm text-center">
              Select an order line item from the left to report yield.
            </div>
          )}

          {/* Operational Guidance */}
          <div className="mt-8 p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-600 space-y-2">
                <h5 className="font-bold text-slate-900 uppercase tracking-wider">Garment Manufacturing Standard</h5>
                <p>
                  Progress is additive and irreversible. Logging units at a stage confirms they have passed QC for that stage and are ready for the next.
                </p>
                <p>
                  Ensure precise counts before committing, as this directly updates the dashboard and buyer portal.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}

