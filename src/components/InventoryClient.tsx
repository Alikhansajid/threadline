"use client";
import {WorkspaceDialog} from "@/components/WorkspaceDialog";

import { useListRoute } from "@/components/ServerPager";
import { confirmAction } from "@/lib/confirm-action";
import { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Plus, Minus, Search, Trash2, Edit, Loader2, Boxes, Layers, X, ChevronDown, Check } from "lucide-react";
import {
  createFabricItem,
  updateFabricQuantity,
  deleteFabricItem,
  addYarnItem,
  updateYarnQuantity,
  updateYarnItem,
  deleteYarnItem,
} from "@/app/actions/inventory";
import { toast } from "react-hot-toast";

type FabricItem = {
  id: string;
  fabricType: string;
  gsm: number | null;
  color: string | null;
  quantityMeters: number;
  updatedAt: Date;
};

type YarnItem = {
  id: string;
  yarnCount: string;
  composition: string;
  color: string | null;
  lotNumber: string | null;
  supplier: string | null;
  pricePerBag: number | null;
  quantityKg: number;
  reorderLevelKg: number;
  notes: string | null;
  updatedAt: Date;
};

const COMPOSITION_OPTIONS = [
  "Cotton (100% Cotton)",
  "CVC (Chief Value Cotton — typically 60% Cotton 40% Polyester)",
  "PC 65/35 (65% Polyester 35% Cotton)",
  "PC 52/48",
  "Polyester (100% Polyester)",
  "Viscose (100% Viscose / Rayon)",
  "Modal (100% Modal)",
  "Bamboo (100% Bamboo)",
  "Cotton/Lycra (95/5 or 92/8)",
  "CVC/Lycra",
  "Linen (100% Linen)",
  "Custom",
];

