import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: {
    padding: 32,
    fontSize: 8.5,
    fontFamily: 'Helvetica',
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },

  // Top Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  headerLeft: {
    width: '48%',
  },
  factoryName: {
    fontSize: 18,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    color: '#0F172A',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  factoryAddress: {
    fontSize: 8.5,
    color: '#475569',
    lineHeight: 1.35,
    maxWidth: 210,
  },

  headerRight: {
    width: '50%',
  },
  metaGrid: {
    width: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    marginBottom: 3.5,
    alignItems: 'center',
  },
  metaLabel: {
    width: 100,
    fontWeight: 'bold',
    color: '#475569',
    fontSize: 8,
    textTransform: 'uppercase',
  },
  metaValue: {
    flex: 1,
    color: '#0F172A',
    fontSize: 8,
    fontWeight: 'bold',
  },

  // Consignee
  consigneeBlock: {
    marginBottom: 22,
  },
  consigneeLabel: {
    fontWeight: 'bold',
    fontSize: 8.5,
    color: '#0F172A',
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  consigneeName: {
    fontSize: 10.5,
    fontWeight: 'bold',
    color: '#0F172A',
  },
  consigneePO: {
    fontSize: 9.5,
    fontWeight: 'bold',
    color: '#0F172A',
    marginTop: 2,
  },

  // Line items Table
  table: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'solid',
  },
  thRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderBottomWidth: 1,
    borderColor: '#CBD5E1',
  },
  thItem: {
    width: '12%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    fontWeight: 'bold',
    fontSize: 8,
    color: '#0F172A',
  },
  thDesc: {
    width: '48%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    fontWeight: 'bold',
    fontSize: 8,
    color: '#0F172A',
  },
  thQty: {
    width: '12%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    fontWeight: 'bold',
    fontSize: 8,
    color: '#0F172A',
    textAlign: 'center',
  },
  thPrice: {
    width: '14%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    fontWeight: 'bold',
    fontSize: 8,
    color: '#0F172A',
    textAlign: 'right',
  },
  thTotal: {
    width: '14%',
    padding: 5,
    fontWeight: 'bold',
    fontSize: 8,
    color: '#0F172A',
    textAlign: 'right',
  },

  trRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'flex-start',
  },
  tdItem: {
    width: '12%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    fontSize: 8,
    color: '#334155',
  },
  tdDesc: {
    width: '48%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    fontSize: 8,
    color: '#0F172A',
    lineHeight: 1.3,
  },
  tdQty: {
    width: '12%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    textAlign: 'center',
    fontSize: 8,
    color: '#334155',
  },
  tdPrice: {
    width: '14%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    textAlign: 'right',
    fontSize: 8,
    color: '#334155',
  },
  tdTotal: {
    width: '14%',
    padding: 5,
    textAlign: 'right',
    fontSize: 8,
    fontWeight: 'bold',
    color: '#0F172A',
  },

  totalsRow: {
    flexDirection: 'row',
    borderTopWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  tdTotalLabel: {
    width: '60%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    textAlign: 'right',
    fontWeight: 'bold',
    fontSize: 8,
    color: '#0F172A',
  },
  tdTotalQty: {
    width: '12%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 8,
    color: '#0F172A',
  },
  tdTotalEmpty: {
    width: '14%',
    padding: 5,
    borderRightWidth: 1,
    borderColor: '#CBD5E1',
  },
  tdTotalAmount: {
    width: '14%',
    padding: 5,
    textAlign: 'right',
    fontWeight: 'bold',
    fontSize: 8,
    color: '#0F172A',
  },

  // Summary box
  summaryBlock: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  summaryTable: {
    width: 260,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 4.5,
    paddingHorizontal: 7,
  },
  summaryLabel: {
    flex: 1,
    fontWeight: 'bold',
    fontSize: 7.5,
    color: '#334155',
  },
  summaryVal: {
    width: 95,
    textAlign: 'right',
    fontWeight: 'bold',
    fontSize: 7.5,
    color: '#0F172A',
  },

  // Bank & Footer
  footer: {
    marginTop: 22,
  },
  bankTitle: {
    fontSize: 8.5,
    fontWeight: 'bold',
    color: '#0F172A',
    borderBottomWidth: 1,
    borderColor: '#0F172A',
    paddingBottom: 2,
    marginBottom: 6,
    alignSelf: 'flex-start',
    textTransform: 'uppercase',
  },
  bankRow: {
    flexDirection: 'row',
    marginBottom: 2.5,
  },
  bankLabel: {
    width: 120,
    fontWeight: 'bold',
    fontSize: 8,
    color: '#475569',
  },
  bankValue: {
    flex: 1,
    fontSize: 8,
    color: '#0F172A',
  },

  notesSection: {
    marginTop: 14,
  },
  notesTitle: {
    fontSize: 8.5,
    fontWeight: 'bold',
    color: '#0F172A',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  notesText: {
    fontSize: 8,
    color: '#334155',
    lineHeight: 1.35,
  },

  watermark: {
    marginTop: 24,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    textAlign: 'center',
    fontSize: 7.5,
    color: '#94A3B8',
  },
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
    factoryPhone,
    factoryEmail,
    bankBeneficiaryName,
    bankName,
    bankAccountNo,
    bankSwift,
    bankIban,
  } = invoice;

  const adjustments = Array.isArray(invoice.adjustments)
    ? invoice.adjustments
    : Array.isArray(invoice.lineItems?.adjustments)
    ? invoice.lineItems.adjustments
    : [];

  const paymentPercentage =
    typeof invoice.paymentPercentage === "number"
      ? invoice.paymentPercentage
      : typeof invoice.lineItems?.paymentPercentage === "number"
      ? invoice.lineItems.paymentPercentage
      : 100;

  const grandTotal =
    typeof invoice.grandTotal === "number"
      ? invoice.grandTotal
      : typeof invoice.lineItems?.grandTotal === "number"
      ? invoice.lineItems.grandTotal
      : total;

  const payableAmount =
    typeof invoice.payableAmount === "number"
      ? invoice.payableAmount
      : typeof invoice.lineItems?.payableAmount === "number"
      ? invoice.lineItems.payableAmount
      : total;

  const remainingBalance =
    typeof invoice.remainingBalance === "number"
      ? invoice.remainingBalance
      : typeof invoice.lineItems?.remainingBalance === "number"
      ? invoice.lineItems.remainingBalance
      : Math.max(0, grandTotal - payableAmount);

  const totalQty = lineItems.reduce((acc: number, item: any) => acc + (item.quantity || 0), 0);
  const subtotal = invoice.subtotal ?? lineItems.reduce((acc: number, item: any) => acc + ((item.quantity || 0) * (item.unitPrice || 0)), 0);

  const formatDate = (d: any) => {
    if (!d) return '—';
    const parsed = new Date(d);
    if (isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  };

  const invoiceTypeTitle =
    paymentPercentage < 100
      ? `PROFORMA INVOICE (${paymentPercentage}% ADVANCE)`
      : 'PROFORMA INVOICE';

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Top Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.factoryName}>{factoryName || 'FACTORY INVOICE'}</Text>
            {factoryAddress && <Text style={styles.factoryAddress}>{factoryAddress}</Text>}
            {factoryPhone && <Text style={styles.factoryAddress}>Tel: {factoryPhone}</Text>}
            {factoryEmail && <Text style={styles.factoryAddress}>Email: {factoryEmail}</Text>}
          </View>
          <View style={styles.headerRight}>
            <View style={styles.metaGrid}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>INVOICE TYPE:</Text>
                <Text style={styles.metaValue}>{invoiceTypeTitle}</Text>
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
        </View>

        {/* Consignee */}
        <View style={styles.consigneeBlock}>
          <Text style={styles.consigneeLabel}>CONSIGNEE:</Text>
          <Text style={styles.consigneeName}>{buyerName || '—'}</Text>
          {poNumber && <Text style={styles.consigneePO}>PO#{poNumber}</Text>}
        </View>

        {/* Line Items Table */}
        <View style={styles.table}>
          <View style={styles.thRow}>
            <Text style={styles.thItem}>ITEM#</Text>
            <Text style={styles.thDesc}>PRODUCT / DESCRIPTION</Text>
            <Text style={styles.thQty}>QTY</Text>
            <Text style={styles.thPrice}>PRICE $</Text>
            <Text style={styles.thTotal}>TOTAL $</Text>
          </View>

          {lineItems.map((item: any, idx: number) => (
            <View style={styles.trRow} key={idx} wrap={false}>
              <Text style={styles.tdItem}>{item.itemCode || '—'}</Text>
              <Text style={styles.tdDesc}>{item.description || '—'}</Text>
              <Text style={styles.tdQty}>{item.quantity}</Text>
              <Text style={styles.tdPrice}>{(item.unitPrice || 0).toFixed(2)}</Text>
              <Text style={styles.tdTotal}>{((item.quantity || 0) * (item.unitPrice || 0)).toFixed(2)}</Text>
            </View>
          ))}

          {/* Gross Total Row */}
          <View style={styles.totalsRow} wrap={false}>
            <Text style={styles.tdTotalLabel}>GROSS TOTAL PRICE</Text>
            <Text style={styles.tdTotalQty}>{totalQty}</Text>
            <Text style={styles.tdTotalEmpty}></Text>
            <Text style={styles.tdTotalAmount}>{(subtotal || 0).toFixed(2)}</Text>
          </View>
        </View>

        {/* Summary Breakdown (Total Price, Discount, Tax, Adjustments, Grand Total, Net Payable Total) */}
        <View style={styles.summaryBlock} wrap={false}>
          <View style={styles.summaryTable}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>TOTAL PRICE (SUBTOTAL):</Text>
              <Text style={styles.summaryVal}>{(subtotal || 0).toFixed(2)} {currency}</Text>
            </View>
            {discount > 0 && (
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryLabel, { color: '#047857' }]}>{discountLabel || 'DISCOUNT:'}</Text>
                <Text style={[styles.summaryVal, { color: '#047857' }]}>-{discount.toFixed(2)} {currency}</Text>
              </View>
            )}
            {tax > 0 && (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>TAX:</Text>
                <Text style={styles.summaryVal}>+{(tax || 0).toFixed(2)} {currency}</Text>
              </View>
            )}

            {/* Adjustments (+ / -) */}
            {adjustments.map((adj: any, idx: number) => {
              const val = Number(adj.amount || 0);
              if (val === 0 && !adj.description) return null;
              const isAdd = adj.type === 'ADD';
              return (
                <View
                  style={[
                    styles.summaryRow,
                    isAdd ? { backgroundColor: '#F0FDF4' } : { backgroundColor: '#FFF1F2' },
                  ]}
                  key={idx}
                >
                  <Text style={[styles.summaryLabel, { color: isAdd ? '#065F46' : '#9F1239', fontSize: 7 }]}>
                    {isAdd ? '+ ' : '- '}
                    {adj.description || (isAdd ? 'Additional Surcharge' : 'Deduction / Credit')}:
                  </Text>
                  <Text style={[styles.summaryVal, { color: isAdd ? '#065F46' : '#9F1239', fontSize: 7, fontWeight: 'bold' }]}>
                    {isAdd ? '+' : '-'}
                    {val.toFixed(2)} {currency}
                  </Text>
                </View>
              );
            })}

            {/* Grand Total Row */}
            <View style={[styles.summaryRow, { backgroundColor: '#F1F5F9', borderTopWidth: 1, borderColor: '#CBD5E1' }]}>
              <Text style={[styles.summaryLabel, { fontWeight: 'bold', fontSize: 8, color: '#0F172A' }]}>
                GRAND TOTAL (100%):
              </Text>
              <Text style={[styles.summaryVal, { fontWeight: 'bold', fontSize: 8, color: '#0F172A' }]}>
                {(grandTotal || 0).toFixed(2)} {currency}
              </Text>
            </View>

            {/* Payment Percentage Due / Remaining Balance */}
            {paymentPercentage < 100 ? (
              <>
                <View
                  style={[
                    styles.summaryRow,
                    {
                      backgroundColor: '#047857',
                      paddingTop: 5,
                      paddingBottom: 5,
                      borderBottomWidth: 0,
                    },
                  ]}
                >
                  <Text style={[styles.summaryLabel, { color: '#FFFFFF', fontWeight: 'bold', fontSize: 8.5 }]}>
                    AMOUNT DUE NOW ({paymentPercentage}%):
                  </Text>
                  <Text style={[styles.summaryVal, { color: '#FFFFFF', fontWeight: 'bold', fontSize: 8.5 }]}>
                    {(payableAmount || 0).toFixed(2)} {currency}
                  </Text>
                </View>
                <View
                  style={[
                    styles.summaryRow,
                    {
                      backgroundColor: '#FEF3C7',
                      paddingTop: 4,
                      paddingBottom: 4,
                      borderBottomWidth: 0,
                    },
                  ]}
                >
                  <Text style={[styles.summaryLabel, { color: '#78350F', fontSize: 7.5, fontWeight: 'bold' }]}>
                    REMAINING BALANCE ({100 - paymentPercentage}%):
                  </Text>
                  <Text style={[styles.summaryVal, { color: '#78350F', fontSize: 7.5, fontWeight: 'bold' }]}>
                    {(remainingBalance || 0).toFixed(2)} {currency}
                  </Text>
                </View>
              </>
            ) : (
              <View
                style={[
                  styles.summaryRow,
                  {
                    backgroundColor: '#0F172A',
                    paddingTop: 5,
                    paddingBottom: 5,
                    borderBottomWidth: 0,
                  },
                ]}
              >
                <Text style={[styles.summaryLabel, { color: '#FFFFFF', fontWeight: 'bold', fontSize: 8.5 }]}>
                  NET PAYABLE TOTAL:
                </Text>
                <Text style={[styles.summaryVal, { color: '#FFFFFF', fontWeight: 'bold', fontSize: 8.5 }]}>
                  {(total || 0).toFixed(2)} {currency}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Bank & Footer */}
        <View style={styles.footer} wrap={false}>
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
