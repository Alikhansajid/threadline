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

const prodStyles = StyleSheet.create({
  page: {
    padding: 24,
    fontSize: 7.5,
    fontFamily: "Helvetica",
    color: "#000000",
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1.5,
    borderBottomColor: "#000000",
    paddingBottom: 6,
    marginBottom: 8,
  },
  orgName: {
    fontSize: 16,
    fontWeight: "bold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  subTitle: {
    fontSize: 7.5,
    fontWeight: "bold",
    color: "#666666",
    textTransform: "uppercase",
    marginTop: 2,
  },
  headerRight: {
    textAlign: "right",
  },
  poweredBy: {
    fontSize: 6.5,
    color: "#888888",
  },
  refText: {
    fontSize: 8,
    fontWeight: "bold",
    marginTop: 2,
  },
  dateText: {
    fontSize: 7.5,
    color: "#444444",
  },
  infoBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 6,
    marginBottom: 8,
  },
  infoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  infoCol: {
    width: "25%",
    marginBottom: 3,
  },
  infoColSpan2: {
    width: "50%",
    marginBottom: 3,
  },
  infoLabel: {
    fontSize: 6,
    fontWeight: "bold",
    color: "#64748B",
    textTransform: "uppercase",
  },
  infoVal: {
    fontSize: 7.5,
    fontWeight: "bold",
    color: "#0F172A",
    marginTop: 1,
  },
  twoCol: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  colLeft: {
    width: "48%",
  },
  colRight: {
    width: "48%",
  },
  sectionTitle: {
    fontSize: 8,
    fontWeight: "bold",
    textTransform: "uppercase",
    borderBottomWidth: 1,
    borderBottomColor: "#000000",
    paddingBottom: 2,
    marginBottom: 4,
  },
  table: {
    width: "100%",
    marginBottom: 4,
  },
  thRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#CBD5E1",
    paddingBottom: 2,
    marginBottom: 2,
  },
  thText: {
    fontSize: 6.5,
    fontWeight: "bold",
    color: "#475569",
  },
  trRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#F1F5F9",
    paddingVertical: 2,
  },
  tdText: {
    fontSize: 7,
    color: "#1E293B",
  },
  breakdownTable: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    marginBottom: 8,
  },
  bdThRow: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderBottomWidth: 1,
    borderBottomColor: "#CBD5E1",
    padding: 3,
  },
  bdTrRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#E2E8F0",
    padding: 2.5,
  },
  bdTotalRow: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    borderTopWidth: 1,
    borderTopColor: "#000000",
    padding: 3,
  },
  bdFinalRow: {
    flexDirection: "row",
    backgroundColor: "#E2E8F0",
    borderTopWidth: 1.5,
    borderTopColor: "#000000",
    padding: 3.5,
  },
  exportBox: {
    borderWidth: 1,
    borderColor: "#000000",
    backgroundColor: "#F8FAFC",
    padding: 5,
    marginBottom: 6,
  },
  exportRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  footer: {
    textAlign: "center",
    fontSize: 6.5,
    color: "#64748B",
    borderTopWidth: 0.5,
    borderTopColor: "#CBD5E1",
    paddingTop: 4,
    marginTop: 6,
  },
});

interface CostingPDFProps {
  sheet?: any;
  costingSheet?: any;
  organization?: any;
}

