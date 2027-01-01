"use client";

import { yarnRows, measurements, accessoryRows } from "@/lib/costing-data";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveCostingSheet } from "@/app/actions/costing";
import { Plus, Trash2, Calculator, Save, Loader2, ArrowLeft, RefreshCw, Ruler, Layers } from "lucide-react";
import { toast } from "react-hot-toast";
import useSWR from "swr";

type YarnComponent = {
  id: string;
  count: string;
  usagePercent: string;
  bagRate: string;
};

type MeasurementComponent = {
  id: string;
  name: string;
  gsm: string;
  length: string;
  lMargin: string;
  width: string;
  wMargin: string;
  pcs: string;
};

type Accessory = {
  id: string;
  item: string;
  price: string;
};

// Exchange rate fetcher for external API
const exchangeRateFetcher = async (url: string) => {
  const res = await fetch(url, {signal: AbortSignal.timeout(10000)});
  if (!res.ok) throw new Error("Failed to fetch exchange rate");
  return res.json();
};

const DEFAULT_ACCESSORIES = [
  { id: "1", item: "Main Label", price: "" },
  { id: "2", item: "Size Label", price: "" },
  { id: "3", item: "Care Label", price: "" },
  { id: "4", item: "PO Label", price: "" },
  { id: "5", item: "Hang Tag (3-Layer)", price: "" },
  { id: "6", item: "Hang Tag (2-Layer)", price: "" },
  { id: "7", item: "Elastic Tape", price: "" },
  { id: "8", item: "Buttons", price: "" },
  { id: "9", item: "Carton", price: "" },
  { id: "10", item: "Stiffener", price: "" },
  { id: "11", item: "Master Polybag", price: "" },
  { id: "12", item: "Polybag", price: "" },
  { id: "13", item: "Safety Pin (Silver)", price: "" },
  { id: "14", item: "Sewing Thread (2500yrd)", price: "" },
];

const CURRENCIES = ["USD", "EUR", "GBP", "PKR", "INR", "BDT", "CNY"];

function calcComponentConsumption(c: MeasurementComponent) {
  const length = parseFloat(c.length) || 0;
  const lMargin = parseFloat(c.lMargin) || 0;
  const width = parseFloat(c.width) || 0;
  const wMargin = parseFloat(c.wMargin) || 0;
  const gsm = parseFloat(c.gsm) || 0;
  const pcs = parseFloat(c.pcs) || 1;
  return (((length + lMargin) * (width + wMargin) * gsm) / 1550) * pcs;
}

function calcComponentConsumptionMeters(c: MeasurementComponent, fabricWidthInches: number, unit: string = "METER") {
  const length = parseFloat(c.length) || 0;
  const lMargin = parseFloat(c.lMargin) || 0;
  const width = parseFloat(c.width) || 0;
  const wMargin = parseFloat(c.wMargin) || 0;
  const pcs = parseFloat(c.pcs) || 1;
  const widthDivisor = fabricWidthInches > 0 ? fabricWidthInches : 58;
  const lengthDivisor = unit === "YARDS" ? 36 : 39.3701;
  return (((length + lMargin) * (width + wMargin) * pcs) / (widthDivisor * lengthDivisor));
}

