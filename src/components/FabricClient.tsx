"use client";

import { useState } from "react";
import { Plus, Minus, Search, Trash2, ShieldAlert, Sparkles, Loader2 } from "lucide-react";
import { createFabricItem, updateFabricQuantity, deleteFabricItem } from "@/app/actions/fabric";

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
  const [search, setSearch] = useState("");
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
    const result = await updateFabricQuantity(id, newQty);
    setLoading(null);

    if (result?.error) {
      // Revert on error
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, quantityMeters: currentQty } : item))
      );
      alert(result.error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this fabric item?")) return;

    setLoading(id);
    const result = await deleteFabricItem(id);
    setLoading(null);

    if (result?.error) {
      alert(result.error);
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
          <h2 className="text-3xl font-bold text-white tracking-tight">Fabric Inventory</h2>
          <p className="text-[#d5c0d6] mt-1">
            Monitor real-time stock levels, fabric specifications, and track consumption.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white px-6 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-[#CC3CFE]/25"
        >
          <Plus className="h-4 w-4" />
          <span>Add Fabric</span>
        </button>
      </div>

      {/* Add Fabric Form (Conditional) */}
      {showAddForm && (
        <div className="glass-panel p-6 rounded-2xl border border-white/5 animate-in fade-in slide-in-from-top-4 duration-300">
          <h3 className="text-lg font-bold text-white mb-4">Add Fabric Stock</h3>
          {error && (
            <div className="p-3 mb-4 rounded bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400">
              {error}
            </div>
          )}
          <form onSubmit={handleAddSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="text-xs uppercase font-bold text-[#d5c0d6] mb-1.5 block">Fabric Type</label>
              <input
                name="fabricType"
                required
                placeholder="e.g., 100% Cotton Jersey"
                className="w-full px-3 py-2 bg-[#081027] border border-white/5 rounded-lg text-sm text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
              />
            </div>
            <div>
              <label className="text-xs uppercase font-bold text-[#d5c0d6] mb-1.5 block">GSM (optional)</label>
              <input
                name="gsm"
                type="number"
                placeholder="e.g., 180"
                className="w-full px-3 py-2 bg-[#081027] border border-white/5 rounded-lg text-sm text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
              />
            </div>
            <div>
              <label className="text-xs uppercase font-bold text-[#d5c0d6] mb-1.5 block">Color / Shade</label>
              <input
                name="color"
                placeholder="e.g., Cream Pearl"
                className="w-full px-3 py-2 bg-[#081027] border border-white/5 rounded-lg text-sm text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
              />
            </div>
            <div>
              <label className="text-xs uppercase font-bold text-[#d5c0d6] mb-1.5 block">Quantity (Meters)</label>
              <input
                name="quantityMeters"
                type="number"
                step="0.01"
                required
                placeholder="e.g., 1200"
                className="w-full px-3 py-2 bg-[#081027] border border-white/5 rounded-lg text-sm text-[#dbe1ff] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
              />
            </div>
            <div className="md:col-span-4 flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 rounded-lg text-xs text-[#d5c0d6] hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formLoading}
                className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white text-xs font-semibold hover:opacity-90 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-1.5"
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
        <div className="bg-[#171f36] p-6 rounded-2xl border border-white/5 flex flex-col gap-1.5">
          <span className="text-[#d5c0d6] text-xs font-semibold uppercase tracking-wider">Total Inventory</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-white">{totalMeters.toLocaleString()}</span>
            <span className="text-[#d5c0d6] text-xs">meters</span>
          </div>
        </div>

        <div className="bg-[#171f36] p-6 rounded-2xl border border-white/5 flex flex-col gap-1.5">
          <span className={`${lowStockCount > 0 ? "text-[#FDB62A]" : "text-[#d5c0d6]"} text-xs font-semibold uppercase tracking-wider`}>
            Low Stock Alerts
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-3xl font-bold ${lowStockCount > 0 ? "text-[#FDB62A]" : "text-white"}`}>
              {lowStockCount}
            </span>
            <span className="text-[#d5c0d6] text-xs">items</span>
          </div>
        </div>

        <div className="bg-[#171f36] p-6 rounded-2xl border border-white/5 flex flex-col gap-1.5">
          <span className="text-[#20C3FC] text-xs font-semibold uppercase tracking-wider">Storage Status</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-[#20C3FC]">Healthy</span>
          </div>
        </div>

        <div className="bg-[#171f36] p-6 rounded-2xl border border-white/5 flex flex-col gap-1.5">
          <span className="text-[#CC3CFE] text-xs font-semibold uppercase tracking-wider font-medium">Efficiency</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-[#CC3CFE]">98%</span>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#d5c0d6] h-4 w-4" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search inventory fabric, color..."
          className="w-full bg-[#171f36] border border-white/5 rounded-full pl-10 pr-4 py-2 text-sm text-[#dbe1ff] placeholder-[#d5c0d6]/50 focus:outline-none focus:ring-1 focus:ring-[#CC3CFE]"
        />
      </div>

      {/* Fabric Table */}
      <div className="bg-[#171f36] rounded-2xl border border-white/5 overflow-hidden shadow-xl">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#222941]/50 border-b border-white/5">
              <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Fabric Type</th>
              <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">GSM</th>
              <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Color</th>
              <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs text-center">Quantity (m)</th>
              <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs">Status</th>
              <th className="px-6 py-4 font-semibold text-[#d5c0d6] uppercase tracking-wider text-xs text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-[#d5c0d6]">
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
                    className={`transition-colors hover:bg-white/[0.02] ${
                      isLow ? "bg-[#ffba38]/5" : ""
                    }`}
                  >
                    <td className="px-6 py-5 font-semibold text-white">
                      {item.fabricType}
                    </td>
                    <td className="px-6 py-5 text-[#d5c0d6]">
                      {item.gsm || "—"}
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2">
                        {item.color ? (
                          <>
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/10"
                              style={{ backgroundColor: "currentColor" }}
                            />
                            <span className="text-[#dbe1ff]">{item.color}</span>
                          </>
                        ) : (
                          <span className="text-[#d5c0d6]">Unspecified</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center justify-center gap-4">
                        <button
                          onClick={() => handleQuantityChange(item.id, item.quantityMeters, -50)}
                          disabled={rowLoading}
                          className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center hover:bg-[#2c344c] active:scale-90 transition-all disabled:opacity-50"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="font-bold text-white w-16 text-center">
                          {Math.round(item.quantityMeters).toLocaleString()}
                        </span>
                        <button
                          onClick={() => handleQuantityChange(item.id, item.quantityMeters, 50)}
                          disabled={rowLoading}
                          className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center hover:bg-[#2c344c] active:scale-90 transition-all disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        isCritical
                          ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                          : isLow
                          ? "bg-[#ffba38]/10 text-[#ffba38] border border-[#ffba38]/20"
                          : "bg-green-500/10 text-green-400 border border-green-500/20"
                      }`}>
                        {isCritical ? "Critical" : isLow ? "Low Stock" : "Healthy"}
                      </span>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <button
                        onClick={() => handleDelete(item.id)}
                        disabled={rowLoading}
                        className="text-[#d5c0d6] hover:text-rose-400 transition-colors disabled:opacity-50"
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
