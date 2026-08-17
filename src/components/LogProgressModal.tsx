"use client";

import { useState, useEffect } from "react";
import { X, Loader2 } from "lucide-react";
import { getActiveOrdersWithLineItems, logProductionProgress } from "@/app/actions/progress";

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
  const [selectedStageId, setSelectedStageId] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLoadingOrders(true);
      getActiveOrdersWithLineItems()
        .then((data) => {
          const loadedOrders = data?.orders || [];
          setOrders(loadedOrders);
          setLoadingOrders(false);
        })
        .catch(() => {
          setError("Failed to load orders");
          setLoadingOrders(false);
        });
      
      setSelectedOrderId(defaultOrderId || "");
      setSelectedLineItemId(defaultLineItemId || "");
      setQuantity("");
      setError(null);
    }
  }, [isOpen, defaultOrderId, defaultLineItemId]);

      const selectedOrder = orders.find((o) => o.id === selectedOrderId);
  const currentStages: any[] = selectedOrder?.stages || [];

  useEffect(() => {
    if (currentStages.length > 0) {
      setSelectedStageId(currentStages[0].id);
    } else {
      setSelectedStageId("");
    }
  }, [selectedOrderId, selectedOrder]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLineItemId || !selectedStageId || !quantity || quantity <= 0) return;

    setSubmitting(true);
    setError(null);

    const result = await logProductionProgress({
      orderLineItemId: selectedLineItemId,
      orderStageId: selectedStageId,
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
            <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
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
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
              >
                <option value="">Select Order...</option>
                {orders.map((o) => (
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
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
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
                value={selectedStageId}
                onChange={(e) => setSelectedStageId(e.target.value)}
                required
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
              >
                {currentStages.map((s, idx) => (
                  <option key={s.id} value={s.id}>{idx + 1}. {s.name}</option>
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
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 mt-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50 transition-all flex items-center justify-center space-x-2 shadow-sm"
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
