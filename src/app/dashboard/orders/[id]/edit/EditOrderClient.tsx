"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updateOrder } from "@/app/actions/order";
import type { UpdateOrderPayload, LineItemPayload, SizeRow } from "@/app/actions/order";
import { ArrowLeft, FileSpreadsheet, Loader2, Plus, X, Lock } from "lucide-react";
import Link from "next/link";
import { useSubscription } from "@/components/SubscriptionContext";
import { getPlanLimits } from "@/lib/plan-limits";


// ─── Types ────────────────────────────────────────────────────────────────────

type StyleCard = {
  itemCode: string;
  styleName: string;
  fabricType: string;
  fabricGsm: string;
  color: string;
  printDetails: string;
  unitPrice: string;
  sizes: SizeRow[];
};

const defaultStyle = (): StyleCard => ({
  itemCode: "",
  styleName: "",
  fabricType: "",
  fabricGsm: "",
  color: "",
  printDetails: "",
  unitPrice: "",
  sizes: [{ label: "S", quantity: 0 }],
});

// ─── Payment / Incoterm options ───────────────────────────────────────────────

const PAYMENT_TERMS_OPTIONS = [
  "50% Advance 50% CAD",
  "100% Advance",
  "30% Advance 70% CAD",
  "Letter of Credit",
  "Net 30",
  "Net 60",
  "Custom",
];

const INCOTERMS_OPTIONS = ["FOB", "CIF", "EXW", "CFR", "DDP", "FCA", "Custom"];

// ─── Small shared input class ─────────────────────────────────────────────────

const inputCls =
  "w-full px-3 py-2.5 bg-[#081027] border border-[#1A2340] rounded-lg text-[#D9E0FA] placeholder-[#3d4a6b] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] focus:border-[#CC3CFE] text-sm transition-colors";

const labelCls = "block text-xs font-semibold uppercase tracking-wider text-[#7F89AC] mb-1.5";

// ─── Excel Import (SheetJS lazy loaded) ──────────────────────────────────────

type ParsedImport = {
  buyerName?: string;
  buyerRepresentative?: string;
  poNumber?: string;
  deadline?: string;
  paymentTerms?: string;
  incoterms?: string;
  portOfLoading?: string;
  proformaInvoiceNo?: string;
  styles: StyleCard[];
};

