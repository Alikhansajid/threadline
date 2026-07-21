"use client";

import { useState, useEffect } from "react";
import { X, Loader2 } from "lucide-react";
import { getActiveOrdersWithLineItems, logProductionProgress } from "@/app/actions/progress";
import { STAGE_ORDER, type OrderStageType } from "@/lib/stage-order";

interface LogProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultOrderId?: string;
  defaultLineItemId?: string;
}

export function LogProgressModal({ isOpen, onClose, defaultOrderId, defaultLineItemId }: LogProgressModalProps) {
  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [selectedOrderId, setSelectedOrderId] = useState(defaultOrderId || "");
  const [selectedLineItemId, setSelectedLineItemId] = useState(defaultLineItemId || "");
  const [selectedStage, setSelectedStage] = useState<OrderStageType>("CUTTING");
  const [quantity, setQuantity] = useState<number | "">("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLoadingOrders(true);
      getActiveOrdersWithLineItems()
        .then((data) => {
          setOrders(data);
          setLoadingOrders(false);
        })
        .catch(() => {
          setError("Failed to load orders");
          setLoadingOrders(false);
        });
      
      setSelectedOrderId(defaultOrderId || "");
      setSelectedLineItemId(defaultLineItemId || "");
      setSelectedStage("CUTTING");
      setQuantity("");
      setError(null);
    }
  }, [isOpen, defaultOrderId, defaultLineItemId]);

  const selectedOrder = orders.find(o => o.id === selectedOrderId);
  const selectedLineItem = selectedOrder?.lineItems.find((l: any) => l.id === selectedLineItemId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLineItemId || !selectedStage || !quantity || quantity <= 0) return;

    setSubmitting(true);
    setError(null);

    const result = await logProductionProgress({
      orderLineItemId: selectedLineItemId,
      stage: selectedStage,
      quantity: Number(quantity),
    });

    if (result?.error) {
      setError(result.error);
      setSubmitting(false);
    } else {
      setSubmitting(false);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xl w-full max-w-md relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-bold text-slate-900 mb-2">Log Progress</h2>
        <p className="text-slate-500 text-sm mb-6">
          Record unit quantities completed at a production stage.
        </p>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-3 mb-4">
            <p className="text-xs font-medium text-red-600">{error}</p>
          </div>
        )}

        {loadingOrders ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Order</label>
              <select
                value={selectedOrderId}
                onChange={(e) => {
                  setSelectedOrderId(e.target.value);
                  setSelectedLineItemId("");
                }}
                disabled={!!defaultOrderId}
                required
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              >
                <option value="">Select Order...</option>
                {orders.map(o => (
                  <option key={o.id} value={o.id}>{o.buyerName} {o.poNumber ? `(${o.poNumber})` : ""}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Style Line Item</label>
              <select
                value={selectedLineItemId}
                onChange={(e) => setSelectedLineItemId(e.target.value)}
                disabled={!selectedOrderId || !!defaultLineItemId}
                required
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              >
                <option value="">Select Style...</option>
                {selectedOrder?.lineItems.map((l: any) => (
                  <option key={l.id} value={l.id}>
                    {l.itemCode} - {l.styleName} ({l.totalQty} total)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Production Stage</label>
              <select
                value={selectedStage}
                onChange={(e) => setSelectedStage(e.target.value as OrderStageType)}
                required
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              >
                {STAGE_ORDER.map(s => (
                  <option key={s} value={s}>{s.replace("_", " ")}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Quantity Completed</label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                placeholder="e.g., 500"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 mt-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-all flex items-center justify-center space-x-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Logging...</span>
                </>
              ) : (
                <span>Log Progress</span>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
