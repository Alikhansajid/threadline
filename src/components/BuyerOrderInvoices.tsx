"use client";

import React, { useState } from "react";
import { Receipt, Printer } from "lucide-react";
import { InvoiceViewerModal } from "./InvoiceViewerModal";

interface BuyerOrderInvoicesProps {
  invoices: import("@/lib/document-types").InvoiceView[];
  organization: import("@/lib/document-types").OfficeSummary;
}

export function BuyerOrderInvoices({ invoices, organization }: BuyerOrderInvoicesProps) {
  const [activeInvoice, setActiveInvoice] = useState<import("@/lib/document-types").InvoiceView | null>(null);

  return (
    <div className="bg-white rounded-3xl border border-zinc-200/80 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-zinc-950 text-base flex items-center gap-2">
          <Receipt className="h-4.5 w-4.5 text-emerald-600" />
          Commercial Invoices & Billing
        </h3>
        <span className="text-[10px] font-mono text-zinc-400 uppercase">
          {invoices.length} INVOICE{invoices.length === 1 ? "" : "S"}
        </span>
      </div>

      {invoices.length === 0 ? (
        <p className="text-xs text-zinc-400 font-mono py-4 text-center">
          No invoices issued by factory for this order yet.
        </p>
      ) : (
        <div className="space-y-3">
          {invoices.map((inv) => (
            <div
              key={inv.id}
              className="p-4 rounded-2xl bg-[#FAFAFA] border border-zinc-200/80 flex items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold text-zinc-950 font-mono">{inv.invoiceNumber}</p>
                  <span
                    className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                      inv.status === "PAID"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : inv.status === "SENT"
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "bg-zinc-100 text-zinc-600 border-zinc-200"
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>
                <div className="text-[10px] text-zinc-400 font-mono flex items-center gap-2">
                  <span>Issued: {new Date(inv.createdAt).toLocaleDateString()}</span>
                  {inv.dueDate && (
                    <span>&bull; Due: {new Date(inv.dueDate).toLocaleDateString()}</span>
                  )}
                </div>
              </div>

              <div className="text-right flex items-center gap-3">
                <span className="text-xs font-bold font-mono text-zinc-900">
                  ${Number(inv.total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} {inv.currency || "USD"}
                </span>

                <button
                  type="button"
                  onClick={() => setActiveInvoice(inv)}
                  className="p-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors shrink-0 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  title="View and print commercial invoice"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Print / PDF</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeInvoice && (
        <InvoiceViewerModal
          invoice={activeInvoice}
          organization={organization}
          onClose={() => setActiveInvoice(null)}
        />
      )}
    </div>
  );
}
