import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#334155",
    lineHeight: 1.4,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1.5,
    borderBottomColor: "#1E40AF",
    paddingBottom: 15,
    marginBottom: 20,
  },
  titleBlock: {
    flexDirection: "column",
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1E40AF",
  },
  sheetSubtitle: {
    fontSize: 9,
    color: "#64748B",
    marginTop: 2,
  },
  factoryInfo: {
    textAlign: "right",
  },
  factoryName: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#1E40AF",
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#1E40AF",
    backgroundColor: "#F1F5F9",
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginTop: 15,
    marginBottom: 8,
  },
  gridTwo: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  gridCol: {
    width: "48%",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingVertical: 3,
  },
  metaLabel: {
    fontWeight: "bold",
    color: "#64748B",
  },
  metaValue: {
    textAlign: "right",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#EFF6FF",
    borderBottomWidth: 1,
    borderBottomColor: "#BFDBFE",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontWeight: "bold",
    color: "#1E40AF",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  colName: {
    flex: 3,
  },
  colQty: {
    flex: 1,
    textAlign: "center",
  },
  colUnit: {
    flex: 1,
    textAlign: "center",
  },
  colRate: {
    flex: 1.5,
    textAlign: "right",
  },
  colTotal: {
    flex: 1.5,
    textAlign: "right",
  },
  outputCard: {
    marginTop: 20,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 6,
    padding: 12,
  },
  outputTitle: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#1E40AF",
    borderBottomWidth: 1,
    borderBottomColor: "#BFDBFE",
    paddingBottom: 6,
    marginBottom: 8,
  },
  outputGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  outputItem: {
    width: "48%",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: "#E2EFFE",
  },
  grandCostRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#93C5FD",
    marginTop: 8,
    paddingTop: 8,
  },
  grandCostLabel: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#1E40AF",
  },
  grandCostValue: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#1E40AF",
  },
  poweredBy: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 8,
    marginTop: "auto",
    paddingTop: 20,
  },
});

interface CostingPDFProps {
  sheet: {
    styleName: string;
    description?: string | null;
    quantity: number;
    targetPrice?: number | null;
    components: any; // CostingComponents
    totalCostPerUnit: number;
    suggestedPrice?: number | null;
    marginPercent: number;
    profitPerUnit?: number | null;
    createdAt?: any;
    factoryName?: string;
  };
}

