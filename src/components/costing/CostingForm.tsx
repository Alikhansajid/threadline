"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveCostingSheet } from "@/app/actions/costing";
import { Plus, Trash2, Calculator, Save, Loader2, ArrowLeft, RefreshCw } from "lucide-react";
import { toast } from "react-hot-toast";

type YarnComponent = {
  id: string;
  count: string;
  usagePercent: number;
  bagRate: number;
};

type FabricComponent = {
  id: string;
  name: string;
  consumptionGrams: number;
};

type Accessory = {
  id: string;
  item: string;
  price: number;
};

const DEFAULT_ACCESSORIES = [
  { id: "1", item: "Main Label", price: 0.02 },
  { id: "2", item: "Size Label", price: 0 },
  { id: "3", item: "Care Label", price: 0.01 },
  { id: "4", item: "PO Label", price: 0 },
  { id: "5", item: "Hang Tag (3-Layer)", price: 0 },
  { id: "6", item: "Hang Tag (2-Layer)", price: 0 },
  { id: "7", item: "Elastic Tape", price: 0 },
  { id: "8", item: "Buttons", price: 0 },
  { id: "9", item: "Carton", price: 0.03 },
  { id: "10", item: "Stiffener", price: 0 },
  { id: "11", item: "Master Polybag", price: 0 },
  { id: "12", item: "Polybag", price: 0.03 },
  { id: "13", item: "Safety Pin (Silver)", price: 0 },
  { id: "14", item: "Sewing Thread (2500yrd)", price: 0.11 },
];

const TABS = [
  "Style Header",
  "Yarn & Processing",
  "Fabric Consumption",
  "CMT & Processing",
  "Wash & Logistics",
  "Accessories",
  "Pricing & Export"
];

const CURRENCIES = ["USD", "EUR", "GBP", "PKR", "INR", "BDT", "CNY"];

