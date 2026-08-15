import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 30, fontSize: 10, fontFamily: 'Helvetica', color: '#1E293B' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 30 },
  factoryInfo: { width: '50%' },
  factoryName: { fontSize: 20, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 4 },
  factoryAddress: { fontSize: 10, color: '#475569', lineHeight: 1.4 },
  
  metaGrid: { width: '50%', paddingLeft: 20 },
  metaRow: { flexDirection: 'row', marginBottom: 4 },
  metaLabel: { width: 100, fontWeight: 'bold', color: '#475569', fontSize: 9 },
  metaValue: { flex: 1, color: '#0F172A', fontSize: 9 },
  
  consigneeBlock: { marginBottom: 30 },
  consigneeLabel: { fontWeight: 'bold', fontSize: 10, marginBottom: 4 },
  consigneeName: { fontSize: 12, fontWeight: 'bold', marginBottom: 2 },
  consigneePo: { fontSize: 10, fontWeight: 'bold' },
  
  table: { width: '100%', borderStyle: 'solid', borderWidth: 1, borderColor: '#CBD5E1', borderBottomWidth: 0, borderRightWidth: 0 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderBottomWidth: 1, borderColor: '#CBD5E1' },
  thItem: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', fontWeight: 'bold', fontSize: 9 },
  thDesc: { width: '40%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', fontWeight: 'bold', fontSize: 9 },
  thQty: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', fontWeight: 'bold', fontSize: 9, textAlign: 'center' },
  thPrice: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', fontWeight: 'bold', fontSize: 9, textAlign: 'right' },
  thTotal: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', fontWeight: 'bold', fontSize: 9, textAlign: 'right' },
  
  trRow: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#CBD5E1' },
  tdItem: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1' },
  tdDesc: { width: '40%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1' },
  tdQty: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', textAlign: 'center' },
  tdPrice: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', textAlign: 'right' },
  tdTotal: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', textAlign: 'right' },
  
  totalsRow: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC' },
  tdTotalLabel: { width: '55%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', textAlign: 'right', fontWeight: 'bold' },
  tdTotalQty: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', textAlign: 'center', fontWeight: 'bold' },
  tdTotalEmpty: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1' },
  tdTotalAmount: { width: '15%', padding: 5, borderRightWidth: 1, borderColor: '#CBD5E1', textAlign: 'right', fontWeight: 'bold' },

  summaryBlock: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  summaryTable: { width: 200, borderWidth: 1, borderColor: '#CBD5E1', borderBottomWidth: 0, borderRightWidth: 0 },
  summaryRow: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#CBD5E1', padding: 5 },
  summaryLabel: { flex: 1, fontWeight: 'bold' },
  summaryVal: { width: 80, textAlign: 'right' },
  
  footer: { marginTop: 30 },
  bankTitle: { fontSize: 10, fontWeight: 'bold', borderBottomWidth: 1, borderColor: '#0F172A', paddingBottom: 4, marginBottom: 8, width: 200 },
  bankRow: { flexDirection: 'row', marginBottom: 4 },
  bankLabel: { width: 100, fontWeight: 'bold', fontSize: 9 },
  bankValue: { flex: 1, fontSize: 9 },
  
  notesSection: { marginTop: 15 },
  notesTitle: { fontSize: 10, fontWeight: 'bold', marginBottom: 4 },
  notesText: { fontSize: 9, color: '#475569' },
  
  watermark: { marginTop: 40, textAlign: 'center', fontSize: 8, color: '#94A3B8' }
});

