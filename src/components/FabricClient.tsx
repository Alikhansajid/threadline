"use client";

import { useSearch } from "@/components/useSearch";
import { confirmAction } from "@/lib/confirm-action";
import { useState } from "react";
import { Plus, Minus, Search, Trash2, Loader2 } from "lucide-react";
import { createFabricItem, updateFabricQuantity, deleteFabricItem } from "@/app/actions/fabric";
import { toast } from "react-hot-toast";

type FabricItem = {
  id: string;
  fabricType: string;
  gsm: number | null;
  color: string | null;
  quantityMeters: number;
  updatedAt: Date;
};

export default function FabricClient({ initialItems }: { initialItems: FabricItem[] }) {
  const [items, setItems] = useState<FabricItem[]>(initialItems);
  const [search, setSearch, searchInput] = useSearch();
  const [showAddForm, setShowAddForm] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const filteredItems = items.filter((item) => {
    const term = search.toLowerCase();
    return (
      item.fabricType.toLowerCase().includes(term) ||
      (item.color && item.color.toLowerCase().includes(term))
    );
  });

  // Stats
  const totalMeters = items.reduce((sum, item) => sum + item.quantityMeters, 0);
  const lowStockItems = items.filter((item) => item.quantityMeters < 100);
  const lowStockCount = lowStockItems.length;

  const handleQuantityChange = async (id: string, currentQty: number, delta: number) => {
    const newQty = Math.max(0, currentQty + delta);
    // Optimistic update
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantityMeters: newQty } : item))
    );

    setLoading(id);
    const result = await updateFabricQuantity(id, newQty).catch(() => ({error:"Could not confirm stock. Refresh before retrying."}));
    setLoading(null);

    if (result?.error) {
      // Revert on error
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, quantityMeters: currentQty } : item))
      );
      toast.error(result.error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!await confirmAction("Are you sure you want to delete this fabric item?", "Delete fabric", true)) return;

    setLoading(id);
    const result = await deleteFabricItem(id);
    setLoading(null);

    if (result?.error) {
      toast.error(result.error);
    } else {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleAddSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const result = await createFabricItem(formData);

    if (result?.error) {
      setError(result.error);
      setFormLoading(false);
    } else {
      // Reload page state or update local state
      // For simplicity, reload window or update local state.
      // revalidatePath handles server side, let's refresh or update state.
      window.location.reload();
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Top Search & Action Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Fabric Inventory</h2>
          <p className="text-slate-500 mt-1">
            Monitor real-time stock levels, fabric specifications, and track consumption.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>Add Fabric</span>
        </button>
      </div>

      {/* Add Fabric Form (Conditional) */}
      {showAddForm && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Add Fabric Stock</h3>
          {error && (
            <div className="p-3 mb-4 rounded bg-red-50 border border-red-200 text-xs text-red-600">
              {error}
            </div>
          )}
          <form onSubmit={handleAddSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Fabric Type</label>
              <input
                name="fabricType"
                required
                placeholder="e.g., 100% Cotton Jersey"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">GSM (optional)</label>
              <input
                name="gsm"
                type="number"
                placeholder="e.g., 180"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Color / Shade</label>
              <input
                name="color"
                placeholder="e.g., Cream Pearl"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Quantity (Meters)</label>
              <input
                name="quantityMeters"
                type="number"
                step="0.01"
                required
                placeholder="e.g., 1200"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
            <div className="md:col-span-4 flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-lg text-xs text-slate-500 hover:text-slate-900 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formLoading}
                className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-sm"
              >
                {formLoading ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Adding...</span>
                  </>
                ) : (
                  <span>Add Stock</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stats Overview (Bento Style) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
          <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Inventory</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-slate-900">{totalMeters.toLocaleString()}</span>
            <span className="text-slate-500 text-xs">meters</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
          <span className={`${lowStockCount > 0 ? "text-amber-500" : "text-slate-500"} text-xs font-semibold uppercase tracking-wider`}>
            Low Stock Alerts
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-3xl font-bold ${lowStockCount > 0 ? "text-amber-500" : "text-slate-900"}`}>
              {lowStockCount}
            </span>
            <span className="text-slate-500 text-xs">items</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
          <span className="text-blue-500 text-xs font-semibold uppercase tracking-wider">Storage Status</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-blue-500">Healthy</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
          <span className="text-blue-600 text-xs font-semibold uppercase tracking-wider font-medium">Efficiency</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-blue-600">98%</span>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search inventory fabric, color..."
          className="w-full bg-white border border-slate-200 rounded-full pl-10 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-sm"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
        <table className="w-full text-left border-collapse text-sm min-w-[600px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Fabric Type</th>
              <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">GSM</th>
              <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Color</th>
              <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs text-center">Quantity (m)</th>
              <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Status</th>
              <th className="px-6 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                  No fabric inventory matches your search.
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => {
                const isLow = item.quantityMeters < 100;
                const isCritical = item.quantityMeters < 25;
                const rowLoading = loading === item.id;

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-slate-50 ${
                      isLow ? "bg-amber-50/50" : ""
                    }`}
                  >
                    <td className="px-6 py-5 font-semibold text-slate-900">
                      {item.fabricType}
                    </td>
                    <td className="px-6 py-5 text-slate-600">
                      {item.gsm || "—"}
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2">
                        {item.color ? (
                          <>
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-slate-200"
                              style={{ backgroundColor: "currentColor" }}
                            />
                            <span className="text-slate-900">{item.color}</span>
                          </>
                        ) : (
                          <span className="text-slate-400">Unspecified</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center justify-center gap-4">
                        <button
                          onClick={() => handleQuantityChange(item.id, item.quantityMeters, -50)}
                          disabled={rowLoading}
                          className="w-8 h-8 rounded-full border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100 active:scale-90 transition-all disabled:opacity-50 text-slate-600"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="font-bold text-slate-900 w-16 text-center">
                          {Math.round(item.quantityMeters).toLocaleString()}
                        </span>
                        <button
                          onClick={() => handleQuantityChange(item.id, item.quantityMeters, 50)}
                          disabled={rowLoading}
                          className="w-8 h-8 rounded-full border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100 active:scale-90 transition-all disabled:opacity-50 text-slate-600"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        isCritical
                          ? "bg-red-50 text-red-600 border-red-200"
                          : isLow
                          ? "bg-amber-50 text-amber-600 border-amber-200"
                          : "bg-emerald-50 text-emerald-600 border-emerald-200"
                      }`}>
                        {isCritical ? "Critical" : isLow ? "Low Stock" : "Healthy"}
                      </span>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <button
                        onClick={() => handleDelete(item.id)}
                        disabled={rowLoading}
                        className="text-slate-400 hover:text-red-500 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
