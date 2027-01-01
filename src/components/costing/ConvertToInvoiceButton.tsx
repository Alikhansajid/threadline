"use client";

import { useState } from "react";
import { convertCostingToInvoice } from "@/app/actions/costing";
import { useRouter } from "next/navigation";
import { FileCheck2, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

interface Props {
  costingSheetId: string;
  salePriceUSD: number;
  ddpPriceUSD: number;
  quantity: number;
  customerName: string;
}

export default function ConvertToInvoiceButton({
  costingSheetId,
  salePriceUSD,
  ddpPriceUSD,
  quantity,
  customerName,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [useDDP, setUseDDP] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const router = useRouter();

  const handleConvert = async () => {
    setIsConverting(true);
    const res = await convertCostingToInvoice(costingSheetId, useDDP);
    if (res.success) {
      toast.success("Converted to invoice successfully");
      router.push(`/dashboard/invoices/${res.invoiceId}/edit`);
    } else {
      toast.error(res.error || "Failed to convert to invoice");
      setIsConverting(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
      >
        <FileCheck2 className="h-4 w-4" />
        <span>Convert to Invoice</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold text-slate-900 mb-2">Convert to Invoice</h3>
              <p className="text-slate-600 mb-6">
                This will create a new invoice pre-filled with this costing&apos;s details.
              </p>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Buyer</span>
                  <span className="font-semibold text-slate-900">{customerName}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Quantity</span>
                  <span className="font-semibold text-slate-900">{quantity} pcs</span>
                </div>
                <div className="pt-3 border-t border-slate-200">
                  <label className="flex items-start space-x-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useDDP}
                      onChange={(e) => setUseDDP(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <span className="block text-sm font-semibold text-slate-900">
                        Use DDP Price
                      </span>
                      <span className="block text-xs text-slate-500 mt-0.5">
                        Instead of FOB Price
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex justify-between items-end mb-6">
                <div className="text-sm text-slate-500">Total Invoice Amount</div>
                <div className="text-2xl font-bold text-blue-600">
                  ${(useDDP ? ddpPriceUSD * quantity : salePriceUSD * quantity).toFixed(2)}
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setIsOpen(false)}
                  disabled={isConverting}
                  className="px-4 py-2 rounded-xl text-slate-600 font-semibold hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConvert}
                  disabled={isConverting}
                  className="inline-flex items-center space-x-2 px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50"
                >
                  {isConverting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileCheck2 className="h-4 w-4" />
                  )}
                  <span>Create Invoice</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