export default function CostingForm({ initialData = null }: { initialData?: Partial<import("@prisma/client").CostingSheet> | null }) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  // CURRENCY SETTINGS
  const [baseCurrency, setBaseCurrency] = useState(initialData?.baseCurrency || "PKR");
  const [targetCurrency, setTargetCurrency] = useState(initialData?.targetCurrency || "USD");
  // A saved or manually entered rate belongs only to the current currency pair.
  const [manualRate,setManualRate]=useState<string | undefined>(initialData?.conversionRate?.toString());
  const sameCurrency=baseCurrency===targetCurrency;
  const {data: rateData,isValidating:fetchingRate,mutate:refreshRate}=useSWR(
    sameCurrency || manualRate!==undefined ? null : "https://api.exchangerate-api.com/v4/latest/"+baseCurrency,
    exchangeRateFetcher,
    {revalidateOnFocus:false,revalidateOnReconnect:false,shouldRetryOnError:false}
  );
  const conversionRate=sameCurrency?"1":manualRate??String(rateData?.rates?.[targetCurrency]??"");
  const hasValidRate=Number.isFinite(Number(conversionRate)) && Number(conversionRate)>0;
  const fetchExchangeRate=()=>{
    if(manualRate!==undefined) setManualRate(undefined);
    else void refreshRate().catch(()=>undefined);
  };

  // SECTION 1: Style Header
  const [customerName, setCustomerName] = useState(initialData?.customerName || "");
  const [styleCode, setStyleCode] = useState(initialData?.styleCode || "");
  const [styleDescription, setStyleDescription] = useState(initialData?.styleDescription || "");
  const [category, setCategory] = useState(initialData?.category || "Womens");
  const [fabricType, setFabricType] = useState(initialData?.fabricType || "");
  const [gsm, setGsm] = useState<string>(initialData?.gsm?.toString() || "");
  const [color, setColor] = useState(initialData?.color || "");
  const [sizeRange, setSizeRange] = useState(initialData?.sizeRange || "");
  const [quantity, setQuantity] = useState<string>(initialData?.quantity?.toString() || "");
  const [moq, setMoq] = useState(initialData?.moq || "");
  const [embellishment, setEmbellishment] = useState(initialData?.embellishment || "");
  const [washType, setWashType] = useState(initialData?.washType || "");

  // COSTING METHOD & FABRIC PER METER SETTINGS
  const [costingMethod, setCostingMethod] = useState<"YARN" | "FABRIC_METER">(
    initialData?.costingMethod === "FABRIC_METER" ? "FABRIC_METER" : "YARN"
  );
  const [fabricUnit, setFabricUnit] = useState<"METER" | "YARDS">(
    initialData?.fabricUnit === "YARDS" ? "YARDS" : "METER"
  );
  const [fabricRatePerMeter, setFabricRatePerMeter] = useState<string>(
    initialData?.fabricRatePerMeter?.toString() || ""
  );
  const [fabricWidthInches, setFabricWidthInches] = useState<string>(
    initialData?.fabricWidthInches?.toString() || "58"
  );
  const [fabricInwardFreight, setFabricInwardFreight] = useState<string>(
    ""
  );
  const [fabricFinishingRate, setFabricFinishingRate] = useState<string>(
    ""
  );
  const [consumptionEntryMode, setConsumptionEntryMode] = useState<"CALCULATED" | "DIRECT">(
    initialData?.consumptionEntryMode === "DIRECT" ? "DIRECT" : "CALCULATED"
  );
  const [directConsumptionValue, setDirectConsumptionValue] = useState<string>(
    initialData?.directConsumptionValue?.toString() || initialData?.garmentConsumptionMeters?.toString() || ""
  );

  // SECONDARY / TRIM / POCKETING FABRIC (Per Meter)
  const [hasTrimFabric, setHasTrimFabric] = useState<boolean>(
    initialData?.hasTrimFabric ?? initialData?.hasRib ?? false
  );
  const [trimFabricName, setTrimFabricName] = useState<string>(
    initialData?.ribFabricName || ""
  );
  const [trimFabricRatePerMeter, setTrimFabricRatePerMeter] = useState<string>(
    initialData?.trimFabricRatePerMeter?.toString() || ""
  );
  const [trimFabricWidthInches, setTrimFabricWidthInches] = useState<string>(
    initialData?.trimFabricWidthInches?.toString() || "58"
  );
  const [trimDirectConsumption, setTrimDirectConsumption] = useState<string>(
    initialData?.trimGarmentConsumptionMeters?.toString() || ""
  );

  const TABS = [
    "Style Header",
    costingMethod === "FABRIC_METER" ? "Fabric Rates & Sourcing" : "Yarn & Processing",
    "Fabric Consumption",
    "CMT & Embellishment",
    "Accessories",
    "Miscellaneous",
    "Pricing & Export"
  ];

  // SECTION 2: Yarn & Knitting/Dyeing (Main Body)
  const [bagWeightKg, setBagWeightKg] = useState<string>(initialData?.bagWeightKg?.toString() || "");
  const initYarn = yarnRows(initialData?.yarnComponents);
  const [yarnComponents, setYarnComponents] = useState<YarnComponent[]>(
    initYarn.length > 0 ? initYarn.map((y) => ({...y, usagePercent: y.usagePercent?.toString() || "", bagRate: y.bagRate?.toString() || ""}))
    : [{ id: "y1", count: "", usagePercent: "", bagRate: "" }]
  );

  const [perKgKnittingRate, setPerKgKnittingRate] = useState<string>(initialData?.perKgKnittingRate?.toString() || "");
  const [knittingWastage, setKnittingWastage] = useState<string>(initialData?.knittingWastage !== undefined ? (initialData.knittingWastage * 100).toString() : "");
  const [perKgDyeingRate, setPerKgDyeingRate] = useState<string>(initialData?.perKgDyeingRate?.toString() || "");
  const [dyeingWastage, setDyeingWastage] = useState<string>(initialData?.dyeingWastage !== undefined ? (initialData.dyeingWastage * 100).toString() : "");
  const [perKgAOP, setPerKgAOP] = useState<string>(initialData?.perKgAOP?.toString() || "");
  const [aopWastage, setAopWastage] = useState<string>(initialData?.aopWastage !== undefined ? (initialData.aopWastage * 100).toString() : "");

  // SECTION 3: Fabric Consumption
  const initMainBody = measurements(initialData?.mainBodyComponents);
  const [mainBodyComponents, setMainBodyComponents] = useState<MeasurementComponent[]>(
    initMainBody.length > 0 ? initMainBody.map((c, index) => ({
      id: c.id || "component-" + index, name: c.name || "", gsm: c.gsm?.toString() || "",
      length: c.length?.toString() || "", lMargin: c.lMargin?.toString() || "", 
      width: c.width?.toString() || "", wMargin: c.wMargin?.toString() || "", pcs: c.pcs?.toString() || ""
    }))
    : [
      { id: "m1", name: "FRONT + BACK", gsm: "", length: "", lMargin: "2", width: "", wMargin: "2", pcs: "2" },
      { id: "m2", name: "SLEEVE", gsm: "", length: "", lMargin: "2", width: "", wMargin: "2", pcs: "2" },
      { id: "m3", name: "BACK NECK TAPE", gsm: "", length: "", lMargin: "", width: "", wMargin: "", pcs: "" }
    ]
  );
  const [mainBodyWastage, setMainBodyWastage] = useState<string>(initialData?.mainBodyWastage !== undefined ? (initialData.mainBodyWastage * 100).toString() : "");

  const [hasRib, setHasRib] = useState<boolean>(initialData?.hasRib || false);
  const [ribFabricName, setRibFabricName] = useState<string>(initialData?.ribFabricName || "");
  const [ribGsm, setRibGsm] = useState<string>(initialData?.ribGsm?.toString() || "");
  const initRibYarn = yarnRows(initialData?.ribYarnComponents);
  const [ribYarnComponents, setRibYarnComponents] = useState<YarnComponent[]>(
    initRibYarn.length > 0 ? initRibYarn.map((y) => ({...y, usagePercent: y.usagePercent?.toString() || "", bagRate: y.bagRate?.toString() || ""}))
    : [{ id: "ry1", count: "", usagePercent: "", bagRate: "" }]
  );
  const [ribKnittingRate, setRibKnittingRate] = useState<string>(initialData?.ribKnittingRate?.toString() || "");
  const [ribKnittingWastage] = useState<string>(initialData?.ribKnittingWastage !== undefined ? (initialData.ribKnittingWastage * 100).toString() : "");
  const [ribDyeingRate, setRibDyeingRate] = useState<string>(initialData?.ribDyeingRate?.toString() || "");
  const [ribDyeingWastage] = useState<string>(initialData?.ribDyeingWastage !== undefined ? (initialData.ribDyeingWastage * 100).toString() : "");
  const [ribAOP, setRibAOP] = useState<string>(initialData?.ribAOP?.toString() || "");

  const initRibComps = measurements(initialData?.ribComponents);
  const [ribComponents, setRibComponents] = useState<MeasurementComponent[]>(
    initRibComps.length > 0 ? initRibComps.map((c, index) => ({
      id: c.id || "component-" + index, name: c.name || "", gsm: c.gsm?.toString() || "",
      length: c.length?.toString() || "", lMargin: c.lMargin?.toString() || "", 
      width: c.width?.toString() || "", wMargin: c.wMargin?.toString() || "", pcs: c.pcs?.toString() || ""
    }))
    : [
      { id: "r1", name: "Neck", gsm: "", length: "", lMargin: "1", width: "", wMargin: "1.5", pcs: "2" },
      { id: "r2", name: "Cuff", gsm: "", length: "", lMargin: "1", width: "", wMargin: "1", pcs: "4" },
      { id: "r3", name: "Bottom Band", gsm: "", length: "", lMargin: "1", width: "", wMargin: "1", pcs: "2" },
    ]
  );
  const [ribWastage, setRibWastage] = useState<string>(initialData?.ribWastage !== undefined ? (initialData.ribWastage * 100).toString() : "");

  const [jerseyTrimGrams, setJerseyTrimGrams] = useState<string>(initialData?.jerseyTrimGrams?.toString() || "");

  // SECTION 4: CMT
  const [cmtCost, setCmtCost] = useState<string>(initialData?.cmtCost?.toString() || "");
  const [printCost, setPrintCost] = useState<string>(initialData?.printCost?.toString() || "");
  const [embellishmentCost, setEmbellishmentCost] = useState<string>(initialData?.embellishmentCost?.toString() || "");
  const [testingCost, setTestingCost] = useState<string>(initialData?.testingCost?.toString() || "");
  const [samplingCost, setSamplingCost] = useState<string>(initialData?.samplingCost?.toString() || "");

  // SECTION 5: Wash & Logistics
  const [washCostPerKg, setWashCostPerKg] = useState<string>(initialData?.washCostPerKg?.toString() || "");
  const [localLogistics, setLocalLogistics] = useState<string>(initialData?.localLogistics?.toString() || ""); 
  const [miscCost, setMiscCost] = useState<string>(initialData?.miscCost?.toString() || "");

  // SECTION 6: Accessories
  const initAcc = accessoryRows(initialData?.accessories);
  const [accessories, setAccessories] = useState<Accessory[]>(
    initAcc.length > 0
      ? initAcc.map((a) => ({...a, price: a.price?.toString() || ""}))
      : DEFAULT_ACCESSORIES
  );

  // SECTION 7 & 8: Overheads, Margins, Export
  const [excessCuttingPct, setExcessCuttingPct] = useState<string>(initialData?.excessCuttingPct !== undefined ? (initialData.excessCuttingPct * 100).toString() : "");
  const [overheadsPct, setOverheadsPct] = useState<string>(initialData?.overheadsPct !== undefined ? (initialData.overheadsPct * 100).toString() : "");
  const [bankChargesPct, setBankChargesPct] = useState<string>(initialData?.bankChargesPct !== undefined ? (initialData.bankChargesPct * 100).toString() : "");
  const [profitPct, setProfitPct] = useState<string>(initialData?.targetMarginPct !== undefined ? (initialData.targetMarginPct * 100).toString() : "");
  const [dutiesPct, setDutiesPct] = useState<string>(initialData?.dutiesPct !== undefined ? (initialData.dutiesPct * 100).toString() : "");
  const [seaFreightPerPcs, setSeaFreightPerPcs] = useState<string>(initialData?.seaFreightPerPcs?.toString() || "");
  const [domesticTruckingPerPcs, setDomesticTruckingPerPcs] = useState<string>(initialData?.domesticTruckingPerPcs?.toString() || "");
  const [ddpTarget, setDdpTarget] = useState<string>(initialData?.ddpTarget?.toString() || "");

  // CALCULATIONS (Live)
  const c_bagWeightKg = parseFloat(bagWeightKg) || 45.36;
  const c_quantity = parseFloat(quantity) || 1;
  const c_conversionRate = Number(conversionRate);

  // Main Body Yarn
  const totalYarnUsage = yarnComponents.reduce((acc, y) => acc + (parseFloat(y.usagePercent) / 100 || 0), 0);
  const perKgYarnCost = c_bagWeightKg > 0 
    ? yarnComponents.reduce((acc, y) => acc + ((parseFloat(y.usagePercent) / 100 || 0) * (parseFloat(y.bagRate) || 0)), 0) / c_bagWeightKg 
    : 0;

  const c_knittingRate = parseFloat(perKgKnittingRate) || 35;
  const c_knittingWastage = (parseFloat(knittingWastage) / 100) || 0.025;
  const c_dyeingRate = parseFloat(perKgDyeingRate) || 230;
  const c_dyeingWastage = (parseFloat(dyeingWastage) / 100) || 0.07;
  const c_aopRate = parseFloat(perKgAOP) || 0;
  const c_aopWastage = (parseFloat(aopWastage) / 100) || 0;

  const knittingCostPerKg = (perKgYarnCost + c_knittingRate) * (1 + c_knittingWastage);
  const dyeingCostPerKg = (knittingCostPerKg + c_dyeingRate) * (1 + c_dyeingWastage);
  const mainBodyFabricPerKgRate = (dyeingCostPerKg + c_aopRate) * (1 + c_aopWastage);

  // Rib Yarn
  const c_ribKnittingRate = parseFloat(ribKnittingRate) || 40;
  const c_ribKnittingWastage = (parseFloat(ribKnittingWastage) / 100) || 0.025;
  const c_ribDyeingRate = parseFloat(ribDyeingRate) || 450;
  const c_ribDyeingWastage = (parseFloat(ribDyeingWastage) / 100) || 0.07;
  const c_ribAopRate = parseFloat(ribAOP) || 0;

  const ribPerKgYarnCost = c_bagWeightKg > 0 
    ? ribYarnComponents.reduce((acc, y) => acc + ((parseFloat(y.usagePercent) / 100 || 0) * (parseFloat(y.bagRate) || 0)), 0) / c_bagWeightKg 
    : 0;

  const ribKnittingCostPerKg = (ribPerKgYarnCost + c_ribKnittingRate) * (1 + c_ribKnittingWastage);
  const ribDyeingCostPerKg = (ribKnittingCostPerKg + c_ribDyeingRate) * (1 + c_ribDyeingWastage);
  const ribFabricPerKgRate = (ribDyeingCostPerKg + c_ribAopRate);

  // Main Body Consumption (Knitted Yarn Mode)
  const mainBodyRawTotal = mainBodyComponents.reduce((sum, c) => c.name === "BACK NECK TAPE" ? sum : sum + calcComponentConsumption(c), 0);
  const c_mainBodyWastage = (parseFloat(mainBodyWastage) / 100) || 0.08;
  const mainBodyAfterWastage = mainBodyRawTotal * (1 + c_mainBodyWastage);
  const mainBodyKg = mainBodyAfterWastage / 1000;
  const mainBodyCost = mainBodyKg * mainBodyFabricPerKgRate;

  // Rib Consumption (Knitted Yarn Mode)
  const ribRawTotal = ribComponents.reduce((sum, c) => sum + calcComponentConsumption(c), 0);
  const c_ribWastage = (parseFloat(ribWastage) / 100) || 0.08;
  const ribAfterWastage = ribRawTotal * (1 + c_ribWastage);
  const ribKg = hasRib ? ribAfterWastage / 1000 : 0;
  const ribCost = hasRib ? ribKg * ribFabricPerKgRate : 0;

  // Jersey Trim (Knitted Yarn Mode)
  const c_jerseyTrimGrams = parseFloat(jerseyTrimGrams) || 10;
  const jerseyTrimCost = (c_jerseyTrimGrams * mainBodyFabricPerKgRate) / 1000;

  // ==========================================
  // PER METER / DIRECT FABRIC CALCULATIONS
  // ==========================================
  const c_fabricRatePerMeter = parseFloat(fabricRatePerMeter) || 0;
  const c_fabricInwardFreight = parseFloat(fabricInwardFreight) || 0;
  const c_fabricFinishingRate = parseFloat(fabricFinishingRate) || 0;
  const netFabricRatePerMeter = c_fabricRatePerMeter + c_fabricInwardFreight + c_fabricFinishingRate;
  const c_fabricWidthInches = parseFloat(fabricWidthInches) || 58;

  // Main Body Consumption in Meters
  const mainBodyMetersCalculatedRaw = mainBodyComponents.reduce((sum, c) => 
    sum + calcComponentConsumptionMeters(c, c_fabricWidthInches, fabricUnit), 0
  );
  const mainBodyMetersRaw = consumptionEntryMode === "DIRECT" 
    ? (parseFloat(directConsumptionValue) || 0)
    : mainBodyMetersCalculatedRaw;

  const totalGarmentConsumptionMeters = mainBodyMetersRaw * (1 + c_mainBodyWastage);
  const totalOrderFabricMeters = totalGarmentConsumptionMeters * c_quantity;
  const mainBodyFabricCostPerPiece = totalGarmentConsumptionMeters * netFabricRatePerMeter;

  // Trim / Secondary Fabric in Meters
  const c_trimFabricRate = parseFloat(trimFabricRatePerMeter) || 0;
  const c_trimWidthInches = parseFloat(trimFabricWidthInches) || 58;
  const trimMetersCalculatedRaw = ribComponents.reduce((sum, c) => 
    sum + calcComponentConsumptionMeters(c, c_trimWidthInches, fabricUnit), 0
  );
  const trimMetersRaw = trimDirectConsumption && parseFloat(trimDirectConsumption) > 0
    ? parseFloat(trimDirectConsumption)
    : trimMetersCalculatedRaw;
  const totalTrimGarmentConsumptionMeters = trimMetersRaw * (1 + c_ribWastage);
  const trimFabricCostPerPiece = (hasTrimFabric || hasRib) ? (totalTrimGarmentConsumptionMeters * c_trimFabricRate) : 0;

  // FINAL PER PCS FABRIC COST (Unified for both modes)
  const perPcsFabricCost = costingMethod === "FABRIC_METER"
    ? (mainBodyFabricCostPerPiece + trimFabricCostPerPiece)
    : (mainBodyCost + jerseyTrimCost + ribCost);

  // Effective Main Body KG for washing cost
  const effectiveMainBodyKg = costingMethod === "FABRIC_METER"
    ? (totalGarmentConsumptionMeters * (c_fabricWidthInches * 0.0254) * (parseFloat(gsm) || 180)) / 1000
    : mainBodyKg;

  // Wash Uses Garment Net Weight
  const c_washRatePerKg = parseFloat(washCostPerKg) || 0;
  const washCostPerPcs = (effectiveMainBodyKg * 0.8 * c_washRatePerKg);

  const c_localLogistics = parseFloat(localLogistics) || 0;
  const perPcsLogistics = c_localLogistics / c_quantity;
  const c_miscCost = parseFloat(miscCost) || 0;

  const c_cmtCost = parseFloat(cmtCost) || 0;
  const c_printCost = parseFloat(printCost) || 0;
  const c_embellishmentCost = parseFloat(embellishmentCost) || 0;
  const c_testingCost = parseFloat(testingCost) || 0;
  const c_samplingCost = parseFloat(samplingCost) || 0;

  const totalAccessoriesCost = accessories.reduce((acc, a) => acc + (parseFloat(a.price) || 0), 0);

  const totalCostDirect = perPcsFabricCost + c_cmtCost + c_printCost + c_embellishmentCost 
                    + c_testingCost + c_samplingCost + washCostPerPcs + perPcsLogistics + c_miscCost
                    + totalAccessoriesCost;

  const c_excessCuttingPct = (parseFloat(excessCuttingPct) / 100) || 0.07;
  const c_overheadsPct = (parseFloat(overheadsPct) / 100) || 0.10;
  const c_bankChargesPct = (parseFloat(bankChargesPct) / 100) || 0.03;

  const afterCutting = totalCostDirect * (1 + c_excessCuttingPct);
  const afterOverheads = afterCutting * (1 + c_overheadsPct);
  const finalCostBase = afterOverheads * (1 + c_bankChargesPct); 

  const netPriceUSD = baseCurrency === targetCurrency ? finalCostBase : (finalCostBase * c_conversionRate);
  const c_profitPct = (parseFloat(profitPct) / 100) || 0.10;
  const salePriceUSD = netPriceUSD * (1 + c_profitPct);
  const profitPerPcsUSD = salePriceUSD - netPriceUSD;

  const fobUSD = salePriceUSD;
  const c_dutiesPct = (parseFloat(dutiesPct) / 100) || 0;
  const afterDuties = fobUSD * (1 + c_dutiesPct);
  const c_seaFreight = parseFloat(seaFreightPerPcs) || 0;
  const ldpUSD = afterDuties + c_seaFreight;
  const c_domesticTrucking = parseFloat(domesticTruckingPerPcs) || 0;
  const ddpUSD = ldpUSD + c_domesticTrucking;

  const target = parseFloat(ddpTarget) || 0;
  const variance = target > 0 ? ((ddpUSD - target) / target) * 100 : null;

  // Array Handlers
  const addYarn = () => setYarnComponents([...yarnComponents, { id: Math.random().toString(), count: "", usagePercent: "", bagRate: "" }]);
  const updateYarn = (id: string, field: keyof YarnComponent, value: string) => {
    setYarnComponents(yarnComponents.map(y => y.id === id ? { ...y, [field]: value } : y));
  };
  const removeYarn = (id: string) => setYarnComponents(yarnComponents.filter(y => y.id !== id));

  const addMainBodyComponent = () => setMainBodyComponents([...mainBodyComponents, { id: Math.random().toString(), name: "", gsm: "", length: "", lMargin: "", width: "", wMargin: "", pcs: "1" }]);
  const updateMainBodyComponent = (id: string, field: keyof MeasurementComponent, value: string) => {
    setMainBodyComponents(mainBodyComponents.map(c => c.id === id ? { ...c, [field]: value } : c));
  };
  const removeMainBodyComponent = (id: string) => setMainBodyComponents(mainBodyComponents.length > 1 ? mainBodyComponents.filter(c => c.id !== id) : mainBodyComponents);

  const addRibYarn = () => setRibYarnComponents([...ribYarnComponents, { id: Math.random().toString(), count: "", usagePercent: "", bagRate: "" }]);
  const updateRibYarn = (id: string, field: keyof YarnComponent, value: string) => {
    setRibYarnComponents(ribYarnComponents.map(y => y.id === id ? { ...y, [field]: value } : y));
  };
  const removeRibYarn = (id: string) => setRibYarnComponents(ribYarnComponents.filter(y => y.id !== id));

  const addRibComponent = () => setRibComponents([...ribComponents, { id: Math.random().toString(), name: "", gsm: "", length: "", lMargin: "", width: "", wMargin: "", pcs: "1" }]);
  const updateRibComponent = (id: string, field: keyof MeasurementComponent, value: string) => {
    setRibComponents(ribComponents.map(c => c.id === id ? { ...c, [field]: value } : c));
  };
  const removeRibComponent = (id: string) => setRibComponents(ribComponents.length > 1 ? ribComponents.filter(c => c.id !== id) : ribComponents);

  const addAccessory = () => setAccessories([...accessories, { id: Math.random().toString(), item: "", price: "" }]);
  const updateAccessory = (id: string, field: keyof Accessory, value: string) => {
    setAccessories(accessories.map(a => a.id === id ? { ...a, [field]: value } : a));
  };
  const removeAccessory = (id: string) => setAccessories(accessories.filter(a => a.id !== id));

  const handleSave = async () => {
    if (!customerName || !styleDescription || !fabricType || quantity === "" || (costingMethod === "YARN" && gsm === "")) {
      toast.error("Please fill in required style header fields (*)");
      setActiveTab(0);
      return;
    }

    if (!hasValidRate) {
      setActiveTab(6);
      toast.error("Enter a positive conversion rate before saving.");
      return;
    }
    setIsSaving(true);
    const dataToSave = {
      inquiryId: initialData?.inquiryId || undefined,
      customerName, styleCode, styleDescription, category, fabricType,
      gsm: parseFloat(gsm) || 0, color, sizeRange, quantity: c_quantity,
      moq, embellishment, washType,
      costingMethod,
      fabricUnit,
      fabricRatePerMeter: netFabricRatePerMeter,
      fabricWidthInches: c_fabricWidthInches,
      consumptionEntryMode,
      garmentConsumptionMeters: totalGarmentConsumptionMeters,
      directConsumptionValue: parseFloat(directConsumptionValue) || null,
      totalOrderFabricMeters,
      hasTrimFabric: hasTrimFabric || hasRib,
      trimFabricRatePerMeter: c_trimFabricRate,
      trimFabricWidthInches: c_trimWidthInches,
      trimGarmentConsumptionMeters: totalTrimGarmentConsumptionMeters,
      bagWeightKg: c_bagWeightKg, perKgKnittingRate: c_knittingRate, knittingWastage: c_knittingWastage, 
      perKgDyeingRate: c_dyeingRate, dyeingWastage: c_dyeingWastage, perKgAOP: c_aopRate, aopWastage: c_aopWastage,
      cmtCost: c_cmtCost, printCost: c_printCost, embellishmentCost: c_embellishmentCost, 
      testingCost: c_testingCost, samplingCost: c_samplingCost,
      washCostPerKg: c_washRatePerKg, localLogistics: c_localLogistics, miscCost: c_miscCost,
      excessCuttingPct: c_excessCuttingPct, overheadsPct: c_overheadsPct, bankChargesPct: c_bankChargesPct, 
      conversionRate: c_conversionRate, targetMarginPct: c_profitPct,
      dutiesPct: c_dutiesPct, seaFreightPerPcs: c_seaFreight, domesticTruckingPerPcs: c_domesticTrucking,
      baseCurrency, targetCurrency,
      ddpTarget: ddpTarget === "" ? null : parseFloat(ddpTarget),
      // JSONs
      yarnComponents: yarnComponents.map(y => ({...y, usagePercent: parseFloat(y.usagePercent)||0, bagRate: parseFloat(y.bagRate)||0})),
      mainBodyComponents: mainBodyComponents.map(c => ({...c, gsm: parseFloat(c.gsm)||0, length: parseFloat(c.length)||0, lMargin: parseFloat(c.lMargin)||0, width: parseFloat(c.width)||0, wMargin: parseFloat(c.wMargin)||0, pcs: parseFloat(c.pcs)||1})),
      mainBodyWastage: c_mainBodyWastage,
      hasRib, ribFabricName: costingMethod === "FABRIC_METER" ? trimFabricName : ribFabricName, ribGsm: parseFloat(ribGsm)||0,
      ribYarnComponents: ribYarnComponents.map(y => ({...y, usagePercent: parseFloat(y.usagePercent)||0, bagRate: parseFloat(y.bagRate)||0})),
      ribKnittingRate: c_ribKnittingRate, ribKnittingWastage: c_ribKnittingWastage,
      ribDyeingRate: c_ribDyeingRate, ribDyeingWastage: c_ribDyeingWastage, ribAOP: c_ribAopRate,
      ribComponents: ribComponents.map(c => ({...c, gsm: parseFloat(c.gsm)||0, length: parseFloat(c.length)||0, lMargin: parseFloat(c.lMargin)||0, width: parseFloat(c.width)||0, wMargin: parseFloat(c.wMargin)||0, pcs: parseFloat(c.pcs)||1})),
      ribWastage: c_ribWastage, jerseyTrimGrams: c_jerseyTrimGrams,
      accessories: accessories.map(a => ({...a, price: parseFloat(a.price)||0})),
      // Computed outputs
      fabricPerKgRate: costingMethod === "FABRIC_METER" ? netFabricRatePerMeter : mainBodyFabricPerKgRate,
      perPcsFabricCost, totalCost: finalCostBase,
      netPriceUSD, salePriceUSD, profitPerPcsUSD, fobPriceUSD: fobUSD, ldpPriceUSD: ldpUSD, ddpPriceUSD: ddpUSD
    };

    const res = await saveCostingSheet(dataToSave, initialData?.id);
    if (res.success) {
      toast.success("Costing sheet saved successfully!");
      router.push(`/dashboard/costing/${res.costingSheetId}`);
      router.refresh();
    } else {
      toast.error(res.error || "Failed to save");
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1400px] mx-auto pb-20">

      {/* Top Bar: Navigation & Save */}
      <div className="lg:sticky top-0 z-20 bg-slate-50 border-b border-slate-200 pb-0 pt-4 px-2">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-4">
            <button onClick={() => router.back()} className="text-slate-500 hover:text-slate-900 transition-colors p-2 bg-white rounded-xl border border-slate-200 shadow-sm">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-xl font-bold text-slate-900">{initialData ? 'Edit Costing Sheet' : 'New Costing Sheet'}</h2>
              <p className="text-xs text-slate-500">Fast, versatile garment costing for knits and wovens</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            {/* Costing Mode Selector */}
            <div className="inline-flex p-1 bg-slate-200/80 rounded-xl border border-slate-300">
              <button
                type="button"
                onClick={() => setCostingMethod("YARN")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  costingMethod === "YARN"
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="Knitwear manufacturing with raw yarn, knitting and dyeing"
              >
                <span>🧵</span>
                <span>Yarn / KG</span>
              </button>
              <button
                type="button"
                onClick={() => setCostingMethod("FABRIC_METER")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  costingMethod === "FABRIC_METER"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="Woven garments & direct fabric purchase per meter/yard"
              >
                <span>📐</span>
                <span>Per Meter / Yard</span>
              </button>
            </div>

            <button
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 active:scale-95 transition-all shadow-sm disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Save Costing</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <label className="block lg:hidden pb-3 text-sm font-medium">
          Costing section
          <select className="mt-1.5 w-full rounded-xl border bg-white px-3 py-3 text-base"
            value={activeTab} onChange={e=>setActiveTab(Number(e.target.value))}>
            {TABS.map((tab,i)=><option key={tab} value={i}>{i+1}. {tab}</option>)}
          </select>
        </label>
        <div className="hidden lg:flex flex-wrap gap-1 pb-px mt-2 border-b border-slate-200">
          {TABS.map((tab, idx) => (
            <button
              key={tab}
              aria-pressed={activeTab===idx}
              onClick={() => setActiveTab(idx)}
              className={`px-4 py-3 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                activeTab === idx
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* LEFT PANEL: TAB CONTENT */}
        <div className="flex-1 min-w-0 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">

          {/* TAB 0: STYLE HEADER */}
          {activeTab === 0 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Customer *</label>
                  <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Boot Barn" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Style Code</label>
                  <input type="text" value={styleCode} onChange={e => setStyleCode(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. TC2612" />
                </div>
                <div className="md:col-span-2 xl:col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Description *</label>
                  <input type="text" value={styleDescription} onChange={e => setStyleDescription(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Graphic Tee" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Category</label>
                  <select value={category} onChange={e => setCategory(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm">
                    <option>Womens</option><option>Mens</option><option>Kids</option><option>Unisex</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Fabric Type *</label>
                  <input type="text" value={fabricType} onChange={e => setFabricType(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Jersey 100% Cotton" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                    {costingMethod === "YARN" ? "GSM *" : "GSM (Optional for Woven)"}
                  </label>
                  <input type="number" value={gsm} onChange={e => setGsm(e.target.value)} placeholder={costingMethod === "YARN" ? "e.g. 180" : "e.g. 140 or leave blank"} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Color / PMS</label>
                  <input type="text" value={color} onChange={e => setColor(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Size Range</label>
                  <input type="text" value={sizeRange} onChange={e => setSizeRange(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. XS-XL" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Quantity *</label>
                  <input type="number" value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="e.g. 1000" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">MOQ/MCQ</label>
                  <input type="text" value={moq} onChange={e => setMoq(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. 1200/600" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Embellishment</label>
                  <input type="text" value={embellishment} onChange={e => setEmbellishment(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Screen Print" />
                </div>
                <div className="md:col-span-2 lg:col-span-3 xl:col-span-4">
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Wash Type</label>
                  <input type="text" value={washType} onChange={e => setWashType(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Garment Dye" />
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: YARN & PROCESSING (When in YARN mode) */}
          {activeTab === 1 && costingMethod === "YARN" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Bag Weight (kg)</label>
                <input type="number" step="0.01" value={bagWeightKg} onChange={e => setBagWeightKg(e.target.value)} placeholder="45.36" className="w-32 border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>

              <div className="space-y-3 mb-4">
                <div className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 text-xs font-semibold text-slate-500 uppercase">
                  <div>Count/Type *</div><div>Usage % (0-100)</div><div>Bag Rate ({baseCurrency})</div><div>Per KG Rate</div><div></div>
                </div>
                {yarnComponents.map(y => (
                  <div key={y.id} className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 items-center">
                    <input type="text" value={y.count} onChange={e => updateYarn(y.id, 'count', e.target.value)} className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm" placeholder="e.g. 20/S CTN" />
                    <input type="number" step="0.1" value={y.usagePercent} onChange={e => updateYarn(y.id, 'usagePercent', e.target.value)} placeholder="100" className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                    <input type="number" value={y.bagRate} onChange={e => updateYarn(y.id, 'bagRate', e.target.value)} placeholder="e.g. 8500" className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                    <div className="px-3 py-1.5 bg-slate-50 text-slate-600 rounded-lg text-sm font-medium">
                      {c_bagWeightKg > 0 ? (((parseFloat(y.usagePercent) / 100 || 0) * (parseFloat(y.bagRate) || 0)) / c_bagWeightKg).toFixed(2) : '0.00'}
                    </div>
                    <button onClick={() => removeYarn(y.id)} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
              <button onClick={addYarn} className="text-sm text-blue-600 font-medium hover:text-blue-700 flex items-center mb-6">
                <Plus className="h-4 w-4 mr-1" /> Add Yarn
              </button>

              <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-blue-50/50 rounded-xl border border-blue-100">
                <div>
                  <div className="text-xs font-semibold text-slate-500 uppercase">Total Usage</div>
                  <div className={`text-sm font-bold ${totalYarnUsage !== 1 ? 'text-red-600' : 'text-emerald-600'}`}>{(totalYarnUsage * 100).toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500 uppercase">Per KG Yarn Cost</div>
                  <div className="text-lg font-bold text-blue-700">{perKgYarnCost.toFixed(2)} {baseCurrency}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Knitting Rate ({baseCurrency}/kg)</label>
                    <input type="number" value={perKgKnittingRate} onChange={e => setPerKgKnittingRate(e.target.value)} placeholder="35" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Knitting Wastage (%)</label>
                    <input type="number" step="0.1" value={knittingWastage} onChange={e => setKnittingWastage(e.target.value)} placeholder="2.5" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                  </div>
                  <div className="text-sm bg-slate-50 p-2 rounded border border-slate-100 text-slate-700">
                    Cost after knitting: <span className="font-semibold">{knittingCostPerKg.toFixed(2)}</span>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Dyeing Rate ({baseCurrency}/kg)</label>
                    <input type="number" value={perKgDyeingRate} onChange={e => setPerKgDyeingRate(e.target.value)} placeholder="230" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Dyeing Wastage (%)</label>
                    <input type="number" step="0.1" value={dyeingWastage} onChange={e => setDyeingWastage(e.target.value)} placeholder="7" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                  </div>
                  <div className="text-sm bg-slate-50 p-2 rounded border border-slate-100 text-slate-700">
                    Cost after dyeing: <span className="font-semibold">{dyeingCostPerKg.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                 <div className="flex gap-4">
                   <div className="flex-1">
                     <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">AOP Rate ({baseCurrency}/kg)</label>
                     <input type="number" value={perKgAOP} onChange={e => setPerKgAOP(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                   </div>
                   <div className="flex-1">
                     <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">AOP Wastage (%)</label>
                     <input type="number" step="0.1" value={aopWastage} onChange={e => setAopWastage(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                   </div>
                 </div>
                 <div className="bg-blue-600 rounded-xl p-4 text-white text-center shadow-sm">
                    <div className="text-xs text-blue-200 font-semibold uppercase tracking-wider mb-1">Final Fabric Per KG Rate</div>
                    <div className="text-3xl font-bold">{mainBodyFabricPerKgRate.toFixed(2)} <span className="text-sm font-normal text-blue-200">{baseCurrency}</span></div>
                 </div>
              </div>
            </div>
          )}

          {/* TAB 1: FABRIC RATES & SOURCING (When in FABRIC_METER mode) */}
          {activeTab === 1 && costingMethod === "FABRIC_METER" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              {/* Highlight Banner */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <Ruler className="h-4 w-4" /> Direct Fabric Sourcing Mode
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">Purchased Fabric Rate & Specifications</h3>
                  <p className="text-xs text-slate-500">Configure fabric purchase rate, cuttable width, and landed additions per meter/yard</p>
                </div>
                <div className="bg-white px-5 py-3 rounded-xl border border-emerald-200 shadow-sm text-right">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Net Fabric Rate</div>
                  <div className="text-2xl font-black text-emerald-700">
                    {netFabricRatePerMeter.toFixed(2)} <span className="text-sm font-normal text-slate-500">{baseCurrency} / {fabricUnit.toLowerCase()}</span>
                  </div>
                </div>
              </div>

              {/* Sourcing Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-5 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Fabric Unit *</label>
                  <select
                    value={fabricUnit}
                    onChange={e => setFabricUnit(e.target.value as typeof fabricUnit)}
                    className="w-full border border-slate-200 bg-white rounded-lg px-3 py-2 text-sm font-semibold"
                  >
                    <option value="METER">Meter (m)</option>
                    <option value="YARDS">Yards (yd)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Fabric Cuttable Width (in) *</label>
                  <input
                    type="number"
                    step="0.5"
                    value={fabricWidthInches}
                    onChange={e => setFabricWidthInches(e.target.value)}
                    placeholder="58"
                    className="w-full border border-slate-200 bg-white rounded-lg px-3 py-2 text-sm"
                  />
                  <span className="text-[10px] text-slate-400">Standard cuttable: 58&quot;, 60&quot;, 44&quot;, 54&quot;</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                    Base Purchase Rate ({baseCurrency}/{fabricUnit.toLowerCase()}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={fabricRatePerMeter}
                    onChange={e => setFabricRatePerMeter(e.target.value)}
                    placeholder="e.g. 450"
                    className="w-full border border-slate-200 bg-white rounded-lg px-3 py-2 text-sm font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Inward Freight / Delivery ({baseCurrency}/{fabricUnit.toLowerCase()})</label>
                  <input
                    type="number"
                    step="0.01"
                    value={fabricInwardFreight}
                    onChange={e => setFabricInwardFreight(e.target.value)}
                    placeholder="0"
                    className="w-full border border-slate-200 bg-white rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Special Finishing / Coating / Treatment ({baseCurrency}/{fabricUnit.toLowerCase()})</label>
                  <input
                    type="number"
                    step="0.01"
                    value={fabricFinishingRate}
                    onChange={e => setFabricFinishingRate(e.target.value)}
                    placeholder="0"
                    className="w-full border border-slate-200 bg-white rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div className="md:col-span-2 flex items-center justify-end text-xs text-slate-500 pt-5">
                  <span>Rate Breakdown: Base ({c_fabricRatePerMeter.toFixed(2)}) + Freight ({c_fabricInwardFreight.toFixed(2)}) + Finish ({c_fabricFinishingRate.toFixed(2)}) = <strong className="text-emerald-700">{netFabricRatePerMeter.toFixed(2)} {baseCurrency}</strong></span>
                </div>
              </div>

              {/* Secondary / Pocketing Fabric (Optional) */}
              <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm uppercase flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-slate-500" /> Secondary / Pocketing / Lining Fabric
                    </h4>
                    <p className="text-xs text-slate-500">Include pocketing fabric, waist lining, or contrast panels</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHasTrimFabric(!hasTrimFabric)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      hasTrimFabric
                        ? "bg-red-50 text-red-600 hover:bg-red-100"
                        : "bg-blue-50 text-blue-600 hover:bg-blue-100"
                    }`}
                  >
                    {hasTrimFabric ? "Remove Secondary Fabric" : "+ Add Secondary Fabric"}
                  </button>
                </div>

                {hasTrimFabric && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 animate-in fade-in">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Fabric Name / Quality</label>
                      <input
                        type="text"
                        value={trimFabricName}
                        onChange={e => setTrimFabricName(e.target.value)}
                        placeholder="e.g. T/C Pocketing 80/20"
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Rate ({baseCurrency}/{fabricUnit.toLowerCase()})</label>
                      <input
                        type="number"
                        step="0.01"
                        value={trimFabricRatePerMeter}
                        onChange={e => setTrimFabricRatePerMeter(e.target.value)}
                        placeholder="e.g. 160"
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Cuttable Width (in)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={trimFabricWidthInches}
                        onChange={e => setTrimFabricWidthInches(e.target.value)}
                        placeholder="58"
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: FABRIC CONSUMPTION (When in YARN mode) */}
          {activeTab === 2 && costingMethod === "YARN" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="flex flex-col xl:flex-row gap-6 items-start">
                {/* Left Block - Main Body */}
                <div className="flex-1 w-full bg-slate-50 rounded-xl p-4 border border-slate-200 overflow-hidden">
                  <h4 className="font-bold mb-4 text-slate-800 text-sm uppercase">{fabricType || "Main Body Fabric"}</h4>
                  <div className="overflow-x-auto pb-2">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="border-b border-slate-300 text-[10px] text-slate-500 uppercase">
                          <th className="py-2 px-2">Component</th>
                          <th className="py-2 px-1 w-16">GSM</th>
                          <th className="py-2 px-1 w-16">L(in)</th>
                          <th className="py-2 px-1 w-16">L.Mar</th>
                          <th className="py-2 px-1 w-16">W(in)</th>
                          <th className="py-2 px-1 w-16">W.Mar</th>
                          <th className="py-2 px-1 w-16">Pcs</th>
                          <th className="py-2 px-1 text-right w-20">Grams</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {mainBodyComponents.map((c) => (
                          <tr key={c.id} className="border-b border-slate-200 last:border-0">
                            <td className="py-1.5 px-2">
                              {c.name === "BACK NECK TAPE" ? 
                                <span className="text-sm font-semibold text-slate-600">BACK NECK TAPE</span> : 
                                <input type="text" value={c.name} onChange={e => updateMainBodyComponent(c.id, 'name', e.target.value)} className="w-full border border-slate-200 rounded px-2 py-1 text-xs" />
                              }
                            </td>
                            {c.name === "BACK NECK TAPE" ? <td colSpan={7}></td> : <>
                              <td className="py-1.5 px-1"><input type="number" value={c.gsm} onChange={e => updateMainBodyComponent(c.id, 'gsm', e.target.value)} placeholder="e.g. 180" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" step="0.1" value={c.length} onChange={e => updateMainBodyComponent(c.id, 'length', e.target.value)} placeholder="e.g. 27" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" step="0.1" value={c.lMargin} onChange={e => updateMainBodyComponent(c.id, 'lMargin', e.target.value)} placeholder="2" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" step="0.1" value={c.width} onChange={e => updateMainBodyComponent(c.id, 'width', e.target.value)} placeholder="e.g. 21" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" step="0.1" value={c.wMargin} onChange={e => updateMainBodyComponent(c.id, 'wMargin', e.target.value)} placeholder="2" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" value={c.pcs} onChange={e => updateMainBodyComponent(c.id, 'pcs', e.target.value)} placeholder="1" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1 text-right text-xs font-bold text-slate-700">{calcComponentConsumption(c).toFixed(1)}</td>
                              <td className="py-1.5 px-1">
                                <button onClick={() => removeMainBodyComponent(c.id)} className="p-1 text-slate-400 hover:text-red-500"><Trash2 className="h-3 w-3" /></button>
                              </td>
                            </>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button onClick={addMainBodyComponent} className="text-xs text-blue-600 font-bold mt-2 flex items-center hover:underline">
                    <Plus className="h-3 w-3 mr-1" /> Add Component
                  </button>

                  <div className="mt-4 border-t border-slate-200 pt-3 space-y-2 text-sm text-slate-700">
                    <div className="flex justify-between items-center font-semibold">
                      <span>RAW TOTAL (grams):</span>
                      <span>{mainBodyRawTotal.toFixed(1)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>WASTAGE %:</span>
                      <input type="number" step="0.1" value={mainBodyWastage} onChange={e => setMainBodyWastage(e.target.value)} placeholder="8" className="w-16 border border-slate-200 rounded px-2 py-1 text-xs text-right" />
                    </div>
                    <div className="flex justify-between items-center font-bold text-slate-900 pt-2 border-t border-slate-200">
                      <span>CONSUMPTION (kg):</span>
                      <span className="text-blue-700 text-lg">{mainBodyKg.toFixed(3)} kg</span>
                    </div>
                  </div>
                </div>

                {/* Right Block - Trim */}
                <div className={`flex-1 w-full rounded-xl p-4 border transition-all ${hasRib ? 'bg-slate-50 border-slate-200' : 'bg-transparent border-dashed border-slate-300 flex items-center justify-center min-h-[200px]'}`}>
                  {!hasRib ? (
                    <button onClick={() => setHasRib(true)} className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-600 transition-colors">
                      <Plus className="h-5 w-5" /> Add Trim Fabric
                    </button>
                  ) : (
                    <div className="overflow-hidden w-full">
                      <div className="flex justify-between items-center mb-4">
                        <h4 className="font-bold text-slate-800 text-sm uppercase">Trim Fabric</h4>
                        <button onClick={() => setHasRib(false)} className="text-xs text-red-500 font-bold hover:underline">Remove Trim</button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mb-4">
                        <input type="text" value={ribFabricName} onChange={e => setRibFabricName(e.target.value)} placeholder="Trim Name e.g. 2x1 300GSM" className="w-full border border-slate-200 rounded px-3 py-1.5 text-xs" />
                        <input type="number" value={ribGsm} onChange={e => setRibGsm(e.target.value)} placeholder="GSM e.g. 300" className="w-full border border-slate-200 rounded px-3 py-1.5 text-xs" />
                      </div>

                      <div className="bg-white p-3 rounded-lg border border-slate-200 mb-4 space-y-2">
                        <h5 className="text-[10px] font-bold text-slate-500 uppercase">Trim Yarn & Processing</h5>
                        {ribYarnComponents.map(y => (
                          <div key={y.id} className="grid grid-cols-[2fr_1fr_1fr_auto] gap-1 items-center">
                            <input type="text" value={y.count} onChange={e => updateRibYarn(y.id, 'count', e.target.value)} className="border border-slate-200 rounded px-2 py-1 text-xs" placeholder="Yarn Count" />
                            <input type="number" step="0.1" value={y.usagePercent} onChange={e => updateRibYarn(y.id, 'usagePercent', e.target.value)} placeholder="100%" className="border border-slate-200 rounded px-2 py-1 text-xs" />
                            <input type="number" value={y.bagRate} onChange={e => updateRibYarn(y.id, 'bagRate', e.target.value)} placeholder="Rate" className="border border-slate-200 rounded px-2 py-1 text-xs" />
                            <button onClick={() => removeRibYarn(y.id)} className="p-1 text-slate-400 hover:text-red-500"><Trash2 className="h-3 w-3" /></button>
                          </div>
                        ))}
                        <button onClick={addRibYarn} className="text-[10px] text-blue-600 font-bold flex items-center hover:underline"><Plus className="h-3 w-3 mr-1"/> Add Trim Yarn</button>

                        <div className="grid grid-cols-3 gap-1 pt-2">
                          <input type="number" value={ribKnittingRate} onChange={e => setRibKnittingRate(e.target.value)} placeholder="Knit Rate(40)" className="border border-slate-200 rounded px-2 py-1 text-[10px]" />
                          <input type="number" value={ribDyeingRate} onChange={e => setRibDyeingRate(e.target.value)} placeholder="Dye Rate(450)" className="border border-slate-200 rounded px-2 py-1 text-[10px]" />
                          <input type="number" value={ribAOP} onChange={e => setRibAOP(e.target.value)} placeholder="AOP Rate(0)" className="border border-slate-200 rounded px-2 py-1 text-[10px]" />
                        </div>
                        <div className="text-[10px] text-slate-600 font-bold text-right pt-1">
                          Trim Fabric Rate: {ribFabricPerKgRate.toFixed(2)} /kg
                        </div>
                      </div>

                      <div className="overflow-x-auto pb-2">
                        <table className="w-full text-left border-collapse min-w-[500px]">
                          <thead>
                            <tr className="border-b border-slate-300 text-[10px] text-slate-500 uppercase">
                              <th className="py-1 px-1">Component</th>
                              <th className="py-1 px-1 w-12">GSM</th>
                              <th className="py-1 px-1 w-12">L(in)</th>
                              <th className="py-1 px-1 w-10">L.Mar</th>
                              <th className="py-1 px-1 w-12">W(in)</th>
                              <th className="py-1 px-1 w-10">W.Mar</th>
                              <th className="py-1 px-1 w-10">Pcs</th>
                              <th className="py-1 px-1 text-right w-14">Grams</th>
                              <th></th>
                            </tr>
                          </thead>
                          <tbody>
                            {ribComponents.map((c) => (
                              <tr key={c.id} className="border-b border-slate-200 last:border-0">
                                <td className="py-1 px-1"><input type="text" value={c.name} onChange={e => updateRibComponent(c.id, 'name', e.target.value)} className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px]" /></td>
                                <td className="py-1 px-1"><input type="number" value={c.gsm} onChange={e => updateRibComponent(c.id, 'gsm', e.target.value)} placeholder="GSM" className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px]" /></td>
                                <td className="py-1 px-1"><input type="number" step="0.1" value={c.length} onChange={e => updateRibComponent(c.id, 'length', e.target.value)} placeholder="L" className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px]" /></td>
                                <td className="py-1 px-1"><input type="number" step="0.1" value={c.lMargin} onChange={e => updateRibComponent(c.id, 'lMargin', e.target.value)} placeholder="1" className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px]" /></td>
                                <td className="py-1 px-1"><input type="number" step="0.1" value={c.width} onChange={e => updateRibComponent(c.id, 'width', e.target.value)} placeholder="W" className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px]" /></td>
                                <td className="py-1 px-1"><input type="number" step="0.1" value={c.wMargin} onChange={e => updateRibComponent(c.id, 'wMargin', e.target.value)} placeholder="1" className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px]" /></td>
                                <td className="py-1 px-1"><input type="number" value={c.pcs} onChange={e => updateRibComponent(c.id, 'pcs', e.target.value)} placeholder="1" className="w-full border border-slate-200 rounded px-1.5 py-1 text-[10px]" /></td>
                                <td className="py-1 px-1 text-right text-[10px] font-bold text-slate-700">{calcComponentConsumption(c).toFixed(1)}</td>
                                <td className="py-1 px-1"><button onClick={() => removeRibComponent(c.id)} className="p-0.5 text-slate-400 hover:text-red-500"><Trash2 className="h-3 w-3" /></button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <button onClick={addRibComponent} className="text-[10px] text-blue-600 font-bold mt-1 flex items-center hover:underline">
                        <Plus className="h-3 w-3 mr-1" /> Add Trim Component
                      </button>

                      <div className="mt-3 border-t border-slate-200 pt-2 space-y-1 text-[11px] text-slate-700">
                        <div className="flex justify-between items-center font-semibold">
                          <span>RAW TOTAL (grams):</span>
                          <span>{ribRawTotal.toFixed(1)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span>WASTAGE %:</span>
                          <input type="number" step="0.1" value={ribWastage} onChange={e => setRibWastage(e.target.value)} placeholder="8" className="w-12 border border-slate-200 rounded px-1.5 py-0.5 text-right" />
                        </div>
                        <div className="flex justify-between items-center font-bold text-slate-900 pt-1 border-t border-slate-200">
                          <span>CONSUMPTION (kg):</span>
                          <span className="text-blue-700 text-sm">{ribKg.toFixed(3)} kg</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Fabric Cost Summary Block */}
              <div className="mt-6 bg-slate-100 rounded-xl p-4 border border-slate-300">
                <h4 className="font-bold text-slate-900 mb-3 text-sm uppercase">Total Fabric Cost / PCS</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Main Body ({mainBodyKg.toFixed(3)} kg @ {mainBodyFabricPerKgRate.toFixed(2)})</span>
                    <span className="font-semibold text-slate-900">{mainBodyCost.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600 flex items-center gap-2">
                      Trims Jersey
                      <input type="number" value={jerseyTrimGrams} onChange={e => setJerseyTrimGrams(e.target.value)} placeholder="10" className="w-16 border border-slate-200 rounded px-2 py-1 text-xs" /> grams
                    </span>
                    <span className="font-semibold text-slate-900">{jerseyTrimCost.toFixed(2)}</span>
                  </div>
                  {hasRib && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Trims Rib ({ribKg.toFixed(3)} kg @ {ribFabricPerKgRate.toFixed(2)})</span>
                      <span className="font-semibold text-slate-900">{ribCost.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-slate-300 font-bold text-lg text-blue-800">
                    <span>Total Fabric Cost</span>
                    <span>{perPcsFabricCost.toFixed(2)} {baseCurrency}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FABRIC CONSUMPTION (When in FABRIC_METER mode) */}
          {activeTab === 2 && costingMethod === "FABRIC_METER" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              {/* Consumption Header & Mode Switch */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Fabric Consumption Calculation</span>
                  <h4 className="font-bold text-slate-900 text-sm mt-0.5">Main Fabric: {fabricType || "Garment Body"} ({c_fabricWidthInches}&quot; Cuttable Width)</h4>
                </div>
                <div className="inline-flex p-1 bg-white rounded-xl border border-slate-200 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setConsumptionEntryMode("CALCULATED")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      consumptionEntryMode === "CALCULATED" ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    📋 Pattern Components
                  </button>
                  <button
                    type="button"
                    onClick={() => setConsumptionEntryMode("DIRECT")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      consumptionEntryMode === "DIRECT" ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    ⚡ Direct CAD / Marker
                  </button>
                </div>
              </div>

              {consumptionEntryMode === "DIRECT" ? (
                <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                  <div className="max-w-md">
                    <label className="block text-xs font-bold text-slate-600 uppercase mb-1">
                      Net CAD Marker Consumption per Garment ({fabricUnit.toLowerCase()}/pc) *
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={directConsumptionValue}
                      onChange={e => setDirectConsumptionValue(e.target.value)}
                      placeholder="e.g. 1.45"
                      className="w-full border border-slate-300 bg-white rounded-xl px-4 py-2.5 text-base font-bold text-slate-900 shadow-sm"
                    />
                    <p className="text-xs text-slate-500 mt-1">Direct average consumption from CAD marker nesting or tech pack</p>
                  </div>
                </div>
              ) : (
                <div className="w-full bg-slate-50 rounded-xl p-4 border border-slate-200 overflow-hidden">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-3">
                    <span className="text-xs font-bold text-slate-700 uppercase">Pattern Components (Cuttable Width: {c_fabricWidthInches}&quot;)</span>
                    <span className="text-[11px] text-slate-500 font-mono">Area Formula: (L+Margin) × (W+Margin) × Pcs / ({c_fabricWidthInches} × {fabricUnit === "YARDS" ? "36" : "39.37"})</span>
                  </div>
                  <div className="overflow-x-auto pb-2">
                    <table className="w-full text-left border-collapse min-w-[700px]">
                      <thead>
                        <tr className="border-b border-slate-300 text-[10px] text-slate-500 uppercase">
                          <th className="py-2 px-2">Component Name</th>
                          <th className="py-2 px-1 w-20">Length (in)</th>
                          <th className="py-2 px-1 w-20">L.Margin</th>
                          <th className="py-2 px-1 w-20">Width (in)</th>
                          <th className="py-2 px-1 w-20">W.Margin</th>
                          <th className="py-2 px-1 w-16">Pcs</th>
                          <th className="py-2 px-1 text-right w-28">Cons. ({fabricUnit.toLowerCase()})</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {mainBodyComponents.map((c) => {
                          const compMeters = calcComponentConsumptionMeters(c, c_fabricWidthInches, fabricUnit);
                          return (
                            <tr key={c.id} className="border-b border-slate-200 last:border-0">
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={c.name}
                                  onChange={e => updateMainBodyComponent(c.id, 'name', e.target.value)}
                                  placeholder="e.g. Front & Back"
                                  className="w-full border border-slate-200 rounded px-2 py-1 text-xs font-medium"
                                />
                              </td>
                              <td className="py-1.5 px-1"><input type="number" step="0.1" value={c.length} onChange={e => updateMainBodyComponent(c.id, 'length', e.target.value)} placeholder="e.g. 30" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" step="0.1" value={c.lMargin} onChange={e => updateMainBodyComponent(c.id, 'lMargin', e.target.value)} placeholder="2" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" step="0.1" value={c.width} onChange={e => updateMainBodyComponent(c.id, 'width', e.target.value)} placeholder="e.g. 24" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" step="0.1" value={c.wMargin} onChange={e => updateMainBodyComponent(c.id, 'wMargin', e.target.value)} placeholder="2" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1"><input type="number" value={c.pcs} onChange={e => updateMainBodyComponent(c.id, 'pcs', e.target.value)} placeholder="1" className="w-full border border-slate-200 rounded px-2 py-1 text-xs" /></td>
                              <td className="py-1.5 px-1 text-right text-xs font-bold text-slate-800">
                                {compMeters.toFixed(3)} {fabricUnit.toLowerCase()}
                              </td>
                              <td className="py-1.5 px-1">
                                <button onClick={() => removeMainBodyComponent(c.id)} className="p-1 text-slate-400 hover:text-red-500"><Trash2 className="h-3 w-3" /></button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <button onClick={addMainBodyComponent} className="text-xs text-blue-600 font-bold mt-2 flex items-center hover:underline">
                    <Plus className="h-3 w-3 mr-1" /> Add Component
                  </button>
                </div>
              )}

              {/* Wastage & Main Body Summary */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-blue-50/60 rounded-xl border border-blue-100 items-center">
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase">Net Consumption</span>
                  <div className="text-lg font-bold text-slate-800">{mainBodyMetersRaw.toFixed(3)} {fabricUnit.toLowerCase()}</div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Cutting / End Wastage (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={mainBodyWastage}
                    onChange={e => setMainBodyWastage(e.target.value)}
                    placeholder="8"
                    className="w-24 border border-blue-200 bg-white rounded-lg px-2.5 py-1 text-sm font-semibold"
                  />
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase">Total Garment Consumption</span>
                  <div className="text-xl font-black text-blue-700">{totalGarmentConsumptionMeters.toFixed(3)} {fabricUnit.toLowerCase()} / pc</div>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase">Total Fabric for {c_quantity.toLocaleString()} pcs</span>
                  <div className="text-lg font-bold text-indigo-700">{totalOrderFabricMeters.toFixed(1)} {fabricUnit.toLowerCase()}</div>
                </div>
              </div>

              {/* Secondary / Pocketing Fabric Consumption */}
              {hasTrimFabric && (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="font-bold text-slate-800 text-sm uppercase">Secondary / Pocketing Consumption ({trimFabricName || "Pocketing/Lining"})</h4>
                    <span className="text-xs font-semibold text-slate-500">{c_trimFabricRate > 0 ? `${c_trimFabricRate.toFixed(2)} ${baseCurrency}/${fabricUnit.toLowerCase()}` : "No rate set"}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Net Consumption ({fabricUnit.toLowerCase()}/pc)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={trimDirectConsumption}
                        onChange={e => setTrimDirectConsumption(e.target.value)}
                        placeholder="e.g. 0.20"
                        className="w-full border border-slate-200 bg-white rounded-lg px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Wastage (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={ribWastage}
                        onChange={e => setRibWastage(e.target.value)}
                        placeholder="8"
                        className="w-full border border-slate-200 bg-white rounded-lg px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Trim Fabric Cost</span>
                      <span className="text-base font-bold text-slate-800">{trimFabricCostPerPiece.toFixed(2)} {baseCurrency}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Fabric Cost Summary Block */}
              <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                  <div>
                    <h4 className="font-bold text-base uppercase tracking-wider text-white">Fabric Cost Summary / Garment</h4>
                    <p className="text-xs text-slate-400">Total consumption per piece multiplied by landed fabric rate</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-400 block uppercase">Per Piece Fabric Cost</span>
                    <span className="text-2xl font-black text-emerald-400">{perPcsFabricCost.toFixed(2)} {baseCurrency}</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
                  <div className="flex justify-between border-b border-slate-800/60 pb-1">
                    <span className="text-slate-400">Main Body ({totalGarmentConsumptionMeters.toFixed(3)} {fabricUnit.toLowerCase()} @ {netFabricRatePerMeter.toFixed(2)} {baseCurrency})</span>
                    <span className="font-bold text-white">{mainBodyFabricCostPerPiece.toFixed(2)} {baseCurrency}</span>
                  </div>
                  {hasTrimFabric && (
                    <div className="flex justify-between border-b border-slate-800/60 pb-1">
                      <span className="text-slate-400">Secondary / Pocketing ({totalTrimGarmentConsumptionMeters.toFixed(3)} {fabricUnit.toLowerCase()} @ {c_trimFabricRate.toFixed(2)} {baseCurrency})</span>
                      <span className="font-bold text-white">{trimFabricCostPerPiece.toFixed(2)} {baseCurrency}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CMT */}
          {activeTab === 3 && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">CMT Cost ({baseCurrency}) *</label>
                <input type="number" value={cmtCost} onChange={e => setCmtCost(e.target.value)} placeholder="e.g. 150" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Embellishment/EMD</label>
                <input type="number" value={embellishmentCost} onChange={e => setEmbellishmentCost(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
            </div>
          )}

          {/* TAB 4: Accessories */}
          {activeTab === 4 && (
            <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 mb-4">
                {accessories.map(a => (
                  <div key={a.id} className="flex items-center gap-2">
                    <input type="text" value={a.item} onChange={e => updateAccessory(a.id, 'item', e.target.value)} className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm" placeholder="Item Name" />
                    <input type="number" step="0.01" value={a.price} onChange={e => updateAccessory(a.id, 'price', e.target.value)} placeholder="0" className="w-24 border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                    <button onClick={() => removeAccessory(a.id)} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>

              <div className="flex justify-between items-center mt-2 border-t border-slate-100 pt-4">
                <button onClick={addAccessory} className="text-sm text-blue-600 font-medium hover:text-blue-700 flex items-center">
                  <Plus className="h-4 w-4 mr-1" /> Add Accessory
                </button>
                <div className="text-right">
                  <span className="text-xs font-semibold text-slate-500 uppercase mr-3">Total Accessories</span>
                  <span className="text-lg font-bold text-slate-900">{totalAccessoriesCost.toFixed(2)} {baseCurrency}</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Miscellaneous */}
          {activeTab === 5 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Print Cost</label>
                <input type="number" value={printCost} onChange={e => setPrintCost(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Testing Cost</label>
                <input type="number" value={testingCost} onChange={e => setTestingCost(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Sampling Cost</label>
                <input type="number" value={samplingCost} onChange={e => setSamplingCost(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Wash Rate ({baseCurrency}/kg)</label>
                <input type="number" value={washCostPerKg} onChange={e => setWashCostPerKg(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                <div className="text-xs text-slate-500 mt-1">Per pcs: {washCostPerPcs.toFixed(2)} {baseCurrency} (Net Wt: {(mainBodyKg * 0.8).toFixed(3)}kg)</div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Local Logistics (Total {baseCurrency})</label>
                <input type="number" value={localLogistics} onChange={e => setLocalLogistics(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                <div className="text-xs text-slate-500 mt-1">Per pcs: {perPcsLogistics.toFixed(2)} {baseCurrency}</div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Misc Cost ({baseCurrency}/pcs)</label>
                <input type="number" value={miscCost} onChange={e => setMiscCost(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
            </div>
          )}

          {/* TAB 6: PRICING & EXPORT */}
          {activeTab === 6 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-2 duration-300">

              {/* Currency Selector */}
              <div className="md:col-span-2 bg-slate-50 border border-slate-200 p-4 rounded-xl flex flex-wrap items-end gap-4">
                <div>
                   <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Base Currency</label>
                   <select value={baseCurrency} onChange={e => {setBaseCurrency(e.target.value);setManualRate(undefined)}} className="w-32 border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white font-semibold">
                      {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                   </select>
                </div>
                <div className="pb-2 text-slate-400 font-bold">➔</div>
                <div>
                   <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Target Currency (Secondary)</label>
                   <select value={targetCurrency} onChange={e => {setTargetCurrency(e.target.value);setManualRate(undefined)}} className="w-32 border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white font-semibold">
                      {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                   </select>
                </div>
                <div>
                   <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Conversion Rate</label>
                   <div className="flex items-center gap-2">
                     <input type="number" min="0" step="any" aria-label="Conversion rate" disabled={sameCurrency} value={conversionRate} onChange={e => setManualRate(e.target.value)} placeholder="Enter rate" className="w-32 border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900" />
                     <button onClick={fetchExchangeRate} disabled={sameCurrency||fetchingRate} className="p-2 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg transition-colors" title="Fetch live rate">
                       <RefreshCw className={`h-4 w-4 ${fetchingRate ? 'animate-spin' : ''}`} />
                     </button>
                   </div>
                </div>
                <div className="ml-auto pb-2 text-xs text-slate-500 italic">
                  {hasValidRate ? <>1 {baseCurrency} = {c_conversionRate} {targetCurrency}</> : <span role="status" className="text-amber-900">{fetchingRate ? "Checking exchange rate..." : "Enter a positive rate or retry to see converted prices."}</span>}
                </div>
              </div>

              {/* Price Waterfall */}
              <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden text-slate-300">
                <div className="p-5 border-b border-slate-800 bg-slate-950/50">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Calculator className="h-5 w-5 text-blue-400" />
                    Price Waterfall ({baseCurrency})
                  </h3>
                </div>

                <div className="p-5 space-y-3 text-sm">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                    <span>Total Direct Cost</span>
                    <span className="font-semibold text-white">{totalCostDirect.toFixed(2)} {baseCurrency}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      + Excess Cutting (%)
                      <input type="number" step="0.1" value={excessCuttingPct} onChange={e => setExcessCuttingPct(e.target.value)} placeholder="7" className="w-16 bg-slate-800 border-none rounded px-2 py-0.5 text-xs text-white" />
                    </span>
                    <span>{afterCutting.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      + Overheads (%)
                      <input type="number" step="0.1" value={overheadsPct} onChange={e => setOverheadsPct(e.target.value)} placeholder="10" className="w-16 bg-slate-800 border-none rounded px-2 py-0.5 text-xs text-white" />
                    </span>
                    <span>{afterOverheads.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      + Bank/NOC (%)
                      <input type="number" step="0.1" value={bankChargesPct} onChange={e => setBankChargesPct(e.target.value)} placeholder="3" className="w-16 bg-slate-800 border-none rounded px-2 py-0.5 text-xs text-white" />
                    </span>
                    <span className="font-bold text-white">{finalCostBase.toFixed(2)} {baseCurrency}</span>
                  </div>

                  <div className="bg-blue-900/40 border border-blue-800/50 rounded-xl p-4 mt-4">
                    <div className="flex justify-between items-end mb-1">
                      <span className="text-xs font-semibold uppercase text-blue-200">Net Cost / Pcs</span>
                      <span className="text-3xl font-bold text-white">{hasValidRate ? netPriceUSD.toFixed(2)+" "+targetCurrency : "Pending rate"}</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center mt-4">
                    <span className="flex items-center gap-2 text-white font-medium">
                      Target Margin (%)
                      <input type="number" step="0.1" value={profitPct} onChange={e => setProfitPct(e.target.value)} placeholder="10" className="w-16 bg-slate-800 border-none rounded px-2 py-0.5 text-xs text-white" />
                    </span>
                    <span className="text-emerald-400">{hasValidRate ? profitPerPcsUSD.toFixed(2)+" "+targetCurrency : "Pending rate"} profit</span>
                  </div>

                  <div className="bg-emerald-900/20 border border-emerald-800/30 rounded-xl p-4 mt-2">
                    <div className="flex justify-between items-end mb-1">
                      <span className="text-xs font-semibold uppercase text-emerald-200">Sale Price / Pcs</span>
                      <span className="text-3xl font-bold text-emerald-400">{hasValidRate ? salePriceUSD.toFixed(2)+" "+targetCurrency : "Pending rate"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Export Pricing */}
              <div className="bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-200 bg-white">
                  <h3 className="text-lg font-bold text-slate-900">Export Pricing ({targetCurrency})</h3>
                </div>

                <div className="p-5 space-y-4 text-sm text-slate-600">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-900">FOB</span>
                    <span className="font-bold text-slate-900">{hasValidRate ? fobUSD.toFixed(2)+" "+targetCurrency : "Pending rate"}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      Duties (%)
                      <input type="number" step="0.1" value={dutiesPct} onChange={e => setDutiesPct(e.target.value)} placeholder="0" className="w-16 border border-slate-200 rounded px-2 py-0.5 text-xs bg-white" />
                    </span>
                    <span>{hasValidRate ? afterDuties.toFixed(2)+" "+targetCurrency : "Pending rate"}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      Sea Freight / Pcs ({targetCurrency})
                      <input type="number" step="0.01" value={seaFreightPerPcs} onChange={e => setSeaFreightPerPcs(e.target.value)} placeholder="0" className="w-20 border border-slate-200 rounded px-2 py-0.5 text-xs bg-white" />
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-2 border-y border-slate-200 bg-white px-2 -mx-2 shadow-sm">
                    <span className="font-semibold text-slate-900">LDP (Landed Duty Paid)</span>
                    <span className="font-bold text-slate-900">{hasValidRate ? ldpUSD.toFixed(2)+" "+targetCurrency : "Pending rate"}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      Domestic Trucking ($)
                      <input type="number" step="0.01" value={domesticTruckingPerPcs} onChange={e => setDomesticTruckingPerPcs(e.target.value)} placeholder="0" className="w-20 border border-slate-200 rounded px-2 py-0.5 text-xs bg-white" />
                    </span>
                  </div>

                  <div className="flex justify-between items-center pt-2">
                    <span className="font-bold text-slate-900 uppercase text-xs tracking-wider">Final DDP</span>
                    <span className="text-xl font-black text-slate-900">{hasValidRate ? ddpUSD.toFixed(2)+" "+targetCurrency : "Pending rate"}</span>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-200">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-semibold text-slate-900">Buyer DDP Target</span>
                      <span className="flex items-center">
                        {targetCurrency} <input type="number" step="0.01" value={ddpTarget} onChange={e => setDdpTarget(e.target.value)} placeholder="e.g. 15.00" className="w-24 border border-slate-200 rounded px-2 py-1 text-sm ml-1 text-right font-bold bg-white" />
                      </span>
                    </div>

                    {hasValidRate && variance !== null && (
                      <div className={`text-right text-sm font-bold ${variance <= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {variance > 0 ? '+' : ''}{variance.toFixed(2)}% {variance <= 0 ? 'under target' : 'over target'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
