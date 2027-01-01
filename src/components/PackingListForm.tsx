"use client";

import { confirmAction } from "@/lib/confirm-action";
import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, Save, CheckCircle2, AlertTriangle, RotateCcw, Package, Layers, Loader2, ShieldAlert } from "lucide-react";
import toast from "react-hot-toast";
import {
  savePackingList,
  finalisePackingListAction,
  unfinalisePackingListAction,
  CartonLineInput,
} from "@/app/actions/export-packing";

interface OrderOption {
  id: string;
  poNumber: string | null;
  buyerName: string;
  portOfLoading: string | null;
  lineItems: Array<{
    id: string;
    itemCode: string;
    styleName: string;
    color: string | null;
    totalQty: number;
    sizeBreakdown?: unknown;
  }>;
}

interface PackingListFormProps {
  initialPackingList?: import("@/lib/document-types").PackingReport;
  orders: OrderOption[];
  preSelectedOrderId?: string;
  userRole?: string;
  organizationName?: string;
}

const defaultCartonRow = (): CartonLineInput => ({
  cartonRange: "1-10",
  styleCode: "",
  description: "",
  color: "",
  size: "M",
  sizeRatio: "",
  pcsPerCarton: 24,
  cartonCount: 10,
  lengthCm: 60,
  widthCm: 40,
  heightCm: 50,
  netWeightPerCartonKg: 8.5,
  grossWeightPerCartonKg: 9.2,
});