export default function CostingForm({ initialData = null }: { initialData?: any }) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  // CURRENCY SETTINGS
  const [baseCurrency, setBaseCurrency] = useState(initialData?.baseCurrency || "USD");
  const [targetCurrency, setTargetCurrency] = useState(initialData?.targetCurrency || "PKR");
  const [conversionRate, setConversionRate] = useState<number>(initialData?.conversionRate || 280);
  const [fetchingRate, setFetchingRate] = useState(false);

  const fetchExchangeRate = async () => {
    if (baseCurrency === targetCurrency) {
      setConversionRate(1);
      return;
    }
    setFetchingRate(true);
    try {
      const res = await fetch(`https://api.exchangerate-api.com/v4/latest/${baseCurrency}`);
      const data = await res.json();
      if (data && data.rates && data.rates[targetCurrency]) {
        setConversionRate(data.rates[targetCurrency]);
        toast.success(`Updated conversion rate: 1 ${baseCurrency} = ${data.rates[targetCurrency]} ${targetCurrency}`);
      }
    } catch (e) {
      toast.error("Failed to fetch live exchange rate.");
    } finally {
      setFetchingRate(false);
    }
  };

  useEffect(() => {
    if (!initialData) {
      fetchExchangeRate();
    }
  }, [baseCurrency, targetCurrency]);

  // SECTION 1: Style Header
  const [customerName, setCustomerName] = useState(initialData?.customerName || "");
  const [styleCode, setStyleCode] = useState(initialData?.styleCode || "");
  const [styleDescription, setStyleDescription] = useState(initialData?.styleDescription || "");
  const [category, setCategory] = useState(initialData?.category || "Womens");
  const [fabricType, setFabricType] = useState(initialData?.fabricType || "");
  const [gsm, setGsm] = useState<number | "">(initialData?.gsm || "");
  const [color, setColor] = useState(initialData?.color || "");
  const [sizeRange, setSizeRange] = useState(initialData?.sizeRange || "");
  const [quantity, setQuantity] = useState<number | "">(initialData?.quantity || "");
  const [moq, setMoq] = useState(initialData?.moq || "");
  const [embellishment, setEmbellishment] = useState(initialData?.embellishment || "");
  const [washType, setWashType] = useState(initialData?.washType || "");

  // SECTION 2: Yarn & Knitting/Dyeing
  const [bagWeightKg, setBagWeightKg] = useState<number>(initialData?.bagWeightKg || 45.36);
  const [yarnComponents, setYarnComponents] = useState<YarnComponent[]>(
    initialData?.yarnComponents ? 
      (typeof initialData.yarnComponents === 'string' ? JSON.parse(initialData.yarnComponents) : initialData.yarnComponents) 
      : [{ id: "y1", count: "", usagePercent: 1.0, bagRate: 0 }]
  );
  
  const [perKgKnittingRate, setPerKgKnittingRate] = useState<number>(initialData?.perKgKnittingRate || 0.12);
  const [knittingWastage, setKnittingWastage] = useState<number>(initialData?.knittingWastage || 0.025);
  const [perKgDyeingRate, setPerKgDyeingRate] = useState<number>(initialData?.perKgDyeingRate || 0.82);
  const [dyeingWastage, setDyeingWastage] = useState<number>(initialData?.dyeingWastage || 0.07);
  const [perKgAOP, setPerKgAOP] = useState<number>(initialData?.perKgAOP || 0);
  const [aopWastage, setAopWastage] = useState<number>(initialData?.aopWastage || 0);

  // SECTION 3: Fabric Consumption
  const [fabricComponents, setFabricComponents] = useState<FabricComponent[]>(
    initialData?.fabricComponents ? 
      (typeof initialData.fabricComponents === 'string' ? JSON.parse(initialData.fabricComponents) : initialData.fabricComponents) 
      : [{ id: "f1", name: "", consumptionGrams: 0 }]
  );

  // SECTION 4: CMT
  const [cmtCost, setCmtCost] = useState<number>(initialData?.cmtCost || 0);
  const [rhinestones, setRhinestones] = useState<number>(initialData?.rhinestones || 0);
  const [printCost, setPrintCost] = useState<number>(initialData?.printCost || 0);
  const [embellishmentCost, setEmbellishmentCost] = useState<number>(initialData?.embellishmentCost || 0);
  const [testingCost, setTestingCost] = useState<number>(initialData?.testingCost || 0);
  const [samplingCost, setSamplingCost] = useState<number>(initialData?.samplingCost || 0);

  // SECTION 5: Wash & Logistics
  const [washCostPerKg, setWashCostPerKg] = useState<number>(initialData?.washCostPerKg || 0);
  const [localLogistics, setLocalLogistics] = useState<number>(initialData?.localLogistics || 0); // TOTAL
  const [miscCost, setMiscCost] = useState<number>(initialData?.miscCost || 0);

  // SECTION 6: Accessories
  const [accessories, setAccessories] = useState<Accessory[]>(
    initialData?.accessories && (typeof initialData.accessories === 'string' ? JSON.parse(initialData.accessories) : initialData.accessories).length > 0
      ? (typeof initialData.accessories === 'string' ? JSON.parse(initialData.accessories) : initialData.accessories)
      : DEFAULT_ACCESSORIES
  );

  // SECTION 7 & 8: Overheads, Margins, Export
  const [excessCuttingPct, setExcessCuttingPct] = useState<number>(initialData?.excessCuttingPct ?? 0.07);
  const [overheadsPct, setOverheadsPct] = useState<number>(initialData?.overheadsPct ?? 0.10);
  const [bankChargesPct, setBankChargesPct] = useState<number>(initialData?.bankChargesPct ?? 0.03);
  const [profitPct, setProfitPct] = useState<number>(initialData?.targetMarginPct ?? 0.10);
  const [dutiesPct, setDutiesPct] = useState<number>(initialData?.dutiesPct ?? 0);
  const [seaFreightPerPcs, setSeaFreightPerPcs] = useState<number>(initialData?.seaFreightPerPcs || 0);
  const [domesticTruckingPerPcs, setDomesticTruckingPerPcs] = useState<number>(initialData?.domesticTruckingPerPcs || 0);
  const [ddpTarget, setDdpTarget] = useState<number | "">(initialData?.ddpTarget || "");

  // CALCULATIONS (Live)
  const totalYarnUsage = yarnComponents.reduce((acc, y) => acc + y.usagePercent, 0);
  const perKgYarnCost = bagWeightKg > 0 
    ? yarnComponents.reduce((acc, y) => acc + (y.usagePercent * y.bagRate), 0) / bagWeightKg 
    : 0;

  const knittingCostPerKg = (perKgYarnCost + perKgKnittingRate) * (1 + knittingWastage);
  const dyeingCostPerKg = (knittingCostPerKg + perKgDyeingRate) * (1 + dyeingWastage);
  const fabricPerKgRate = (dyeingCostPerKg + perKgAOP) * (1 + aopWastage);

  const totalFabricGrams = fabricComponents.reduce((acc, f) => acc + f.consumptionGrams, 0);
  const fabricCostPerPcs = fabricComponents.reduce((acc, f) => acc + (f.consumptionGrams * fabricPerKgRate) / 1000, 0);

  const washCostPerPcs = (totalFabricGrams * washCostPerKg) / 1000;
  const safeQty = typeof quantity === 'number' && quantity > 0 ? quantity : 1;
  const perPcsLogistics = localLogistics / safeQty;

  const totalAccessoriesCost = accessories.reduce((acc, a) => acc + a.price, 0);

  const totalCostDirect = fabricCostPerPcs + cmtCost + rhinestones + printCost + embellishmentCost 
                    + testingCost + samplingCost + washCostPerPcs + perPcsLogistics + miscCost
                    + totalAccessoriesCost;

  const afterCutting = totalCostDirect * (1 + excessCuttingPct);
  const afterOverheads = afterCutting * (1 + overheadsPct);
  const finalCostBase = afterOverheads * (1 + bankChargesPct); // e.g., in USD

  const netPriceUSD = baseCurrency === "USD" ? finalCostBase : (conversionRate > 0 ? finalCostBase / conversionRate : 0);
  const salePriceUSD = netPriceUSD * (1 + profitPct);
  const profitPerPcsUSD = salePriceUSD - netPriceUSD;

  const fobUSD = salePriceUSD;
  const afterDuties = fobUSD * (1 + dutiesPct);
  const ldpUSD = afterDuties + seaFreightPerPcs;
  const ddpUSD = ldpUSD + domesticTruckingPerPcs;

  const target = typeof ddpTarget === 'number' ? ddpTarget : 0;
  const variance = target > 0 ? ((ddpUSD - target) / target) * 100 : null;

  // Handlers for dynamic arrays
  const addYarn = () => setYarnComponents([...yarnComponents, { id: Math.random().toString(), count: "", usagePercent: 0, bagRate: 0 }]);
  const updateYarn = (id: string, field: keyof YarnComponent, value: any) => {
    setYarnComponents(yarnComponents.map(y => y.id === id ? { ...y, [field]: value } : y));
  };
  const removeYarn = (id: string) => setYarnComponents(yarnComponents.filter(y => y.id !== id));

  const addFabric = () => setFabricComponents([...fabricComponents, { id: Math.random().toString(), name: "", consumptionGrams: 0 }]);
  const updateFabric = (id: string, field: keyof FabricComponent, value: any) => {
    setFabricComponents(fabricComponents.map(f => f.id === id ? { ...f, [field]: value } : f));
  };
  const removeFabric = (id: string) => setFabricComponents(fabricComponents.filter(f => f.id !== id));

  const addAccessory = () => setAccessories([...accessories, { id: Math.random().toString(), item: "", price: 0 }]);
  const updateAccessory = (id: string, field: keyof Accessory, value: any) => {
    setAccessories(accessories.map(a => a.id === id ? { ...a, [field]: value } : a));
  };
  const removeAccessory = (id: string) => setAccessories(accessories.filter(a => a.id !== id));

  const handleSave = async () => {
    if (!customerName || !styleDescription || !fabricType || quantity === "" || gsm === "") {
      toast.error("Please fill in required style header fields (*)");
      setActiveTab(0);
      return;
    }
    
    setIsSaving(true);
    const dataToSave = {
      customerName, styleCode, styleDescription, category, fabricType,
      gsm: Number(gsm), color, sizeRange, quantity: Number(quantity),
      moq, embellishment, washType,
      bagWeightKg, perKgKnittingRate, knittingWastage, perKgDyeingRate, dyeingWastage, perKgAOP, aopWastage,
      cmtCost, rhinestones, printCost, embellishmentCost, testingCost, samplingCost,
      washCostPerKg, localLogistics, miscCost,
      excessCuttingPct, overheadsPct, bankChargesPct, conversionRate, targetMarginPct: profitPct,
      dutiesPct, seaFreightPerPcs, domesticTruckingPerPcs,
      baseCurrency, targetCurrency,
      ddpTarget: ddpTarget === "" ? null : Number(ddpTarget),
      // JSONs
      yarnComponents: yarnComponents,
      fabricComponents: fabricComponents,
      accessories: accessories,
      // Computed outputs
      fabricPerKgRate, perPcsFabricCost: fabricCostPerPcs, totalCost: finalCostBase,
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
      <div className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200 pb-0 pt-4 -mx-6 px-6 sm:-mx-8 sm:px-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <button onClick={() => router.back()} className="text-slate-500 hover:text-slate-900 transition-colors p-2 bg-white rounded-xl border border-slate-200 shadow-sm">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h2 className="text-xl font-bold text-slate-900">{initialData ? 'Edit Costing Sheet' : 'New Costing Sheet'}</h2>
          </div>
          
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 active:scale-95 transition-all shadow-sm disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Costing</span>
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto hide-scrollbar space-x-2 pb-px mt-2 border-b border-slate-200">
          {TABS.map((tab, idx) => (
            <button
              key={tab}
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
                  <input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500" placeholder="e.g. Boot Barn" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Style Code</label>
                  <input type="text" value={styleCode} onChange={e => setStyleCode(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. TC2612" />
                </div>
                <div className="md:col-span-2 xl:col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Description *</label>
                  <input type="text" value={styleDescription} onChange={e => setStyleDescription(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Rhinestone Tee" />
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
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">GSM *</label>
                  <input type="number" value={gsm} onChange={e => setGsm(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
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
                  <input type="number" value={quantity} onChange={e => setQuantity(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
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

          {/* TAB 1: YARN & PROCESSING */}
          {activeTab === 1 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Bag Weight (kg)</label>
                <input type="number" step="0.01" value={bagWeightKg} onChange={e => setBagWeightKg(Number(e.target.value))} className="w-32 border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>

              <div className="space-y-3 mb-4">
                <div className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 text-xs font-semibold text-slate-500 uppercase">
                  <div>Count/Type *</div><div>Usage % (0-1)</div><div>Bag Rate ({baseCurrency})</div><div>Per KG Rate</div><div></div>
                </div>
                {yarnComponents.map(y => (
                  <div key={y.id} className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 items-center">
                    <input type="text" value={y.count} onChange={e => updateYarn(y.id, 'count', e.target.value)} className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm" placeholder="e.g. 20/S CTN" />
                    <input type="number" step="0.01" value={y.usagePercent} onChange={e => updateYarn(y.id, 'usagePercent', Number(e.target.value))} className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                    <input type="number" value={y.bagRate} onChange={e => updateYarn(y.id, 'bagRate', Number(e.target.value))} className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                    <div className="px-3 py-1.5 bg-slate-50 text-slate-600 rounded-lg text-sm font-medium">
                      {bagWeightKg > 0 ? (y.usagePercent * y.bagRate / bagWeightKg).toFixed(2) : '0.00'}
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
                    <input type="number" value={perKgKnittingRate} onChange={e => setPerKgKnittingRate(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Knitting Wastage (0-1)</label>
                    <input type="number" step="0.001" value={knittingWastage} onChange={e => setKnittingWastage(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                  </div>
                  <div className="text-sm bg-slate-50 p-2 rounded border border-slate-100 text-slate-700">
                    Cost after knitting: <span className="font-semibold">{knittingCostPerKg.toFixed(2)}</span>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Dyeing Rate ({baseCurrency}/kg)</label>
                    <input type="number" value={perKgDyeingRate} onChange={e => setPerKgDyeingRate(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Dyeing Wastage (0-1)</label>
                    <input type="number" step="0.001" value={dyeingWastage} onChange={e => setDyeingWastage(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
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
                     <input type="number" value={perKgAOP} onChange={e => setPerKgAOP(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                   </div>
                   <div className="flex-1">
                     <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">AOP Wastage (0-1)</label>
                     <input type="number" step="0.001" value={aopWastage} onChange={e => setAopWastage(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                   </div>
                 </div>
                 <div className="bg-blue-600 rounded-xl p-4 text-white text-center shadow-sm">
                    <div className="text-xs text-blue-200 font-semibold uppercase tracking-wider mb-1">Final Fabric Per KG Rate</div>
                    <div className="text-3xl font-bold">{fabricPerKgRate.toFixed(2)} <span className="text-sm font-normal text-blue-200">{baseCurrency}</span></div>
                 </div>
              </div>
            </div>
          )}

          {/* TAB 2: FABRIC CONSUMPTION */}
          {activeTab === 2 && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="mb-4">
                <p className="text-sm text-slate-500 mb-4">Enter consumption in grams for each component.</p>
              </div>

              <div className="space-y-3 mb-4">
                <div className="grid grid-cols-[2fr_1fr_1fr_auto] gap-2 text-xs font-semibold text-slate-500 uppercase">
                  <div>Component Name *</div><div>Grams *</div><div>Per Pcs Cost</div><div></div>
                </div>
                {fabricComponents.map(f => (
                  <div key={f.id} className="grid grid-cols-[2fr_1fr_1fr_auto] gap-2 items-center">
                    <input type="text" value={f.name} onChange={e => updateFabric(f.id, 'name', e.target.value)} className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm" placeholder="e.g. Main Body" />
                    <input type="number" step="0.1" value={f.consumptionGrams} onChange={e => updateFabric(f.id, 'consumptionGrams', Number(e.target.value))} className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                    <div className="px-3 py-1.5 bg-slate-50 text-slate-600 rounded-lg text-sm font-medium">
                      {((f.consumptionGrams * fabricPerKgRate) / 1000).toFixed(2)} {baseCurrency}
                    </div>
                    <button onClick={() => removeFabric(f.id)} className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
              <button onClick={addFabric} className="text-sm text-blue-600 font-medium hover:text-blue-700 flex items-center mb-4">
                <Plus className="h-4 w-4 mr-1" /> Add Fabric Component
              </button>
              
              <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-200">
                 <div>
                   <div className="text-xs font-semibold text-slate-500 uppercase">Total Weight</div>
                   <div className="font-semibold text-slate-700">{totalFabricGrams.toFixed(1)}g</div>
                 </div>
                 <div className="text-right">
                   <div className="text-xs font-semibold text-slate-500 uppercase">Total Fabric Cost / Pcs</div>
                   <div className="text-xl font-bold text-blue-700">{fabricCostPerPcs.toFixed(2)} {baseCurrency}</div>
                 </div>
              </div>
            </div>
          )}

          {/* TAB 3: CMT */}
          {activeTab === 3 && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">CMT Cost ({baseCurrency}) *</label>
                <input type="number" value={cmtCost} onChange={e => setCmtCost(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Rhinestones/Gems</label>
                <input type="number" value={rhinestones} onChange={e => setRhinestones(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Print Cost</label>
                <input type="number" value={printCost} onChange={e => setPrintCost(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Embellishment/EMD</label>
                <input type="number" value={embellishmentCost} onChange={e => setEmbellishmentCost(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Testing Cost</label>
                <input type="number" value={testingCost} onChange={e => setTestingCost(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Sampling Cost</label>
                <input type="number" value={samplingCost} onChange={e => setSamplingCost(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
            </div>
          )}

          {/* TAB 4: Wash & Logistics */}
          {activeTab === 4 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Wash Rate ({baseCurrency}/kg)</label>
                <input type="number" value={washCostPerKg} onChange={e => setWashCostPerKg(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                <div className="text-xs text-slate-500 mt-1">Per pcs: {washCostPerPcs.toFixed(2)} {baseCurrency}</div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Local Logistics (Total {baseCurrency})</label>
                <input type="number" value={localLogistics} onChange={e => setLocalLogistics(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
                <div className="text-xs text-slate-500 mt-1">Per pcs: {perPcsLogistics.toFixed(2)} {baseCurrency}</div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Misc Cost ({baseCurrency}/pcs)</label>
                <input type="number" value={miscCost} onChange={e => setMiscCost(Number(e.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
              </div>
            </div>
          )}

          {/* TAB 5: Accessories */}
          {activeTab === 5 && (
            <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 mb-4">
                {accessories.map(a => (
                  <div key={a.id} className="flex items-center gap-2">
                    <input type="text" value={a.item} onChange={e => updateAccessory(a.id, 'item', e.target.value)} className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm" placeholder="Item Name" />
                    <input type="number" step="0.01" value={a.price} onChange={e => updateAccessory(a.id, 'price', Number(e.target.value))} className="w-24 border border-slate-200 rounded-lg px-3 py-1.5 text-sm" />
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

          {/* TAB 6: PRICING & EXPORT */}
          {activeTab === 6 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
              
              {/* Currency Selector */}
              <div className="md:col-span-2 bg-slate-50 border border-slate-200 p-4 rounded-xl flex flex-wrap items-end gap-4">
                <div>
                   <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Base Currency</label>
                   <select value={baseCurrency} onChange={e => setBaseCurrency(e.target.value)} className="w-32 border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white font-semibold">
                      {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                   </select>
                </div>
                <div className="pb-2 text-slate-400 font-bold">➔</div>
                <div>
                   <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Target Currency (Secondary)</label>
                   <select value={targetCurrency} onChange={e => setTargetCurrency(e.target.value)} className="w-32 border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white font-semibold">
                      {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                   </select>
                </div>
                <div>
                   <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Conversion Rate</label>
                   <div className="flex items-center gap-2">
                     <input type="number" step="0.01" value={conversionRate} onChange={e => setConversionRate(Number(e.target.value))} className="w-32 border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900" />
                     <button onClick={fetchExchangeRate} disabled={fetchingRate} className="p-2 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg transition-colors" title="Fetch live rate">
                       <RefreshCw className={`h-4 w-4 ${fetchingRate ? 'animate-spin' : ''}`} />
                     </button>
                   </div>
                </div>
                <div className="ml-auto pb-2 text-xs text-slate-500 italic">
                  1 {baseCurrency} = {conversionRate} {targetCurrency}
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
                      + Excess Cutting
                      <input type="number" step="0.01" value={excessCuttingPct} onChange={e => setExcessCuttingPct(Number(e.target.value))} className="w-16 bg-slate-800 border-none rounded px-2 py-0.5 text-xs text-white" />
                    </span>
                    <span>{afterCutting.toFixed(2)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      + Overheads
                      <input type="number" step="0.01" value={overheadsPct} onChange={e => setOverheadsPct(Number(e.target.value))} className="w-16 bg-slate-800 border-none rounded px-2 py-0.5 text-xs text-white" />
                    </span>
                    <span>{afterOverheads.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      + Bank/NOC
                      <input type="number" step="0.01" value={bankChargesPct} onChange={e => setBankChargesPct(Number(e.target.value))} className="w-16 bg-slate-800 border-none rounded px-2 py-0.5 text-xs text-white" />
                    </span>
                    <span className="font-bold text-white">{finalCostBase.toFixed(2)} {baseCurrency}</span>
                  </div>

                  <div className="bg-blue-900/40 border border-blue-800/50 rounded-xl p-4 mt-4">
                    <div className="flex justify-between items-end mb-1">
                      <span className="text-xs font-semibold uppercase text-blue-200">Net Cost / Pcs</span>
                      <span className="text-3xl font-bold text-white">${netPriceUSD.toFixed(2)} USD</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center mt-4">
                    <span className="flex items-center gap-2 text-white font-medium">
                      Target Margin
                      <input type="number" step="0.01" value={profitPct} onChange={e => setProfitPct(Number(e.target.value))} className="w-16 bg-slate-800 border-none rounded px-2 py-0.5 text-xs text-white" />
                    </span>
                    <span className="text-emerald-400">${profitPerPcsUSD.toFixed(2)} profit</span>
                  </div>

                  <div className="bg-emerald-900/20 border border-emerald-800/30 rounded-xl p-4 mt-2">
                    <div className="flex justify-between items-end mb-1">
                      <span className="text-xs font-semibold uppercase text-emerald-200">Sale Price / Pcs</span>
                      <span className="text-3xl font-bold text-emerald-400">${salePriceUSD.toFixed(2)} USD</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Export Pricing */}
              <div className="bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-200 bg-white">
                  <h3 className="text-lg font-bold text-slate-900">Export Pricing (USD)</h3>
                </div>
                
                <div className="p-5 space-y-4 text-sm text-slate-600">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-900">IK FOB</span>
                    <span className="font-bold text-slate-900">${fobUSD.toFixed(2)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      Duties %
                      <input type="number" step="0.01" value={dutiesPct} onChange={e => setDutiesPct(Number(e.target.value))} className="w-16 border border-slate-200 rounded px-2 py-0.5 text-xs bg-white" />
                    </span>
                    <span>${afterDuties.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      Sea Freight / Pcs
                      <input type="number" step="0.01" value={seaFreightPerPcs} onChange={e => setSeaFreightPerPcs(Number(e.target.value))} className="w-20 border border-slate-200 rounded px-2 py-0.5 text-xs bg-white" />
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-2 border-y border-slate-200 bg-white px-2 -mx-2 shadow-sm">
                    <span className="font-semibold text-slate-900">LDP (Landed Duty Paid)</span>
                    <span className="font-bold text-slate-900">${ldpUSD.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center gap-2">
                      Domestic Trucking
                      <input type="number" step="0.01" value={domesticTruckingPerPcs} onChange={e => setDomesticTruckingPerPcs(Number(e.target.value))} className="w-20 border border-slate-200 rounded px-2 py-0.5 text-xs bg-white" />
                    </span>
                  </div>

                  <div className="flex justify-between items-center pt-2">
                    <span className="font-bold text-slate-900 uppercase text-xs tracking-wider">Final DDP</span>
                    <span className="text-xl font-black text-slate-900">${ddpUSD.toFixed(2)}</span>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-200">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-semibold text-slate-900">Buyer DDP Target</span>
                      <span className="flex items-center">
                        $ <input type="number" step="0.01" value={ddpTarget} onChange={e => setDdpTarget(e.target.value === "" ? "" : Number(e.target.value))} className="w-24 border border-slate-200 rounded px-2 py-1 text-sm ml-1 text-right font-bold bg-white" />
                      </span>
                    </div>
                    
                    {variance !== null && (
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
