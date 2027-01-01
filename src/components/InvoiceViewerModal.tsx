"use client";

import { readInvoice } from "@/lib/document-types";
import React from "react";
import { X, Printer } from "lucide-react";

interface InvoiceViewerModalProps {
  invoice: import("@/lib/document-types").InvoiceView;
  organization?: import("@/lib/document-types").OfficeSummary | null;
  onClose: () => void;
}

export function InvoiceViewerModal({
  invoice,
  organization,
  onClose,
}: InvoiceViewerModalProps) {
  if (!invoice) return null;

  const snapshot = readInvoice(invoice.lineItems);
  const items = Array.isArray(snapshot?.items)
    ? snapshot.items
    : [];

  const adjustments = Array.isArray(snapshot?.adjustments)
    ? snapshot.adjustments
    : Array.isArray(invoice.adjustments)
    ? invoice.adjustments
    : [];

  const paymentPercentage =
    typeof snapshot?.paymentPercentage === "number"
      ? snapshot.paymentPercentage
      : typeof invoice.paymentPercentage === "number"
      ? invoice.paymentPercentage
      : 100;

  const grandTotal =
    typeof snapshot?.grandTotal === "number"
      ? snapshot.grandTotal
      : typeof invoice.grandTotal === "number"
      ? invoice.grandTotal
      : Number(invoice.total || 0);

  const payableAmount =
    typeof snapshot?.payableAmount === "number"
      ? snapshot.payableAmount
      : typeof invoice.payableAmount === "number"
      ? invoice.payableAmount
      : Number(invoice.total || 0);

  const remainingBalance =
    typeof snapshot?.remainingBalance === "number"
      ? snapshot.remainingBalance
      : typeof invoice.remainingBalance === "number"
      ? invoice.remainingBalance
      : Math.max(0, grandTotal - payableAmount);

  const bank: Partial<import("@prisma/client").Organization> = snapshot?.bankDetails || organization || {};

  const handlePrint = () => {
    window.print();
  };

  const statusColor =
    invoice.status === "PAID"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : invoice.status === "SENT"
      ? "bg-blue-50 text-blue-700 border-blue-200"
      : "bg-zinc-100 text-zinc-700 border-zinc-200";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 sm:p-6 overflow-y-auto backdrop-blur-xs">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-zinc-200 flex flex-col max-h-[90vh] overflow-hidden my-auto">
        {/* Header Action Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 bg-zinc-50/70 shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold text-zinc-500 uppercase tracking-wider">
              INVOICE PREVIEW
            </span>
            <span className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${statusColor}`}>
              {invoice.status || "DRAFT"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-zinc-200/80 text-zinc-500 hover:text-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Body */}
        <div className="p-8 sm:p-10 overflow-y-auto print:p-0 print:overflow-visible font-sans text-zinc-900 bg-white" id="printable-invoice">
          {/* Top Banner: Factory / Supplier Info & Invoice Meta */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-zinc-200 pb-6 mb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-[#8BC53D] flex items-center justify-center font-black text-sm text-[#011207]">
                  T
                </div>
                <h1 className="text-xl font-black tracking-tight text-zinc-950">
                  {organization?.name || "Supplier Factory"}
                </h1>
              </div>
              {organization?.location && (
                <p className="text-xs text-zinc-500 font-mono mt-1">
                  {organization.location}
                </p>
              )}
              <p className="text-[11px] text-zinc-400 font-mono mt-0.5">
                Threadline Verified Supplier
              </p>
            </div>

            <div className="text-left sm:text-right">
              <h2 className="text-2xl font-mono font-bold text-zinc-900 tracking-tight">
                {invoice.invoiceNumber}
              </h2>
              <div className="mt-2 space-y-1 text-xs font-mono text-zinc-600">
                <div>
                  <span className="text-zinc-400">Issue Date: </span>
                  <span className="font-semibold text-zinc-800">
                    {invoice.createdAt ? new Date(invoice.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "—"}
                  </span>
                </div>
                {invoice.dueDate && !isNaN(new Date(invoice.dueDate).getTime()) && (
                  <div>
                    <span className="text-zinc-400">Due Date: </span>
                    <span className="font-semibold text-zinc-800">
                      {new Date(invoice.dueDate).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                    </span>
                  </div>
                )}
                {invoice.poNumber && (
                  <div>
                    <span className="text-zinc-400">PO Number: </span>
                    <span className="font-semibold text-emerald-700">PO #{invoice.poNumber}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Billed To / Terms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 rounded-xl bg-zinc-50 border border-zinc-100 mb-6 text-xs">
            <div>
              <div className="font-mono text-[10px] text-zinc-400 uppercase tracking-widest mb-1">
                BILLED TO (BUYER)
              </div>
              <div className="font-bold text-zinc-900 text-sm">{invoice.buyerName}</div>
              {invoice.buyerEmail && (
                <div className="font-mono text-zinc-500 mt-0.5">{invoice.buyerEmail}</div>
              )}
            </div>

            <div className="space-y-1 sm:text-right font-mono">
              <div className="text-[10px] text-zinc-400 uppercase tracking-widest mb-1">
                TERMS & SHIPPING
              </div>
              {invoice.paymentTerms && (
                <div>
                  <span className="text-zinc-500">Payment Terms: </span>
                  <span className="font-bold text-zinc-800">{invoice.paymentTerms}</span>
                </div>
              )}
              {invoice.deliveryTerms && (
                <div>
                  <span className="text-zinc-500">Incoterms: </span>
                  <span className="font-bold text-zinc-800">{invoice.deliveryTerms}</span>
                </div>
              )}
              {invoice.portOfLoading && (
                <div>
                  <span className="text-zinc-500">Port of Loading: </span>
                  <span className="font-bold text-zinc-800">{invoice.portOfLoading}</span>
                </div>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto mb-6">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 font-mono text-[11px] text-zinc-500 uppercase">
                  <th className="py-2.5 px-3">Item / Description</th>
                  <th className="py-2.5 px-3 text-right">Quantity</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 px-3 text-center text-zinc-400 font-mono">
                      No line items specified.
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx: number) => (
                    <tr key={idx} className="hover:bg-zinc-50/50">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-zinc-900">
                          {item.styleName || item.description || `Line Item #${idx + 1}`}
                        </div>
                        {item.itemCode && (
                          <div className="text-[11px] font-mono text-zinc-400">
                            Code: {item.itemCode}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-medium text-zinc-800">
                        {Number(item.totalQty || item.quantity || 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-zinc-600">
                        ${Number(item.unitPrice || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-zinc-900">
                        ${Number((item.totalQty || item.quantity || 0) * (item.unitPrice || 0)).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="avoid-break flex flex-col sm:flex-row justify-between items-start gap-6 border-t border-zinc-200 pt-6">
            {/* Bank Details */}
            <div className="text-xs space-y-1.5 max-w-sm">
              <div className="font-mono text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2">
                REMITTANCE INSTRUCTIONS
              </div>
              {bank.bankBeneficiaryName && (
                <div className="font-mono">
                  <span className="text-zinc-400">Beneficiary: </span>
                  <span className="font-semibold text-zinc-800">{bank.bankBeneficiaryName}</span>
                </div>
              )}
              {bank.bankName && (
                <div className="font-mono">
                  <span className="text-zinc-400">Bank: </span>
                  <span className="font-semibold text-zinc-800">{bank.bankName}</span>
                </div>
              )}
              {bank.bankAccountNo && (
                <div className="font-mono">
                  <span className="text-zinc-400">Account #: </span>
                  <span className="font-semibold text-zinc-800">{bank.bankAccountNo}</span>
                </div>
              )}
              {bank.bankIban && (
                <div className="font-mono">
                  <span className="text-zinc-400">IBAN: </span>
                  <span className="font-semibold text-zinc-800">{bank.bankIban}</span>
                </div>
              )}
              {bank.bankSwift && (
                <div className="font-mono">
                  <span className="text-zinc-400">SWIFT/BIC: </span>
                  <span className="font-semibold text-zinc-800">{bank.bankSwift}</span>
                </div>
              )}
            </div>

            {/* Price Calculations */}
            <div className="w-full sm:w-80 space-y-2 text-xs font-mono">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal:</span>
                <span className="font-medium">${Number(invoice.subtotal || 0).toFixed(2)}</span>
              </div>
              {invoice.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount:</span>
                  <span>-${Number(invoice.discount || 0).toFixed(2)}</span>
                </div>
              )}
              {invoice.tax > 0 && (
                <div className="flex justify-between text-zinc-600">
                  <span>Tax:</span>
                  <span>+${Number(invoice.tax || 0).toFixed(2)}</span>
                </div>
              )}

              {/* Adjustments (+ / -) */}
              {adjustments.map((adj, i: number) => {
                const val = Number(adj.amount || 0);
                if (val === 0 && !adj.description) return null;
                const isAdd = adj.type === "ADD";
                return (
                  <div key={i} className={`flex justify-between ${isAdd ? "text-emerald-700" : "text-rose-700"}`}>
                    <span className="truncate pr-2">{isAdd ? "+ " : "- "}{adj.description || (isAdd ? "Surcharge" : "Deduction")}:</span>
                    <span>{isAdd ? "+" : "-"}${val.toFixed(2)}</span>
                  </div>
                );
              })}

              <div className="border-t border-zinc-200 pt-1.5 flex justify-between font-bold text-zinc-900">
                <span>Grand Total (100%):</span>
                <span>{grandTotal.toFixed(2)} {invoice.currency || "USD"}</span>
              </div>

              {paymentPercentage < 100 ? (
                <>
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex justify-between font-extrabold text-emerald-800 text-xs">
                    <span>Due This Invoice ({paymentPercentage}%):</span>
                    <span>{payableAmount.toFixed(2)} {invoice.currency || "USD"}</span>
                  </div>
                  <div className="flex justify-between text-amber-700 text-[11px] px-1">
                    <span>Remaining Balance ({100 - paymentPercentage}%):</span>
                    <span>{remainingBalance.toFixed(2)} {invoice.currency || "USD"}</span>
                  </div>
                </>
              ) : (
                <div className="border-t border-zinc-200 pt-2 flex justify-between text-sm font-bold text-zinc-950">
                  <span>Total Due:</span>
                  <span className="font-mono text-emerald-800">
                    {Number(invoice.total || 0).toFixed(2)} {invoice.currency || "USD"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          {invoice.notes && (
            <div className="mt-8 pt-4 border-t border-zinc-100 text-xs text-zinc-500">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                NOTES
              </p>
              <p className="whitespace-pre-line leading-relaxed">{invoice.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
