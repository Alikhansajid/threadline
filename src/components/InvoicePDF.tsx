import React from "react";
import { Document, Page, Text, View, StyleSheet, Font } from "@react-pdf/renderer";

// Define styling
const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: "#334155",
    lineHeight: 1.5,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingBottom: 20,
    marginBottom: 20,
  },
  factoryTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1E40AF",
  },
  factoryDetails: {
    textAlign: "right",
    fontSize: 9,
    color: "#64748B",
  },
  detailsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  detailsBlock: {
    width: "45%",
  },
  blockTitle: {
    fontSize: 9,
    fontWeight: "bold",
    textTransform: "uppercase",
    color: "#64748B",
    marginBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 3,
  },
  metaContainer: {
    width: "45%",
    textAlign: "right",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 4,
  },
  metaLabel: {
    fontWeight: "bold",
    width: 100,
    textAlign: "right",
    marginRight: 10,
    color: "#64748B",
  },
  metaValue: {
    width: 100,
    textAlign: "right",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#EFF6FF",
    borderBottomWidth: 1,
    borderBottomColor: "#BFDBFE",
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontWeight: "bold",
    color: "#1E40AF",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  colDesc: {
    flex: 4,
  },
  colQty: {
    flex: 1,
    textAlign: "center",
  },
  colPrice: {
    flex: 1.5,
    textAlign: "right",
  },
  colTotal: {
    flex: 1.5,
    textAlign: "right",
  },
  totalsContainer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 15,
    marginBottom: 20,
  },
  totalsBlock: {
    width: "40%",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
  },
  grandTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: "#BFDBFE",
    marginTop: 5,
    fontWeight: "bold",
    fontSize: 12,
    color: "#1E40AF",
  },
  footerSection: {
    marginTop: "auto",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 15,
  },
  notesBlock: {
    marginBottom: 10,
  },
  bankBlock: {
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  poweredBy: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 8,
    marginTop: 15,
  },
});

interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

interface InvoicePDFProps {
  invoice: {
    invoiceNumber: string;
    buyerName: string;
    buyerEmail?: string | null;
    poNumber?: string | null;
    currency: string;
    lineItems: any; // InvoiceItem[]
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    notes?: string | null;
    paymentTerms?: string | null;
    dueDate?: any;
    createdAt?: any;
    factoryName?: string;
    factoryAddress?: string;
    factoryPhone?: string;
    factoryEmail?: string;
    bankName?: string;
    accountTitle?: string;
    iban?: string;
  };
}

