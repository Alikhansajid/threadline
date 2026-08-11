"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash, Download, Mail, Save, FileText, ArrowLeft, Loader2, Printer } from "lucide-react";
import dynamic from "next/dynamic";
import { toast } from "react-hot-toast";
import { createInvoice, updateInvoice, sendInvoiceEmail } from "@/app/actions/invoices";
import { InvoicePDF } from "./InvoicePDF";

// Dynamically import react-pdf components to avoid Next.js hydration/SSR issues
const PDFDownloadLink = dynamic(
  () => import("@react-pdf/renderer").then((mod) => mod.PDFDownloadLink),
  { ssr: false }
);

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
  organization: {
    name: string;
    location: string | null;
  };
  nextInvoiceNumber: string;
  defaultBuyerName?: string;
  defaultPoNumber?: string;
  defaultLineItems?: Array<{ description: string; quantity: number; unitPrice: number }>;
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
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Form states
  const [invoiceNumber, setInvoiceNumber] = useState(initialInvoice?.invoiceNumber || nextInvoiceNumber);
  const [buyerName, setBuyerName] = useState(initialInvoice?.buyerName || defaultBuyerName);
  const [buyerEmail, setBuyerEmail] = useState(initialInvoice?.buyerEmail || "");
  const [poNumber, setPoNumber] = useState(initialInvoice?.poNumber || defaultPoNumber);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialInvoice?.orderId || "");
  const [currency, setCurrency] = useState(initialInvoice?.currency || "USD");
  const [dueDate, setDueDate] = useState(
    initialInvoice?.dueDate
      ? new Date(initialInvoice.dueDate).toISOString().split("T")[0]
      : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0] // default 14 days
  );
  
  // Factory/Bank Profile info
  const initialFactory = initialInvoice?.lineItems?.factory || {};
  const [factoryName, setFactoryName] = useState(initialFactory.name || organization.name);
  const [factoryAddress, setFactoryAddress] = useState(initialFactory.address || organization.location || "");
  const [factoryPhone, setFactoryPhone] = useState(initialFactory.phone || "");
  const [factoryEmail, setFactoryEmail] = useState(initialFactory.email || "");
  const [bankName, setBankName] = useState(initialFactory.bankName || "");
  const [accountTitle, setAccountTitle] = useState(initialFactory.accountTitle || "");
  const [iban, setIban] = useState(initialFactory.iban || "");

  // Line items
  const initialItems = initialInvoice?.lineItems?.items || defaultLineItems || [
    { description: "", quantity: 1, unitPrice: 0 },
  ];
  const [lineItems, setLineItems] = useState<Array<{ description: string; quantity: number; unitPrice: number }>>(initialItems);

  // Notes & terms
  const [notes, setNotes] = useState(initialInvoice?.notes || defaultNotes);
  const [paymentTerms, setPaymentTerms] = useState(initialInvoice?.paymentTerms || "50% Advance, 50% CAD");
  const [discount, setDiscount] = useState<number>(initialInvoice?.discount || 0);
  const [tax, setTax] = useState<number>(initialInvoice?.tax || 0);

  // Auto-fill form when linked order changes
  const handleOrderChange = (orderId: string) => {
    setSelectedOrderId(orderId);
    if (!orderId) return;

    const order = orders.find((o) => o.id === orderId);
    if (order) {
      setBuyerName(order.buyerName);
      setPoNumber(order.poNumber || "");
      setPaymentTerms(order.paymentTerms || "50% Advance, 50% CAD");
      
      // Map line items
      const items = order.lineItems.map((item) => ({
        description: `Style: ${item.styleName} (Code: ${item.itemCode})`,
        quantity: item.totalQty,
        unitPrice: item.unitPrice || 0,
      }));
      setLineItems(items.length > 0 ? items : [{ description: "", quantity: 1, unitPrice: 0 }]);
    }
  };

  // Line items functions
  const addLineItem = () => {
    setLineItems([...lineItems, { description: "", quantity: 1, unitPrice: 0 }]);
  };

  const removeLineItem = (index: number) => {
    const newItems = [...lineItems];
    newItems.splice(index, 1);
    setLineItems(newItems.length > 0 ? newItems : [{ description: "", quantity: 1, unitPrice: 0 }]);
  };

  const updateItem = (index: number, key: string, value: any) => {
    const newItems = [...lineItems];
    newItems[index] = {
      ...newItems[index],
      [key]: value,
    };
    setLineItems(newItems);
  };

  // Calculations
  const subtotal = lineItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice || 0), 0);
  const total = Math.max(0, subtotal - discount + tax);

  // Save draft
  const handleSave = async () => {
    if (!buyerName.trim()) {
      toast.error("Please enter a Buyer Name.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        buyerName,
        buyerEmail,
        poNumber,
        orderId: selectedOrderId || undefined,
        currency,
        lineItems,
        subtotal,
        discount,
        tax,
        total,
        notes,
        paymentTerms,
        dueDate,
        factoryName,
        factoryAddress,
        factoryPhone,
        factoryEmail,
        bankName,
        accountTitle,
        iban,
      };

      if (initialInvoice?.id) {
        await updateInvoice(initialInvoice.id, payload);
      } else {
        await createInvoice(payload);
      }

      router.push("/dashboard/invoices");
      router.refresh();
      toast.success("Invoice saved successfully!");
    } catch (e: any) {
      toast.error("Error saving invoice: " + e.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Send to buyer
  const handleSendEmail = async () => {
    if (!initialInvoice?.id) {
      toast.error("Please save the invoice as a draft first before sending.");
      return;
    }
    if (!buyerEmail.trim()) {
      toast.error("Please specify the Buyer Email to send the invoice.");
      return;
    }

    setSendingEmail(true);
    setEmailStatus(null);

    try {
      // First save current changes
      await updateInvoice(initialInvoice.id, {
        buyerName,
        buyerEmail,
        poNumber,
        orderId: selectedOrderId || undefined,
        currency,
        lineItems,
        subtotal,
        discount,
        tax,
        total,
        notes,
        paymentTerms,
        dueDate,
        factoryName,
        factoryAddress,
        factoryPhone,
        factoryEmail,
        bankName,
        accountTitle,
        iban,
      });

      const res = await sendInvoiceEmail(initialInvoice.id);
      if (res.success) {
        toast.success(`Invoice successfully sent to ${buyerEmail}`);
        setEmailStatus({ type: "success", message: `Invoice successfully sent to ${buyerEmail}` });
        router.refresh();
      } else {
        toast.error(res.error || "Failed to send email");
        setEmailStatus({ type: "error", message: res.error || "Failed to send email" });
      }
    } catch (e: any) {
      toast.error(e.message || "An unexpected error occurred");
      setEmailStatus({ type: "error", message: e.message || "An unexpected error occurred" });
    } finally {
      setSendingEmail(false);
    }
  };

  // PDF Download Object Data helper
  const pdfData = {
    invoiceNumber,
    buyerName,
    buyerEmail,
    poNumber,
    currency,
    lineItems,
    subtotal,
    discount,
    tax,
    total,
    notes,
    paymentTerms,
    dueDate,
    createdAt: initialInvoice?.createdAt || new Date(),
    factoryName,
    factoryAddress,
    factoryPhone,
    factoryEmail,
    bankName,
    accountTitle,
    iban,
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
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4 text-blue-600" />
            )}
            <span>Save Draft</span>
          </button>

          {initialInvoice && (
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-semibold shadow-sm transition-all text-sm"
              type="button"
            >
              <Printer className="h-4 w-4" />
              <span>Print Invoice</span>
            </button>
          )}

          {initialInvoice && (
            <div className="inline-flex">
              <PDFDownloadLink
                document={<InvoicePDF invoice={pdfData} />}
                fileName={`${invoiceNumber}.pdf`}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-sm transition-all text-sm"
              >
                {/* @ts-ignore */}
                {({ loading }) => (
                  <>
                    <Download className="h-4 w-4" />
                    <span>{loading ? "Generating..." : "Download PDF"}</span>
                  </>
                )}
              </PDFDownloadLink>
            </div>
          )}

          {initialInvoice && (
            <button
              onClick={handleSendEmail}
              disabled={sendingEmail}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm transition-all text-sm disabled:opacity-50"
            >
              {sendingEmail ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              <span>Send to Buyer</span>
            </button>
          )}
        </div>
      </div>

      {emailStatus && (
        <div
          className={`p-4 rounded-xl text-sm font-medium ${
            emailStatus.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
              : "bg-red-50 text-red-700 border border-red-100"
          }`}
        >
          {emailStatus.message}
        </div>
      )}

      {/* Forms & Live Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Left Panel: Inputs Form */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-sm max-h-[calc(100vh-140px)] overflow-y-auto pr-3">
          
          {/* Link Existing Order */}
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

          {/* Factory details (Editable) */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Factory Info</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Factory Name</label>
                <input
                  type="text"
                  value={factoryName}
                  onChange={(e) => setFactoryName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Phone</label>
                <input
                  type="text"
                  value={factoryPhone}
                  onChange={(e) => setFactoryPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Address</label>
                <input
                  type="text"
                  value={factoryAddress}
                  onChange={(e) => setFactoryAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Email</label>
                <input
                  type="email"
                  value={factoryEmail}
                  onChange={(e) => setFactoryEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Buyer details */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Buyer Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Buyer Company Name *</label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g. Zara USA"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Buyer Email</label>
                <input
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="e.g. buyer@zara.com"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Invoice Info */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Invoice Metadata</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Invoice Number</label>
                <input
                  type="text"
                  value={invoiceNumber}
                  disabled
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">PO Number</label>
                <input
                  type="text"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="PO-X123"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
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
                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-bold"
              >
                <Plus className="h-3 w-3" /> Add Item
              </button>
            </div>

            <div className="space-y-3">
              {lineItems.map((item, index) => (
                <div key={index} className="flex gap-3 items-end bg-slate-50 p-3 rounded-xl border border-slate-200 relative">
                  <div className="flex-1 space-y-1">
                    <label className="text-[10px] font-semibold text-slate-500">Description</label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(index, "description", e.target.value)}
                      placeholder="Garment style details..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="w-16 space-y-1 shrink-0">
                    <label className="text-[10px] font-semibold text-slate-500">Qty</label>
                    <input
                      type="number"
                      value={item.quantity}
                      min={1}
                      onChange={(e) => updateItem(index, "quantity", parseInt(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
                    />
                  </div>
                  <div className="w-24 space-y-1 shrink-0">
                    <label className="text-[10px] font-semibold text-slate-500">Price/Unit</label>
                    <input
                      type="number"
                      value={item.unitPrice}
                      min={0}
                      step={0.01}
                      onChange={(e) => updateItem(index, "unitPrice", parseFloat(e.target.value) || 0)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                    />
                  </div>
                  <div className="w-24 text-right pr-2 font-bold text-xs self-center text-slate-700 select-none">
                    {(item.quantity * item.unitPrice).toFixed(2)}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLineItem(index)}
                    className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Calculations Blocks */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3 max-w-sm ml-auto">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Subtotal:</span>
                <span className="font-semibold">{subtotal.toFixed(2)} {currency}</span>
              </div>
              <div className="flex justify-between items-center text-xs text-slate-600">
                <span>Discount ({currency}):</span>
                <input
                  type="number"
                  value={discount}
                  min={0}
                  step={1}
                  onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                  className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-between items-center text-xs text-slate-600">
                <span>Tax ({currency}):</span>
                <input
                  type="number"
                  value={tax}
                  min={0}
                  step={1}
                  onChange={(e) => setTax(parseFloat(e.target.value) || 0)}
                  className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-200 pt-2.5">
                <span>Total:</span>
                <span>{total.toFixed(2)} {currency}</span>
              </div>
            </div>
          </div>

          {/* Payment Terms & Bank info */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-1">Payment & Terms</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Bank Name</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. Standard Chartered Bank"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">Account Title</label>
                <input
                  type="text"
                  value={accountTitle}
                  onChange={(e) => setAccountTitle(e.target.value)}
                  placeholder="e.g. Alpha Textiles Ltd"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">IBAN / Account Number</label>
                <input
                  type="text"
                  value={iban}
                  onChange={(e) => setIban(e.target.value)}
                  placeholder="PK81SCBL0000001234567890"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Payment Terms</label>
                <textarea
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Additional Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Live Document-Styled Preview */}
        <div className="bg-slate-100 border border-slate-300 rounded-2xl p-6 shadow-inner max-h-[calc(100vh-140px)] overflow-y-auto flex justify-center">
          <div id="printable-invoice" className="bg-white w-[595px] min-h-[842px] p-10 shadow-lg text-slate-700 flex flex-col font-sans relative text-[11px] border border-slate-200 select-none">
            {/* Header */}
            <div className="flex justify-between border-b border-slate-200 pb-5 mb-5">
              <div>
                <h1 className="text-xl font-bold text-blue-800 tracking-tight">{factoryName || "FACTORY INVOICE"}</h1>
                {factoryAddress && <p className="text-slate-400 text-[10px] mt-1 max-w-[200px]">{factoryAddress}</p>}
              </div>
              <div className="text-right text-slate-400 text-[10px] space-y-0.5">
                {factoryPhone && <p>Phone: {factoryPhone}</p>}
                {factoryEmail && <p>Email: {factoryEmail}</p>}
              </div>
            </div>

            {/* Info and Address grid */}
            <div className="grid grid-cols-2 gap-8 mb-6">
              <div>
                <p className="font-bold text-slate-400 uppercase text-[9px] border-b border-slate-100 pb-1 mb-2">Bill To</p>
                <p className="font-bold text-slate-900 text-sm">{buyerName || "—"}</p>
                {buyerEmail && <p className="text-slate-500 mt-1">{buyerEmail}</p>}
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-400 uppercase text-[9px] border-b border-slate-100 pb-1 mb-2 text-right">Invoice Info</p>
                <div className="flex justify-end gap-3 mb-1">
                  <span className="font-bold text-slate-400">Invoice No:</span>
                  <span className="font-semibold text-slate-900 w-24 text-right">{invoiceNumber}</span>
                </div>
                <div className="flex justify-end gap-3 mb-1">
                  <span className="font-bold text-slate-400">Date:</span>
                  <span className="text-slate-800 w-24 text-right">{new Date().toLocaleDateString()}</span>
                </div>
                <div className="flex justify-end gap-3 mb-1">
                  <span className="font-bold text-slate-400">Due Date:</span>
                  <span className="text-slate-800 w-24 text-right">{dueDate ? new Date(dueDate).toLocaleDateString() : "—"}</span>
                </div>
                {poNumber && (
                  <div className="flex justify-end gap-3">
                    <span className="font-bold text-slate-400">PO Number:</span>
                    <span className="text-slate-800 w-24 text-right">{poNumber}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="flex-grow">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-blue-50 border-b border-blue-100 text-blue-800 font-bold">
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-center w-16">Qty</th>
                    <th className="py-2.5 px-3 text-right w-24">Price</th>
                    <th className="py-2.5 px-3 text-right w-24">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lineItems.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-3 font-medium text-slate-800">{item.description || "—"}</td>
                      <td className="py-3 px-3 text-center text-slate-600">{item.quantity}</td>
                      <td className="py-3 px-3 text-right text-slate-600">{item.unitPrice.toFixed(2)}</td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-800">{(item.quantity * item.unitPrice).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="flex justify-end mt-6 mb-6">
              <div className="w-48 space-y-1.5">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal:</span>
                  <span>{subtotal.toFixed(2)} {currency}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>Discount:</span>
                    <span>-{discount.toFixed(2)} {currency}</span>
                  </div>
                )}
                {tax > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>Tax:</span>
                    <span>{tax.toFixed(2)} {currency}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-blue-800 border-t border-blue-100 pt-2">
                  <span>Grand Total:</span>
                  <span>{total.toFixed(2)} {currency}</span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-auto border-t border-slate-200 pt-5 space-y-4">
              {paymentTerms && (
                <div>
                  <p className="font-bold text-slate-400 mb-1">Payment Terms</p>
                  <p className="text-slate-600 text-[10px]">{paymentTerms}</p>
                </div>
              )}

              {(bankName || accountTitle || iban) && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <p className="font-bold text-blue-800 mb-1 text-[10px]">Bank Transfer details</p>
                  <div className="grid grid-cols-3 gap-2 text-[9px] text-slate-600">
                    {bankName && <p><strong>Bank:</strong> {bankName}</p>}
                    {accountTitle && <p><strong>Title:</strong> {accountTitle}</p>}
                    {iban && <p className="col-span-2"><strong>Account/IBAN:</strong> {iban}</p>}
                  </div>
                </div>
              )}

              {notes && (
                <div>
                  <p className="font-bold text-slate-400 mb-0.5">Notes</p>
                  <p className="text-slate-500 text-[9px]">{notes}</p>
                </div>
              )}

              <p className="text-center text-slate-300 text-[9px] pt-4 font-semibold tracking-wide">
                Powered by Threadline
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
