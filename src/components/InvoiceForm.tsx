"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash, Download, Save, ArrowLeft, Loader2, Printer, Sliders, PlusCircle, MinusCircle, Percent, Volume2, Sparkles, AlertCircle, CheckCircle2 } from "lucide-react";
import dynamic from "next/dynamic";
import { toast } from "react-hot-toast";
import { createInvoice, updateInvoice } from "@/app/actions/invoices";
import { InvoicePDF } from "./InvoicePDF";

// Dynamically import react-pdf components to avoid Next.js hydration/SSR issues
const PDFDownloadLink = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFDownloadLink),
  { ssr: false }
);

export interface InvoiceAdjustment {
  id: string;
  type: "ADD" | "DEDUCT";
  description: string;
  amount: number;
}

interface OrderLineItem {
  id: string;
  itemCode: string;
  styleName: string;
  totalQty: number;
  unitPrice: number | null;
}

interface OrderPayload {
  id: string;
  poNumber: string | null;
  buyerName: string;
  paymentTerms: string | null;
  lineItems: OrderLineItem[];
}

interface InvoiceFormProps {
  initialInvoice?: any;
  orders: OrderPayload[];
  organization: any;
  nextInvoiceNumber: string;
  defaultBuyerName?: string;
  defaultPoNumber?: string;
  defaultLineItems?: Array<{ itemCode: string; description: string; quantity: number; unitPrice: number }>;
  defaultNotes?: string;
}

