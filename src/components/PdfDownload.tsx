"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import type { OfficeSummary, PrintableInvoice } from "@/lib/document-types";
import type { CostingSheet } from "@prisma/client";

type Props = { fileName: string; className: string } & (
  { invoice: PrintableInvoice } | { costingSheet: CostingSheet; organization: OfficeSummary }
);

// Capture the current form values on click. Never generate a PDF for each keystroke.
export default function PdfDownload(props: Props) {
  const [busy, setBusy] = useState(false);
  async function download() {
    if (busy) return;
    setBusy(true);
    try {
      const [{ pdf }, documentElement] = await Promise.all([
        import("@react-pdf/renderer"),
        "invoice" in props
          ? import("./InvoicePDF").then(({ InvoicePDF }) => <InvoicePDF invoice={props.invoice} />)
          : import("./CostingPDF").then(({ CostingPDF }) =>
              <CostingPDF costingSheet={props.costingSheet} organization={props.organization} />),
      ]);
      const blob = await pdf(documentElement).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = props.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      toast.error("Could not prepare the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <button type="button" className={props.className} disabled={busy} aria-busy={busy} onClick={download}>
    {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
    <span>{busy ? "Preparing PDF…" : "Download PDF"}</span>
  </button>;
}