export default function InventoryClient({
  initialFabricItems, totals,
  initialYarnItems,
}: {
  initialFabricItems: FabricItem[];
  totals:{fabric:number;low:number;meters:number;yarn:{total:number;low:number;value:number}};
  initialYarnItems: YarnItem[];
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const currentTab = searchParams.get("tab") === "yarn" ? "yarn" : "fabric";

  const handleTabChange = (tab: "fabric" | "yarn") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab); params.delete("q"); params.delete("page");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // State for Fabric
  const [fabricItems, setFabricItems] = useState<FabricItem[]>(initialFabricItems);
  const {value:fabricSearch,search:setFabricSearch,draft:fabricSearchInput}=useListRoute();
  const [showAddFabric, setShowAddFabric] = useState(false);
  const [fabricLoading, setFabricLoading] = useState<string | null>(null);
  const [fabricFormLoading, setFabricFormLoading] = useState(false);
  const [fabricError, setFabricError] = useState<string | null>(null);

  // State for Yarn
  const [yarnItems, setYarnItems] = useState<YarnItem[]>(initialYarnItems);
  const yarnSearch=fabricSearch, setYarnSearch=setFabricSearch, yarnSearchInput=fabricSearchInput;
  const [source,setSource]=useState({initialFabricItems,initialYarnItems});
  if(source.initialFabricItems!==initialFabricItems || source.initialYarnItems!==initialYarnItems){
    setSource({initialFabricItems,initialYarnItems});
    setFabricItems(initialFabricItems);
    setYarnItems(initialYarnItems);
  }
  const [showAddYarn, setShowAddYarn] = useState(false);
  const [editingYarn, setEditingYarn] = useState<YarnItem | null>(null);
  const [yarnLoading, setYarnLoading] = useState<string | null>(null);
  const [yarnFormLoading, setYarnFormLoading] = useState(false);
  const [yarnError, setYarnError] = useState<string | null>(null);

  // Quick adjust inline state for Yarn stock
  const [adjustYarnId, setAdjustYarnId] = useState<string | null>(null);
  const [adjustAmount, setAdjustAmount] = useState<string>("");

  // Yarn Form State
  const [yarnCount, setYarnCount] = useState("");
  const [compositionSelect, setCompositionSelect] = useState(COMPOSITION_OPTIONS[0]);
  const [isCompositionOpen, setIsCompositionOpen] = useState(false);
  const compositionDropdownRef = useRef<HTMLDivElement>(null);

  // Close composition dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        compositionDropdownRef.current &&
        !compositionDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCompositionOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [customComposition, setCustomComposition] = useState("");
  const [color, setColor] = useState("");
  const [lotNumber, setLotNumber] = useState("");
  const [supplier, setSupplier] = useState("");
  const [pricePerBag, setPricePerBag] = useState("");
  const [quantityKg, setQuantityKg] = useState("");
  const [reorderLevelKg, setReorderLevelKg] = useState("50");
  const [notes, setNotes] = useState("");

  const resetYarnForm = () => {
    setYarnCount("");
    setCompositionSelect(COMPOSITION_OPTIONS[0]);
    setCustomComposition("");
    setColor("");
    setLotNumber("");
    setSupplier("");
    setPricePerBag("");
    setQuantityKg("");
    setReorderLevelKg("50");
    setNotes("");
    setYarnError(null);
    setEditingYarn(null);
  };

  const openEditYarnModal = (item: YarnItem) => {
    setEditingYarn(item);
    setYarnCount(item.yarnCount);

    if (COMPOSITION_OPTIONS.includes(item.composition)) {
      setCompositionSelect(item.composition);
      setCustomComposition("");
    } else {
      setCompositionSelect("Custom");
      setCustomComposition(item.composition);
    }

    setColor(item.color || "");
    setLotNumber(item.lotNumber || "");
    setSupplier(item.supplier || "");
    setPricePerBag(
      item.pricePerBag !== null && item.pricePerBag !== undefined
        ? item.pricePerBag.toString()
        : ""
    );
    setQuantityKg(item.quantityKg.toString());
    setReorderLevelKg(item.reorderLevelKg.toString());
    setNotes(item.notes || "");
    setYarnError(null);
    setShowAddYarn(true);
  };

  // FABRIC HANDLERS
  const handleFabricQuantityChange = async (id: string, currentQty: number, delta: number) => {
    const newQty = Math.max(0, currentQty + delta);
    setFabricItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantityMeters: newQty } : item))
    );

    setFabricLoading(id);
    const result = await updateFabricQuantity(id, newQty).catch(() => ({error:"Could not confirm stock. Refresh before retrying."}));
    setFabricLoading(null);

    if (result?.error) {
      setFabricItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, quantityMeters: currentQty } : item))
      );
      toast.error(result.error);
    }
  };

  const handleFabricDelete = async (id: string) => {
    if (!await confirmAction("Are you sure you want to delete this fabric item?", "Delete fabric", true)) return;

    setFabricLoading(id);
    const result = await deleteFabricItem(id);
    setFabricLoading(null);

    if (result?.error) {
      toast.error(result.error);
    } else {
      setFabricItems((prev) => prev.filter((item) => item.id !== id));
      toast.success("Fabric item deleted");
    }
  };

  const handleAddFabricSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFabricFormLoading(true);
    setFabricError(null);

    const formData = new FormData(e.currentTarget);
    const result = await createFabricItem(formData);

    if (result?.error) {
      setFabricError(result.error);
      setFabricFormLoading(false);
    } else {
      toast.success("Fabric stock added");
      window.location.reload();
    }
  };

  // YARN HANDLERS
  const handleYarnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setYarnFormLoading(true);
    setYarnError(null);

    const compositionValue =
      compositionSelect === "Custom" ? customComposition.trim() : compositionSelect;

    if (!yarnCount.trim()) {
      setYarnError("Yarn Count is required");
      setYarnFormLoading(false);
      return;
    }

    if (!compositionValue) {
      setYarnError("Composition is required");
      setYarnFormLoading(false);
      return;
    }

    const parsedQty = parseFloat(quantityKg);
    if (isNaN(parsedQty) || parsedQty < 0) {
      setYarnError("Current Stock (kg) must be a valid non-negative number");
      setYarnFormLoading(false);
      return;
    }

    const payload = {
      yarnCount: yarnCount.trim(),
      composition: compositionValue,
      color: color.trim() || null,
      lotNumber: lotNumber.trim() || null,
      supplier: supplier.trim() || null,
      pricePerBag: pricePerBag.trim() ? parseFloat(pricePerBag) : null,
      quantityKg: parsedQty,
      reorderLevelKg: reorderLevelKg.trim() ? parseFloat(reorderLevelKg) : 50,
      notes: notes.trim() || null,
    };

    if (editingYarn) {
      const res = await updateYarnItem({ itemId: editingYarn.id, ...payload });
      setYarnFormLoading(false);
      if (res?.error) {
        setYarnError(res.error);
      } else {
        toast.success("Yarn stock updated successfully");
        setShowAddYarn(false);
        resetYarnForm();
        window.location.reload();
      }
    } else {
      const res = await addYarnItem(payload);
      setYarnFormLoading(false);
      if (res?.error) {
        setYarnError(res.error);
      } else {
        toast.success("Yarn stock added successfully");
        setShowAddYarn(false);
        resetYarnForm();
        window.location.reload();
      }
    }
  };

  const handleYarnQuickAdjust = async (item: YarnItem, type: "add" | "use") => {
    const amountNum = parseFloat(adjustAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error("Please enter a valid amount greater than 0");
      return;
    }

    if (yarnLoading) return;
    const estimate = item.quantityKg + (type === "add" ? amountNum : -amountNum);
    if (estimate >= 0) {
      setYarnItems(prev => prev.map(row => row.id === item.id ? {...row, quantityKg: estimate} : row));
    }
    setYarnLoading(item.id);
    const res = await updateYarnQuantity({
      itemId: item.id,
      adjustment: amountNum,
      type,
    }).catch(() => ({ error: "Could not confirm stock. Refresh before retrying.", newQuantity: undefined }));
    setYarnLoading(null);

    if (res?.error) {
      setYarnItems(prev => prev.map(row => row.id === item.id ? {...row, quantityKg: item.quantityKg} : row));
      toast.error(res.error);
    } else {
      toast.success(
        type === "add" ? `Added ${amountNum} kg to stock` : `Used ${amountNum} kg from stock`
      );
      setYarnItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, quantityKg: res.newQuantity! } : i))
      );
      setAdjustYarnId(null);
      setAdjustAmount("");
    }
  };

  const handleYarnDelete = async (id: string) => {
    if (!await confirmAction("Are you sure you want to delete this yarn stock item?", "Delete yarn", true)) return;

    setYarnLoading(id);
    const res = await deleteYarnItem({ itemId: id });
    setYarnLoading(null);

    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Yarn stock item deleted");
      setYarnItems((prev) => prev.filter((i) => i.id !== id));
    }
  };

  // FABRIC FILTERS & STATS
  const filteredFabricItems=fabricItems,filteredYarnItems=yarnItems;
  const fabricDelta=(value:(row:FabricItem)=>number)=>fabricItems.reduce((sum,r)=>sum+value(r),0)-initialFabricItems.reduce((sum,r)=>sum+value(r),0);
  const yarnDelta=(value:(row:YarnItem)=>number)=>yarnItems.reduce((sum,r)=>sum+value(r),0)-initialYarnItems.reduce((sum,r)=>sum+value(r),0);
  const totalFabricMeters=totals.meters+fabricDelta(r=>r.quantityMeters);
  const lowFabricCount=totals.low+fabricDelta(r=>Number(r.quantityMeters<50));
  const totalYarnTypes=totals.yarn.total+yarnDelta(()=>1);
  const lowYarnAlertsCount=totals.yarn.low+yarnDelta(r=>Number(r.quantityKg<=r.reorderLevelKg));
  const totalYarnStockValuePKR=totals.yarn.value+yarnDelta(r=>r.quantityKg/45.36*(r.pricePerBag||0));

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full">
      {/* Top Header & Navigation Tabs */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Stock Inventory</h2>
          <p className="text-slate-500 text-sm mt-1">
            Manage fabric rolls and yarn stock specifications across your organization.
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center bg-slate-100 p-1.5 rounded-xl border border-slate-200 shadow-inner">
          <button
            onClick={() => handleTabChange("fabric")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-bold text-xs transition-all ${
              currentTab === "fabric"
                ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Layers className="h-4 w-4 text-emerald-600" />
            <span>Fabric Stock</span>
            <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600 font-mono">
              {totals.fabric+fabricDelta(()=>1)}
            </span>
          </button>

          <button
            onClick={() => handleTabChange("yarn")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-bold text-xs transition-all ${
              currentTab === "yarn"
                ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Boxes className="h-4 w-4 text-emerald-600" />
            <span>Yarn Stock</span>
            <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600 font-mono">
              {totalYarnTypes}
            </span>
          </button>
        </div>
      </div>

      {/* ========================================== */}
      {/* TAB 1: FABRIC STOCK                       */}
      {/* ========================================== */}
      {currentTab === "fabric" && (
        <div className="space-y-8 animate-in fade-in duration-300">
          {/* Top Search & Action Bar */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="relative max-w-md w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
              <input
                type="text"
                value={fabricSearchInput}
                onChange={(e) => setFabricSearch(e.target.value)}
                placeholder="Search fabric type, color..."
                className="w-full bg-white border border-slate-200 rounded-full pl-10 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 shadow-sm"
              />
            </div>

            <button
              onClick={() => setShowAddFabric(!showAddFabric)}
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add Fabric</span>
            </button>
          </div>

          {/* Add Fabric Form (Conditional) */}
          {showAddFabric && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Add Fabric Stock</h3>
              {fabricError && (
                <div className="p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-600 font-medium">
                  {fabricError}
                </div>
              )}
              <form onSubmit={handleAddFabricSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Fabric Type *</label>
                  <input
                    name="fabricType"
                    required
                    placeholder="e.g., 100% Cotton Jersey"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">GSM (optional)</label>
                  <input
                    name="gsm"
                    type="number"
                    placeholder="e.g., 180"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Color / Shade</label>
                  <input
                    name="color"
                    placeholder="e.g., Cream Pearl"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Quantity (Meters) *</label>
                  <input
                    name="quantityMeters"
                    type="number"
                    step="0.01"
                    required
                    placeholder="e.g., 1200"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div className="md:col-span-4 flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddFabric(false)}
                    className="px-4 py-2 rounded-lg text-xs text-slate-500 hover:text-slate-900 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={fabricFormLoading}
                    className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-sm"
                  >
                    {fabricFormLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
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

          {/* Fabric Stats Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Fabric Types</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-bold text-slate-900">{totals.fabric+fabricDelta(()=>1)}</span>
                <span className="text-slate-500 text-xs">entries</span>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Meters</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-bold text-slate-900">{Math.round(totalFabricMeters).toLocaleString()}</span>
                <span className="text-slate-500 text-xs">meters</span>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <span className={`${lowFabricCount > 0 ? "text-amber-600" : "text-slate-500"} text-xs font-semibold uppercase tracking-wider`}>
                Low Stock Alerts (&lt; 50m)
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className={`text-3xl font-bold ${lowFabricCount > 0 ? "text-amber-600" : "text-slate-900"}`}>
                  {lowFabricCount}
                </span>
                <span className="text-slate-500 text-xs">items</span>
              </div>
            </div>
          </div>

          {/* Fabric Table */}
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
                {filteredFabricItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                      {fabricSearch ? <>No matching fabric. <button className="font-bold underline" onClick={()=>setFabricSearch("")}>Clear search</button></> : <>No fabric recorded yet. <button className="font-bold underline" onClick={()=>setShowAddFabric(true)}>Add fabric</button></>}
                    </td>
                  </tr>
                ) : (
                  filteredFabricItems.map((item) => {
                    const isLow = item.quantityMeters < 50;
                    const isCritical = item.quantityMeters === 0;
                    const rowLoading = fabricLoading === item.id;

                    return (
                      <tr key={item.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-6 py-5 font-semibold text-slate-900">{item.fabricType}</td>
                        <td className="px-6 py-5 text-slate-600">{item.gsm || "—"}</td>
                        <td className="px-6 py-5">
                          <span className="text-slate-900">{item.color || "Unspecified"}</span>
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex items-center justify-center gap-3">
                            <button
                              onClick={() => handleFabricQuantityChange(item.id, item.quantityMeters, -50)}
                              disabled={rowLoading}
                              className="w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100 active:scale-90 transition-all disabled:opacity-50 text-slate-600 shadow-xs"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-bold font-mono text-slate-900 w-16 text-center">
                              {Math.round(item.quantityMeters).toLocaleString()}
                            </span>
                            <button
                              onClick={() => handleFabricQuantityChange(item.id, item.quantityMeters, 50)}
                              disabled={rowLoading}
                              className="w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100 active:scale-90 transition-all disabled:opacity-50 text-slate-600 shadow-xs"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                              isCritical
                                ? "bg-red-50 text-red-600 border-red-200"
                                : isLow
                                ? "bg-amber-50 text-amber-600 border-amber-200"
                                : "bg-emerald-50 text-emerald-600 border-emerald-200"
                            }`}
                          >
                            {isCritical ? "Out of Stock" : isLow ? "Low Stock" : "In Stock"}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-right">
                          <button
                            onClick={() => handleFabricDelete(item.id)}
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
      )}

      {/* ========================================== */}
      {/* TAB 2: YARN STOCK                         */}
      {/* ========================================== */}
      {currentTab === "yarn" && (
        <div className="space-y-8 animate-in fade-in duration-300">
          {/* Top Search & Action Bar */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="relative max-w-md w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
              <input
                type="text"
                value={yarnSearchInput}
                onChange={(e) => setYarnSearch(e.target.value)}
                placeholder="Search count, composition, color, supplier, lot #..."
                className="w-full bg-white border border-slate-200 rounded-full pl-10 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 shadow-sm"
              />
            </div>

            <button
              onClick={() => {
                resetYarnForm();
                setShowAddYarn(true);
              }}
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add Yarn</span>
            </button>
          </div>

          {/* SUMMARY STATS (3 Small Cards) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Yarn Types</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-bold text-slate-900">{totalYarnTypes}</span>
                <span className="text-slate-500 text-xs">distinct entries</span>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <span className={`${lowYarnAlertsCount > 0 ? "text-amber-600" : "text-slate-500"} text-xs font-semibold uppercase tracking-wider`}>
                Low Stock Alerts
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className={`text-3xl font-bold ${lowYarnAlertsCount > 0 ? "text-amber-600" : "text-slate-900"}`}>
                  {lowYarnAlertsCount}
                </span>
                <span className="text-slate-500 text-xs">items &le; reorder level</span>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Stock Value (PKR)</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-bold font-mono text-slate-900">
                  Rs. {totalYarnStockValuePKR.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </div>
            </div>
          </div>

          {/* Yarn Stock Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse text-sm min-w-[900px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Yarn Count</th>
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Composition</th>
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Color</th>
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Lot #</th>
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Supplier</th>
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Price/Bag</th>
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs text-center">Stock (kg)</th>
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs">Status</th>
                  <th className="px-5 py-4 font-semibold text-slate-500 uppercase tracking-wider text-xs text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredYarnItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-slate-500">
                      {yarnSearch ? <>No matching yarn. <button className="font-bold underline" onClick={()=>setYarnSearch("")}>Clear search</button></> : <>No yarn recorded yet. Select <strong>Add Yarn</strong> to record your first lot.</>}
                    </td>
                  </tr>
                ) : (
                  filteredYarnItems.map((item) => {
                    const isOutOfStock = item.quantityKg === 0;
                    const isLowStock = item.quantityKg <= item.reorderLevelKg && item.quantityKg > 0;
                    const rowLoading = yarnLoading === item.id;
                    const isAdjusting = adjustYarnId === item.id;

                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors hover:bg-slate-50/80 ${
                          isLowStock || isOutOfStock ? "bg-amber-50/30" : ""
                        }`}
                      >
                        <td className="px-5 py-4 font-bold text-slate-900 font-mono">
                          {item.yarnCount}
                        </td>
                        <td className="px-5 py-4 text-slate-700 text-xs max-w-[200px] truncate" title={item.composition}>
                          {item.composition}
                        </td>
                        <td className="px-5 py-4 text-slate-700 text-xs">
                          {item.color || "—"}
                        </td>
                        <td className="px-5 py-4 text-slate-500 font-mono text-xs">
                          {item.lotNumber || "—"}
                        </td>
                        <td className="px-5 py-4 text-slate-700 text-xs">
                          {item.supplier || "—"}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-slate-800 font-semibold">
                          {item.pricePerBag ? (
                            <div>
                              <div>Rs. {item.pricePerBag.toLocaleString()}</div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                Rs. {(item.pricePerBag / 45.36).toFixed(1)}/kg
                              </div>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <span className="font-bold font-mono text-slate-900 text-sm">
                              {item.quantityKg.toLocaleString()}
                            </span>
                            <span className="text-slate-400 text-[10px]">kg</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Alert &le; {item.reorderLevelKg} kg
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                              isOutOfStock
                                ? "bg-red-50 text-red-600 border-red-200"
                                : isLowStock
                                ? "bg-amber-50 text-amber-600 border-amber-200"
                                : "bg-emerald-50 text-emerald-600 border-emerald-200"
                            }`}
                          >
                            {isOutOfStock ? "Out of Stock" : isLowStock ? "Low Stock" : "In Stock"}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* Inline Stock Adjustment Toggle */}
                            {isAdjusting ? (
                              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-300">
                                <input
                                  type="number"
                                  step="0.1"
                                  placeholder="kg"
                                  value={adjustAmount}
                                  onChange={(e) => setAdjustAmount(e.target.value)}
                                  className="w-16 px-1.5 py-1 text-xs bg-white border border-slate-300 rounded font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleYarnQuickAdjust(item, "add")}
                                  disabled={rowLoading}
                                  className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold hover:bg-emerald-700 disabled:opacity-50"
                                  title="Add to Stock"
                                >
                                  +Add
                                </button>
                                <button
                                  onClick={() => handleYarnQuickAdjust(item, "use")}
                                  disabled={rowLoading}
                                  className="px-2 py-1 bg-amber-600 text-white rounded text-[10px] font-bold hover:bg-amber-700 disabled:opacity-50"
                                  title="Use Stock"
                                >
                                  -Use
                                </button>
                                <button
                                  onClick={() => {
                                    setAdjustYarnId(null);
                                    setAdjustAmount("");
                                  }}
                                  className="text-slate-400 hover:text-slate-600 p-0.5"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  setAdjustYarnId(item.id);
                                  setAdjustAmount("");
                                }}
                                disabled={rowLoading}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition-colors flex items-center gap-1"
                              >
                                <span>Adjust</span>
                              </button>
                            )}

                            {/* Edit Button */}
                            <button
                              onClick={() => openEditYarnModal(item)}
                              disabled={rowLoading}
                              className="text-slate-400 hover:text-emerald-600 transition-colors p-1"
                              title="Edit Item"
                            >
                              <Edit className="h-4 w-4" />
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={() => handleYarnDelete(item.id)}
                              disabled={rowLoading}
                              className="text-slate-400 hover:text-red-500 transition-colors p-1"
                              title="Delete Item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* ADD / EDIT YARN MODAL                      */}
      {/* ========================================== */}
      {showAddYarn && (
        <WorkspaceDialog title="Yarn stock" onClose={() => setShowAddYarn(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 animate-in fade-in zoom-in-95 duration-200 my-8">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100 mb-5">
              <div className="flex items-center gap-2">
                <Boxes className="h-5 w-5 text-emerald-600" />
                <h3 className="text-lg font-bold text-slate-900">
                  {editingYarn ? "Edit Yarn Stock" : "Add Yarn Stock"}
                </h3>
              </div>
              <button
                onClick={() => {
                  setShowAddYarn(false);
                  resetYarnForm();
                }}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {yarnError && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-600 font-medium">
                {yarnError}
              </div>
            )}

            <form onSubmit={handleYarnSubmit} className="space-y-4 text-left">
              {/* Yarn Count */}
              <div>
                <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                  Yarn Count *
                </label>
                <input
                  type="text"
                  required
                  value={yarnCount}
                  onChange={(e) => setYarnCount(e.target.value)}
                  placeholder="e.g. 20/S"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">S = Single, /2 = Two Ply (e.g. 20/S, 30/1, 2/30, 40/2)</p>
              </div>

              {/* Composition */}
              <div>
                <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                  Composition *
                </label>
                <div className="relative w-full" ref={compositionDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsCompositionOpen(!isCompositionOpen)}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all shadow-2xs cursor-pointer ${
                      isCompositionOpen
                        ? "border-emerald-500 ring-2 ring-emerald-500/20 shadow-md"
                        : "border-slate-300 hover:border-slate-400 text-slate-900"
                    }`}
                  >
                    <span className="truncate text-slate-900 font-medium">
                      {compositionSelect}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isCompositionOpen ? "rotate-180 text-emerald-600" : ""
                      }`}
                    />
                  </button>

                  {isCompositionOpen && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-1 space-y-0.5 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                      <div className="max-h-56 overflow-y-auto space-y-0.5 custom-scrollbar">
                        {COMPOSITION_OPTIONS.map((opt) => {
                          const isSelected = compositionSelect === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setCompositionSelect(opt);
                                setIsCompositionOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all cursor-pointer text-left ${
                                isSelected
                                  ? "bg-emerald-50 text-emerald-950 font-bold border border-emerald-200/80 shadow-2xs"
                                  : "hover:bg-slate-50 text-slate-700 hover:text-slate-950 font-medium"
                              }`}
                            >
                              <span className="truncate">{opt}</span>
                              {isSelected && <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 ml-2" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {compositionSelect === "Custom" && (
                  <div className="mt-2.5">
                    <input
                      type="text"
                      required
                      value={customComposition}
                      onChange={(e) => setCustomComposition(e.target.value)}
                      placeholder="Enter custom composition details..."
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Color */}
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                    Color
                  </label>
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="e.g. Ecru, White, Raw White, Black"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                {/* Lot Number */}
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                    Lot Number
                  </label>
                  <input
                    type="text"
                    value={lotNumber}
                    onChange={(e) => setLotNumber(e.target.value)}
                    placeholder="e.g. LOT-2026-001"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Supplier */}
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                    Supplier
                  </label>
                  <input
                    type="text"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder="e.g. Gul Ahmed, Nishat, Lucky Textile"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                {/* Price per Bag */}
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                    Price per Bag (PKR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={pricePerBag}
                    onChange={(e) => setPricePerBag(e.target.value)}
                    placeholder="e.g. 15000"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">1 Bag = 45.36 kg</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Current Stock */}
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                    Current Stock (kg) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={quantityKg}
                    onChange={(e) => setQuantityKg(e.target.value)}
                    placeholder="e.g. 450"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                {/* Reorder Level */}
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                    Reorder Alert Level (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={reorderLevelKg}
                    onChange={(e) => setReorderLevelKg(e.target.value)}
                    placeholder="50"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Get alerted when stock drops below this level</p>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-xs uppercase font-bold text-slate-600 mb-1 block">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional remarks or quality notes..."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddYarn(false);
                    resetYarnForm();
                  }}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={yarnFormLoading}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-2 shadow-sm"
                >
                  {yarnFormLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingYarn ? "Save Changes" : "Add Yarn"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </WorkspaceDialog>
      )}
    </div>
  );
}
