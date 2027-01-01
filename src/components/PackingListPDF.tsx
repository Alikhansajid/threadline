import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 28,
    fontSize: 8,
    fontFamily: "Helvetica",
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
    borderBottomWidth: 1.5,
    borderBottomColor: "#0F172A",
    paddingBottom: 10,
  },
  headerLeft: {
    width: "30%",
  },
  factoryLogoText: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: "#059669",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  factorySubtext: {
    fontSize: 7.5,
    color: "#64748B",
    marginTop: 2,
  },
  headerCenter: {
    width: "40%",
    alignItems: "center",
  },
  title: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 2,
    color: "#0F172A",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 8,
    color: "#475569",
    marginTop: 2,
    letterSpacing: 1,
  },
  headerRight: {
    width: "30%",
    alignItems: "flex-end",
  },
  poweredBy: {
    fontSize: 7.5,
    color: "#94A3B8",
    fontFamily: "Helvetica-Bold",
  },
  plBadge: {
    marginTop: 4,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 3,
  },
  plBadgeText: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#047857",
  },

  // Info Block
  infoGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 4,
    padding: 10,
  },
  infoCol: {
    width: "48%",
  },
  infoRow: {
    flexDirection: "row",
    marginBottom: 3.5,
  },
  infoLabel: {
    width: "32%",
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
    textTransform: "uppercase",
  },
  infoValue: {
    width: "68%",
    fontSize: 8,
    color: "#0F172A",
    fontFamily: "Helvetica",
  },
  infoValueBold: {
    width: "68%",
    fontSize: 8,
    color: "#0F172A",
    fontFamily: "Helvetica-Bold",
  },

  // Shipment Bar
  shipmentBar: {
    flexDirection: "row",
    backgroundColor: "#0F172A",
    color: "#FFFFFF",
    borderRadius: 3,
    paddingVertical: 5,
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  shipmentItem: {
    flex: 1,
  },
  shipmentLabel: {
    fontSize: 6.5,
    color: "#94A3B8",
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
  },
  shipmentValue: {
    fontSize: 7.5,
    color: "#F8FAFC",
    fontFamily: "Helvetica-Bold",
    marginTop: 1,
  },

  // Table
  table: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    marginBottom: 12,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderBottomWidth: 1,
    borderBottomColor: "#CBD5E1",
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  th: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
    textTransform: "uppercase",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#E2E8F0",
    paddingVertical: 4,
    paddingHorizontal: 4,
    minHeight: 18,
    alignItems: "center",
  },
  tableRowAlt: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    borderBottomWidth: 0.5,
    borderBottomColor: "#E2E8F0",
    paddingVertical: 4,
    paddingHorizontal: 4,
    minHeight: 18,
    alignItems: "center",
  },
  td: {
    fontSize: 7,
    color: "#0F172A",
  },
  tdRight: {
    fontSize: 7,
    color: "#0F172A",
    textAlign: "right",
  },
  subtotalRow: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderBottomWidth: 1,
    borderBottomColor: "#CBD5E1",
    borderTopWidth: 0.5,
    borderTopColor: "#94A3B8",
    paddingVertical: 3.5,
    paddingHorizontal: 4,
  },
  grandTotalRow: {
    flexDirection: "row",
    backgroundColor: "#ECFDF5",
    borderTopWidth: 1.5,
    borderTopColor: "#059669",
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  grandTotalText: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#065F46",
    textTransform: "uppercase",
  },
  grandTotalTextRight: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#065F46",
    textAlign: "right",
  },

  // Marks
  marksBox: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
    borderRadius: 3,
    padding: 8,
    marginBottom: 14,
  },
  marksTitle: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
    textTransform: "uppercase",
    marginBottom: 3,
  },
  marksText: {
    fontSize: 7.5,
    fontFamily: "Courier",
    color: "#0F172A",
  },

  // Footer
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  signatureCol: {
    width: "45%",
  },
  sigLine: {
    fontSize: 7.5,
    color: "#64748B",
  },
  pageNumber: {
    fontSize: 7,
    color: "#94A3B8",
    textAlign: "right",
  },

  // Summary Page
  summaryPage: {
    padding: 36,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  },
  summaryTitleBox: {
    borderBottomWidth: 2,
    borderBottomColor: "#059669",
    paddingBottom: 10,
    marginBottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  summaryCard: {
    width: "48%",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 6,
    padding: 12,
    marginBottom: 12,
  },
  summaryCardTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#0F172A",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingBottom: 6,
  },
  summaryItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 7,
    borderBottomWidth: 0.5,
    borderBottomColor: "#E2E8F0",
  },
  summaryLabel: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
    textTransform: "uppercase",
  },
  summaryValue: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#059669",
  },
  dimBox: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 6,
    padding: 12,
    backgroundColor: "#FFFFFF",
    marginTop: 10,
  },
  dimTitle: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
    textTransform: "uppercase",
    marginBottom: 6,
  },
  dimBadge: {
    fontSize: 9,
    color: "#0F172A",
    fontFamily: "Courier",
    backgroundColor: "#F1F5F9",
    padding: 4,
    borderRadius: 3,
    marginBottom: 4,
  },
});