async function parseExcelFile(file: File): Promise<ParsedImport> {
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows: string[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    raw: false,
  }) as string[][];

  const result: ParsedImport = { styles: [] };

  for (let r = 0; r < Math.min(rows.length, 30); r++) {
    const row = rows[r].map((c) => String(c || "").trim());
    const joined = row.join(" ").toUpperCase();

    if (!result.poNumber && joined.includes("PO#")) {
      const match = row.find((c) => c.toUpperCase().includes("PO#"));
      if (match) result.poNumber = match.replace(/.*?(PO#\S+).*/i, "$1");
    }
    if (!result.paymentTerms && joined.includes("PAYMENT")) {
      const val = row.filter((c) => c && !c.toUpperCase().includes("PAYMENT")).join(" ");
      if (val) result.paymentTerms = val;
    }
    if (!result.incoterms && joined.includes("DELIVERY TERM")) {
      const val = row.filter((c) => c && !c.toUpperCase().includes("DELIVERY")).join(" ");
      if (val) result.incoterms = val;
    }
    if (!result.portOfLoading && joined.includes("PORT OF")) {
      const val = row.filter((c) => c && !c.toUpperCase().includes("PORT")).join(" ");
      if (val) result.portOfLoading = val;
    }
    if (!result.buyerName && joined.includes("CONSIGNEE")) {
      const next = rows[r + 1];
      if (next) {
        result.buyerName = next[0]?.trim() || "";
        result.buyerRepresentative = next[1]?.trim() || "";
      }
    }
    if (!result.deadline && joined.includes("DELIVERY DATE")) {
      const val = row.filter((c) => c && !c.toUpperCase().includes("DELIVERY") && !c.toUpperCase().includes("DATE")).join(" ");
      if (val) result.deadline = val;
    }
    if (!result.proformaInvoiceNo && joined.includes("PROFORMA") || joined.includes("PI-")) {
      const match = row.find((c) => c.toUpperCase().startsWith("PI-"));
      if (match) result.proformaInvoiceNo = match;
    }
  }

  // Parse style rows: look for rows where col A is item-code-like and col D is size string
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row[0] || !row[3]) continue;
    const colA = String(row[0]).trim();
    const colD = String(row[3]).trim();
    const colG = String(row[6] || "").trim();
    const colB = String(row[1] || "").trim();

    // Size strings look like "S/150, M/150"
    if (!colD.includes("/") || colA.length < 3) continue;

    const sizes: SizeRow[] = colD.split(",").map((part) => {
      const [label, qty] = part.trim().split("/");
      return { label: label?.trim() || "", quantity: parseInt(qty?.trim() || "0", 10) || 0 };
    });

    result.styles.push({
      itemCode: colA,
      styleName: colB,
      fabricType: "",
      fabricGsm: "",
      color: "",
      printDetails: "",
      unitPrice: colG.replace(/[^0-9.]/g, ""),
      sizes,
    });
  }

  if (result.styles.length === 0) {
    result.styles.push(defaultStyle());
  }

  return result;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function EditOrderClient({ initialOrder, hasProgress }: { initialOrder: any; hasProgress: boolean }) {
  const router = useRouter();
  const { plan } = useSubscription();
  const limits = getPlanLimits(plan || "STARTER");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // ── Order header state ──
  const [buyerName, setBuyerName] = useState(initialOrder.buyerName);
  const [buyerRep, setBuyerRep] = useState(initialOrder.buyerRepresentative || "");
  const [poNumber, setPoNumber] = useState(initialOrder.poNumber || "");
  const [deadline, setDeadline] = useState(
    initialOrder.deadline
      ? new Date(initialOrder.deadline).toISOString().split("T")[0]
      : ""
  );
  const [proformaInvoiceNo, setProformaInvoiceNo] = useState(initialOrder.proformaInvoiceNo || "");

  const initialPaymentTerms = initialOrder.paymentTerms || "";
  const isCustomPayment = initialPaymentTerms && !PAYMENT_TERMS_OPTIONS.includes(initialPaymentTerms);
  const [paymentTerms, setPaymentTerms] = useState(isCustomPayment ? "Custom" : initialPaymentTerms);
  const [customPaymentTerms, setCustomPaymentTerms] = useState(isCustomPayment ? initialPaymentTerms : "");

  const initialIncoterms = initialOrder.incoterms || "";
  const isCustomInco = initialIncoterms && !INCOTERMS_OPTIONS.includes(initialIncoterms);
  const [incoterms, setIncoterms] = useState(isCustomInco ? "Custom" : initialIncoterms);
  const [customIncoterms, setCustomIncoterms] = useState(isCustomInco ? initialIncoterms : "");

  const [portOfLoading, setPortOfLoading] = useState(initialOrder.portOfLoading || "");

  // ── Style cards state (hydrate from server data) ──
  const initStyles: StyleCard[] =
    initialOrder.lineItems && initialOrder.lineItems.length > 0
      ? initialOrder.lineItems.map((item: any) => {
          const sizes = Object.entries(item.sizeBreakdown as Record<string, number>).map(
            ([label, qty]) => ({ label, quantity: qty as number })
          );
          return {
            itemCode: item.itemCode,
            styleName: item.styleName,
            fabricType: item.fabricType || "",
            fabricGsm: item.fabricGsm ? String(item.fabricGsm) : "",
            color: item.color || "",
            printDetails: item.printDetails || "",
            unitPrice: item.unitPrice ? String(item.unitPrice) : "",
            sizes,
          };
        })
      : [defaultStyle()];
  const [styles, setStyles] = useState<StyleCard[]>(initStyles);

  // ── Excel import state ──
  const [importLoading, setImportLoading] = useState(false);
  const [previewData, setPreviewData] = useState<ParsedImport | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // ── Live totals ──
  const styleTotals = useMemo(
    () => styles.map((s) => s.sizes.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0)),
    [styles]
  );
  const grandTotal = useMemo(() => styleTotals.reduce((a, b) => a + b, 0), [styleTotals]);

  // ── Style card helpers ──
  const updateStyle = useCallback((idx: number, field: keyof StyleCard, value: unknown) => {
    setStyles((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  }, []);

  const addStyle = () => setStyles((prev) => [...prev, defaultStyle()]);

  const removeStyle = (idx: number) =>
    setStyles((prev) => prev.filter((_, i) => i !== idx));

  // ── Size row helpers ──
  const addSizeRow = (styleIdx: number) => {
    setStyles((prev) => {
      const next = [...prev];
      next[styleIdx] = {
        ...next[styleIdx],
        sizes: [...next[styleIdx].sizes, { label: "", quantity: 0 }],
      };
      return next;
    });
  };

  const removeSizeRow = (styleIdx: number, sizeIdx: number) => {
    setStyles((prev) => {
      const next = [...prev];
      next[styleIdx] = {
        ...next[styleIdx],
        sizes: next[styleIdx].sizes.filter((_, i) => i !== sizeIdx),
      };
      return next;
    });
  };

  const updateSizeRow = (styleIdx: number, sizeIdx: number, field: keyof SizeRow, value: string | number) => {
    setStyles((prev) => {
      const next = [...prev];
      const sizes = [...next[styleIdx].sizes];
      sizes[sizeIdx] = { ...sizes[sizeIdx], [field]: field === "quantity" ? Number(value) || 0 : value };
      next[styleIdx] = { ...next[styleIdx], sizes };
      return next;
    });
  };

  // ── Excel import ──
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportLoading(true);
    try {
      const parsed = await parseExcelFile(file);
      setPreviewData(parsed);
      setShowPreview(true);
    } catch {
      setError("Failed to parse Excel file. Please check the format.");
    } finally {
      setImportLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const confirmImport = () => {
    if (!previewData) return;
    if (previewData.buyerName) setBuyerName(previewData.buyerName);
    if (previewData.buyerRepresentative) setBuyerRep(previewData.buyerRepresentative);
    if (previewData.poNumber) setPoNumber(previewData.poNumber);
    if (previewData.deadline) setDeadline(previewData.deadline);
    if (previewData.proformaInvoiceNo) setProformaInvoiceNo(previewData.proformaInvoiceNo);
    if (previewData.paymentTerms) setPaymentTerms(previewData.paymentTerms);
    if (previewData.incoterms) setIncoterms(previewData.incoterms);
    if (previewData.portOfLoading) setPortOfLoading(previewData.portOfLoading);
    if (previewData.styles.length > 0) setStyles(previewData.styles);
    setShowPreview(false);
    setPreviewData(null);
  };

  // ── Form submit ──
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const resolvedPaymentTerms =
      paymentTerms === "Custom" ? customPaymentTerms : paymentTerms;
    const resolvedIncoterms =
      incoterms === "Custom" ? customIncoterms : incoterms;

    const lineItems: LineItemPayload[] = styles.map((s) => ({
      itemCode: s.itemCode,
      styleName: s.styleName,
      fabricType: s.fabricType || undefined,
      fabricGsm: s.fabricGsm ? (s.fabricGsm as unknown as number) : undefined,
      color: s.color || undefined,
      printDetails: s.printDetails || undefined,
      unitPrice: s.unitPrice ? (s.unitPrice as unknown as number) : undefined,
      sizes: s.sizes,
    }));

    const payload: UpdateOrderPayload = {
      orderId: initialOrder.id,
      buyerName,
      buyerRepresentative: buyerRep || undefined,
      poNumber,
      proformaInvoiceNo: proformaInvoiceNo || undefined,
      paymentTerms: resolvedPaymentTerms || undefined,
      incoterms: resolvedIncoterms || undefined,
      portOfLoading: portOfLoading || undefined,
      deadline,
      lineItems,
    };

    const result = await updateOrder(payload);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.success) {
      router.push(`/dashboard/orders/${initialOrder.id}`);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 max-w-5xl mx-auto w-full pb-20">
      {/* Back */}
      <Link
        href="/dashboard/orders"
        className="inline-flex items-center gap-2 text-[#7F89AC] hover:text-white transition-colors text-sm mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Orders
      </Link>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Edit Order {initialOrder.poNumber}</h1>
        <p className="text-[#7F89AC] text-sm mt-1">
          Update order details below.{hasProgress ? " Style details are locked after production progress." : ""}
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 mb-6">
          <p className="text-sm font-medium text-[#F43F5E]">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">

        {/* ══════════════════════════════════════════════════════
            SECTION 1 — Order Header Parameters
        ════════════════════════════════════════════════════════ */}
        <div className="bg-[#0A1739] border border-[#1A2340] rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-3 border-b border-[#1A2340] pb-4">
            <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#CC3CFE]/20 text-[#CC3CFE] text-xs font-bold shrink-0">
              1
            </span>
            <h2 className="text-base font-bold text-[#D9E0FA] uppercase tracking-wider">
              Order Header Parameters
            </h2>
          </div>

          {/* Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>
                Buyer Company Name <span className="text-[#CC3CFE]">*</span>
              </label>
              <input
                type="text"
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="e.g. ECOSTITCH LTD"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                Buyer Representative <span className="text-[#CC3CFE]">*</span>
              </label>
              <input
                type="text"
                required
                value={buyerRep}
                onChange={(e) => setBuyerRep(e.target.value)}
                placeholder="e.g. Umar Farooq"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                PO Number <span className="text-[#CC3CFE]">*</span>
              </label>
              <input
                type="text"
                required
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                placeholder="e.g. PO#3262"
                className={inputCls}
              />
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>
                Delivery Deadline <span className="text-[#CC3CFE]">*</span>
              </label>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={`${inputCls} [color-scheme:dark]`}
              />
            </div>
            <div>
              <label className={labelCls}>Proforma Invoice No.</label>
              <input
                type="text"
                value={proformaInvoiceNo}
                onChange={(e) => setProformaInvoiceNo(e.target.value)}
                placeholder="e.g. PI-SMK-2026-001"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Payment Terms</label>
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                <option value="">— Select —</option>
                {PAYMENT_TERMS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {paymentTerms === "Custom" && (
                <input
                  type="text"
                  value={customPaymentTerms}
                  onChange={(e) => setCustomPaymentTerms(e.target.value)}
                  placeholder="Describe custom terms…"
                  className={`${inputCls} mt-2`}
                />
              )}
            </div>
          </div>

          {/* Row 3 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Incoterms (Delivery Terms)</label>
              <select
                value={incoterms}
                onChange={(e) => setIncoterms(e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                <option value="">— Select —</option>
                {INCOTERMS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {incoterms === "Custom" && (
                <input
                  type="text"
                  value={customIncoterms}
                  onChange={(e) => setCustomIncoterms(e.target.value)}
                  placeholder="e.g. DAP Dubai"
                  className={`${inputCls} mt-2`}
                />
              )}
            </div>
            <div>
              <label className={labelCls}>Port of Loading</label>
              <input
                type="text"
                value={portOfLoading}
                onChange={(e) => setPortOfLoading(e.target.value)}
                placeholder="e.g. Karachi Port"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Calculated Total Quantity</label>
              <div className="flex items-center gap-2 px-3 py-2.5 bg-[#0d1b3e] border border-[#1A2340] rounded-lg">
                <span className="text-white font-bold text-base tabular-nums">
                  {grandTotal.toLocaleString()}
                </span>
                <span className="text-[#7F89AC] text-xs">pcs</span>
                <span className="ml-auto bg-[#CC3CFE]/15 text-[#CC3CFE] text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Standard Unit: PCS
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════
            SECTION 2 — Style Line Items & Size Breakdowns
        ════════════════════════════════════════════════════════ */}
        <div className="space-y-4">
          {hasProgress && (
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-4">
              <p className="text-sm font-medium text-amber-500">
                Style line items are locked because production progress has been logged.
              </p>
            </div>
          )}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#CC3CFE]/20 text-[#CC3CFE] text-xs font-bold shrink-0">
                2
              </span>
              <h2 className="text-base font-bold text-[#D9E0FA] uppercase tracking-wider">
                Style Line Items &amp; Size Breakdowns
              </h2>
            </div>

            {/* Excel Import Button */}
            <div className="relative group">
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
                id="excel-import"
                disabled={!limits.excelImport}
              />
              {limits.excelImport ? (
                <label
                  htmlFor="excel-import"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1A2340] bg-[#0A1739] text-[#7F89AC] hover:text-[#D9E0FA] hover:border-[#CC3CFE]/40 text-xs font-medium cursor-pointer transition-colors"
                >
                  {importLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  )}
                  {importLoading ? "Parsing…" : "Import from Excel"}
                </label>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Excel import is available on Growth and Scale plans. Go to Billing to upgrade?")) {
                      router.push("/dashboard/billing");
                    }
                  }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1A2340] bg-[#0A1739] text-[#7F89AC] opacity-80 hover:opacity-100 text-xs font-medium transition-colors cursor-pointer"
                  title="Excel import is available on Growth and Scale plans"
                >
                  <Lock className="w-3.5 h-3.5 text-[#FDB62A]" />
                  Import from Excel
                  <span className="ml-1 bg-[#FDB62A]/20 text-[#FDB62A] px-1.5 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider">Growth+</span>
                </button>
              )}
            </div>
          </div>

          {/* Style Cards */}
          {styles.map((style, styleIdx) => (
            <div
              key={styleIdx}
              className="bg-[#0A1739] border border-[#1A2340] rounded-2xl p-6 space-y-5 relative"
            >
              {/* Card Header */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-[#CC3CFE]">
                  Style #{styleIdx + 1} Specifications
                </span>
                {styles.length > 1 && !hasProgress && (
                  <button
                    type="button"
                    onClick={() => removeStyle(styleIdx)}
                    className="inline-flex items-center gap-1 text-xs text-[#7F89AC] hover:text-rose-400 transition-colors border border-[#1A2340] hover:border-rose-400/40 px-2.5 py-1 rounded-md"
                  >
                    <X className="w-3 h-3" />
                    Remove Style
                  </button>
                )}
              </div>

              {/* Row 1 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className={labelCls}>
                    Item Code <span className="text-[#CC3CFE]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={hasProgress}
                    value={style.itemCode}
                    onChange={(e) => updateStyle(styleIdx, "itemCode", e.target.value)}
                    placeholder="e.g. HUMANETLS"
                    className={`${inputCls} disabled:opacity-50`}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Product Name <span className="text-[#CC3CFE]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={hasProgress}
                    value={style.styleName}
                    onChange={(e) => updateStyle(styleIdx, "styleName", e.target.value)}
                    placeholder="e.g. Long Sleeve Tee"
                    className={`${inputCls} disabled:opacity-50`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Fabric Type</label>
                  <input
                    type="text"
                    disabled={hasProgress}
                    value={style.fabricType}
                    onChange={(e) => updateStyle(styleIdx, "fabricType", e.target.value)}
                    placeholder="e.g. Cotton/Poly"
                    className={`${inputCls} disabled:opacity-50`}
                  />
                </div>
                <div>
                  <label className={labelCls}>GSM</label>
                  <input
                    type="number"
                    disabled={hasProgress}
                    value={style.fabricGsm}
                    onChange={(e) => updateStyle(styleIdx, "fabricGsm", e.target.value)}
                    placeholder="e.g. 180"
                    min={0}
                    className={`${inputCls} disabled:opacity-50`}
                  />
                </div>
              </div>

              {/* Row 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Color / PMS Code</label>
                  <input
                    type="text"
                    disabled={hasProgress}
                    value={style.color}
                    onChange={(e) => updateStyle(styleIdx, "color", e.target.value)}
                    placeholder="e.g. PMS 2995"
                    className={`${inputCls} disabled:opacity-50`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Print Details</label>
                  <input
                    type="text"
                    disabled={hasProgress}
                    value={style.printDetails}
                    onChange={(e) => updateStyle(styleIdx, "printDetails", e.target.value)}
                    placeholder="e.g. 4 imprints front/back"
                    className={`${inputCls} disabled:opacity-50`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Price per Unit (USD)</label>
                  <input
                    type="number"
                    disabled={hasProgress}
                    value={style.unitPrice}
                    onChange={(e) => updateStyle(styleIdx, "unitPrice", e.target.value)}
                    placeholder="e.g. 4.10"
                    step="0.01"
                    min={0}
                    className={`${inputCls} disabled:opacity-50`}
                  />
                </div>
              </div>

              {/* Size Breakdown */}
              <div className="bg-[#06102a] border border-[#1A2340] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#7F89AC]">
                    Size Breakdown
                  </span>
                  <span className="text-xs text-[#7F89AC]">
                    Style #{styleIdx + 1} Total:{" "}
                    <span className="text-[#D9E0FA] font-semibold tabular-nums">
                      {styleTotals[styleIdx].toLocaleString()} pcs
                    </span>
                  </span>
                </div>

                <div className="space-y-2">
                  {style.sizes.map((sizeRow, sizeIdx) => (
                    <div key={sizeIdx} className="flex items-center gap-2">
                      <input
                        type="text"
                        disabled={hasProgress}
                        value={sizeRow.label}
                        onChange={(e) => updateSizeRow(styleIdx, sizeIdx, "label", e.target.value)}
                        placeholder="Size"
                        className="w-24 px-3 py-2 bg-[#081027] border border-[#1A2340] rounded-lg text-[#D9E0FA] placeholder-[#3d4a6b] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] text-sm font-medium text-center disabled:opacity-50"
                      />
                      <span className="text-[#3d4a6b] text-lg font-light">×</span>
                      <input
                        type="number"
                        disabled={hasProgress}
                        value={sizeRow.quantity || ""}
                        onChange={(e) => updateSizeRow(styleIdx, sizeIdx, "quantity", e.target.value)}
                        placeholder="Qty"
                        min={0}
                        className="flex-1 px-3 py-2 bg-[#081027] border border-[#1A2340] rounded-lg text-[#D9E0FA] placeholder-[#3d4a6b] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] text-sm tabular-nums disabled:opacity-50"
                      />
                      <button
                        type="button"
                        onClick={() => removeSizeRow(styleIdx, sizeIdx)}
                        disabled={hasProgress || style.sizes.length === 1}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-[#7F89AC] hover:text-rose-400 hover:bg-rose-400/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {!hasProgress && (
                  <button
                    type="button"
                    onClick={() => addSizeRow(styleIdx)}
                    className="text-xs text-[#CC3CFE] hover:text-[#aa22dd] font-medium flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Size Row
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Add Another Style */}
          {!hasProgress && (
            <button
              type="button"
              onClick={addStyle}
              className="w-full py-3.5 border-2 border-dashed border-[#1A2340] hover:border-[#CC3CFE]/40 text-[#7F89AC] hover:text-[#CC3CFE] rounded-2xl text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Another Style Card
            </button>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white font-semibold hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#CC3CFE] disabled:opacity-50 transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#CC3CFE]/20 text-sm"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving Changes…
            </>
          ) : (
            "Save Changes"
          )}
        </button>
      </form>

      {/* ── Excel Preview Modal ── */}
      {showPreview && previewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#0A1739] border border-[#1A2340] rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Excel Import Preview</h3>
              <button
                onClick={() => setShowPreview(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#7F89AC] hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-[#7F89AC] space-y-2 bg-[#06102a] rounded-xl p-4 max-h-72 overflow-y-auto">
              {previewData.buyerName && (
                <p><span className="text-[#D9E0FA]">Buyer:</span> {previewData.buyerName}</p>
              )}
              {previewData.buyerRepresentative && (
                <p><span className="text-[#D9E0FA]">Rep:</span> {previewData.buyerRepresentative}</p>
              )}
              {previewData.poNumber && (
                <p><span className="text-[#D9E0FA]">PO#:</span> {previewData.poNumber}</p>
              )}
              {previewData.deadline && (
                <p><span className="text-[#D9E0FA]">Deadline:</span> {previewData.deadline}</p>
              )}
              {previewData.paymentTerms && (
                <p><span className="text-[#D9E0FA]">Payment Terms:</span> {previewData.paymentTerms}</p>
              )}
              {previewData.incoterms && (
                <p><span className="text-[#D9E0FA]">Incoterms:</span> {previewData.incoterms}</p>
              )}
              {previewData.portOfLoading && (
                <p><span className="text-[#D9E0FA]">Port:</span> {previewData.portOfLoading}</p>
              )}
              <div className="border-t border-[#1A2340] pt-2 mt-2">
                <p className="text-[#D9E0FA] font-semibold mb-1">{previewData.styles.length} style(s) detected:</p>
                {previewData.styles.map((s, i) => (
                  <div key={i} className="mb-1">
                    <span className="text-[#CC3CFE]">#{i + 1}</span> {s.itemCode} — {s.styleName} (
                    {s.sizes.reduce((a, b) => a + b.quantity, 0).toLocaleString()} pcs)
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowPreview(false)}
                className="flex-1 py-2.5 rounded-lg border border-[#1A2340] text-[#7F89AC] hover:text-white text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmImport}
                className="flex-1 py-2.5 rounded-lg bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white text-sm font-semibold hover:opacity-95 transition-opacity"
              >
                Confirm Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