export function PackingListForm({
  initialPackingList,
  orders,
  preSelectedOrderId,
  userRole = "OWNER",
  organizationName = "Threadline Apparel Ltd.",
}: PackingListFormProps) {
  const router = useRouter();
  const isFinalised = initialPackingList?.status === "FINALISED";
  const isOwner = userRole === "OWNER";
  const isProductionManager = userRole === "PRODUCTION_DEPARTMENT";

  // Standalone mode state (no PO connected)
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    if (initialPackingList) {
      return !initialPackingList.orderId;
    }
    return !preSelectedOrderId && orders.length === 0;
  });

  const [manualPoNumber, setManualPoNumber] = useState<string>(
    initialPackingList?.manualPoNumber || ""
  );
  const [manualBuyerName, setManualBuyerName] = useState<string>(
    initialPackingList?.manualBuyerName || ""
  );

  // Initial order ID
  const defaultOrderId =
    initialPackingList?.orderId ||
    preSelectedOrderId ||
    (orders.length > 0 ? orders[0].id : "");

  const [selectedOrderId, setSelectedOrderId] = useState<string>(defaultOrderId);
  const [packingDate, setPackingDate] = useState<string>(
    initialPackingList?.packingDate
      ? new Date(initialPackingList.packingDate).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0]
  );
  const [packingType, setPackingType] = useState<"SOLID_SIZE_SOLID_COLOR" | "RATIO_ASSORTED">(
    initialPackingList?.packingType || "SOLID_SIZE_SOLID_COLOR"
  );

  const selectedOrder = useMemo(() => {
    if (isStandalone) return null;
    return orders.find((o) => o.id === selectedOrderId);
  }, [orders, selectedOrderId, isStandalone]);

  // Header text fields
  const [shipper, setShipper] = useState<string>(
    initialPackingList?.shipper || organizationName
  );
  const [consignee, setConsignee] = useState<string>(
    initialPackingList?.consignee ||
      initialPackingList?.manualBuyerName ||
      selectedOrder?.buyerName ||
      ""
  );
  const [destination, setDestination] = useState<string>(
    initialPackingList?.destination || ""
  );
  const [portOfLoading, setPortOfLoading] = useState<string>(
    initialPackingList?.portOfLoading || selectedOrder?.portOfLoading || ""
  );
  const [portOfDischarge, setPortOfDischarge] = useState<string>(
    initialPackingList?.portOfDischarge || ""
  );
  const [vesselFlightNo, setVesselFlightNo] = useState<string>(
    initialPackingList?.vesselFlightNo || ""
  );
  const [containerNumber, setContainerNumber] = useState<string>(
    initialPackingList?.containerNumber || ""
  );
  const [sealNumber, setSealNumber] = useState<string>(
    initialPackingList?.sealNumber || ""
  );
  const [billOfLadingNo, setBillOfLadingNo] = useState<string>(
    initialPackingList?.billOfLadingNo || ""
  );
  const [marksAndNumbers, setMarksAndNumbers] = useState<string>(
    initialPackingList?.marksAndNumbers || ""
  );

  const selectOrder = (id: string) => {
    const next = orders.find(o => o.id === id);
    setSelectedOrderId(id);
    if (initialPackingList || !next) return;
    if (!consignee || consignee === "N/A" || consignee === selectedOrder?.buyerName) setConsignee(next.buyerName);
    if (!portOfLoading || portOfLoading === selectedOrder?.portOfLoading) setPortOfLoading(next.portOfLoading || "");
  };

  // Carton lines
  const [cartonLines, setCartonLines] = useState<CartonLineInput[]>(() => {
    if (initialPackingList?.cartons && initialPackingList.cartons.length > 0) {
      return initialPackingList.cartons.map((c) => ({
        id: c.id,
        cartonRange: c.cartonRange || `${c.cartonNumberStart}-${c.cartonNumberEnd}`,
        styleCode: c.styleCode || "",
        description: c.description || "",
        color: c.color || "",
        size: c.size || "",
        sizeRatio: c.sizeRatio || "",
        pcsPerCarton: c.pcsPerCarton,
        cartonCount: c.totalCartonCount,
        lengthCm: c.lengthCm,
        widthCm: c.widthCm,
        heightCm: c.heightCm,
        netWeightPerCartonKg: c.netWeightPerCartonKg,
        grossWeightPerCartonKg: c.grossWeightPerCartonKg,
      }));
    }
    return [defaultCartonRow()];
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinalising, setIsFinalising] = useState(false);
  const [isUnfinalising, setIsUnfinalising] = useState(false);

  // Order Total Pcs
  const orderTotalPcs = useMemo(() => {
    if (isStandalone || !selectedOrder) return 0;
    return selectedOrder.lineItems.reduce((sum, item) => sum + item.totalQty, 0);
  }, [selectedOrder, isStandalone]);

  // Live calculations for carton rows
  const computedRows = useMemo(() => {
    return cartonLines.map((row) => {
      const pcs = Number(row.pcsPerCarton) || 0;
      const count = Number(row.cartonCount) || 0;
      const l = Number(row.lengthCm) || 0;
      const w = Number(row.widthCm) || 0;
      const h = Number(row.heightCm) || 0;
      const net = Number(row.netWeightPerCartonKg) || 0;
      const gross = Number(row.grossWeightPerCartonKg) || 0;

      const cbmPerCarton = (l * w * h) / 1000000;
      const totalPcs = pcs * count;
      const totalNetWt = net * count;
      const totalGrossWt = gross * count;
      const totalCbm = cbmPerCarton * count;

      return {
        cbmPerCarton,
        totalPcs,
        totalNetWt,
        totalGrossWt,
        totalCbm,
      };
    });
  }, [cartonLines]);

  // Overall totals
  const totals = useMemo(() => {
    let cartons = 0;
    let pcs = 0;
    let net = 0;
    let gross = 0;
    let cbm = 0;

    cartonLines.forEach((row, idx) => {
      cartons += Number(row.cartonCount) || 0;
      const comp = computedRows[idx];
      if (comp) {
        pcs += comp.totalPcs;
        net += comp.totalNetWt;
        gross += comp.totalGrossWt;
        cbm += comp.totalCbm;
      }
    });

    return {
      totalCartons: cartons,
      totalPcs: pcs,
      totalNetWt: Math.round(net * 100) / 100,
      totalGrossWt: Math.round(gross * 100) / 100,
      totalCbm: Math.round(cbm * 1000) / 1000,
    };
  }, [cartonLines, computedRows]);

  // Validation
  const isMatch = isStandalone ? totals.totalPcs > 0 : totals.totalPcs === orderTotalPcs;
  const difference = Math.abs(totals.totalPcs - orderTotalPcs);

  // Row operations
  const updateRow = (index: number, field: keyof CartonLineInput, value: CartonLineInput[keyof CartonLineInput]) => {
    if (isFinalised) return;
    setCartonLines((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addRow = () => {
    if (isFinalised) return;
    const lastRow = cartonLines[cartonLines.length - 1];
    let nextRange = "1-10";
    if (lastRow?.cartonRange) {
      const match = lastRow.cartonRange.match(/(\d+)\s*[-–—]\s*(\d+)/);
      if (match) {
        const lastEnd = parseInt(match[2], 10);
        nextRange = `${lastEnd + 1}-${lastEnd + 10}`;
      }
    }
    const newRow: CartonLineInput = {
      ...defaultCartonRow(),
      cartonRange: nextRange,
      styleCode: (!isStandalone && selectedOrder?.lineItems[0]?.itemCode) || lastRow?.styleCode || "",
      description: lastRow?.description || "",
      color: lastRow?.color || "",
    };
    setCartonLines((prev) => [...prev, newRow]);
  };

  const removeRow = (index: number) => {
    if (isFinalised) return;
    if (cartonLines.length === 1) {
      toast.error("Packing list must contain at least one carton line.");
      return;
    }
    setCartonLines((prev) => prev.filter((_, i) => i !== index));
  };

  // Save Draft
  const handleSaveDraft = async () => {
    if (!isStandalone && !selectedOrderId) {
      toast.error("Please select an order, or switch to Direct Standalone mode.");
      return;
    }
    if (isStandalone && !manualBuyerName.trim()) {
      toast.error("Please provide a Buyer / Customer Name for standalone packing list.");
      return;
    }
    if (cartonLines.length === 0) {
      toast.error("Please add at least one carton line.");
      return;
    }

    setIsSubmitting(true);
    const toastId = toast.loading("Saving packing list draft...");

    try {
      const res = await savePackingList({
        id: initialPackingList?.id,
        orderId: isStandalone ? null : selectedOrderId,
        manualPoNumber: isStandalone ? manualPoNumber.trim() : null,
        manualBuyerName: isStandalone ? manualBuyerName.trim() : null,
        packingDate,
        packingType,
        shipper,
        consignee: consignee || (isStandalone ? manualBuyerName : selectedOrder?.buyerName) || "N/A",
        destination,
        portOfLoading,
        portOfDischarge,
        vesselFlightNo,
        containerNumber,
        sealNumber,
        billOfLadingNo,
        marksAndNumbers,
        cartonLines,
      });

      if (res.error) {
        toast.error(res.error, { id: toastId });
      } else {
        toast.success(`Packing list ${res.packingListNumber} saved!`, { id: toastId });
        router.push(`/dashboard/merchandising/packing/${res.packingListId}`);
      }
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to save packing list", { id: toastId });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Finalise
  const handleFinalise = async () => {
    if (!isMatch) {
      if (isStandalone) {
        toast.error("Cannot finalise: Standalone packing list must have at least 1 packed piece.");
      } else {
        toast.error("Cannot finalise: Packed pcs must exactly match order quantity.");
      }
      return;
    }

    if (isStandalone && !manualBuyerName.trim()) {
      toast.error("Please provide a Buyer / Customer Name before finalising.");
      return;
    }

    setIsFinalising(true);
    const toastId = toast.loading("Finalising packing list...");

    try {
      // First save current changes if editing
      let targetId = initialPackingList?.id;
      const saveRes = await savePackingList({
        id: targetId,
        orderId: isStandalone ? null : selectedOrderId,
        manualPoNumber: isStandalone ? manualPoNumber.trim() : null,
        manualBuyerName: isStandalone ? manualBuyerName.trim() : null,
        packingDate,
        packingType,
        shipper,
        consignee: consignee || (isStandalone ? manualBuyerName : selectedOrder?.buyerName) || "N/A",
        destination,
        portOfLoading,
        portOfDischarge,
        vesselFlightNo,
        containerNumber,
        sealNumber,
        billOfLadingNo,
        marksAndNumbers,
        cartonLines,
      });

      if (saveRes.error) {
        toast.error(saveRes.error, { id: toastId });
        setIsFinalising(false);
        return;
      }

      targetId = saveRes.packingListId;

      const finalRes = await finalisePackingListAction(targetId!);
      if (finalRes.error) {
        toast.error(finalRes.error, { id: toastId });
      } else {
        toast.success("Packing list successfully finalised! Marked as permanent manifest.", {
          id: toastId,
        });
        router.push(`/dashboard/merchandising/packing/${targetId}`);
        router.refresh();
      }
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to finalise packing list", { id: toastId });
    } finally {
      setIsFinalising(false);
    }
  };

  // Un-finalise (Owner only)
  const handleUnfinalise = async () => {
    if (!isOwner) {
      toast.error("Only Organization Owner can un-finalise.");
      return;
    }

    const confirmed = await confirmAction("Are you sure you want to un-finalise this packing list? This will revert its status to Draft and unlock all carton lines for editing.", "Return to draft", true);
    if (!confirmed) return;

    if (!initialPackingList) return;
    setIsUnfinalising(true);
    const toastId = toast.loading("Un-finalising packing list...");

    try {
      const res = await unfinalisePackingListAction(initialPackingList.id);
      if (res.error) {
        toast.error(res.error, { id: toastId });
      } else {
        toast.success("Packing list reverted to Draft. Fields are now editable.", { id: toastId });
        router.refresh();
      }
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to un-finalise", { id: toastId });
    } finally {
      setIsUnfinalising(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Top Navigation & Status Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4">
          <Link
            href="/dashboard/merchandising?tab=packing"
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {initialPackingList
                  ? `Packing List: ${initialPackingList.packingListNumber}`
                  : "New Export Packing List"}
              </h1>
              {isFinalised ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Finalised ✓
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  Draft
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Post-production export matrix with automated CBM calculations and carton-wise size breakdown.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {isFinalised ? (
            isOwner ? (
              <button
                type="button"
                onClick={handleUnfinalise}
                disabled={isUnfinalising}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold transition-all shadow-sm cursor-pointer"
              >
                {isUnfinalising ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
                <span>Un-finalise (Owner)</span>
              </button>
            ) : null
          ) : (
            <>
              {!isProductionManager && (
                <>
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    disabled={isSubmitting || isFinalising}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
                    ) : (
                      <Save className="h-4 w-4 text-slate-600" />
                    )}
                    <span>Save Draft</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleFinalise}
                    disabled={!isMatch || isFinalising || isSubmitting}
                    title={
                      !isMatch
                        ? isStandalone
                          ? "Add carton lines with packed pieces before finalising"
                          : "Order pcs and packed pcs must match before finalising"
                        : "Lock and finalise packing list"
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95 text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isFinalising ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    <span>Finalise</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Production Manager Notice if applicable */}
      {isProductionManager && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0" />
          <div>
            <strong className="font-bold">Read-Only Mode:</strong> Production Managers cannot create, edit, or finalise packing lists. Only Organization Owners and Merchandising / Marketing roles are authorized to create and finalise export packing lists.
          </div>
        </div>
      )}

      {/* SECTION 1: HEADER FIELDS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              1. Packing List Header & Shipment Details
            </h2>
          </div>

          {/* Mode Selector Pill */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              disabled={isFinalised || isProductionManager || Boolean(initialPackingList)}
              onClick={() => {
                setIsStandalone(false);
                if (!selectedOrderId && orders.length > 0) {
                  selectOrder(orders[0].id);
                }
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                !isStandalone
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Link to PO / Order
            </button>
            <button
              type="button"
              disabled={isFinalised || isProductionManager || Boolean(initialPackingList)}
              onClick={() => setIsStandalone(true)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                isStandalone
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Direct / Standalone (No PO)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {/* Order Selector OR Standalone Mode Inputs */}
          {!isStandalone ? (
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-bold text-slate-700">
                Connected Purchase Order <span className="text-red-500">*</span>
              </label>
              <select
                disabled={isFinalised || isProductionManager || Boolean(initialPackingList)}
                value={selectedOrderId}
                onChange={(e) => {
                  if (e.target.value === "__STANDALONE__") {
                    setIsStandalone(true);
                  } else {
                    selectOrder(e.target.value);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50 disabled:text-slate-500"
              >
                {orders.map((o) => {
                  const totalUnits = o.lineItems.reduce((s, li) => s + li.totalQty, 0);
                  return (
                    <option key={o.id} value={o.id}>
                      PO#{o.poNumber || "N/A"} — {o.buyerName} ({totalUnits.toLocaleString()} pcs,{" "}
                      {o.lineItems.length} styles)
                    </option>
                  );
                })}
                <option value="__STANDALONE__">
                  -- Switch to Standalone (No PO Connected) --
                </option>
              </select>
            </div>
          ) : (
            <>
              {/* Standalone PO / Ref input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  PO / Ref # (Optional)
                </label>
                <input
                  type="text"
                  disabled={isFinalised || isProductionManager}
                  value={manualPoNumber}
                  onChange={(e) => setManualPoNumber(e.target.value)}
                  placeholder="e.g. PO-3262 or EXP-100"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
                />
              </div>

              {/* Standalone Buyer Name input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Buyer / Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={isFinalised || isProductionManager}
                  value={manualBuyerName}
                  onChange={(e) => {
                    setManualBuyerName(e.target.value);
                    if (!consignee || consignee === manualBuyerName) {
                      setConsignee(e.target.value);
                    }
                  }}
                  placeholder="e.g. ECOSTITCH LTD"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
                />
              </div>
            </>
          )}

          {/* Packing Date */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Packing Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              disabled={isFinalised || isProductionManager}
              value={packingDate}
              onChange={(e) => setPackingDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Packing Type */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Packing Type <span className="text-red-500">*</span>
            </label>
            <select
              disabled={isFinalised || isProductionManager}
              value={packingType}
              onChange={(e) => setPackingType(e.target.value as typeof packingType)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            >
              <option value="SOLID_SIZE_SOLID_COLOR">Solid (one size per carton)</option>
              <option value="RATIO_ASSORTED">Ratio Assorted (mixed sizes per carton)</option>
            </select>
          </div>

          {/* Shipper (From) */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Shipper (From) <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={shipper}
              onChange={(e) => setShipper(e.target.value)}
              placeholder="e.g. Threadline Apparel Ltd."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Consignee (To) */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Consignee (To) <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={consignee}
              onChange={(e) => setConsignee(e.target.value)}
              placeholder="e.g. ECOSTITCH LTD"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Destination */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Destination</label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Los Angeles, USA"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Port of Loading */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Port of Loading</label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={portOfLoading}
              onChange={(e) => setPortOfLoading(e.target.value)}
              placeholder="e.g. Karachi Port"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Port of Discharge */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Port of Discharge</label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={portOfDischarge}
              onChange={(e) => setPortOfDischarge(e.target.value)}
              placeholder="e.g. Port of Los Angeles"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Vessel / Flight No */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Vessel / Flight No</label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={vesselFlightNo}
              onChange={(e) => setVesselFlightNo(e.target.value)}
              placeholder="e.g. MSC ANNA / VOY 026W"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Container No */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Container No</label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={containerNumber}
              onChange={(e) => setContainerNumber(e.target.value)}
              placeholder="e.g. MSCU1234567"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Seal No */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Seal No</label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={sealNumber}
              onChange={(e) => setSealNumber(e.target.value)}
              placeholder="e.g. SL987654"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Bill of Lading No */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Bill of Lading No</label>
            <input
              type="text"
              disabled={isFinalised || isProductionManager}
              value={billOfLadingNo}
              onChange={(e) => setBillOfLadingNo(e.target.value)}
              placeholder="e.g. BL-8820-KHI"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>

          {/* Marks & Numbers */}
          <div className="space-y-1.5 md:col-span-3 lg:col-span-4">
            <label className="text-xs font-bold text-slate-700">
              Marks & Numbers (Printed on cartons)
            </label>
            <textarea
              rows={2}
              disabled={isFinalised || isProductionManager}
              value={marksAndNumbers}
              onChange={(e) => setMarksAndNumbers(e.target.value)}
              placeholder="e.g. ECOSTITCH / PO#3262 / MADE IN PAKISTAN / CTN 1-50"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-mono text-slate-900 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all disabled:bg-slate-50"
            />
          </div>
        </div>
      </div>

      {/* SECTION 2: CARTON LINES TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              2. Carton Packing Lines Matrix
            </h2>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-3">
            <span>
              Mode:{" "}
              <strong className="text-slate-800">
                {isStandalone ? "Direct / Standalone" : "PO Connected"}
              </strong>
            </span>
            <span>•</span>
            <span>
              Packing:{" "}
              <strong className="text-slate-800">
                {packingType === "RATIO_ASSORTED" ? "Ratio Assorted (Mixed Sizes)" : "Solid (One Size)"}
              </strong>
            </span>
          </div>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-3 min-w-[95px]">Carton Range *</th>
                <th className="py-3 px-3 min-w-[120px]">Style Code</th>
                <th className="py-3 px-3 min-w-[160px]">Description</th>
                <th className="py-3 px-3 min-w-[90px]">Color</th>
                <th className="py-3 px-3 min-w-[80px]">Size</th>
                {packingType === "RATIO_ASSORTED" && (
                  <th className="py-3 px-3 min-w-[140px] text-emerald-700 bg-emerald-50/50">
                    Size Ratio *
                  </th>
                )}
                <th className="py-3 px-3 text-right min-w-[75px]">Pcs/Ctn *</th>
                <th className="py-3 px-3 text-right min-w-[75px]">Ctns *</th>
                <th className="py-3 px-3 text-right min-w-[80px] bg-slate-100/50">Total Pcs</th>
                <th className="py-3 px-3 text-center min-w-[150px]">L × W × H (cm) *</th>
                <th className="py-3 px-3 text-right min-w-[75px] bg-slate-100/50">CBM/Ctn</th>
                <th className="py-3 px-3 text-right min-w-[85px] bg-slate-100/50">Tot CBM (m³)</th>
                <th className="py-3 px-3 text-right min-w-[75px]">Net Wt (kg)</th>
                <th className="py-3 px-3 text-right min-w-[75px]">Gross Wt (kg)</th>
                {!isFinalised && !isProductionManager && (
                  <th className="py-3 px-2 text-center w-10"></th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cartonLines.map((row, idx) => {
                const comp = computedRows[idx] || {
                  cbmPerCarton: 0,
                  totalPcs: 0,
                  totalNetWt: 0,
                  totalGrossWt: 0,
                  totalCbm: 0,
                };

                return (
                  <tr key={row.id || idx} className="hover:bg-slate-50/50 transition-colors">
                    {/* Carton Range */}
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        disabled={isFinalised || isProductionManager}
                        value={row.cartonRange}
                        onChange={(e) => updateRow(idx, "cartonRange", e.target.value)}
                        placeholder="1-30"
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 font-mono text-xs font-bold text-slate-800 disabled:bg-slate-50"
                      />
                    </td>

                    {/* Style Code */}
                    <td className="py-2.5 px-3">
                      {!isStandalone && selectedOrder?.lineItems && selectedOrder.lineItems.length > 0 ? (
                        <select
                          disabled={isFinalised || isProductionManager}
                          value={row.styleCode}
                          onChange={(e) => {
                            const found = selectedOrder.lineItems.find(
                              (li) => li.itemCode === e.target.value
                            );
                            updateRow(idx, "styleCode", e.target.value);
                            if (found?.color && !row.color) {
                              updateRow(idx, "color", found.color);
                            }
                            if (found?.styleName && !row.description) {
                              updateRow(idx, "description", found.styleName);
                            }
                          }}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white disabled:bg-slate-50"
                        >
                          <option value="">Select style...</option>
                          {selectedOrder.lineItems.map((li) => (
                            <option key={li.id} value={li.itemCode}>
                              {li.itemCode} ({li.styleName})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          disabled={isFinalised || isProductionManager}
                          value={row.styleCode || ""}
                          onChange={(e) => updateRow(idx, "styleCode", e.target.value)}
                          placeholder="Style code"
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 disabled:bg-slate-50"
                        />
                      )}
                    </td>

                    {/* Description */}
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        disabled={isFinalised || isProductionManager}
                        value={row.description || ""}
                        onChange={(e) => updateRow(idx, "description", e.target.value)}
                        placeholder="e.g. Men's Cotton T-Shirt"
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 disabled:bg-slate-50"
                      />
                    </td>

                    {/* Color */}
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        disabled={isFinalised || isProductionManager}
                        value={row.color || ""}
                        onChange={(e) => updateRow(idx, "color", e.target.value)}
                        placeholder="White / Navy"
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 disabled:bg-slate-50"
                      />
                    </td>

                    {/* Size */}
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        disabled={isFinalised || isProductionManager}
                        value={row.size || ""}
                        onChange={(e) => updateRow(idx, "size", e.target.value)}
                        placeholder={packingType === "RATIO_ASSORTED" ? "S-XL" : "M"}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 font-semibold disabled:bg-slate-50"
                      />
                    </td>

                    {/* Size Ratio (Only when Ratio Assorted) */}
                    {packingType === "RATIO_ASSORTED" && (
                      <td className="py-2.5 px-3 bg-emerald-50/20">
                        <input
                          type="text"
                          disabled={isFinalised || isProductionManager}
                          value={row.sizeRatio || ""}
                          onChange={(e) => updateRow(idx, "sizeRatio", e.target.value)}
                          placeholder="S×2, M×4, L×4, XL×2"
                          className="w-full px-2 py-1.5 rounded-lg border border-emerald-300 text-xs font-mono text-emerald-900 bg-white disabled:bg-slate-50"
                        />
                      </td>
                    )}

                    {/* Pcs per Carton */}
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min="1"
                        disabled={isFinalised || isProductionManager}
                        value={row.pcsPerCarton}
                        onChange={(e) =>
                          updateRow(idx, "pcsPerCarton", parseInt(e.target.value, 10) || 0)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-right font-bold text-slate-800 disabled:bg-slate-50"
                      />
                    </td>

                    {/* Carton Count */}
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min="1"
                        disabled={isFinalised || isProductionManager}
                        value={row.cartonCount}
                        onChange={(e) =>
                          updateRow(idx, "cartonCount", parseInt(e.target.value, 10) || 0)
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs text-right font-bold text-blue-600 disabled:bg-slate-50"
                      />
                    </td>

                    {/* Total Pcs (Computed) */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                      {comp.totalPcs.toLocaleString()}
                    </td>

                    {/* Dimensions (L × W × H) */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1 justify-center">
                        <input
                          type="number"
                          min="1"
                          disabled={isFinalised || isProductionManager}
                          value={row.lengthCm}
                          onChange={(e) =>
                            updateRow(idx, "lengthCm", parseFloat(e.target.value) || 0)
                          }
                          className="w-11 px-1 py-1 rounded border border-slate-300 text-center font-mono text-xs disabled:bg-slate-50"
                          title="Length (cm)"
                        />
                        <span className="text-slate-400">×</span>
                        <input
                          type="number"
                          min="1"
                          disabled={isFinalised || isProductionManager}
                          value={row.widthCm}
                          onChange={(e) =>
                            updateRow(idx, "widthCm", parseFloat(e.target.value) || 0)
                          }
                          className="w-11 px-1 py-1 rounded border border-slate-300 text-center font-mono text-xs disabled:bg-slate-50"
                          title="Width (cm)"
                        />
                        <span className="text-slate-400">×</span>
                        <input
                          type="number"
                          min="1"
                          disabled={isFinalised || isProductionManager}
                          value={row.heightCm}
                          onChange={(e) =>
                            updateRow(idx, "heightCm", parseFloat(e.target.value) || 0)
                          }
                          className="w-11 px-1 py-1 rounded border border-slate-300 text-center font-mono text-xs disabled:bg-slate-50"
                          title="Height (cm)"
                        />
                      </div>
                    </td>

                    {/* CBM per Carton (Computed) */}
                    <td className="py-2.5 px-3 text-right font-mono text-[11px] text-slate-600 bg-slate-50/50">
                      {comp.cbmPerCarton.toFixed(3)}
                    </td>

                    {/* Total CBM (Computed) */}
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 bg-slate-50/50">
                      {comp.totalCbm.toFixed(3)}
                    </td>

                    {/* Net Wt */}
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        step="0.1"
                        disabled={isFinalised || isProductionManager}
                        value={row.netWeightPerCartonKg}
                        onChange={(e) =>
                          updateRow(idx, "netWeightPerCartonKg", parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-1.5 py-1.5 rounded-lg border border-slate-300 text-xs text-right font-mono disabled:bg-slate-50"
                      />
                    </td>

                    {/* Gross Wt */}
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        step="0.1"
                        disabled={isFinalised || isProductionManager}
                        value={row.grossWeightPerCartonKg}
                        onChange={(e) =>
                          updateRow(idx, "grossWeightPerCartonKg", parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-1.5 py-1.5 rounded-lg border border-slate-300 text-xs text-right font-mono disabled:bg-slate-50"
                      />
                    </td>

                    {/* Delete button */}
                    {!isFinalised && !isProductionManager && (
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          className="p-1 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 transition-colors"
                          title="Delete line"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Add Row Button */}
        {!isFinalised && !isProductionManager && (
          <div className="p-4 bg-slate-50/50 border-t border-slate-100 flex justify-start">
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-slate-300 bg-white text-slate-700 hover:border-emerald-500 hover:text-emerald-700 text-xs font-bold transition-all shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4 text-emerald-600" />
              <span>+ Add Carton Line</span>
            </button>
          </div>
        )}

        {/* VALIDATION BANNER (Immediately above totals bar) */}
        <div className="border-t border-slate-200">
          {isStandalone ? (
            totals.totalPcs > 0 ? (
              <div className="px-6 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center gap-3 text-emerald-900 text-xs font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  ✓ Standalone Mode: {totals.totalPcs.toLocaleString()} pcs packed across{" "}
                  {totals.totalCartons.toLocaleString()} cartons. Ready to save or finalise.
                </span>
              </div>
            ) : (
              <div className="px-6 py-3.5 bg-amber-50 border-b border-amber-200 flex items-center gap-3 text-amber-900 text-xs font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  ⚠ Standalone Mode: Add carton lines with valid piece counts to save or finalise.
                </span>
              </div>
            )
          ) : isMatch ? (
            <div className="px-6 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center gap-3 text-emerald-900 text-xs font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                ✓ {totals.totalPcs.toLocaleString()} pcs packed matches order quantity. Ready to finalise.
              </span>
            </div>
          ) : (
            <div className="px-6 py-3.5 bg-red-50 border-b border-red-200 flex items-center gap-3 text-red-900 text-xs font-semibold">
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
              <span>
                ⚠ Packed: {totals.totalPcs.toLocaleString()} pcs. Order quantity:{" "}
                {orderTotalPcs.toLocaleString()} pcs. Difference: {difference.toLocaleString()} pcs.
                Resolve before finalising.
              </span>
            </div>
          )}
        </div>

        {/* TOTALS BAR (Live, pinned at bottom of table) */}
        <div className="p-6 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-6">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block mb-1">
              Total Cartons
            </span>
            <span className="text-xl font-bold font-mono text-white">
              {totals.totalCartons.toLocaleString()} <span className="text-xs text-slate-400">ctns</span>
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block mb-1">
              Total Pieces
            </span>
            <span className="text-xl font-bold font-mono text-emerald-400">
              {totals.totalPcs.toLocaleString()} <span className="text-xs text-slate-400">pcs</span>
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block mb-1">
              Net Weight
            </span>
            <span className="text-xl font-bold font-mono text-slate-100">
              {totals.totalNetWt.toLocaleString()} <span className="text-xs text-slate-400">kg</span>
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block mb-1">
              Gross Weight
            </span>
            <span className="text-xl font-bold font-mono text-slate-100">
              {totals.totalGrossWt.toLocaleString()} <span className="text-xs text-slate-400">kg</span>
            </span>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block mb-1">
              Total CBM (Volume)
            </span>
            <span className="text-2xl font-bold font-mono text-emerald-400">
              {totals.totalCbm.toFixed(3)} <span className="text-sm text-slate-400">m³</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