export const CostingPDF: React.FC<CostingPDFProps> = ({ sheet, costingSheet, organization }) => {
  // If invoked from PrintCostingClient with full production costing sheet
  if (costingSheet) {
    const yarnComponents =
      typeof costingSheet.yarnComponents === "string"
        ? JSON.parse(costingSheet.yarnComponents)
        : costingSheet.yarnComponents || [];
    const mainBodyComponents =
      typeof costingSheet.mainBodyComponents === "string"
        ? JSON.parse(costingSheet.mainBodyComponents)
        : costingSheet.mainBodyComponents || [];
    const ribComponents =
      typeof costingSheet.ribComponents === "string"
        ? JSON.parse(costingSheet.ribComponents)
        : costingSheet.ribComponents || [];
    const accessories =
      typeof costingSheet.accessories === "string"
        ? JSON.parse(costingSheet.accessories)
        : costingSheet.accessories || [];

    const baseCurrency = costingSheet.baseCurrency || "PKR";
    const bagWeight = costingSheet.bagWeightKg || 45.3592;

    const totalYarnCost = yarnComponents.reduce((acc: number, y: any) => acc + (y.usagePercent || 0) * (y.bagRate || 0), 0);
    const perKgYarnCost = bagWeight > 0 ? totalYarnCost / bagWeight : 0;
    const totalTrimsCost = accessories.reduce((acc: number, a: any) => acc + (a.price || 0), 0);

    return (
      <Document>
        <Page size="A4" style={prodStyles.page}>
          {/* Header */}
          <View style={prodStyles.header}>
            <View>
              <Text style={prodStyles.orgName}>{organization?.name || "THREADLINE"}</Text>
              <Text style={prodStyles.subTitle}>Internal Costing Format</Text>
            </View>
            <View style={prodStyles.headerRight}>
              <Text style={prodStyles.poweredBy}>Powered by Threadline</Text>
              <Text style={prodStyles.refText}>Ref: {costingSheet.sheetNumber || "CST-2026-001"}</Text>
              <Text style={prodStyles.dateText}>
                Date: {costingSheet.createdAt ? new Date(costingSheet.createdAt).toLocaleDateString() : new Date().toLocaleDateString()}
              </Text>
            </View>
          </View>

          {/* Style Details */}
          <View style={prodStyles.infoBox} wrap={false}>
            <View style={prodStyles.infoGrid}>
              <View style={prodStyles.infoCol}>
                <Text style={prodStyles.infoLabel}>Customer</Text>
                <Text style={prodStyles.infoVal}>{costingSheet.customerName || "N/A"}</Text>
              </View>
              <View style={prodStyles.infoCol}>
                <Text style={prodStyles.infoLabel}>Style Code</Text>
                <Text style={prodStyles.infoVal}>{costingSheet.styleCode || "N/A"}</Text>
              </View>
              <View style={prodStyles.infoColSpan2}>
                <Text style={prodStyles.infoLabel}>Description</Text>
                <Text style={prodStyles.infoVal}>{costingSheet.styleDescription || "N/A"}</Text>
              </View>
              <View style={prodStyles.infoCol}>
                <Text style={prodStyles.infoLabel}>Fabric</Text>
                <Text style={prodStyles.infoVal}>{costingSheet.fabricType || "N/A"}</Text>
              </View>
              <View style={prodStyles.infoCol}>
                <Text style={prodStyles.infoLabel}>GSM</Text>
                <Text style={prodStyles.infoVal}>{costingSheet.gsm ? `${costingSheet.gsm} gsm` : "N/A"}</Text>
              </View>
              <View style={prodStyles.infoCol}>
                <Text style={prodStyles.infoLabel}>Color</Text>
                <Text style={prodStyles.infoVal}>{costingSheet.color || "N/A"}</Text>
              </View>
              <View style={prodStyles.infoCol}>
                <Text style={prodStyles.infoLabel}>Quantity</Text>
                <Text style={prodStyles.infoVal}>{Number(costingSheet.quantity || 0).toLocaleString()} pcs</Text>
              </View>
            </View>
          </View>

          {/* Two column: Yarn Composition / Fabric Sourcing + Accessories */}
          <View style={prodStyles.twoCol} wrap={false}>
            <View style={prodStyles.colLeft}>
              {costingSheet.costingMethod === "FABRIC_METER" ? (
                <>
                  <Text style={prodStyles.sectionTitle}>Fabric Sourcing Specifications</Text>
                  <View style={{ marginTop: 4 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                      <Text style={{ fontSize: 6.5, color: "#475569" }}>Costing Mode:</Text>
                      <Text style={{ fontSize: 6.5, fontWeight: "bold" }}>Direct Fabric ({costingSheet.fabricUnit || "METER"})</Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                      <Text style={{ fontSize: 6.5, color: "#475569" }}>Cuttable Width:</Text>
                      <Text style={{ fontSize: 6.5 }}>{costingSheet.fabricWidthInches || 58} inches</Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                      <Text style={{ fontSize: 6.5, color: "#475569" }}>Fabric Rate:</Text>
                      <Text style={{ fontSize: 6.5, fontWeight: "bold" }}>{baseCurrency} {Number(costingSheet.fabricRatePerMeter || costingSheet.fabricPerKgRate || 0).toFixed(2)} / {(costingSheet.fabricUnit || "m").toLowerCase()}</Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                      <Text style={{ fontSize: 6.5, color: "#475569" }}>Garment Consumption:</Text>
                      <Text style={{ fontSize: 6.5, fontWeight: "bold" }}>{Number(costingSheet.garmentConsumptionMeters || 0).toFixed(3)} {(costingSheet.fabricUnit || "m").toLowerCase()} / pc</Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 2 }}>
                      <Text style={{ fontSize: 6.5, color: "#475569" }}>Cutting Wastage:</Text>
                      <Text style={{ fontSize: 6.5 }}>{(Number(costingSheet.mainBodyWastage || 0.08) * 100).toFixed(1)}%</Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderTopColor: "#CBD5E1", paddingTop: 2, marginTop: 2 }}>
                      <Text style={{ fontSize: 7, fontWeight: "bold" }}>Total Order Fabric:</Text>
                      <Text style={{ fontSize: 7, fontWeight: "bold", color: "#1E40AF" }}>
                        {Number(costingSheet.totalOrderFabricMeters || ((costingSheet.garmentConsumptionMeters || 0) * (costingSheet.quantity || 1))).toFixed(1)} {(costingSheet.fabricUnit || "m").toLowerCase()}
                      </Text>
                    </View>
                    {costingSheet.hasTrimFabric && (
                      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
                        <Text style={{ fontSize: 6.5, color: "#475569" }}>Secondary Fabric Rate:</Text>
                        <Text style={{ fontSize: 6.5 }}>{baseCurrency} {Number(costingSheet.trimFabricRatePerMeter || 0).toFixed(2)}</Text>
                      </View>
                    )}
                  </View>
                </>
              ) : (
                <>
                  <Text style={prodStyles.sectionTitle}>Yarn Composition</Text>
                  <View style={prodStyles.table}>
                    <View style={prodStyles.thRow}>
                      <Text style={[prodStyles.thText, { width: "45%" }]}>Count/Type</Text>
                      <Text style={[prodStyles.thText, { width: "25%", textAlign: "right" }]}>Usage</Text>
                      <Text style={[prodStyles.thText, { width: "30%", textAlign: "right" }]}>Bag Rate</Text>
                    </View>
                    {yarnComponents.map((y: any, idx: number) => (
                      <View key={idx} style={prodStyles.trRow}>
                        <Text style={[prodStyles.tdText, { width: "45%" }]}>{y.count || "Yarn"}</Text>
                        <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>
                          {((y.usagePercent || 0) * 100).toFixed(0)}%
                        </Text>
                        <Text style={[prodStyles.tdText, { width: "30%", textAlign: "right" }]}>
                          {Number(y.bagRate || 0).toLocaleString()}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <View style={{ marginTop: 2 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 1 }}>
                      <Text style={{ fontSize: 6.5, color: "#475569" }}>Per KG Yarn Cost:</Text>
                      <Text style={{ fontSize: 6.5, fontWeight: "bold" }}>{baseCurrency} {perKgYarnCost.toFixed(2)}</Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 1 }}>
                      <Text style={{ fontSize: 6.5, color: "#475569" }}>Knitting Cost:</Text>
                      <Text style={{ fontSize: 6.5 }}>{baseCurrency} {costingSheet.perKgKnittingRate || 0} (+{((costingSheet.knittingWastage || 0) * 100).toFixed(1)}%)</Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 1 }}>
                      <Text style={{ fontSize: 6.5, color: "#475569" }}>Dyeing Cost:</Text>
                      <Text style={{ fontSize: 6.5 }}>{baseCurrency} {costingSheet.perKgDyeingRate || 0} (+{((costingSheet.dyeingWastage || 0) * 100).toFixed(1)}%)</Text>
                    </View>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderTopColor: "#CBD5E1", paddingTop: 1.5, marginTop: 1.5 }}>
                      <Text style={{ fontSize: 7, fontWeight: "bold" }}>Fabric Per KG Rate:</Text>
                      <Text style={{ fontSize: 7, fontWeight: "bold" }}>{baseCurrency} {Number(costingSheet.fabricPerKgRate || 0).toFixed(2)}</Text>
                    </View>
                  </View>
                </>
              )}
            </View>

            <View style={prodStyles.colRight}>
              <Text style={prodStyles.sectionTitle}>Accessories &amp; Trims</Text>
              <View style={prodStyles.table}>
                <View style={prodStyles.thRow}>
                  <Text style={[prodStyles.thText, { width: "65%" }]}>Item</Text>
                  <Text style={[prodStyles.thText, { width: "35%", textAlign: "right" }]}>{baseCurrency} / Pcs</Text>
                </View>
                {accessories.filter((a: any) => (a.price || 0) > 0).map((a: any, idx: number) => (
                  <View key={idx} style={prodStyles.trRow}>
                    <Text style={[prodStyles.tdText, { width: "65%" }]}>{a.item}</Text>
                    <Text style={[prodStyles.tdText, { width: "35%", textAlign: "right" }]}>{Number(a.price || 0).toFixed(2)}</Text>
                  </View>
                ))}
                <View style={[prodStyles.trRow, { borderTopWidth: 1, borderTopColor: "#000000", marginTop: 2, paddingVertical: 2 }]}>
                  <Text style={[prodStyles.tdText, { width: "65%", fontWeight: "bold" }]}>Total Trims</Text>
                  <Text style={[prodStyles.tdText, { width: "35%", textAlign: "right", fontWeight: "bold" }]}>
                    {baseCurrency} {totalTrimsCost.toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Per Piece Cost Breakdown Table */}
          <View style={prodStyles.breakdownTable}>
            <View style={prodStyles.bdThRow} wrap={false}>
              <Text style={[prodStyles.thText, { width: "50%" }]}>Component</Text>
              <Text style={[prodStyles.thText, { width: "25%", textAlign: "right" }]}>Consumption / Rate</Text>
              <Text style={[prodStyles.thText, { width: "25%", textAlign: "right" }]}>Per Pcs Cost ({baseCurrency})</Text>
            </View>

            {costingSheet.costingMethod === "FABRIC_METER" ? (
              <>
                {costingSheet.consumptionEntryMode === "DIRECT" ? (
                  <View style={prodStyles.bdTrRow} wrap={false}>
                    <Text style={[prodStyles.tdText, { width: "50%" }]}>Main Fabric (CAD / Marker)</Text>
                    <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right", color: "#64748B" }]}>
                      {Number(costingSheet.garmentConsumptionMeters || costingSheet.directConsumptionValue || 0).toFixed(3)} {(costingSheet.fabricUnit || "m").toLowerCase()}
                    </Text>
                    <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>
                      {(Number(costingSheet.garmentConsumptionMeters || costingSheet.directConsumptionValue || 0) * Number(costingSheet.fabricRatePerMeter || costingSheet.fabricPerKgRate || 0)).toFixed(2)}
                    </Text>
                  </View>
                ) : (
                  mainBodyComponents.map((f: any, i: number) => {
                    const l = parseFloat(f.length) || 0; const lm = parseFloat(f.lMargin) || 0;
                    const w = parseFloat(f.width) || 0; const wm = parseFloat(f.wMargin) || 0;
                    const p = parseFloat(f.pcs) || 1;
                    const wFab = costingSheet.fabricWidthInches || 58;
                    const lenDiv = costingSheet.fabricUnit === "YARDS" ? 36 : 39.3701;
                    const meters = ((l + lm) * (w + wm) * p) / (wFab * lenDiv);
                    const rate = costingSheet.fabricRatePerMeter || costingSheet.fabricPerKgRate || 0;
                    const cost = meters * (1 + (costingSheet.mainBodyWastage || 0.08)) * rate;
                    return (
                      <View key={"mb" + i} style={prodStyles.bdTrRow} wrap={false}>
                        <Text style={[prodStyles.tdText, { width: "50%" }]}>Main: {f.name}</Text>
                        <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right", color: "#64748B" }]}>
                          {meters.toFixed(3)} {(costingSheet.fabricUnit || "m").toLowerCase()}
                        </Text>
                        <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>{cost.toFixed(2)}</Text>
                      </View>
                    );
                  })
                )}
                {costingSheet.hasTrimFabric && (
                  <View style={prodStyles.bdTrRow} wrap={false}>
                    <Text style={[prodStyles.tdText, { width: "50%" }]}>Secondary / Pocketing Fabric</Text>
                    <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right", color: "#64748B" }]}>
                      {Number(costingSheet.trimGarmentConsumptionMeters || 0).toFixed(3)} {(costingSheet.fabricUnit || "m").toLowerCase()}
                    </Text>
                    <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>
                      {(Number(costingSheet.trimGarmentConsumptionMeters || 0) * Number(costingSheet.trimFabricRatePerMeter || 0)).toFixed(2)}
                    </Text>
                  </View>
                )}
              </>
            ) : (
              <>
                {mainBodyComponents.map((f: any, i: number) => {
                  const l = parseFloat(f.length) || 0; const lm = parseFloat(f.lMargin) || 0;
                  const w = parseFloat(f.width) || 0; const wm = parseFloat(f.wMargin) || 0;
                  const g = parseFloat(f.gsm) || 0; const p = parseFloat(f.pcs) || 1;
                  const grams = (((l + lm) * (w + wm) * g) / 1550) * p;
                  const cost = (grams * (costingSheet.fabricPerKgRate || 0)) / 1000;
                  return (
                    <View key={"mb" + i} style={prodStyles.bdTrRow} wrap={false}>
                      <Text style={[prodStyles.tdText, { width: "50%" }]}>Main: {f.name}</Text>
                      <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right", color: "#64748B" }]}>{grams.toFixed(1)}g</Text>
                      <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>{cost.toFixed(2)}</Text>
                    </View>
                  );
                })}

                {costingSheet.hasRib && ribComponents.map((f: any, i: number) => {
                  const l = parseFloat(f.length) || 0; const lm = parseFloat(f.lMargin) || 0;
                  const w = parseFloat(f.width) || 0; const wm = parseFloat(f.wMargin) || 0;
                  const g = parseFloat(f.gsm) || 0; const p = parseFloat(f.pcs) || 1;
                  const grams = (((l + lm) * (w + wm) * g) / 1550) * p;
                  const rate = costingSheet.ribFabricPerKgRate || costingSheet.fabricPerKgRate || 0;
                  const cost = (grams * rate) / 1000;
                  return (
                    <View key={"rb" + i} style={prodStyles.bdTrRow} wrap={false}>
                      <Text style={[prodStyles.tdText, { width: "50%" }]}>Trim: {f.name}</Text>
                      <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right", color: "#64748B" }]}>{grams.toFixed(1)}g</Text>
                      <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>{cost.toFixed(2)}</Text>
                    </View>
                  );
                })}
              </>
            )}

            <View style={[prodStyles.bdTrRow, { backgroundColor: "#F8FAFC" }]} wrap={false}>
              <Text style={[prodStyles.tdText, { width: "75%", fontWeight: "bold" }]}>Total Fabric Cost</Text>
              <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right", fontWeight: "bold" }]}>
                {Number(costingSheet.perPcsFabricCost || 0).toFixed(2)}
              </Text>
            </View>

            <View style={prodStyles.bdTrRow} wrap={false}>
              <Text style={[prodStyles.tdText, { width: "75%" }]}>CMT Cost</Text>
              <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>{Number(costingSheet.cmtCost || 0).toFixed(2)}</Text>
            </View>

            {costingSheet.printCost > 0 && (
              <View style={prodStyles.bdTrRow} wrap={false}>
                <Text style={[prodStyles.tdText, { width: "75%" }]}>Printing</Text>
                <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>{Number(costingSheet.printCost || 0).toFixed(2)}</Text>
              </View>
            )}

            <View style={prodStyles.bdTrRow} wrap={false}>
              <Text style={[prodStyles.tdText, { width: "75%" }]}>Local Logistics</Text>
              <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>
                {(Number(costingSheet.localLogistics || 0) / Number(costingSheet.quantity || 1)).toFixed(2)}
              </Text>
            </View>

            <View style={prodStyles.bdTrRow} wrap={false}>
              <Text style={[prodStyles.tdText, { width: "75%" }]}>Accessories &amp; Trims</Text>
              <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>{totalTrimsCost.toFixed(2)}</Text>
            </View>

            <View style={prodStyles.bdTotalRow} wrap={false}>
              <Text style={[prodStyles.tdText, { width: "75%", fontWeight: "bold", textTransform: "uppercase" }]}>
                Total Direct Cost
              </Text>
              <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right", fontWeight: "bold" }]}>
                {Number(costingSheet.totalCost || 0).toFixed(2)}
              </Text>
            </View>

            <View style={prodStyles.bdTrRow} wrap={false}>
              <Text style={[prodStyles.tdText, { width: "75%", fontStyle: "italic" }]}>+ Factory Overheads</Text>
              <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right" }]}>
                {((costingSheet.overheadsPct || 0) * 100).toFixed(1)}%
              </Text>
            </View>

            <View style={prodStyles.bdFinalRow} wrap={false}>
              <Text style={[prodStyles.tdText, { width: "75%", fontWeight: "bold", fontSize: 8.5, textTransform: "uppercase" }]}>
                Final Cost ({baseCurrency})
              </Text>
              <Text style={[prodStyles.tdText, { width: "25%", textAlign: "right", fontWeight: "bold", fontSize: 8.5 }]}>
                {Number(costingSheet.totalCost || 0).toFixed(2)}
              </Text>
            </View>
          </View>

          {/* International Pricing & DDP Box */}
          <View style={prodStyles.exportBox} wrap={false}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View style={{ width: "48%" }}>
                <Text style={{ fontSize: 7, fontWeight: "bold", textTransform: "uppercase", marginBottom: 2 }}>
                  Export Pricing
                </Text>
                <View style={prodStyles.exportRow}>
                  <Text style={{ fontSize: 6.5, color: "#475569" }}>Conversion Rate:</Text>
                  <Text style={{ fontSize: 6.5, fontWeight: "bold" }}>
                    1 {baseCurrency} = {costingSheet.conversionRate || 1} {costingSheet.targetCurrency || "USD"}
                  </Text>
                </View>
                <View style={prodStyles.exportRow}>
                  <Text style={{ fontSize: 6.5, color: "#475569" }}>Target Margin:</Text>
                  <Text style={{ fontSize: 6.5, fontWeight: "bold" }}>
                    {((costingSheet.profitPct || 0) * 100).toFixed(1)}%
                  </Text>
                </View>
                <View style={[prodStyles.exportRow, { borderTopWidth: 0.5, borderTopColor: "#CBD5E1", paddingTop: 1.5, marginTop: 1.5 }]}>
                  <Text style={{ fontSize: 7.5, fontWeight: "bold", textTransform: "uppercase" }}>FOB Price:</Text>
                  <Text style={{ fontSize: 7.5, fontWeight: "bold" }}>
                    ${Number(costingSheet.fobPriceUSD || 0).toFixed(2)}
                  </Text>
                </View>
              </View>

              <View style={{ width: "48%" }}>
                <Text style={{ fontSize: 7, fontWeight: "bold", textTransform: "uppercase", marginBottom: 2 }}>
                  DDP Breakdown
                </Text>
                <View style={prodStyles.exportRow}>
                  <Text style={{ fontSize: 6.5, color: "#475569" }}>Duties ({((costingSheet.dutiesPct || 0) * 100).toFixed(1)}%):</Text>
                  <Text style={{ fontSize: 6.5 }}>
                    ${((costingSheet.fobPriceUSD || 0) * (costingSheet.dutiesPct || 0)).toFixed(2)}
                  </Text>
                </View>
                <View style={prodStyles.exportRow}>
                  <Text style={{ fontSize: 6.5, color: "#475569" }}>Sea Freight:</Text>
                  <Text style={{ fontSize: 6.5 }}>${Number(costingSheet.seaFreightPerPcs || 0).toFixed(2)}</Text>
                </View>
                <View style={[prodStyles.exportRow, { borderTopWidth: 0.5, borderTopColor: "#CBD5E1", paddingTop: 1.5, marginTop: 1.5 }]}>
                  <Text style={{ fontSize: 7.5, fontWeight: "bold", textTransform: "uppercase" }}>Final DDP Price:</Text>
                  <Text style={{ fontSize: 7.5, fontWeight: "bold" }}>
                    ${Number(costingSheet.ddpPriceUSD || 0).toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Footer */}
          <View style={prodStyles.footer} wrap={false}>
            <Text>Price Validity: 3 Months • Threadline ERP System</Text>
          </View>
        </Page>
      </Document>
    );
  }

  // Fallback for CostingForm
  const comp = sheet?.components || {};
  const fabrics = Array.isArray(comp.fabrics) ? comp.fabrics : [];
  const trims = Array.isArray(comp.trims) ? comp.trims : [];
  const processing = comp.processing || {};
  const overhead = comp.overhead || {};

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

  const baseOverhead = Number(overhead.packing || 0) + Number(overhead.freight || 0);
  const totalCostBeforeBankAndAgent = totalMaterialCost + totalProcessCost + baseOverhead;
  
  const bankChargesAmount = totalCostBeforeBankAndAgent * (Number(overhead.bankChargesPercent || 0) / 100);
  const agentCommissionAmount = totalCostBeforeBankAndAgent * (Number(overhead.agentCommissionPercent || 0) / 100);
  const totalOverhead = baseOverhead + bankChargesAmount + agentCommissionAmount;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <Text style={styles.sheetTitle}>Costing &amp; Margin Sheet</Text>
            <Text style={styles.sheetSubtitle}>Style: {sheet?.styleName || "N/A"}</Text>
          </View>
          <View style={styles.factoryInfo}>
            <Text style={styles.factoryName}>{sheet?.factoryName || "Threadline Partner"}</Text>
            <Text style={{ color: "#64748B", fontSize: 8 }}>Date: {new Date(sheet?.createdAt || Date.now()).toLocaleDateString()}</Text>
          </View>
        </View>

        <View style={styles.gridTwo}>
          <View style={styles.gridCol}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Style Name:</Text>
              <Text style={styles.metaValue}>{sheet?.styleName || "N/A"}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Order Qty:</Text>
              <Text style={styles.metaValue}>{Number(sheet?.quantity || 0).toLocaleString()} units</Text>
            </View>
          </View>
          <View style={styles.gridCol}>
            {sheet?.targetPrice && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Target Price:</Text>
                <Text style={styles.metaValue}>${formatCurrency(sheet?.targetPrice)}</Text>
              </View>
            )}
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Currency:</Text>
              <Text style={styles.metaValue}>USD ($)</Text>
            </View>
          </View>
        </View>

        {sheet?.description && (
          <View style={{ marginBottom: 15 }}>
            <Text style={styles.metaLabel}>Description:</Text>
            <Text style={{ fontSize: 9, color: "#334155", marginTop: 2 }}>{sheet.description}</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>1. Direct Materials (Fabric &amp; Trims)</Text>
        <View style={styles.tableHeader}>
          <Text style={styles.colName}>Material</Text>
          <Text style={styles.colQty}>Qty/Weight</Text>
          <Text style={styles.colUnit}>Unit</Text>
          <Text style={styles.colRate}>Rate ($)</Text>
          <Text style={styles.colTotal}>Total ($)</Text>
        </View>

        {fabrics.map((f: any, idx: number) => (
          <View key={"f-" + idx} style={styles.tableRow}>
            <Text style={styles.colName}>Fabric: {f.fabricType || "N/A"}</Text>
            <Text style={styles.colQty}>{f.weight}</Text>
            <Text style={styles.colUnit}>{f.unit}</Text>
            <Text style={styles.colRate}>${formatCurrency(f.rate)}</Text>
            <Text style={styles.colTotal}>${formatCurrency(Number(f.weight) * Number(f.rate))}</Text>
          </View>
        ))}

        {trims.map((t: any, idx: number) => (
          <View key={"t-" + idx} style={styles.tableRow}>
            <Text style={styles.colName}>Trim: {t.item || "N/A"}</Text>
            <Text style={styles.colQty}>{t.qty}</Text>
            <Text style={styles.colUnit}>{t.unit}</Text>
            <Text style={styles.colRate}>${formatCurrency(t.rate)}</Text>
            <Text style={styles.colTotal}>${formatCurrency(Number(t.qty) * Number(t.rate))}</Text>
          </View>
        ))}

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
              <Text style={styles.metaValue}>{sheet?.marginPercent || 0}%</Text>
            </View>
            <View style={styles.outputItem}>
              <Text style={styles.metaLabel}>Suggested Selling Price:</Text>
              <Text style={styles.metaValue}>${formatCurrency(sheet?.suggestedPrice)}</Text>
            </View>
            <View style={styles.outputItem}>
              <Text style={styles.metaLabel}>Profit Per Unit:</Text>
              <Text style={styles.metaValue}>${formatCurrency(sheet?.profitPerUnit)}</Text>
            </View>
            <View style={[styles.outputItem, { width: "100%", borderBottomWidth: 0 }]}>
              <Text style={styles.metaLabel}>Estimated Total Profit (Order):</Text>
              <Text style={{ fontWeight: "bold", color: "#16A34A" }}>
                ${formatCurrency((sheet?.profitPerUnit || 0) * (sheet?.quantity || 0))}
              </Text>
            </View>

            <View style={styles.grandCostRow}>
              <Text style={styles.grandCostLabel}>TOTAL COST PER GARMENT:</Text>
              <Text style={styles.grandCostValue}>${formatCurrency(sheet?.totalCostPerUnit)}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.poweredBy}>Powered by Threadline</Text>
      </Page>
    </Document>
  );
};
