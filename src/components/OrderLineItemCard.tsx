"use client";

import { useState } from "react";
import { LogProgressModal } from "./LogProgressModal";
import { PlusCircle } from "lucide-react";

interface ProductionStage {
  id: string;
  name: string;
  color: string;
  sequence: number;
  isFinal: boolean;
}

export function OrderLineItemCard({ orderId, lineItem, stages, readOnly = false }: { orderId: string; lineItem: import("@prisma/client").OrderLineItem & { stageProgress: import("@prisma/client").StageProgressLog[] }; stages: ProductionStage[]; readOnly?: boolean }) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Calculate cumulative by stage ID
  const cumulative: Record<string, number> = {};
  stages.forEach(s => cumulative[s.id] = 0);

  lineItem.stageProgress.forEach((log) => {
    if (cumulative[log.orderStageId] !== undefined) {
      cumulative[log.orderStageId] += log.quantity;
    }
  });

  const getUnitsAtStage = (stageId: string, index: number) => {
    const nextStage = stages[index + 1];
    const currentCumulative = cumulative[stageId] || 0;
    const nextCumulative = nextStage ? cumulative[nextStage.id] || 0 : 0;
    return Math.max(0, currentCumulative - nextCumulative);
  };

  const finalStage = stages.find(s => s.isFinal);
  const shippedQty = finalStage ? cumulative[finalStage.id] || 0 : 0;
  const isCompleted = shippedQty >= lineItem.totalQty;

  const totalActive = stages.reduce((sum, stage, index) => sum + getUnitsAtStage(stage.id, index), 0);
  const sourcingUnits = Math.max(0, lineItem.totalQty - totalActive);

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h4 className="text-lg font-bold text-slate-900">
            {lineItem.itemCode} - {lineItem.styleName}
          </h4>
          <p className="text-xs text-slate-500 mt-1 space-x-3">
            {lineItem.color && <span>Color: {lineItem.color}</span>}
            {lineItem.fabricType && <span>Fabric: {lineItem.fabricType}</span>}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-semibold text-blue-600">{lineItem.totalQty} total units</p>
            {isCompleted && <span className="text-[10px] bg-emerald-50 text-emerald-600 border border-emerald-100 px-2 py-0.5 rounded-full font-bold uppercase">Completed</span>}
          </div>
          {!isCompleted && !readOnly && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Log Progress</span>
            </button>
          )}
        </div>
      </div>

      {/* Breakdown */}
      <div className="flex overflow-x-auto pb-2 gap-2 custom-scrollbar md:grid md:grid-cols-4 lg:grid-cols-8">
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col items-center text-center shrink-0 w-28 md:w-auto">
          <span className="text-[10px] font-medium text-slate-500 mb-1">Sourcing</span>
          <span className="text-sm font-bold text-slate-600">{sourcingUnits}</span>
        </div>
        {stages.map((stage, i) => {
          const units = getUnitsAtStage(stage.id, i);
          return (
            <div key={stage.id} className={`p-3 rounded-xl border flex flex-col items-center text-center transition-colors shrink-0 w-28 md:w-auto ${units > 0 ? "bg-blue-50 border-blue-200" : "bg-slate-50 border-slate-200"}`}>
              <span className={`text-[10px] font-medium mb-1 truncate w-full ${units > 0 ? "text-blue-800" : "text-slate-500"}`}>{stage.name}</span>
              <span className={`text-sm font-bold ${units > 0 ? "text-blue-600" : "text-slate-400"}`}>{units}</span>
            </div>
          );
        })}
      </div>

      <LogProgressModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        defaultOrderId={orderId}
        defaultLineItemId={lineItem.id}
      />
    </div>
  );
}