// Column Widths for Landscape 13-Column Table
const colW = {
  cartonNo: "8%",
  style: "9%",
  desc: "13%",
  color: "7%",
  size: "8%",
  qtyCtn: "6%",
  numCtns: "6%",
  totalPcs: "7%",
  dims: "11%",
  cbmCtn: "6%",
  totalCbm: "6%",
  netWt: "6.5%",
  grossWt: "6.5%",
};

interface PackingListPDFProps {
  packingList: import("@/lib/document-types").PackingReport;
  organization?: import("@/lib/document-types").OfficeSummary;
}

export function PackingListPDF({ packingList, organization }: PackingListPDFProps) {
  const cartons = packingList.cartons || [];
  const order: Partial<import("@/lib/document-types").PackingOrder> = packingList.order ?? {};
  const orgName = organization?.name || packingList.shipper || "Factory / Shipper";
  const orgLocation = organization?.location || "";

  // Unique dimensions list sorted
  const dimensionsSet = new Set<string>();
  cartons.forEach((c) => {
    if (c.lengthCm && c.widthCm && c.heightCm) {
      dimensionsSet.add(`${c.lengthCm} × ${c.widthCm} × ${c.heightCm} cm`);
    }
  });
  const dimensionsList = Array.from(dimensionsSet);

  // Group cartons by style for style subtotals
  const stylesMap = new Map<string, import("@prisma/client").CartonItem[]>();
  cartons.forEach((c) => {
    const code = c.styleCode || "Default";
    if (!stylesMap.has(code)) stylesMap.set(code, []);
    stylesMap.get(code)!.push(c);
  });
  const multipleStyles = stylesMap.size > 1;

  // Format date
  const dateStr = packingList.packingDate
    ? new Date(packingList.packingDate).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });

  const orderQty =
    order.lineItems?.reduce((s: number, li) => s + (li.totalQty || 0), 0) ||
    packingList.totalPcsPacked;

  return (
    <Document>
      {/* ─── Page 1+: Full Packing List ─── */}
      <Page size="A4" orientation="landscape" style={styles.page}>
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.factoryLogoText}>{orgName}</Text>
            {orgLocation ? <Text style={styles.factorySubtext}>{orgLocation}</Text> : null}
            <Text style={styles.factorySubtext}>Export Packing List</Text>
          </View>
          <View style={styles.headerCenter}>
            <Text style={styles.title}>PACKING LIST</Text>
            <Text style={styles.subtitle}>OFFICIAL EXPORT CARGO MANIFEST</Text>
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.poweredBy}>Powered by Threadline</Text>
            <View style={styles.plBadge}>
              <Text style={styles.plBadgeText}>
                {packingList.status === "FINALISED" ? "FINALISED ✓" : "DRAFT"}
              </Text>
            </View>
          </View>
        </View>

        {/* TWO-COLUMN INFO BLOCK */}
        <View style={styles.infoGrid}>
          {/* Left Column */}
          <View style={styles.infoCol}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Shipper:</Text>
              <Text style={styles.infoValueBold}>{packingList.shipper || orgName}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Address:</Text>
              <Text style={styles.infoValue}>{orgLocation || "Factory Facilities"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Consignee:</Text>
              <Text style={styles.infoValueBold}>
                {packingList.consignee || packingList.manualBuyerName || order.buyerName || "N/A"}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Destination:</Text>
              <Text style={styles.infoValue}>{packingList.destination || "As per buyer PO"}</Text>
            </View>
          </View>

          {/* Right Column */}
          <View style={styles.infoCol}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Packing List No:</Text>
              <Text style={styles.infoValueBold}>{packingList.packingListNumber}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Date:</Text>
              <Text style={styles.infoValue}>{dateStr}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>PO Number:</Text>
              <Text style={styles.infoValueBold}>
                {order.poNumber
                  ? `PO#${order.poNumber}`
                  : packingList.manualPoNumber
                  ? `PO#${packingList.manualPoNumber}`
                  : "Direct / Standalone"}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Order Qty:</Text>
              <Text style={styles.infoValueBold}>
                {packingList.orderId ? `${orderQty.toLocaleString()} pcs` : "Direct (No PO)"}
              </Text>
            </View>
          </View>
        </View>

        {/* SHIPMENT DETAILS ROW */}
        <View style={styles.shipmentBar}>
          <View style={styles.shipmentItem}>
            <Text style={styles.shipmentLabel}>Port of Loading</Text>
            <Text style={styles.shipmentValue}>{packingList.portOfLoading || order.portOfLoading || "—"}</Text>
          </View>
          <View style={styles.shipmentItem}>
            <Text style={styles.shipmentLabel}>Port of Discharge</Text>
            <Text style={styles.shipmentValue}>{packingList.portOfDischarge || "—"}</Text>
          </View>
          <View style={styles.shipmentItem}>
            <Text style={styles.shipmentLabel}>Vessel / Flight</Text>
            <Text style={styles.shipmentValue}>{packingList.vesselFlightNo || "—"}</Text>
          </View>
          <View style={styles.shipmentItem}>
            <Text style={styles.shipmentLabel}>Container No</Text>
            <Text style={styles.shipmentValue}>{packingList.containerNumber || "—"}</Text>
          </View>
          <View style={styles.shipmentItem}>
            <Text style={styles.shipmentLabel}>Seal No</Text>
            <Text style={styles.shipmentValue}>{packingList.sealNumber || "—"}</Text>
          </View>
        </View>

        {/* CARTON LINES TABLE */}
        <View style={styles.table}>
          {/* Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { width: colW.cartonNo }]}>Carton No</Text>
            <Text style={[styles.th, { width: colW.style }]}>Style</Text>
            <Text style={[styles.th, { width: colW.desc }]}>Description</Text>
            <Text style={[styles.th, { width: colW.color }]}>Color</Text>
            <Text style={[styles.th, { width: colW.size }]}>Size / Ratio</Text>
            <Text style={[styles.th, { width: colW.qtyCtn, textAlign: "right" }]}>Qty/Ctn</Text>
            <Text style={[styles.th, { width: colW.numCtns, textAlign: "right" }]}>Ctns</Text>
            <Text style={[styles.th, { width: colW.totalPcs, textAlign: "right" }]}>Total Pcs</Text>
            <Text style={[styles.th, { width: colW.dims, textAlign: "center" }]}>L×W×H (cm)</Text>
            <Text style={[styles.th, { width: colW.cbmCtn, textAlign: "right" }]}>CBM/Ctn</Text>
            <Text style={[styles.th, { width: colW.totalCbm, textAlign: "right" }]}>Tot CBM</Text>
            <Text style={[styles.th, { width: colW.netWt, textAlign: "right" }]}>Net Wt</Text>
            <Text style={[styles.th, { width: colW.grossWt, textAlign: "right" }]}>Gross Wt</Text>
          </View>

          {/* Rows */}
          {cartons.map((row, idx: number) => {
            const sizeDisplay = row.sizeRatio ? `${row.size || ""}: ${row.sizeRatio}` : row.size || "—";
            const rowStyle = idx % 2 === 0 ? styles.tableRow : styles.tableRowAlt;
            const netTotal = (row.netWeightPerCartonKg * row.totalCartonCount).toFixed(2);
            const grossTotal = (row.grossWeightPerCartonKg * row.totalCartonCount).toFixed(2);
            const cbmTotal = (row.calculatedCbm || ((row.cbmPerCarton ?? 0) * row.totalCartonCount)).toFixed(3);

            return (
              <View key={row.id || idx} style={rowStyle}>
                <Text style={[styles.td, { width: colW.cartonNo, fontFamily: "Helvetica-Bold" }]}>
                  {row.cartonRange || `${row.cartonNumberStart}-${row.cartonNumberEnd}`}
                </Text>
                <Text style={[styles.td, { width: colW.style }]}>{row.styleCode || "—"}</Text>
                <Text style={[styles.td, { width: colW.desc }]}>{row.description || "—"}</Text>
                <Text style={[styles.td, { width: colW.color }]}>{row.color || "—"}</Text>
                <Text style={[styles.td, { width: colW.size }]}>{sizeDisplay}</Text>
                <Text style={[styles.tdRight, { width: colW.qtyCtn }]}>{row.pcsPerCarton}</Text>
                <Text style={[styles.tdRight, { width: colW.numCtns, fontFamily: "Helvetica-Bold" }]}>
                  {row.totalCartonCount}
                </Text>
                <Text style={[styles.tdRight, { width: colW.totalPcs, fontFamily: "Helvetica-Bold" }]}>
                  {row.totalPcsInSlab.toLocaleString()}
                </Text>
                <Text style={[styles.td, { width: colW.dims, textAlign: "center" }]}>
                  {row.lengthCm}×{row.widthCm}×{row.heightCm}
                </Text>
                <Text style={[styles.tdRight, { width: colW.cbmCtn }]}>{row.cbmPerCarton?.toFixed(3) || "0.000"}</Text>
                <Text style={[styles.tdRight, { width: colW.totalCbm }]}>{cbmTotal}</Text>
                <Text style={[styles.tdRight, { width: colW.netWt }]}>{netTotal}</Text>
                <Text style={[styles.tdRight, { width: colW.grossWt }]}>{grossTotal}</Text>
              </View>
            );
          })}

          {/* Subtotals per style if multiple styles */}
          {multipleStyles &&
            Array.from(stylesMap.entries()).map(([styleCode, styleCartons]) => {
              const subCtns = styleCartons.reduce((s, c) => s + c.totalCartonCount, 0);
              const subPcs = styleCartons.reduce((s, c) => s + c.totalPcsInSlab, 0);
              const subCbm = styleCartons.reduce((s, c) => s + (c.calculatedCbm || (c.cbmPerCarton ?? 0) * c.totalCartonCount), 0);
              const subNet = styleCartons.reduce((s, c) => s + c.netWeightPerCartonKg * c.totalCartonCount, 0);
              const subGross = styleCartons.reduce((s, c) => s + c.grossWeightPerCartonKg * c.totalCartonCount, 0);

              return (
                <View key={`sub-${styleCode}`} style={styles.subtotalRow}>
                  <Text style={[styles.td, { width: "51%", fontFamily: "Helvetica-Bold", color: "#475569" }]}>
                    SUBTOTAL ({styleCode})
                  </Text>
                  <Text style={[styles.tdRight, { width: colW.numCtns, fontFamily: "Helvetica-Bold" }]}>{subCtns}</Text>
                  <Text style={[styles.tdRight, { width: colW.totalPcs, fontFamily: "Helvetica-Bold" }]}>
                    {subPcs.toLocaleString()}
                  </Text>
                  <Text style={[styles.td, { width: colW.dims }]} />
                  <Text style={[styles.td, { width: colW.cbmCtn }]} />
                  <Text style={[styles.tdRight, { width: colW.totalCbm, fontFamily: "Helvetica-Bold" }]}>
                    {subCbm.toFixed(3)}
                  </Text>
                  <Text style={[styles.tdRight, { width: colW.netWt, fontFamily: "Helvetica-Bold" }]}>
                    {subNet.toFixed(1)}
                  </Text>
                  <Text style={[styles.tdRight, { width: colW.grossWt, fontFamily: "Helvetica-Bold" }]}>
                    {subGross.toFixed(1)}
                  </Text>
                </View>
              );
            })}

          {/* GRAND TOTAL ROW */}
          <View style={styles.grandTotalRow}>
            <Text style={[styles.grandTotalText, { width: "51%" }]}>GRAND TOTAL</Text>
            <Text style={[styles.grandTotalTextRight, { width: colW.numCtns }]}>
              {packingList.totalCartons}
            </Text>
            <Text style={[styles.grandTotalTextRight, { width: colW.totalPcs }]}>
              {packingList.totalPcsPacked.toLocaleString()}
            </Text>
            <Text style={[{ width: colW.dims }]} />
            <Text style={[{ width: colW.cbmCtn }]} />
            <Text style={[styles.grandTotalTextRight, { width: colW.totalCbm }]}>
              {Number(packingList.totalCbm).toFixed(3)} m³
            </Text>
            <Text style={[styles.grandTotalTextRight, { width: colW.netWt }]}>
              {Number(packingList.totalNetWeightKg).toFixed(1)} kg
            </Text>
            <Text style={[styles.grandTotalTextRight, { width: colW.grossWt }]}>
              {Number(packingList.totalGrossWeightKg).toFixed(1)} kg
            </Text>
          </View>
        </View>

        {/* MARKS & NUMBERS */}
        {packingList.marksAndNumbers ? (
          <View style={styles.marksBox}>
            <Text style={styles.marksTitle}>Shipping Marks & Numbers (Printed on Cartons):</Text>
            <Text style={styles.marksText}>{packingList.marksAndNumbers}</Text>
          </View>
        ) : null}

        {/* FOOTER & SIGNATURE */}
        <View style={styles.footer}>
          <View style={styles.signatureCol}>
            <Text style={styles.sigLine}>Authorised Signature: _________________________________</Text>
            <Text style={[styles.sigLine, { marginTop: 8 }]}>Date: _________________________________</Text>
          </View>
          <View style={{ width: "30%", alignItems: "flex-end" }}>
            <Text
              style={styles.pageNumber}
              render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
            />
          </View>
        </View>
      </Page>

      {/* ─── Last Page: Summary Sheet ─── */}
      <Page size="A4" orientation="portrait" style={styles.summaryPage}>
        <View style={styles.summaryTitleBox}>
          <View>
            <Text style={{ fontSize: 16, fontFamily: "Helvetica-Bold", textTransform: "uppercase", color: "#0F172A" }}>
              SHIPMENT CARGO SUMMARY
            </Text>
            <Text style={{ fontSize: 8.5, color: "#64748B", marginTop: 2 }}>
              Packing List #{packingList.packingListNumber} | PO #{order.poNumber || packingList.manualPoNumber || "Direct / Standalone"}
            </Text>
          </View>
          <Text style={{ fontSize: 9, fontFamily: "Helvetica-Bold", color: "#059669" }}>
            {orgName}
          </Text>
        </View>

        <View style={styles.summaryGrid}>
          {/* Card 1: Quantities */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryCardTitle}>Volume & Quantities</Text>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Cartons</Text>
              <Text style={styles.summaryValue}>{packingList.totalCartons.toLocaleString()} ctns</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Pieces</Text>
              <Text style={styles.summaryValue}>{packingList.totalPcsPacked.toLocaleString()} pcs</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Volume</Text>
              <Text style={styles.summaryValue}>{Number(packingList.totalCbm).toFixed(3)} m³</Text>
            </View>
          </View>

          {/* Card 2: Weights */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryCardTitle}>Gross & Net Weights</Text>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Net Weight</Text>
              <Text style={styles.summaryValue}>{Number(packingList.totalNetWeightKg).toFixed(1)} kg</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Gross Weight</Text>
              <Text style={styles.summaryValue}>{Number(packingList.totalGrossWeightKg).toFixed(1)} kg</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Tare Weight</Text>
              <Text style={styles.summaryValue}>
                {(Number(packingList.totalGrossWeightKg) - Number(packingList.totalNetWeightKg)).toFixed(1)} kg
              </Text>
            </View>
          </View>
        </View>

        {/* Dimension Breakdown Card */}
        <View style={styles.dimBox}>
          <Text style={styles.dimTitle}>Carton Dimensions Breakdown</Text>
          {dimensionsList.map((dim, idx) => (
            <Text key={idx} style={styles.dimBadge}>
              • Size {idx + 1}: {dim}
            </Text>
          ))}
        </View>

        {/* Buyer & Destination Confirmation */}
        <View style={[styles.dimBox, { marginTop: 16 }]}>
          <Text style={styles.dimTitle}>Consignee & Destination</Text>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
            <Text style={{ fontSize: 8.5, color: "#475569" }}>Consignee / Buyer:</Text>
            <Text style={{ fontSize: 8.5, fontFamily: "Helvetica-Bold", color: "#0F172A" }}>
              {packingList.consignee || packingList.manualBuyerName || order.buyerName || "—"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 8.5, color: "#475569" }}>Final Destination:</Text>
            <Text style={{ fontSize: 8.5, fontFamily: "Helvetica-Bold", color: "#0F172A" }}>
              {packingList.destination || "As per PO terms"}
            </Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