export function InvoicePDF({ invoice }: { invoice: any }) {
  const {
    invoiceNumber,
    buyerName,
    poNumber,
    currency,
    lineItems = [],
    total,
    discount = 0,
    discountLabel,
    tax = 0,
    notes,
    paymentTerms,
    dueDate,
    deliveryTerms,
    portOfLoading,
    factoryName,
    factoryAddress,
    bankBeneficiaryName,
    bankName,
    bankAccountNo,
    bankSwift,
    bankIban
  } = invoice;

  const totalQty = lineItems.reduce((acc: number, item: any) => acc + (item.quantity || 0), 0);
  const subtotal = invoice.subtotal ?? lineItems.reduce((acc: number, item: any) => acc + ((item.quantity || 0) * (item.unitPrice || 0)), 0);

  const formatDate = (d: any) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.factoryInfo}>
            <Text style={styles.factoryName}>{factoryName || "FACTORY INVOICE"}</Text>
            {factoryAddress && <Text style={styles.factoryAddress}>{factoryAddress}</Text>}
          </View>
          <View style={styles.metaGrid}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>INVOICE TYPE:</Text>
              <Text style={styles.metaValue}>PROFORMA INVOICE</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>INVOICE NO:</Text>
              <Text style={styles.metaValue}>{invoiceNumber}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>DATED:</Text>
              <Text style={styles.metaValue}>{formatDate(new Date())}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>PAYMENT TERMS:</Text>
              <Text style={styles.metaValue}>{paymentTerms || '—'}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>DELIVERY DATE:</Text>
              <Text style={styles.metaValue}>{formatDate(dueDate)}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>DELIVERY TERMS:</Text>
              <Text style={styles.metaValue}>{deliveryTerms || '—'}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>PORT OF LOADING:</Text>
              <Text style={styles.metaValue}>{portOfLoading || '—'}</Text>
            </View>
          </View>
        </View>

        {/* Consignee */}
        <View style={styles.consigneeBlock}>
          <Text style={styles.consigneeLabel}>CONSIGNEE:</Text>
          <Text style={styles.consigneeName}>{buyerName || '—'}</Text>
          {poNumber && <Text style={styles.consigneePo}>PO#{poNumber}</Text>}
        </View>

        {/* Table */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.thItem}>ITEM#</Text>
            <Text style={styles.thDesc}>PRODUCT / DESCRIPTION</Text>
            <Text style={styles.thQty}>QTY</Text>
            <Text style={styles.thPrice}>PRICE $</Text>
            <Text style={styles.thTotal}>TOTAL $</Text>
          </View>
          
          {lineItems.map((item: any, i: number) => (
            <View style={styles.trRow} key={i}>
              <Text style={styles.tdItem}>{item.itemCode || '—'}</Text>
              <Text style={styles.tdDesc}>{item.description || '—'}</Text>
              <Text style={styles.tdQty}>{item.quantity}</Text>
              <Text style={styles.tdPrice}>{(item.unitPrice || 0).toFixed(2)}</Text>
              <Text style={styles.tdTotal}>{((item.quantity || 0) * (item.unitPrice || 0)).toFixed(2)}</Text>
            </View>
          ))}
          
          <View style={styles.totalsRow}>
            <Text style={styles.tdTotalLabel}>GROSS TOTAL PRICE</Text>
            <Text style={styles.tdTotalQty}>{totalQty}</Text>
            <Text style={styles.tdTotalEmpty}></Text>
            <Text style={styles.tdTotalAmount}>{(subtotal || 0).toFixed(2)}</Text>
          </View>
        </View>

        {/* Summary (Subtotal, Discount, Tax, Net Payable Total) */}
        <View style={styles.summaryBlock}>
          <View style={styles.summaryTable}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>TOTAL PRICE (SUBTOTAL):</Text>
              <Text style={styles.summaryVal}>{(subtotal || 0).toFixed(2)} {currency}</Text>
            </View>
            {discount > 0 && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{discountLabel || "DISCOUNT:"}</Text>
                <Text style={styles.summaryVal}>-{discount.toFixed(2)} {currency}</Text>
              </View>
            )}
            {tax > 0 && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>TAX:</Text>
                <Text style={styles.summaryVal}>+{(tax || 0).toFixed(2)} {currency}</Text>
              </View>
            )}
            <View style={[styles.summaryRow, { borderTopWidth: 1, borderTopColor: "#000", paddingTop: 3, marginTop: 2 }]}>
              <Text style={[styles.summaryLabel, { fontWeight: "bold" }]}>NET PAYABLE TOTAL:</Text>
              <Text style={[styles.summaryVal, { fontWeight: "bold" }]}>{(total || 0).toFixed(2)} {currency}</Text>
            </View>
          </View>
        </View>

        {/* Bank & Footer */}
        <View style={styles.footer}>
          <Text style={styles.bankTitle}>BENEFICIARY AND BANK DETAILS:</Text>
          <View style={styles.bankRow}>
            <Text style={styles.bankLabel}>Beneficiary Name:</Text>
            <Text style={styles.bankValue}>{bankBeneficiaryName || '—'}</Text>
          </View>
          <View style={styles.bankRow}>
            <Text style={styles.bankLabel}>Bank Name:</Text>
            <Text style={styles.bankValue}>{bankName || '—'}</Text>
          </View>
          <View style={styles.bankRow}>
            <Text style={styles.bankLabel}>Account Number:</Text>
            <Text style={styles.bankValue}>{bankAccountNo || '—'}</Text>
          </View>
          <View style={styles.bankRow}>
            <Text style={styles.bankLabel}>SWIFT Code:</Text>
            <Text style={styles.bankValue}>{bankSwift || '—'}</Text>
          </View>
          <View style={styles.bankRow}>
            <Text style={styles.bankLabel}>IBAN:</Text>
            <Text style={styles.bankValue}>{bankIban || '—'}</Text>
          </View>
          
          {notes && (
            <View style={styles.notesSection}>
              <Text style={styles.notesTitle}>NOTES:</Text>
              <Text style={styles.notesText}>{notes}</Text>
            </View>
          )}

          <Text style={styles.watermark}>Powered by Threadline</Text>
        </View>
      </Page>
    </Document>
  );
}