export const CostingPDF: React.FC<CostingPDFProps> = ({ sheet }) => {
  const comp = sheet.components || {};
  const fabrics = Array.isArray(comp.fabrics) ? comp.fabrics : [];
  const trims = Array.isArray(comp.trims) ? comp.trims : [];
  const processing = comp.processing || {};
  const overhead = comp.overhead || {};

  // Formatter helpers
  const formatCurrency = (val: any) => {
    const num = Number(val);
    return isNaN(num) ? "0.00" : num.toFixed(2);
  };

  const totalFabricCost = fabrics.reduce((sum: number, f: any) => sum + (Number(f.weight) * Number(f.rate) || 0), 0);
  const totalTrimCost = trims.reduce((sum: number, t: any) => sum + (Number(t.qty) * Number(t.rate) || 0), 0);
  
  const processItems = [
    { name: "Cutting", val: processing.cutting },
    { name: "Stitching", val: processing.stitching },
    { name: "Printing/Embroidery", val: processing.printing },
    { name: "Washing", val: processing.washing },
    { name: "Finishing", val: processing.finishing },
  ].filter(p => Number(p.val) > 0);
  const totalProcessCost = processItems.reduce((sum, p) => sum + Number(p.val), 0);

  const totalMaterialCost = totalFabricCost + totalTrimCost;

  // Overhead items
  const baseOverhead = Number(overhead.packing || 0) + Number(overhead.freight || 0);
  const totalCostBeforeBankAndAgent = totalMaterialCost + totalProcessCost + baseOverhead;
  
  const bankChargesAmount = totalCostBeforeBankAndAgent * (Number(overhead.bankChargesPercent || 0) / 100);
  const agentCommissionAmount = totalCostBeforeBankAndAgent * (Number(overhead.agentCommissionPercent || 0) / 100);
  const totalOverhead = baseOverhead + bankChargesAmount + agentCommissionAmount;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <Text style={styles.sheetTitle}>Costing & Margin Sheet</Text>
            <Text style={styles.sheetSubtitle}>Style: {sheet.styleName}</Text>
          </View>
          <View style={styles.factoryInfo}>
            <Text style={styles.factoryName}>{sheet.factoryName || "Threadline Partner"}</Text>
            <Text style={{ color: "#64748B", fontSize: 8 }}>Date: {new Date(sheet.createdAt || Date.now()).toLocaleDateString()}</Text>
          </View>
        </View>

        {/* Style Summary */}
        <View style={styles.gridTwo}>
          <View style={styles.gridCol}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Style Name:</Text>
              <Text style={styles.metaValue}>{sheet.styleName}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Order Qty:</Text>
              <Text style={styles.metaValue}>{sheet.quantity.toLocaleString()} units</Text>
            </View>
          </View>
          <View style={styles.gridCol}>
            {sheet.targetPrice && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Target Price:</Text>
                <Text style={styles.metaValue}>${formatCurrency(sheet.targetPrice)}</Text>
              </View>
            )}
            {sheet.description && (
              <View style={{ marginTop: 4 }}>
                <Text style={styles.metaLabel}>Description:</Text>
                <Text style={{ color: "#334155", fontSize: 8, marginTop: 2 }}>{sheet.description}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Fabric Costs */}
        {fabrics.length > 0 && (
          <View>
            <Text style={styles.sectionTitle}>Fabric Components</Text>
            <View style={styles.tableHeader}>
              <Text style={styles.colName}>Fabric Type</Text>
              <Text style={styles.colQty}>Weight/Gmt</Text>
              <Text style={styles.colUnit}>Unit</Text>
              <Text style={styles.colRate}>Rate</Text>
              <Text style={styles.colTotal}>Total</Text>
            </View>
            {fabrics.map((f: any, i: number) => (
              <View key={i} style={styles.tableRow}>
                <Text style={styles.colName}>{f.fabricType}</Text>
                <Text style={styles.colQty}>{f.weight}</Text>
                <Text style={styles.colUnit}>{f.unit}</Text>
                <Text style={styles.colRate}>${formatCurrency(f.rate)}</Text>
                <Text style={styles.colTotal}>${formatCurrency(Number(f.weight) * Number(f.rate))}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Trims & Accessories */}
        {trims.length > 0 && (
          <View>
            <Text style={styles.sectionTitle}>Trims & Accessories</Text>
            <View style={styles.tableHeader}>
              <Text style={styles.colName}>Item Description</Text>
              <Text style={styles.colQty}>Qty/Gmt</Text>
              <Text style={styles.colUnit}>Unit</Text>
              <Text style={styles.colRate}>Unit Price</Text>
              <Text style={styles.colTotal}>Total</Text>
            </View>
            {trims.map((t: any, i: number) => (
              <View key={i} style={styles.tableRow}>
                <Text style={styles.colName}>{t.item}</Text>
                <Text style={styles.colQty}>{t.qty}</Text>
                <Text style={styles.colUnit}>{t.unit || "pcs"}</Text>
                <Text style={styles.colRate}>${formatCurrency(t.rate)}</Text>
                <Text style={styles.colTotal}>${formatCurrency(Number(t.qty) * Number(t.rate))}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Processing & Overheads Summary Table */}
        <View style={styles.gridTwo}>
          <View style={[styles.gridCol, { width: "48%" }]}>
            <Text style={styles.sectionTitle}>Processing Costs</Text>
            {processItems.map((p, idx) => (
              <View key={idx} style={styles.metaRow}>
                <Text style={styles.metaLabel}>{p.name}:</Text>
                <Text style={styles.metaValue}>${formatCurrency(p.val)}</Text>
              </View>
            ))}
            <View style={[styles.metaRow, { borderTopWidth: 1, borderTopColor: "#BFDBFE", fontWeight: "bold" }]}>
              <Text style={{ color: "#1E40AF" }}>Total Processing:</Text>
              <Text style={{ color: "#1E40AF" }}>${formatCurrency(totalProcessCost)}</Text>
            </View>
          </View>

          <View style={[styles.gridCol, { width: "48%" }]}>
            <Text style={styles.sectionTitle}>Overhead & Charges</Text>
            {Number(overhead.packing) > 0 && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Packing:</Text>
                <Text style={styles.metaValue}>${formatCurrency(overhead.packing)}</Text>
              </View>
            )}
            {Number(overhead.freight) > 0 && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Freight/Transport:</Text>
                <Text style={styles.metaValue}>${formatCurrency(overhead.freight)}</Text>
              </View>
            )}
            {Number(overhead.bankChargesPercent) > 0 && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Bank Charges ({overhead.bankChargesPercent}%):</Text>
                <Text style={styles.metaValue}>${formatCurrency(bankChargesAmount)}</Text>
              </View>
            )}
            {Number(overhead.agentCommissionPercent) > 0 && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Agent Commission ({overhead.agentCommissionPercent}%):</Text>
                <Text style={styles.metaValue}>${formatCurrency(agentCommissionAmount)}</Text>
              </View>
            )}
            <View style={[styles.metaRow, { borderTopWidth: 1, borderTopColor: "#BFDBFE", fontWeight: "bold" }]}>
              <Text style={{ color: "#1E40AF" }}>Total Overhead:</Text>
              <Text style={{ color: "#1E40AF" }}>${formatCurrency(totalOverhead)}</Text>
            </View>
          </View>
        </View>

        {/* Calculated Results Block */}
        <View style={styles.outputCard}>
          <Text style={styles.outputTitle}>Calculated Output Analysis (Per Unit)</Text>
          <View style={styles.outputGrid}>
            <View style={styles.outputItem}>
              <Text style={styles.metaLabel}>Material Cost:</Text>
              <Text style={styles.metaValue}>${formatCurrency(totalMaterialCost)}</Text>
            </View>
            <View style={styles.outputItem}>
              <Text style={styles.metaLabel}>Processing Cost:</Text>
              <Text style={styles.metaValue}>${formatCurrency(totalProcessCost)}</Text>
            </View>
            <View style={styles.outputItem}>
              <Text style={styles.metaLabel}>Overhead Cost:</Text>
              <Text style={styles.metaValue}>${formatCurrency(totalOverhead)}</Text>
            </View>
            <View style={styles.outputItem}>
              <Text style={styles.metaLabel}>Markup Margin:</Text>
              <Text style={styles.metaValue}>{sheet.marginPercent}%</Text>
            </View>
            <View style={styles.outputItem}>
              <Text style={styles.metaLabel}>Suggested Selling Price:</Text>
              <Text style={styles.metaValue}>${formatCurrency(sheet.suggestedPrice)}</Text>
            </View>
            <View style={styles.outputItem}>
              <Text style={styles.metaLabel}>Profit Per Unit:</Text>
              <Text style={styles.metaValue}>${formatCurrency(sheet.profitPerUnit)}</Text>
            </View>
            <View style={[styles.outputItem, { width: "100%", borderBottomWidth: 0 }]}>
              <Text style={styles.metaLabel}>Estimated Total Profit (Order):</Text>
              <Text style={{ fontWeight: "bold", color: "#16A34A" }}>
                ${formatCurrency((sheet.profitPerUnit || 0) * sheet.quantity)}
              </Text>
            </View>

            <View style={styles.grandCostRow}>
              <Text style={styles.grandCostLabel}>TOTAL COST PER GARMENT:</Text>
              <Text style={styles.grandCostValue}>${formatCurrency(sheet.totalCostPerUnit)}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.poweredBy}>Powered by Threadline</Text>
      </Page>
    </Document>
  );
};