export const InvoicePDF: React.FC<InvoicePDFProps> = ({ invoice }) => {
  const items = Array.isArray(invoice.lineItems) ? (invoice.lineItems as InvoiceItem[]) : [];
  
  // Format dates
  const formatDate = (dateInput: any) => {
    if (!dateInput) return "N/A";
    const date = new Date(dateInput);
    return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.factoryTitle}>{invoice.factoryName || "FACTORY INVOICE"}</Text>
            {invoice.factoryAddress && <Text style={{ color: "#64748B", fontSize: 9, marginTop: 4 }}>{invoice.factoryAddress}</Text>}
          </View>
          <View style={styles.factoryDetails}>
            {invoice.factoryPhone && <Text>Phone: {invoice.factoryPhone}</Text>}
            {invoice.factoryEmail && <Text>Email: {invoice.factoryEmail}</Text>}
          </View>
        </View>

        {/* Details Section */}
        <View style={styles.detailsContainer}>
          <View style={styles.detailsBlock}>
            <Text style={styles.blockTitle}>Bill To</Text>
            <Text style={{ fontWeight: "bold", fontSize: 11, color: "#1E293B" }}>{invoice.buyerName}</Text>
            {invoice.buyerEmail && <Text style={{ color: "#64748B", marginTop: 2 }}>{invoice.buyerEmail}</Text>}
          </View>
          <View style={styles.metaContainer}>
            <Text style={styles.blockTitle}>Invoice Info</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Invoice No:</Text>
              <Text style={styles.metaValue}>{invoice.invoiceNumber}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Date:</Text>
              <Text style={styles.metaValue}>{formatDate(invoice.createdAt || new Date())}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Due Date:</Text>
              <Text style={styles.metaValue}>{formatDate(invoice.dueDate)}</Text>
            </View>
            {invoice.poNumber && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>PO Number:</Text>
                <Text style={styles.metaValue}>{invoice.poNumber}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Items Table */}
        <View>
          <View style={styles.tableHeader}>
            <Text style={styles.colDesc}>Description</Text>
            <Text style={styles.colQty}>Qty</Text>
            <Text style={styles.colPrice}>Unit Price ({invoice.currency})</Text>
            <Text style={styles.colTotal}>Total ({invoice.currency})</Text>
          </View>

          {items.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={styles.colDesc}>{item.description}</Text>
              <Text style={styles.colQty}>{item.quantity}</Text>
              <Text style={styles.colPrice}>{Number(item.unitPrice).toFixed(2)}</Text>
              <Text style={styles.colTotal}>{(item.quantity * item.unitPrice).toFixed(2)}</Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={styles.totalsContainer}>
          <View style={styles.totalsBlock}>
            <View style={styles.totalRow}>
              <Text style={{ color: "#64748B" }}>Subtotal:</Text>
              <Text>{invoice.subtotal.toFixed(2)} {invoice.currency}</Text>
            </View>
            {invoice.discount > 0 && (
              <View style={styles.totalRow}>
                <Text style={{ color: "#64748B" }}>Discount:</Text>
                <Text>-{invoice.discount.toFixed(2)} {invoice.currency}</Text>
              </View>
            )}
            {invoice.tax > 0 && (
              <View style={styles.totalRow}>
                <Text style={{ color: "#64748B" }}>Tax:</Text>
                <Text>{invoice.tax.toFixed(2)} {invoice.currency}</Text>
              </View>
            )}
            <View style={styles.grandTotalRow}>
              <Text>Total:</Text>
              <Text>{invoice.total.toFixed(2)} {invoice.currency}</Text>
            </View>
          </View>
        </View>

        {/* Payment Terms & Bank Details */}
        <View style={styles.footerSection}>
          {invoice.paymentTerms && (
            <View style={styles.notesBlock}>
              <Text style={{ fontWeight: "bold", color: "#64748B", marginBottom: 3 }}>Payment Terms</Text>
              <Text style={{ color: "#475569", fontSize: 9 }}>{invoice.paymentTerms}</Text>
            </View>
          )}

          {(invoice.bankName || invoice.accountTitle || invoice.iban) && (
            <View style={styles.bankBlock}>
              <Text style={{ fontWeight: "bold", color: "#1E40AF", marginBottom: 4, fontSize: 9 }}>Bank Transfer Details</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 15, fontSize: 8.5 }}>
                {invoice.bankName && <Text><Text style={{ fontWeight: "bold" }}>Bank:</Text> {invoice.bankName}</Text>}
                {invoice.accountTitle && <Text><Text style={{ fontWeight: "bold" }}>Title:</Text> {invoice.accountTitle}</Text>}
                {invoice.iban && <Text><Text style={{ fontWeight: "bold" }}>Account/IBAN:</Text> {invoice.iban}</Text>}
              </View>
            </View>
          )}

          {invoice.notes && (
            <View style={{ marginTop: 10 }}>
              <Text style={{ fontWeight: "bold", color: "#64748B", marginBottom: 2 }}>Notes</Text>
              <Text style={{ color: "#475569", fontSize: 8.5 }}>{invoice.notes}</Text>
            </View>
          )}

          <Text style={styles.poweredBy}>Powered by Threadline</Text>
        </View>
      </Page>
    </Document>
  );
};
