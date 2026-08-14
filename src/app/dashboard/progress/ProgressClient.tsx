"use client";

import { useState, useMemo, useEffect } from "react";
import { logProductionProgress } from "@/app/actions/progress";
import { CheckCircle2, PlayCircle, Circle, AlertCircle, Loader2, Wrench, Search, Info, X, Calendar } from "lucide-react";
import { useRouter } from "next/navigation";

interface OrderStage {
  id: string;
  name: string;
  color: string;
  sequence: number;
  isFinal: boolean;
}

export default function ProgressClient({ 
  initialOrders, 
  userMap = {}, 
  currentUserFullname = "Current User" 
}: { 
  initialOrders: any[]; 
  userMap?: Record<string, string>;
  currentUserFullname?: string;
}) {
  const router = useRouter();

  // Search & Navigation states
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLineItemId, setSelectedLineItemId] = useState<string | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<Record<string, boolean>>({});
  const [isMobilePanelOpen, setIsMobilePanelOpen] = useState(false);

  // Yield Report Form States
  const [selectedStageId, setSelectedStageId] = useState<string>("");
  const [quantity, setQuantity] = useState<number | "">("");
  const [operatorUnit, setOperatorUnit] = useState("");
  const [defectRate, setDefectRate] = useState<number | "">("");
  const [stageStatus, setStageStatus] = useState("In Progress (Running)");
  
  // Submit, feedback & confirmation overlay states
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [toast, setToast] = useState<{ message: string } | null>(null);

  // Expand the first order card automatically on load
  useEffect(() => {
    if (initialOrders.length > 0) {
      setExpandedOrders({ [initialOrders[0].id]: true });
      if (initialOrders[0].lineItems?.length > 0) {
        setSelectedLineItemId(initialOrders[0].lineItems[0].id);
      }
    }
  }, [initialOrders]);

  // Find selected item details in nested initialOrders
  const selectedItem = useMemo(() => {
    if (!selectedLineItemId) return null;
    for (const order of initialOrders) {
      const match = order.lineItems?.find((li: any) => li.id === selectedLineItemId);
      if (match) {
        return {
          ...match,
          order: {
            id: order.id,
            poNumber: order.poNumber,
            buyerName: order.buyerName,
            stages: order.stages || [],
          }
        };
      }
    }
    return null;
  }, [initialOrders, selectedLineItemId]);

  const currentOrderStages: OrderStage[] = useMemo(() => selectedItem?.order?.stages || [], [selectedItem]);

  // Set default stage when selected item changes
  useEffect(() => {
    if (currentOrderStages.length > 0) {
      setSelectedStageId(currentOrderStages[0].id);
    } else {
      setSelectedStageId("");
    }
  }, [selectedLineItemId, currentOrderStages]);

  // Helper to calculate stage calculations for a line item
  const calculateStageData = (item: any) => {
    const itemStages: OrderStage[] = item.order?.stages || [];
    const cumulative: Record<string, number> = {};
    itemStages.forEach(s => cumulative[s.id] = 0);
    
    const latestLogs: Record<string, any> = {};

    item.stageProgress?.forEach((log: any) => {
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

  // Helper to calculate active stage and completion for a style row
  const getStyleActiveStageName = (item: any) => {
    const itemStages: OrderStage[] = item.stages || item.order?.stages || [];
    const cumulative: Record<string, number> = {};
    itemStages.forEach(s => cumulative[s.id] = 0);
    
    item.stageProgress?.forEach((log: any) => {
      if (cumulative[log.orderStageId] !== undefined) {
        cumulative[log.orderStageId] += log.quantity;
      }
    });

    let currentStageName = "Sourcing";
    for (let i = 0; i < itemStages.length; i++) {
      const stage = itemStages[i];
      if ((cumulative[stage.id] || 0) > 0) {
        currentStageName = stage.name;
      }
    }
    return currentStageName;
  };

  const getStyleProgressPct = (item: any) => {
    const itemStages: OrderStage[] = item.stages || item.order?.stages || [];
    const finalStage = itemStages.find(s => s.isFinal);
    if (!finalStage) return 0;
    
    let finalQty = 0;
    item.stageProgress?.forEach((log: any) => {
      if (log.orderStageId === finalStage.id) finalQty += log.quantity;
    });
    
    return item.totalQty > 0 ? Math.round((finalQty / item.totalQty) * 100) : 0;
  };

  // Helper to calculate overall progress of an entire order
  const calculateOrderProgress = (order: any) => {
    let totalOrderQty = 0;
    let totalShippedQty = 0;
    
    const finalStage = order.stages?.find((s: any) => s.isFinal);
    if (!finalStage) return 0;
    
    order.lineItems?.forEach((li: any) => {
      totalOrderQty += li.totalQty;
      li.stageProgress?.forEach((log: any) => {
        if (log.orderStageId === finalStage.id) {
          totalShippedQty += log.quantity;
        }
      });
    });
    
    return totalOrderQty > 0 ? Math.round((totalShippedQty / totalOrderQty) * 100) : 0;
  };

  // Helper to compute deadline relative to today
  const getDeadlineBadge = (deadlineStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const deadline = new Date(deadlineStr);
    deadline.setHours(0, 0, 0, 0);
    
    const diffTime = deadline.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) {
      return { text: "Overdue", className: "bg-red-50 text-red-600 border-red-100 font-bold" };
    } else if (diffDays <= 5) {
      return { text: `${diffDays} day${diffDays !== 1 ? "s" : ""}`, className: "bg-amber-50 text-amber-600 border-amber-100 font-semibold animate-pulse" };
    } else {
      return { text: `${diffDays} days left`, className: "bg-emerald-50 text-emerald-600 border-emerald-100" };
    }
  };

  // Quantity Limit calculations based on previous stage cumulative count
  const maxAllowedQty = useMemo(() => {
    if (!selectedItem || !selectedStageId) return 0;
    const stageIndex = currentOrderStages.findIndex(s => s.id === selectedStageId);
    if (stageIndex === -1) return 0;
    
    const stageData = calculateStageData(selectedItem);
    const cumulative = stageData.cumulative;
    const currentCumulative = cumulative[selectedStageId] || 0;
    
    if (stageIndex === 0) {
      return Math.max(0, selectedItem.totalQty - currentCumulative);
    } else {
      const prevStage = currentOrderStages[stageIndex - 1];
      const prevCumulative = cumulative[prevStage.id] || 0;
      return Math.max(0, prevCumulative - currentCumulative);
    }
  }, [selectedItem, selectedStageId, currentOrderStages]);

  const maxLimitHelper = useMemo(() => {
    if (!selectedItem || !selectedStageId) return "";
    const stageIndex = currentOrderStages.findIndex(s => s.id === selectedStageId);
    if (stageIndex === -1) return "";
    
    if (stageIndex === 0) {
      return `Max: ${maxAllowedQty.toLocaleString()} units (limited by style total)`;
    } else {
      const prevStage = currentOrderStages[stageIndex - 1];
      return `Max: ${maxAllowedQty.toLocaleString()} units (limited by ${prevStage.name})`;
    }
  }, [selectedItem, selectedStageId, currentOrderStages, maxAllowedQty]);

  // Filter orders based on search query
  const filteredOrders = useMemo(() => {
    return initialOrders.filter(order => {
      const matchOrder = 
        order.buyerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (order.poNumber && order.poNumber.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchStyle = order.lineItems?.some((li: any) => 
        li.styleName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        li.itemCode.toLowerCase().includes(searchTerm.toLowerCase())
      );
      
      return matchOrder || matchStyle;
    });
  }, [initialOrders, searchTerm]);

  // Form Submission
  const handleSubmitYield = async () => {
    if (!selectedLineItemId || !selectedStageId || !quantity || quantity <= 0) return;
    if (quantity > maxAllowedQty) {
      setError(`Cannot log more than the previous stage allows (Max: ${maxAllowedQty} units).`);
      return;
    }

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
    } else {
      const stageName = currentOrderStages.find(s => s.id === selectedStageId)?.name || "Production Stage";
      setToast({ message: `Successfully logged ${quantity} units at ${stageName}!` });
      setTimeout(() => setToast(null), 4000);

      setSubmitting(false);
      setShowConfirm(false);
      setQuantity("");
      setOperatorUnit("");
      setDefectRate("");
      
      // router.refresh triggers Next.js server component data fetch, updating our props
      // while keeping client state (like selected style, expanded cards) preserved!
      router.refresh();
    }
  };

  const selectedStageName = currentOrderStages.find(s => s.id === selectedStageId)?.name || "";

  return (
    <div className="flex-grow flex flex-col lg:flex-row gap-6 min-h-0 overflow-hidden relative">
      
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3.5 rounded-xl shadow-xl border border-emerald-500 flex items-center gap-3 animate-slide-in-up">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Confirmation Modal Overlay */}
      {showConfirm && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-md shadow-xl flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <Wrench className="h-6 w-6" />
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-2">Confirm Progress Entry</h4>
            
            <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-left text-sm text-slate-600 space-y-2 mb-6">
              <p><strong>Style:</strong> {selectedItem.styleName}</p>
              <p><strong>Stage:</strong> {selectedStageName}</p>
              <p><strong>Quantity:</strong> <span className="font-bold text-slate-900">{quantity} units</span></p>
              <p><strong>Logged By:</strong> {currentUserFullname}</p>
              <p className="text-xs text-red-500 pt-2 border-t border-slate-200 italic font-semibold">
                Warning: Progress entries are additive and cannot be deleted once committed.
              </p>
            </div>

            {error && (
              <div className="w-full p-3 bg-red-50 border border-red-200 rounded-lg mb-4 text-left">
                <p className="text-xs text-red-600 font-medium">{error}</p>
              </div>
            )}

            <div className="flex w-full gap-3">
              <button 
                onClick={() => { setShowConfirm(false); setError(null); }}
                disabled={submitting}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-semibold transition-colors disabled:opacity-50 text-sm border border-slate-200 shadow-sm"
              >
                Cancel
              </button>
              <button 
                onClick={handleSubmitYield}
                disabled={submitting}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 rounded-xl text-white font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm shadow-sm"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm & Log"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEFT COLUMN: Active Orders */}
      <div className="w-full lg:w-[400px] flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm h-full shrink-0">
        
        {/* Search header */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              Active Orders
              <span className="bg-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full font-bold">
                {initialOrders.length}
              </span>
            </h3>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search buyer, PO, or style..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
            />
          </div>
        </div>

        {/* Scroll list of orders */}
        <div className="flex-1 p-4 space-y-4 overflow-y-auto min-h-0 custom-scrollbar">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm">
              No matching active orders.
            </div>
          ) : (
            filteredOrders.map(order => {
              const isExpanded = !!expandedOrders[order.id];
              const progressPct = calculateOrderProgress(order);
              const totalUnits = order.lineItems?.reduce((sum: number, li: any) => sum + li.totalQty, 0) || 0;
              const deadlineBadge = getDeadlineBadge(order.deadline);

              return (
                <div 
                  key={order.id}
                  className={`border rounded-2xl overflow-hidden transition-all duration-200 ${
                    isExpanded 
                      ? "border-blue-200 shadow-md ring-1 ring-blue-50" 
                      : "border-slate-200 shadow-sm hover:border-slate-300"
                  }`}
                >
                  {/* Order main card trigger */}
                  <div 
                    onClick={() => setExpandedOrders(prev => ({ ...prev, [order.id]: !prev[order.id] }))}
                    className="p-4 bg-white cursor-pointer select-none"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-extrabold text-slate-900 text-sm hover:text-blue-600 transition-colors">
                        PO #{order.poNumber || "N/A"}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${deadlineBadge.className}`}>
                        {deadlineBadge.text}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-bold mb-3">
                      {order.buyerName}
                    </div>

                    {/* Progress bar */}
                    <div className="space-y-1 mb-3">
                      <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                        <span>Fulfillment</span>
                        <span>{progressPct}% shipped</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 border border-slate-200/50 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-blue-600 rounded-full transition-all duration-500"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-[10px] text-slate-400 font-medium">
                      {order.lineItems?.length || 0} styles · {totalUnits.toLocaleString()} units total
                    </div>
                  </div>

                  {/* Expanded Style list */}
                  {isExpanded && (
                    <div className="bg-slate-50/50 border-t border-slate-100 p-3 space-y-2">
                      {order.lineItems?.map((item: any) => {
                        const styleActiveStage = getStyleActiveStageName(item);
                        const stylePct = getStyleProgressPct(item);
                        const isSelected = item.id === selectedLineItemId;

                        return (
                          <button
                            key={item.id}
                            onClick={() => {
                              setSelectedLineItemId(item.id);
                              setIsMobilePanelOpen(true);
                            }}
                            className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                              isSelected 
                                ? "bg-blue-50 border-blue-300 text-blue-900 shadow-sm" 
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0 flex-grow pr-3">
                              <p className="font-bold text-xs truncate">{item.styleName}</p>
                              <p className="text-[10px] text-slate-500 truncate mt-0.5">
                                Current stage: <span className="font-bold text-slate-700">{styleActiveStage}</span>
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className="text-[10px] font-bold text-blue-600 bg-blue-50/50 px-2 py-1 rounded border border-blue-100/50">
                                {stylePct}%
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Production Log Panel */}
      {/* Desktop view is relative, mobile view behaves as fixed slide-up sheet overlay */}
      <div className={`
        flex-grow bg-white border border-slate-200 rounded-2xl shadow-sm h-full flex flex-col overflow-hidden min-w-0
        ${selectedLineItemId ? "flex" : "hidden lg:flex"}
        fixed inset-x-0 bottom-0 z-40 h-[85vh] rounded-t-3xl border-t border-slate-300 transform transition-transform duration-300
        lg:relative lg:inset-auto lg:h-full lg:rounded-2xl lg:border lg:shadow-sm lg:transform-none lg:z-auto
        ${isMobilePanelOpen ? "translate-y-0" : "translate-y-full lg:translate-y-0"}
      `}>
        
        {/* Mobile Header */}
        <div className="lg:hidden flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <span className="font-extrabold text-slate-900 text-sm">Log Production Progress</span>
          <button 
            onClick={() => setIsMobilePanelOpen(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 font-bold text-xs"
          >
            Close
          </button>
        </div>

        {selectedItem ? (
          <>
            {/* Header Details */}
            <div className="p-6 border-b border-slate-200 bg-slate-50 shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">
                  PO #{selectedItem.order.poNumber || "N/A"} · {selectedItem.order.buyerName}
                </span>
                <h3 className="font-extrabold text-slate-900 text-lg md:text-xl mt-0.5">
                  {selectedItem.styleName} <span className="font-normal text-slate-500 text-sm">({selectedItem.itemCode})</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1 space-x-3">
                  {selectedItem.color && <span>Color: {selectedItem.color}</span>}
                  {selectedItem.fabricType && <span>Fabric: {selectedItem.fabricType}</span>}
                  {selectedItem.fabricGsm && <span>GSM: {selectedItem.fabricGsm}</span>}
                </p>
              </div>
              <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm self-start md:self-auto flex items-center gap-3">
                <span className="text-xs text-slate-500 uppercase tracking-wider font-bold">Style Target</span>
                <span className="text-xl font-black text-blue-600">{selectedItem.totalQty.toLocaleString()} <span className="text-xs font-normal text-slate-500">pcs</span></span>
              </div>
            </div>

            {/* Scrollable contents */}
            <div className="flex-grow p-6 space-y-6 overflow-y-auto min-h-0 custom-scrollbar">
              
              {/* Horizontal Scroll Stage Cards */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Order Production Stage Line
                </h4>
                <div className="flex gap-4 overflow-x-auto pb-4 pt-1 px-1 -mx-1 custom-scrollbar">
                  {currentOrderStages.map((stage, i) => {
                    const { cumulative, getUnitsAtStage } = calculateStageData(selectedItem);
                    const currentCumulative = cumulative[stage.id] || 0;
                    const pct = selectedItem.totalQty > 0 ? Math.min(100, (currentCumulative / selectedItem.totalQty) * 100) : 0;
                    
                    const isCompleted = currentCumulative >= selectedItem.totalQty;
                    const unitsAtStage = getUnitsAtStage(stage.id, i);
                    const isRunning = unitsAtStage > 0 && !isCompleted;

                    return (
                      <div 
                        key={stage.id}
                        className={`flex-shrink-0 w-44 p-4 rounded-xl border flex flex-col justify-between transition-all duration-200 ${
                          isRunning 
                            ? "bg-blue-50/50 border-blue-300 ring-2 ring-blue-50" 
                            : isCompleted 
                            ? "bg-emerald-50/30 border-emerald-200" 
                            : "bg-white border-slate-200"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-2">
                            <span className="text-[10px] font-bold text-slate-400 uppercase">
                              Stage {i + 1}
                            </span>
                            {isCompleted && (
                              <span className="text-[8px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded">
                                Done
                              </span>
                            )}
                          </div>
                          <h5 className="font-bold text-slate-900 text-sm truncate" title={stage.name}>
                            {stage.name}
                          </h5>
                        </div>

                        <div className="mt-4 space-y-3">
                          {/* Progress */}
                          <div>
                            <div className="flex justify-between text-[9px] text-slate-500 font-bold mb-1">
                              <span>{currentCumulative.toLocaleString()} completed</span>
                              <span>{Math.round(pct)}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 border border-slate-200/50 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${isCompleted ? "bg-emerald-500" : "bg-blue-600"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {/* Yield math reside location */}
                          <div className={`pt-2 border-t text-center ${
                            unitsAtStage > 0 
                              ? "bg-blue-50/50 border-blue-100 text-blue-700" 
                              : "border-slate-100 text-slate-400"
                          } rounded-lg p-1.5`}>
                            <p className="text-[8px] font-bold uppercase tracking-wider">Currently Here</p>
                            <p className="text-base font-black tabular-nums">{unitsAtStage.toLocaleString()}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Log progress form inputs */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-blue-600" />
                  Log Stage Output Quantity
                </h4>

                <form 
                  onSubmit={(e) => { e.preventDefault(); setError(null); setShowConfirm(true); }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    
                    {/* Stage Select */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Select Stage
                      </label>
                      <select
                        value={selectedStageId}
                        onChange={(e) => setSelectedStageId(e.target.value)}
                        required
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                      >
                        {currentOrderStages.map((stage, i) => {
                          const cumulative = calculateStageData(selectedItem).cumulative[stage.id] || 0;
                          const pct = selectedItem.totalQty > 0 ? Math.round((cumulative / selectedItem.totalQty) * 100) : 0;
                          return (
                            <option key={stage.id} value={stage.id}>
                              {i + 1}. {stage.name} ({pct}% complete)
                            </option>
                          )
                        })}
                      </select>
                    </div>

                    {/* Quantity Field with validations */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Quantity Yield
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value !== "" ? Number(e.target.value) : "")}
                        placeholder="Enter pieces..."
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm font-bold shadow-sm"
                      />
                      {maxLimitHelper && (
                        <p className={`text-[10px] mt-1 font-semibold ${maxAllowedQty === 0 ? "text-red-500" : "text-slate-500"}`}>
                          {maxLimitHelper}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    
                    {/* Operator Unit */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Operator / Line No. <span className="text-slate-400 font-normal lowercase">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={operatorUnit}
                        onChange={(e) => setOperatorUnit(e.target.value)}
                        placeholder="e.g. Line 2"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 text-sm shadow-sm"
                      />
                    </div>

                    {/* Defect Rate */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Defect Rate (%) <span className="text-slate-400 font-normal lowercase">(optional)</span>
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={defectRate}
                        onChange={(e) => setDefectRate(e.target.value !== "" ? Number(e.target.value) : "")}
                        placeholder="e.g. 0.4"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 text-sm shadow-sm"
                      />
                    </div>

                    {/* Stage Status */}
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Status Label
                      </label>
                      <select
                        value={stageStatus}
                        onChange={(e) => setStageStatus(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 text-sm shadow-sm"
                      >
                        <option value="In Progress (Running)">Running</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={!quantity || quantity <= 0 || quantity > maxAllowedQty}
                      className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm text-sm"
                    >
                      Log Output & Verify Yield &rarr;
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-grow flex flex-col items-center justify-center p-8 text-center text-slate-400">
            <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100 mb-4 text-slate-300">
              <Info className="h-8 w-8" />
            </div>
            <p className="text-base font-semibold">Select a style from the left to report production progress.</p>
          </div>
        )}
      </div>
    </div>
  );
}