export default function InvoiceForm({
  initialInvoice,
  orders,
  organization,
  nextInvoiceNumber,
  defaultBuyerName = "",
  defaultPoNumber = "",
  defaultLineItems,
  defaultNotes = "",
}: InvoiceFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [createdModal, setCreatedModal] = useState<{
    isOpen: boolean;
    invoiceNumber: string;
    invoiceId: string;
  } | null>(null);

  // Form states
  const [invoiceNumber] = useState(initialInvoice?.invoiceNumber || nextInvoiceNumber);
  const [buyerName, setBuyerName] = useState(initialInvoice?.buyerName || defaultBuyerName);
  const [poNumber, setPoNumber] = useState(initialInvoice?.poNumber || defaultPoNumber);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialInvoice?.orderId || "");
  const [currency, setCurrency] = useState(initialInvoice?.currency || "USD");
  const [dueDate, setDueDate] = useState(() => {
    if (initialInvoice?.dueDate) {
      const parsed = new Date(initialInvoice.dueDate);
      if (!isNaN(parsed.getTime())) {
        return parsed.toISOString().split("T")[0];
      }
    }
    return new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  });
  const STANDARD_DELIVERY_TERMS = ["FOB", "CIF", "EXW", "CFR", "DDP", "FCA"];
  const initialDeliveryTerm = initialInvoice?.deliveryTerms || "";
  const isCustomDelivery = Boolean(initialDeliveryTerm && !STANDARD_DELIVERY_TERMS.includes(initialDeliveryTerm));

  const [deliveryTermsOption, setDeliveryTermsOption] = useState<string>(
    isCustomDelivery ? "Others" : initialDeliveryTerm
  );
  const [deliveryTerms, setDeliveryTerms] = useState<string>(initialDeliveryTerm);

  const handleDeliveryTermsOptionChange = (val: string) => {
    setDeliveryTermsOption(val);
    if (val !== "Others") {
      setDeliveryTerms(val);
    } else {
      setDeliveryTerms("");
    }
  };
  const [portOfLoading, setPortOfLoading] = useState(initialInvoice?.portOfLoading || "");

  // Factory Profile info
  const initialFactory = initialInvoice?.lineItems?.factory || {};
  const [factoryName, setFactoryName] = useState(initialFactory.name || organization.name);
  const [factoryAddress, setFactoryAddress] = useState(initialFactory.address || organization.location || "");
  const [factoryPhone, setFactoryPhone] = useState(initialFactory.phone || "");
  const [factoryEmail, setFactoryEmail] = useState(initialFactory.email || "");

  // Bank Details (Auto-filled from org)
  const initialBank = initialInvoice?.lineItems?.bankDetails || organization || {};
  const [bankBeneficiaryName, setBankBeneficiaryName] = useState(initialBank.bankBeneficiaryName || "");
  const [bankName, setBankName] = useState(initialBank.bankName || "");
  const [bankAccountNo, setBankAccountNo] = useState(initialBank.bankAccountNo || "");
  const [bankSwift, setBankSwift] = useState(initialBank.bankSwift || "");
  const [bankIban, setBankIban] = useState(initialBank.bankIban || "");

  // Line items
  const initialItems = initialInvoice?.lineItems?.items || defaultLineItems || [
    { itemCode: "", description: "", quantity: 1, unitPrice: 0 },
  ];
  // Ensure itemCode exists for backward compatibility if old invoices lacked it
  const [lineItems, setLineItems] = useState<Array<{ itemCode: string; description: string; quantity: number; unitPrice: number }>>(
    initialItems.map((item: any) => ({
      itemCode: item.itemCode || "",
      description: item.description || "",
      quantity: item.quantity || 1,
      unitPrice: item.unitPrice || 0
    }))
  );

  // Notes & terms
  const [notes, setNotes] = useState(initialInvoice?.notes || defaultNotes);
  const [paymentTerms, setPaymentTerms] = useState(initialInvoice?.paymentTerms || "50% Advance, 50% CAD");
  const initialDiscountType: "PERCENT" | "FIXED" =
    initialInvoice?.lineItems?.discountType === "FIXED" || initialInvoice?.lineItems?.discountType === "PERCENT"
      ? initialInvoice.lineItems.discountType
      : (initialInvoice?.discount ? "FIXED" : "PERCENT");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">(initialDiscountType);
  const [discountValue, setDiscountValue] = useState<number>(() => {
    if (initialInvoice?.lineItems?.discountValue !== undefined) {
      return Number(initialInvoice.lineItems.discountValue) || 0;
    }
    return initialInvoice?.discount ? Number(initialInvoice.discount) : 0;
  });
  const [tax, setTax] = useState<number>(initialInvoice?.tax || 0);

  // Plus / Minus Adjustments & Surcharges / Deductions
  const initialAdjustments: InvoiceAdjustment[] = Array.isArray(initialInvoice?.lineItems?.adjustments)
    ? initialInvoice.lineItems.adjustments
    : [];
  const [adjustments, setAdjustments] = useState<InvoiceAdjustment[]>(initialAdjustments);

  // Payment Percentage (Volume Bar: 100%, 50%, 25%, 20%...)
  const initialPaymentPct: number =
    typeof initialInvoice?.lineItems?.paymentPercentage === "number"
      ? initialInvoice.lineItems.paymentPercentage
      : 100;
  const [paymentPercentage, setPaymentPercentage] = useState<number>(initialPaymentPct);

  const addAdjustment = (type: "ADD" | "DEDUCT" = "ADD", description = "", amount = 0) => {
    setAdjustments((prev) => [
      ...prev,
      {
        id: `adj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        type,
        description,
        amount,
      },
    ]);
  };

  const removeAdjustment = (index: number) => {
    setAdjustments((prev) => prev.filter((_, i) => i !== index));
  };

  const updateAdjustment = (index: number, key: keyof InvoiceAdjustment, value: any) => {
    setAdjustments((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  };

  // Auto-fill form when linked order changes
  const handleOrderChange = (orderId: string) => {
    setSelectedOrderId(orderId);
    if (!orderId) return;

    const order = orders.find((o) => o.id === orderId);
    if (order) {
      setBuyerName(order.buyerName);
      setPoNumber(order.poNumber || "");
      setPaymentTerms(order.paymentTerms || "50% Advance, 50% CAD");
      
      const items = order.lineItems.map((item) => ({
        itemCode: item.itemCode || "",
        description: `Style: ${item.styleName}`,
        quantity: item.totalQty,
        unitPrice: item.unitPrice || 0,
      }));
      setLineItems(items.length > 0 ? items : [{ itemCode: "", description: "", quantity: 1, unitPrice: 0 }]);
    }
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { itemCode: "", description: "", quantity: 1, unitPrice: 0 }]);
  };

  const removeLineItem = (index: number) => {
    const newItems = [...lineItems];
    newItems.splice(index, 1);
    setLineItems(newItems.length > 0 ? newItems : [{ itemCode: "", description: "", quantity: 1, unitPrice: 0 }]);
  };

  const updateItem = (index: number, key: string, value: any) => {
    const newItems = [...lineItems];
    newItems[index] = { ...newItems[index], [key]: value };
    setLineItems(newItems);
  };

  const subtotal = lineItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice || 0), 0);
  const discount = discountType === "PERCENT"
    ? Number(((subtotal * (discountValue || 0)) / 100).toFixed(2))
    : Number(discountValue || 0);
  const discountLabel = discountType === "PERCENT" && discountValue > 0
    ? `DISCOUNT (${discountValue}%):`
    : "DISCOUNT:";

  // Adjustments (+ / -) calculations
  const additionsTotal = adjustments
    .filter((a) => a.type === "ADD")
    .reduce((sum, a) => sum + (Number(a.amount) || 0), 0);
  const deductionsTotal = adjustments
    .filter((a) => a.type === "DEDUCT")
    .reduce((sum, a) => sum + (Number(a.amount) || 0), 0);
  const netAdjustments = additionsTotal - deductionsTotal;

  // Grand Total of entire order with all products, discounts, taxes and adjustments
  const grandTotal = Math.max(0, Number((subtotal - discount + tax + netAdjustments).toFixed(2)));

  // Payment percentage volume bar calculations
  const payableAmount = Number(((grandTotal * (paymentPercentage || 100)) / 100).toFixed(2));
  const remainingBalance = Math.max(0, Number((grandTotal - payableAmount).toFixed(2)));

  // Total recorded for this invoice
  const total = paymentPercentage < 100 ? payableAmount : grandTotal;

  const handleSave = async () => {
    if (!buyerName.trim()) {
      toast.error("Please enter a Buyer Name.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        buyerName,
        poNumber,
        orderId: selectedOrderId || undefined,
        currency,
        deliveryTerms,
        portOfLoading,
        lineItems: {
          factory: {
            name: factoryName,
            address: factoryAddress,
            phone: factoryPhone,
            email: factoryEmail,
          },
          items: lineItems,
          adjustments,
          paymentPercentage,
          payableAmount,
          remainingBalance,
          grandTotal,
          discountType,
          discountValue,
        },
        subtotal,
        discount,
        tax,
        total,
        notes,
        paymentTerms,
        dueDate: (dueDate && !isNaN(new Date(dueDate).getTime())) ? new Date(dueDate).toISOString() : undefined,
        bankDetails: {
          bankBeneficiaryName,
          bankName,
          bankAccountNo,
          bankSwift,
          bankIban,
        }
      };

      if (initialInvoice?.id) {
        await updateInvoice(initialInvoice.id, payload);
        toast.success("Invoice updated successfully!");
        router.push("/dashboard/invoices");
        router.refresh();
      } else {
        const res = await createInvoice(payload);
        setCreatedModal({
          isOpen: true,
          invoiceNumber,
          invoiceId: res.invoiceId,
        });
        toast.success("Invoice generated successfully!");
      }
    } catch (e: any) {
      toast.error("Error saving invoice: " + e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const pdfData = {
    invoiceNumber,
    invoiceType: paymentPercentage < 100 ? `PROFORMA INVOICE (${paymentPercentage}% PAYMENT)` : "PROFORMA INVOICE",
    buyerName,
    poNumber,
    currency,
    lineItems,
    adjustments,
    paymentPercentage,
    payableAmount,
    remainingBalance,
    grandTotal,
    subtotal,
    discount,
    discountLabel,
    tax,
    total,
    notes,
    paymentTerms,
    dueDate,
    deliveryTerms,
    portOfLoading,
    createdAt: initialInvoice?.createdAt || new Date(),
    factoryName,
    factoryAddress,
    factoryPhone,
    factoryEmail,
    bankBeneficiaryName,
    bankName,
    bankAccountNo,
    bankSwift,
    bankIban,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/dashboard/invoices")}
            className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-500"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              {initialInvoice ? `Edit Invoice (${invoiceNumber})` : "Create New Invoice"}
            </h2>
            <p className="text-sm text-slate-500">Draft professional invoices for your orders</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-700 font-semibold shadow-sm transition-all text-sm disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4 text-blue-600" />}
            <span>Save Draft</span>
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-semibold shadow-sm transition-all text-sm cursor-pointer"
            type="button"
          >
            <Printer className="h-4 w-4" />
            <span>Print Invoice</span>
          </button>

          <PDFDownloadLink
            document={<InvoicePDF invoice={pdfData} />}
            fileName={`${invoiceNumber}.pdf`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-sm transition-all text-sm cursor-pointer"
          >
            {({ loading }: any) => (
              <>
                <Download className="h-4 w-4" />
                <span>{loading ? "Generating..." : "Download PDF"}</span>
              </>
            )}
          </PDFDownloadLink>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Left Panel: Inputs Form */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-sm max-h-[calc(100vh-140px)] overflow-y-auto pr-3">
          
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase">Link Existing Order</label>
            <select
              value={selectedOrderId}
              onChange={(e) => handleOrderChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Direct Invoice (No Order Linked) --</option>
              {orders.map((order) => (
                <option key={order.id} value={order.id}>
                  PO: {order.poNumber || "N/A"} - {order.buyerName}
                </option>
              ))}
            </select>
          </div>

          <div className="border-t border-slate-100 my-4" />

          {/* Factory Info */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Factory Info</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Factory Name</label>
                <input type="text" value={factoryName} onChange={(e) => setFactoryName(e.target.value)} placeholder="Factory or Company Name" className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Phone</label>
                <input type="text" value={factoryPhone} onChange={(e) => setFactoryPhone(e.target.value)} placeholder="+92 300 1234567" className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-600">Email</label>
                <input type="email" value={factoryEmail} onChange={(e) => setFactoryEmail(e.target.value)} placeholder="factory@example.com" className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Factory Address (Street, City, Country)</label>
                <textarea rows={2} value={factoryAddress} onChange={(e) => setFactoryAddress(e.target.value)} placeholder="e.g. Plot #12, Industrial Area, Faisalabad, Pakistan" className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
              </div>
            </div>
          </div>

          {/* Buyer Details */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Buyer Details</h3>
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Buyer Company Name *</label>
                <input type="text" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} placeholder="e.g. Zara USA" className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" required />
              </div>
            </div>
          </div>

          {/* Invoice Info */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Invoice Metadata</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Delivery Date (Due Date)</label>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">PO Number</label>
                <input type="text" value={poNumber} onChange={(e) => setPoNumber(e.target.value)} placeholder="PO-X123" className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Delivery Terms</label>
                <select
                  value={deliveryTermsOption}
                  onChange={(e) => handleDeliveryTermsOptionChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Select...</option>
                  <option value="FOB">FOB</option>
                  <option value="CIF">CIF</option>
                  <option value="EXW">EXW</option>
                  <option value="CFR">CFR</option>
                  <option value="DDP">DDP</option>
                  <option value="FCA">FCA</option>
                  <option value="Others">Others</option>
                </select>
                {deliveryTermsOption === "Others" && (
                  <input
                    type="text"
                    value={deliveryTerms}
                    onChange={(e) => setDeliveryTerms(e.target.value)}
                    placeholder="Type custom delivery terms (e.g. Ex-Factory, DDP London)"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm mt-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                )}
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Port of Loading</label>
                <input type="text" value={portOfLoading} onChange={(e) => setPortOfLoading(e.target.value)} placeholder="e.g. Karachi Port" className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Currency</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-1">
              <h3 className="text-sm font-bold text-slate-800">Line Items</h3>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs font-semibold transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-3">
              {lineItems.map((item, index) => (
                <div key={index} className="flex gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-200 relative">
                  <div className="w-24 space-y-1 shrink-0">
                    <label className="text-xs font-semibold text-slate-600">Item Code</label>
                    <input type="text" value={item.itemCode} onChange={(e) => updateItem(index, "itemCode", e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Description</label>
                    <input type="text" value={item.description} onChange={(e) => updateItem(index, "description", e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <div className="w-16 space-y-1 shrink-0">
                    <label className="text-xs font-semibold text-slate-600">Qty</label>
                    <input type="number" value={item.quantity} min={1} onChange={(e) => updateItem(index, "quantity", parseInt(e.target.value) || 0)} className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 text-center" />
                  </div>
                  <div className="w-20 space-y-1 shrink-0">
                    <label className="text-xs font-semibold text-slate-600">Price</label>
                    <input type="number" value={item.unitPrice} min={0} step={0.01} onChange={(e) => updateItem(index, "unitPrice", parseFloat(e.target.value) || 0)} className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 text-right" />
                  </div>
                  <div className="w-16 text-right pr-2 font-bold text-xs self-center text-slate-700 select-none">
                    {(item.quantity * item.unitPrice).toFixed(2)}
                  </div>
                  <button type="button" onClick={() => removeLineItem(index)} className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors">
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              ))}

              {/* Prominent Add Item button at bottom of list */}
              <button
                type="button"
                onClick={addLineItem}
                className="w-full py-2 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors flex items-center justify-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5 text-emerald-600" />
                <span>+ Add Another Line Item</span>
              </button>
            </div>

            {/* Cost Adjustments & Surcharges / Deductions (+ / -) */}
            <div className="bg-slate-50/70 rounded-2xl p-4 border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <PlusCircle className="h-4 w-4 text-emerald-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Cost Adjustments &amp; Surcharges / Deductions (+ / -)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Add plus charges (freight, packaging, testing) or minus deductions (advances, credits) to the total cost.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => addAdjustment("ADD", "", 0)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors shadow-2xs cursor-pointer self-start sm:self-auto"
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Add Adjustment</span>
                </button>
              </div>

              {/* Quick Presets organized into Surcharges (+) and Deductions (-) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="text-xs font-semibold text-emerald-700 block">+ Surcharges &amp; Additions:</span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => addAdjustment("ADD", "Air Freight Surcharge", 0)}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      + Air Freight
                    </button>
                    <button
                      type="button"
                      onClick={() => addAdjustment("ADD", "Special Packaging & Hangers", 0)}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      + Packaging
                    </button>
                    <button
                      type="button"
                      onClick={() => addAdjustment("ADD", "Lab Testing / Inspection Fee", 0)}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      + Testing Fee
                    </button>
                  </div>
                </div>

                <div className="p-2 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="text-xs font-semibold text-rose-700 block">- Deductions &amp; Credits:</span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => addAdjustment("DEDUCT", "Advance Payment Received (TT)", 0)}
                      className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 hover:bg-rose-100 border border-rose-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      - Advance TT Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => addAdjustment("DEDUCT", "Sample Fee Reimbursement", 0)}
                      className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 hover:bg-rose-100 border border-rose-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      - Sample Fee Credit
                    </button>
                  </div>
                </div>
              </div>

              {/* Adjustments Rows */}
              {adjustments.length === 0 ? (
                <div className="p-3 bg-white border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                  No extra cost adjustments added. Click &quot;Add Adjustment&quot; or select a quick option above.
                </div>
              ) : (
                <div className="space-y-2">
                  {adjustments.map((adj, index) => (
                    <div
                      key={adj.id || index}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 bg-white border border-slate-200 rounded-xl shadow-2xs"
                    >
                      {/* Plus or Minus Type Switcher */}
                      <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateAdjustment(index, "type", "ADD")}
                          className={`px-2.5 py-1 rounded-md font-extrabold text-xs flex items-center gap-1 transition-all cursor-pointer ${
                            adj.type === "ADD"
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          <span>+</span>
                          <span>PLUS</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateAdjustment(index, "type", "DEDUCT")}
                          className={`px-2.5 py-1 rounded-md font-extrabold text-xs flex items-center gap-1 transition-all cursor-pointer ${
                            adj.type === "DEDUCT"
                              ? "bg-rose-600 text-white shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          <span>-</span>
                          <span>MINUS</span>
                        </button>
                      </div>

                      {/* Description input */}
                      <div className="flex-1">
                        <input
                          type="text"
                          placeholder="Description (e.g. Freight surcharge, Advance credit...)"
                          value={adj.description}
                          onChange={(e) => updateAdjustment(index, "description", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      {/* Amount input */}
                      <div className="w-32 shrink-0 flex items-center gap-1">
                        <span className={`text-xs font-bold ${adj.type === "ADD" ? "text-emerald-600" : "text-rose-600"}`}>
                          {adj.type === "ADD" ? "+" : "-"}
                        </span>
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          placeholder="0.00"
                          value={adj.amount || ""}
                          onChange={(e) => updateAdjustment(index, "amount", parseFloat(e.target.value) || 0)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <span className="text-[11px] font-mono text-slate-400">{currency}</span>
                      </div>

                      {/* Delete Button */}
                      <button
                        type="button"
                        onClick={() => removeAdjustment(index)}
                        className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Remove adjustment"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Calculations Breakdown Card */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3 max-w-sm ml-auto">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Subtotal:</span>
                <span className="font-semibold">{subtotal.toFixed(2)} {currency}</span>
              </div>
              <div className="flex justify-between items-center text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <span>Discount:</span>
                  <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setDiscountType("PERCENT")}
                      className={`px-2 py-0.5 rounded-md font-bold transition-all ${
                        discountType === "PERCENT" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType("FIXED")}
                      className={`px-2 py-0.5 rounded-md font-bold transition-all ${
                        discountType === "FIXED" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {currency}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={discountValue}
                    min={0}
                    max={discountType === "PERCENT" ? 100 : undefined}
                    step={discountType === "PERCENT" ? 0.5 : 1}
                    onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                    className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="text-[11px] font-bold text-slate-500 w-6 text-left">
                    {discountType === "PERCENT" ? "%" : currency}
                  </span>
                </div>
              </div>
              {discountType === "PERCENT" && discountValue > 0 && (
                <div className="text-[10px] text-emerald-600 text-right font-semibold -mt-1.5 pr-7">
                  (-{discount.toFixed(2)} {currency})
                </div>
              )}
              <div className="flex justify-between items-center text-xs text-slate-600">
                <span>Tax ({currency}):</span>
                <input type="number" value={tax} min={0} step={1} onChange={(e) => setTax(parseFloat(e.target.value) || 0)} className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>

              {/* Adjustments summary in editor */}
              {additionsTotal > 0 && (
                <div className="flex justify-between text-xs text-emerald-700">
                  <span>+ Adjustments (Additions):</span>
                  <span className="font-semibold font-mono">+{additionsTotal.toFixed(2)} {currency}</span>
                </div>
              )}
              {deductionsTotal > 0 && (
                <div className="flex justify-between text-xs text-rose-700">
                  <span>- Adjustments (Deductions):</span>
                  <span className="font-semibold font-mono">-{deductionsTotal.toFixed(2)} {currency}</span>
                </div>
              )}

              <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-200 pt-2.5">
                <span>Grand Total (100%):</span>
                <span>{grandTotal.toFixed(2)} {currency}</span>
              </div>

              {paymentPercentage < 100 && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
                  <div className="flex justify-between text-xs font-bold text-emerald-800">
                    <span>Due Now ({paymentPercentage}%):</span>
                    <span className="font-mono">{payableAmount.toFixed(2)} {currency}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                    <span>Balance ({100 - paymentPercentage}%):</span>
                    <span>{remainingBalance.toFixed(2)} {currency}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Payment Percentage Option (Volume Bar) */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-emerald-600" />
                    <h3 className="text-sm font-semibold text-slate-900">Payment Percentage</h3>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {paymentPercentage}% Selected
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Generate milestone invoice (e.g. 100% full, 50% advance, 25% deposit)
                  </p>
                </div>

                {/* Direct Number Input */}
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <span className="text-xs text-slate-600 font-medium">Billed %:</span>
                  <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={paymentPercentage}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(100, parseInt(e.target.value) || 0));
                        setPaymentPercentage(val);
                      }}
                      className="w-12 bg-transparent text-right font-mono font-bold text-sm text-slate-900 focus:outline-none"
                    />
                    <span className="text-xs font-bold text-slate-500 ml-1">%</span>
                  </div>
                </div>
              </div>

              {/* Slider & Meter */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Volume2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Payment Volume</span>
                  </div>
                  <span className="font-semibold text-slate-900">{paymentPercentage}% of Total ({payableAmount.toFixed(2)} {currency})</span>
                </div>

                {/* Range Slider Fader */}
                <div className="pt-1">
                  <input
                    type="range"
                    min={5}
                    max={100}
                    step={5}
                    value={paymentPercentage}
                    onChange={(e) => setPaymentPercentage(parseInt(e.target.value) || 100)}
                    className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                  />
                </div>
              </div>

              {/* Common Industry Presets */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-semibold text-slate-500">Presets:</span>
                {[
                  { pct: 20, label: "20% Deposit" },
                  { pct: 30, label: "30% Advance" },
                  { pct: 50, label: "50% Advance / Split" },
                  { pct: 100, label: "100% Full Payment" },
                ].map((preset) => (
                  <button
                    key={preset.pct}
                    type="button"
                    onClick={() => setPaymentPercentage(preset.pct)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      paymentPercentage === preset.pct
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Calculated Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500 block">Grand Total (100%)</span>
                  <span className="font-bold text-slate-900 text-sm mt-0.5 block">{grandTotal.toFixed(2)} {currency}</span>
                </div>

                <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200">
                  <span className="text-xs text-emerald-700 block font-semibold">Payable This Invoice ({paymentPercentage}%)</span>
                  <span className="font-extrabold text-emerald-800 text-base mt-0.5 block">{payableAmount.toFixed(2)} {currency}</span>
                </div>

                <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-200">
                  <span className="text-xs text-amber-800 block">Remaining Balance ({100 - paymentPercentage}%)</span>
                  <span className="font-bold text-amber-900 text-sm mt-0.5 block">{remainingBalance.toFixed(2)} {currency}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Terms & Bank Info */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Payment & Bank Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Beneficiary Name</label>
                <input type="text" value={bankBeneficiaryName} onChange={(e) => setBankBeneficiaryName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Bank Name</label>
                <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Account Number</label>
                <input type="text" value={bankAccountNo} onChange={(e) => setBankAccountNo(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">SWIFT Code</label>
                <input type="text" value={bankSwift} onChange={(e) => setBankSwift(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">IBAN</label>
                <input type="text" value={bankIban} onChange={(e) => setBankIban(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1 md:col-span-2 mt-2">
                <label className="text-[11px] font-semibold text-slate-500">Payment Terms</label>
                <textarea value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} rows={2} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Additional Notes</label>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Live Preview matching SMK layout */}
        <div className="bg-slate-100 border border-slate-300 rounded-2xl p-6 shadow-inner max-h-[calc(100vh-140px)] overflow-y-auto flex justify-center">
          <div id="printable-invoice" className="bg-white w-[595px] min-h-[842px] p-8 shadow-lg text-slate-900 flex flex-col font-sans relative text-[11px] border border-slate-200 select-none">
            {/* Header */}
            <div className="flex justify-between items-start mb-8">
              <div className="w-1/2">
                <h1 className="text-2xl font-bold uppercase tracking-wide text-slate-900">{factoryName || "FACTORY INVOICE"}</h1>
                {factoryAddress ? (
                  <p className="text-slate-600 mt-1 max-w-[260px] leading-snug text-xs whitespace-pre-line">{factoryAddress}</p>
                ) : (
                  <p className="text-slate-400 italic mt-1 text-xs">No address specified</p>
                )}
                {(factoryPhone || factoryEmail) && (
                  <div className="text-slate-500 mt-1.5 space-y-0.5 text-xs">
                    {factoryPhone && <div>Tel: {factoryPhone}</div>}
                    {factoryEmail && <div>Email: {factoryEmail}</div>}
                  </div>
                )}
              </div>
              <div className="w-1/2">
                <div className="grid grid-cols-[110px_1fr] gap-x-2 gap-y-1.5 text-xs">
                  <div className="font-bold text-slate-600">INVOICE TYPE:</div>
                  <div className="font-semibold text-slate-900 uppercase">
                    {paymentPercentage < 100 ? `PROFORMA INVOICE (${paymentPercentage}% ADVANCE)` : "PROFORMA INVOICE"}
                  </div>
                  
                  <div className="font-bold text-slate-600">INVOICE NO:</div>
                  <div className="font-semibold text-slate-900">{invoiceNumber}</div>
                  
                  <div className="font-bold text-slate-600">DATED:</div>
                  <div className="text-slate-800">{new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()}</div>
                  
                  <div className="font-bold text-slate-600">PAYMENT TERMS:</div>
                  <div className="text-slate-800">{paymentTerms || "—"}</div>
                  
                  <div className="font-bold text-slate-600">DELIVERY DATE:</div>
                  <div className="text-slate-800">{dueDate && !isNaN(new Date(dueDate).getTime()) ? new Date(dueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() : "—"}</div>
                  
                  <div className="font-bold text-slate-600">DELIVERY TERMS:</div>
                  <div className="text-slate-800">{deliveryTerms || "—"}</div>
                  
                  <div className="font-bold text-slate-600">PORT OF LOADING:</div>
                  <div className="text-slate-800">{portOfLoading || "—"}</div>
                </div>
              </div>
            </div>

            {/* Consignee */}
            <div className="mb-8">
              <h2 className="font-bold text-sm mb-1 uppercase">CONSIGNEE:</h2>
              <div className="text-sm font-semibold">{buyerName || "—"}</div>
              {poNumber && <div className="text-sm font-semibold mt-1">PO#{poNumber}</div>}
            </div>

            {/* Line Items Table */}
            <div className="flex-grow">
              <table className="w-full text-left border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300">
                    <th className="py-2 px-3 border-r border-slate-300 font-bold uppercase w-16">ITEM#</th>
                    <th className="py-2 px-3 border-r border-slate-300 font-bold uppercase">PRODUCT / DESCRIPTION</th>
                    <th className="py-2 px-3 border-r border-slate-300 font-bold uppercase text-center w-16">QTY</th>
                    <th className="py-2 px-3 border-r border-slate-300 font-bold uppercase text-right w-20">PRICE $</th>
                    <th className="py-2 px-3 font-bold uppercase text-right w-24">TOTAL $</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item, idx) => (
                    <tr key={idx} className="border-b border-slate-200 align-top">
                      <td className="py-3 px-3 border-r border-slate-300 text-slate-800">{item.itemCode || "—"}</td>
                      <td className="py-3 px-3 border-r border-slate-300">
                        <div className="text-slate-800 whitespace-pre-wrap">{item.description || "—"}</div>
                      </td>
                      <td className="py-3 px-3 border-r border-slate-300 text-center text-slate-800">{item.quantity}</td>
                      <td className="py-3 px-3 border-r border-slate-300 text-right text-slate-800">{item.unitPrice.toFixed(2)}</td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-900">{(item.quantity * item.unitPrice).toFixed(2)}</td>
                    </tr>
                  ))}
                  {/* Gross Subtotal Row */}
                  <tr className="bg-slate-50 border-t-2 border-slate-300 font-bold page-break-avoid avoid-break">
                    <td colSpan={2} className="py-2.5 px-3 border-r border-slate-300 text-right font-bold text-slate-800">Gross Total Price</td>
                    <td className="py-2.5 px-3 border-r border-slate-300 text-center">{lineItems.reduce((sum, item) => sum + (item.quantity || 0), 0)}</td>
                    <td className="py-2.5 px-3 border-r border-slate-300"></td>
                    <td className="py-2.5 px-3 text-right text-slate-900">{subtotal.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
              
              {/* Summary Breakdown (Total Price, Discount, Tax, Adjustments, Grand Total, Payment Due Now) */}
              <div className="flex justify-end mt-3">
                <div className="w-80 border border-slate-300 rounded-lg overflow-hidden bg-slate-50 text-xs shadow-xs">
                  <div className="flex justify-between p-2.5 border-b border-slate-200">
                    <span className="font-bold text-slate-700">TOTAL PRICE (SUBTOTAL):</span>
                    <span className="font-semibold text-slate-900">{subtotal.toFixed(2)} {currency}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between p-2.5 border-b border-slate-200 text-emerald-700">
                      <span className="font-bold">{discountLabel}</span>
                      <span className="font-semibold">-{discount.toFixed(2)} {currency}</span>
                    </div>
                  )}
                  {tax > 0 && (
                    <div className="flex justify-between p-2.5 border-b border-slate-200">
                      <span className="font-bold text-slate-700">TAX:</span>
                      <span className="font-semibold">+{tax.toFixed(2)} {currency}</span>
                    </div>
                  )}

                  {/* Adjustments (+ / -) Breakdown */}
                  {adjustments.map((adj, i) => {
                    const val = Number(adj.amount || 0);
                    if (val === 0 && !adj.description) return null;
                    const isAdd = adj.type === "ADD";
                    return (
                      <div
                        key={i}
                        className={`flex justify-between p-2 border-b border-slate-200 ${
                          isAdd ? "text-emerald-800 bg-emerald-50/40" : "text-rose-800 bg-rose-50/40"
                        }`}
                      >
                        <span className="font-bold text-[11px] truncate pr-2">
                          {isAdd ? "+ " : "- "}{adj.description || (isAdd ? "Additional Surcharge" : "Deduction / Credit")}:
                        </span>
                        <span className="font-mono font-bold shrink-0">
                          {isAdd ? "+" : "-"}{val.toFixed(2)} {currency}
                        </span>
                      </div>
                    );
                  })}

                  {/* Grand Total Row */}
                  <div className="flex justify-between p-2.5 border-b border-slate-300 bg-slate-100 font-bold text-slate-900">
                    <span>GRAND TOTAL (100%):</span>
                    <span>{grandTotal.toFixed(2)} {currency}</span>
                  </div>

                  {/* Payment Percentage Due & Balance */}
                  {paymentPercentage < 100 ? (
                    <>
                      <div className="flex justify-between p-2.5 bg-emerald-700 text-white font-bold text-sm">
                        <span>AMOUNT DUE NOW ({paymentPercentage}%):</span>
                        <span>{payableAmount.toFixed(2)} {currency}</span>
                      </div>
                      <div className="flex justify-between p-2 bg-amber-50 text-amber-900 font-semibold text-[11px]">
                        <span>REMAINING BALANCE ({100 - paymentPercentage}%):</span>
                        <span>{remainingBalance.toFixed(2)} {currency}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between p-2.5 bg-slate-900 text-white font-bold text-sm">
                      <span>NET PAYABLE TOTAL:</span>
                      <span>{grandTotal.toFixed(2)} {currency}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bank Details & Footer */}
            <div className="mt-8 space-y-6 page-break-avoid avoid-break">
              <div>
                <h3 className="font-bold text-sm uppercase mb-2 border-b border-slate-800 pb-1 inline-block">BENEFICIARY AND BANK DETAILS:</h3>
                <div className="grid grid-cols-[140px_1fr] gap-1.5 text-xs text-slate-800">
                  <div className="font-semibold">Beneficiary Name:</div><div>{bankBeneficiaryName || "—"}</div>
                  <div className="font-semibold">Bank Name:</div><div>{bankName || "—"}</div>
                  <div className="font-semibold">Account Number:</div><div>{bankAccountNo || "—"}</div>
                  <div className="font-semibold">SWIFT Code:</div><div>{bankSwift || "—"}</div>
                  <div className="font-semibold">IBAN:</div><div>{bankIban || "—"}</div>
                </div>
              </div>
              
              {notes && (
                <div>
                  <h3 className="font-bold text-sm uppercase mb-1">NOTES:</h3>
                  <div className="text-xs text-slate-700 whitespace-pre-wrap">{notes}</div>
                </div>
              )}

              <div className="text-center text-[10px] text-slate-400 font-medium pt-8 mt-4 border-t border-slate-200">
                Powered by Threadline
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* First-Time Invoice Generation Options Modal */}
      {createdModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 text-center space-y-5">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Invoice Generated Successfully!</h3>
              <p className="text-xs text-slate-500 mt-1">
                Invoice <span className="font-mono font-bold text-slate-800">{createdModal.invoiceNumber}</span> has been created. Choose an action below:
              </p>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <PDFDownloadLink
                document={<InvoicePDF invoice={pdfData} />}
                fileName={`${createdModal.invoiceNumber}.pdf`}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-sm transition-all text-sm cursor-pointer"
              >
                {({ loading }: any) => (
                  <>
                    <Download className="h-4 w-4" />
                    <span>{loading ? "Generating PDF..." : "Download PDF"}</span>
                  </>
                )}
              </PDFDownloadLink>

              <button
                type="button"
                onClick={() => window.print()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-semibold shadow-sm transition-all text-sm cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Print Invoice</span>
              </button>

              <div className="flex gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setCreatedModal(null);
                    router.push("/dashboard/invoices");
                    router.refresh();
                  }}
                  className="flex-1 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                >
                  View Invoices
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextId = createdModal.invoiceId;
                    setCreatedModal(null);
                    router.push(`/dashboard/invoices/${nextId}/edit`);
                  }}
                  className="flex-1 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                >
                  Continue Editing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
