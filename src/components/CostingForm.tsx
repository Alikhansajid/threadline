"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash, Download, Save, ArrowLeft, Loader2, ArrowRight } from "lucide-react";
import dynamic from "next/dynamic";
import { toast } from "react-hot-toast";
import { saveCostingSheet } from "@/app/actions/costing";
import { CostingPDF } from "./CostingPDF";

// Dynamically import react-pdf components to avoid hydration/SSR errors
const PDFDownloadLink = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFDownloadLink),
  { ssr: false }
);

interface CostingFormProps {
  organizationName: string;
}

export default function CostingForm({ organizationName }: CostingFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [savedSheetId, setSavedSheetId] = useState<string | null>(null);

  // Form states
  const [styleName, setStyleName] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState<number>(1000);
  const [targetPrice, setTargetPrice] = useState<number>(0);

  // repeatable fabric costs
  const [fabrics, setFabrics] = useState<Array<{ fabricType: string; weight: number; unit: string; rate: number }>>([
    { fabricType: "100% Cotton Single Jersey", weight: 0.18, unit: "kg", rate: 7.5 },
  ]);

  // repeatable trims costs
  const [trims, setTrims] = useState<Array<{ item: string; qty: number; unit: string; rate: number }>>([
    { item: "Main Label", qty: 1, unit: "pcs", rate: 0.05 },
    { item: "Care Label", qty: 1, unit: "pcs", rate: 0.02 },
    { item: "Thread", qty: 1, unit: "con", rate: 0.04 },
  ]);

  // processing costs per unit
  const [cutting, setCutting] = useState<number>(0.15);
  const [stitching, setStitching] = useState<number>(0.85);
  const [printing, setPrinting] = useState<number>(0.30);
  const [washing, setWashing] = useState<number>(0.10);
  const [finishing, setFinishing] = useState<number>(0.20);

  // overhead & charges
  const [packing, setPacking] = useState<number>(0.25);
  const [freight, setFreight] = useState<number>(0.12);
  const [bankChargesPercent, setBankChargesPercent] = useState<number>(1.5);
  const [agentCommissionPercent, setAgentCommissionPercent] = useState<number>(3.0);

  // pricing
  const [marginPercent, setMarginPercent] = useState<number>(25);

  // Line item functions
  const addFabric = () => {
    setFabrics([...fabrics, { fabricType: "", weight: 0, unit: "kg", rate: 0 }]);
  };

  const removeFabric = (index: number) => {
    const newFabrics = [...fabrics];
    newFabrics.splice(index, 1);
    setFabrics(newFabrics.length > 0 ? newFabrics : [{ fabricType: "", weight: 0, unit: "kg", rate: 0 }]);
  };

  const updateFabric = (index: number, key: string, value: string | number) => {
    const newFabrics = [...fabrics];
    newFabrics[index] = { ...newFabrics[index], [key]: value };
    setFabrics(newFabrics);
  };

  const addTrim = () => {
    setTrims([...trims, { item: "", qty: 1, unit: "pcs", rate: 0 }]);
  };

  const removeTrim = (index: number) => {
    const newTrims = [...trims];
    newTrims.splice(index, 1);
    setTrims(newTrims.length > 0 ? newTrims : [{ item: "", qty: 1, unit: "pcs", rate: 0 }]);
  };

  const updateTrim = (index: number, key: string, value: string | number) => {
    const newTrims = [...trims];
    newTrims[index] = { ...newTrims[index], [key]: value };
    setTrims(newTrims);
  };

  // Live Costing Calculations
  const totalFabricCost = fabrics.reduce((sum, f) => sum + (Number(f.weight) * Number(f.rate) || 0), 0);
  const totalTrimCost = trims.reduce((sum, t) => sum + (Number(t.qty) * Number(t.rate) || 0), 0);
  const totalMaterialCost = totalFabricCost + totalTrimCost;

  const totalProcessingCost =
    Number(cutting) + Number(stitching) + Number(printing) + Number(washing) + Number(finishing);

  const baseOverhead = Number(packing) + Number(freight);
  const subtotalCostPerUnit = totalMaterialCost + totalProcessingCost + baseOverhead;

  const bankChargesAmount = subtotalCostPerUnit * (Number(bankChargesPercent) / 100);
  const agentCommissionAmount = subtotalCostPerUnit * (Number(agentCommissionPercent) / 100);
  const totalOverhead = baseOverhead + bankChargesAmount + agentCommissionAmount;

  const totalCostPerUnit = totalMaterialCost + totalProcessingCost + totalOverhead;

  // Suggested price & profit (Markup model: suggested = cost * (1 + margin %))
  const suggestedPrice = totalCostPerUnit * (1 + Number(marginPercent) / 100);
  const profitPerUnit = suggestedPrice - totalCostPerUnit;
  const profitMarginPercent = suggestedPrice > 0 ? (profitPerUnit / suggestedPrice) * 100 : 0;
  const totalOrderProfit = profitPerUnit * (Number(quantity) || 0);

  // Save Costing Sheet
  const handleSave = async () => {
    if (!styleName.trim()) {
      toast.error("Please enter a Style Name.");
      return;
    }
    if (!quantity || quantity <= 0) {
      toast.error("Please enter a valid Order Quantity.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await saveCostingSheet({
        customerName: organizationName,
        styleCode: styleName,
        styleDescription: description || styleName,
        fabricType: fabrics.map(row=>row.fabricType).filter(Boolean).join(", "),
        quantity, totalCost: totalCostPerUnit, salePriceUSD: suggestedPrice,
        accessories: trims.map(row=>({item: row.item, price: row.qty * row.rate})),
      });
      if (!res.success) toast.error(res.error || "Costing sheet could not be saved.");
      if (res.success) {
        setSavedSheetId(res.costingSheetId || null);
        toast.success("Costing sheet saved successfully!");
      }
    } catch (e) {
      toast.error("Error saving costing sheet: " + (e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  // Convert to Invoice Quote (serializes costing parameters into query string)
  const handleConvertToQuote = () => {
    const qParams = new URLSearchParams({
      buyerName: "Costing Quote",
      poNumber: `COST-${styleName.replace(/\s+/g, "-")}`,
      styleName: `Style: ${styleName} (Total Quantity: ${quantity.toLocaleString()})`,
      qty: String(quantity),
      price: suggestedPrice.toFixed(2),
      notes: `Converted from Costing Sheet. \nMaterial: $${totalMaterialCost.toFixed(2)}/unit, Processing: $${totalProcessingCost.toFixed(2)}/unit, Overhead: $${totalOverhead.toFixed(2)}/unit. Margin applied: ${marginPercent}%.`,
    });

    router.push(`/dashboard/invoices/new?${qParams.toString()}`);
  };

  // PDF Export payload
  const pdfData = {
    styleName,
    description,
    quantity,
    targetPrice,
    components: {
      fabrics,
      trims,
      processing: { cutting, stitching, printing, washing, finishing },
      overhead: { packing, freight, bankChargesPercent, agentCommissionPercent },
    },
    totalCostPerUnit,
    suggestedPrice,
    marginPercent,
    profitPerUnit,
    createdAt: new Date(),
    factoryName: organizationName,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/dashboard/costing")}
            className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-500"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Costing Calculator</h2>
            <p className="text-sm text-slate-500">Calculate production costs, suggested pricing, and profit margins</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-700 font-semibold shadow-sm transition-all text-sm disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4 text-blue-600" />
            )}
            <span>Save Costing Sheet</span>
          </button>

          {(savedSheetId || styleName) && (
            <div className="inline-flex">
              <PDFDownloadLink
                document={<CostingPDF sheet={pdfData} />}
                fileName={`costing-${styleName.toLowerCase().replace(/\s+/g, "-")}.pdf`}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-sm transition-all text-sm"
              >
                {({ loading }: { loading: boolean }) => (
                  <>
                    <Download className="h-4 w-4" />
                    <span>{loading ? "Generating..." : "Export to PDF"}</span>
                  </>
                )}
              </PDFDownloadLink>
            </div>
          )}

          <button
            onClick={handleConvertToQuote}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm transition-all text-sm"
          >
            <ArrowRight className="h-4 w-4" />
            <span>Convert to Quote</span>
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left 2 Columns: Inputs */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-sm max-h-[calc(100vh-140px)] overflow-y-auto pr-3">
          {/* Style Details */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Style Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Style Name *</label>
                <input
                  type="text"
                  value={styleName}
                  onChange={(e) => setStyleName(e.target.value)}
                  placeholder="e.g. Mens Crewneck Sweatshirt"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Order Quantity *</label>
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Target Price (USD/unit, optional)</label>
                <input
                  type="number"
                  step="0.01"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Style specifications or notes..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Fabric Costs */}
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-1">
              <h3 className="text-sm font-bold text-slate-800">Fabric Components</h3>
              <button
                type="button"
                onClick={addFabric}
                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-bold"
              >
                <Plus className="h-3 w-3" /> Add Fabric
              </button>
            </div>
            
            <div className="space-y-3">
              {fabrics.map((f, i) => (
                <div key={i} className="flex gap-3 items-end bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="flex-1 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Fabric Type</label>
                    <input
                      type="text"
                      value={f.fabricType}
                      onChange={(e) => updateFabric(i, "fabricType", e.target.value)}
                      placeholder="e.g. 100% Cotton Fleece"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="w-20 space-y-1 shrink-0">
                    <label className="text-[10px] font-semibold text-slate-500">Weight/Gmt</label>
                    <input
                      type="number"
                      step="0.001"
                      value={f.weight}
                      onChange={(e) => updateFabric(i, "weight", parseFloat(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
                    />
                  </div>
                  <div className="w-16 space-y-1 shrink-0">
                    <label className="text-[10px] font-semibold text-slate-500">Unit</label>
                    <input
                      type="text"
                      value={f.unit}
                      onChange={(e) => updateFabric(i, "unit", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
                    />
                  </div>
                  <div className="w-20 space-y-1 shrink-0">
                    <label className="text-[10px] font-semibold text-slate-500">Price/Unit</label>
                    <input
                      type="number"
                      step="0.01"
                      value={f.rate}
                      onChange={(e) => updateFabric(i, "rate", parseFloat(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                    />
                  </div>
                  <div className="w-20 text-right pr-2 font-bold text-xs self-center text-slate-700">
                    ${(f.weight * f.rate).toFixed(2)}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFabric(i)}
                    className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Trims & Accessories */}
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-1">
              <h3 className="text-sm font-bold text-slate-800">Trims & Accessories</h3>
              <button
                type="button"
                onClick={addTrim}
                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-bold"
              >
                <Plus className="h-3 w-3" /> Add Trim
              </button>
            </div>

            <div className="space-y-3">
              {trims.map((t, i) => (
                <div key={i} className="flex gap-3 items-end bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="flex-1 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Item Description</label>
                    <input
                      type="text"
                      value={t.item}
                      onChange={(e) => updateTrim(i, "item", e.target.value)}
                      placeholder="e.g. Buttons, YKK Zipper"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="w-16 space-y-1 shrink-0">
                    <label className="text-[10px] font-semibold text-slate-500">Qty/Gmt</label>
                    <input
                      type="number"
                      value={t.qty}
                      onChange={(e) => updateTrim(i, "qty", parseFloat(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
                    />
                  </div>
                  <div className="w-16 space-y-1 shrink-0">
                    <label className="text-[10px] font-semibold text-slate-500">Unit</label>
                    <input
                      type="text"
                      value={t.unit}
                      onChange={(e) => updateTrim(i, "unit", e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
                    />
                  </div>
                  <div className="w-20 space-y-1 shrink-0">
                    <label className="text-[10px] font-semibold text-slate-500">Unit Price</label>
                    <input
                      type="number"
                      step="0.001"
                      value={t.rate}
                      onChange={(e) => updateTrim(i, "rate", parseFloat(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                    />
                  </div>
                  <div className="w-20 text-right pr-2 font-bold text-xs self-center text-slate-700">
                    ${(t.qty * t.rate).toFixed(2)}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeTrim(i)}
                    className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Unit Processing Costs */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Garment Processing Costs (Per Unit)</h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Cutting</label>
                <input
                  type="number"
                  step="0.01"
                  value={cutting}
                  onChange={(e) => setCutting(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Stitching</label>
                <input
                  type="number"
                  step="0.01"
                  value={stitching}
                  onChange={(e) => setStitching(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Print/Embroid</label>
                <input
                  type="number"
                  step="0.01"
                  value={printing}
                  onChange={(e) => setPrinting(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Washing</label>
                <input
                  type="number"
                  step="0.01"
                  value={washing}
                  onChange={(e) => setWashing(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Finishing</label>
                <input
                  type="number"
                  step="0.01"
                  value={finishing}
                  onChange={(e) => setFinishing(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Overheads & Other Charges */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Overhead & Factory Charges</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Packing Cost/Unit</label>
                <input
                  type="number"
                  step="0.01"
                  value={packing}
                  onChange={(e) => setPacking(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Transport/Unit</label>
                <input
                  type="number"
                  step="0.01"
                  value={freight}
                  onChange={(e) => setFreight(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Bank Charges %</label>
                <input
                  type="number"
                  step="0.1"
                  value={bankChargesPercent}
                  onChange={(e) => setBankChargesPercent(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Agent Commission %</label>
                <input
                  type="number"
                  step="0.1"
                  value={agentCommissionPercent}
                  onChange={(e) => setAgentCommissionPercent(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Calculated Outputs */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6 lg:sticky lg:top-6">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-2">Calculated Summary (Per Unit)</h3>

          <div className="space-y-3.5">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Fabric Cost:</span>
              <span className="font-semibold text-slate-800">${totalFabricCost.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Trims & Access:</span>
              <span className="font-semibold text-slate-800">${totalTrimCost.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Processing Cost:</span>
              <span className="font-semibold text-slate-800">${totalProcessingCost.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>Overhead Cost:</span>
              <span className="font-semibold text-slate-800">${totalOverhead.toFixed(2)}</span>
            </div>

            <div className="border-t border-slate-200 my-4" />

            <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl text-center space-y-1 select-none">
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Garment Factory Cost</span>
              <p className="text-3xl font-black text-blue-800">${totalCostPerUnit.toFixed(2)}</p>
            </div>

            <div className="border-t border-slate-200 my-4" />

            {/* Slider for margin */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold text-slate-700">
                <span>Markup Margin %</span>
                <span className="text-blue-600">{marginPercent}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="50"
                step="1"
                value={marginPercent}
                onChange={(e) => setMarginPercent(parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="bg-slate-100/70 p-3 rounded-xl">
                <span className="text-[9px] font-bold text-slate-400 uppercase">Suggested Price</span>
                <p className="text-lg font-bold text-slate-800">${suggestedPrice.toFixed(2)}</p>
              </div>
              <div className="bg-slate-100/70 p-3 rounded-xl">
                <span className="text-[9px] font-bold text-slate-400 uppercase">Profit Margin %</span>
                <p className="text-lg font-bold text-emerald-600">{profitMarginPercent.toFixed(1)}%</p>
              </div>
              <div className="bg-slate-100/70 p-3 rounded-xl col-span-2 text-center">
                <span className="text-[9px] font-bold text-slate-400 uppercase">Estimated Total Order Profit</span>
                <p className="text-xl font-bold text-emerald-600">${totalOrderProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>
            </div>

            <div className="text-[10px] text-slate-400 text-center pt-6">
              Powered by Threadline
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
