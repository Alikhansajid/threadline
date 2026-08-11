"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteOrder } from "@/app/actions/order";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";

export function OrderDeleteButton({
  orderId,
  orderName,
}: {
  orderId: string;
  orderName: string;
}) {
  const router = useRouter();
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    const result = await deleteOrder(orderId);
    if (result?.error) {
      toast.error(result.error);
      setLoading(false);
      setShowConfirm(false);
    } else {
      toast.success("Order deleted successfully.");
      router.push("/dashboard/orders");
      router.refresh();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowConfirm(true)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 text-sm font-medium transition-colors"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Delete
      </button>

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 w-full max-w-sm shadow-xl space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Delete Order</h3>
              <p className="text-sm text-slate-500 mt-2">
                Are you sure you want to delete order{" "}
                <span className="text-slate-700 font-semibold">{orderName}</span>?
                This action can be reversed by an administrator.
              </p>
            </div>

            <div className="flex items-center gap-3 justify-end">
              <button
                type="button"
                disabled={loading}
                onClick={() => setShowConfirm(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-sm font-medium transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleDelete}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600 text-sm font-medium transition-colors disabled:opacity-50"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Deleting…" : "Delete Order"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
