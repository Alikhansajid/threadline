"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  ArrowRight,
  Sparkles,
  Search,
  FileText,
  Boxes,
  Package,
  Layers,
  Truck,
  Check,
  X,
  Loader2,
  ChevronRight,
  ChevronDown,
  TrendingUp,
  History,
  ShieldCheck,
  RefreshCw,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";
import { generateOrderTaSchedule, updateMilestoneProgress } from "@/app/actions/ta";
import { createSampleRequest, updateSampleStatus } from "@/app/actions/sample";
import { createInquiry, createQuotation, acceptQuotationAndConvertToOrder } from "@/app/actions/quotation";
import { generateStyleBOM, generateMaterialRequisitions, updateRequisitionStatus } from "@/app/actions/bom";
import { createPackingList, addCartonSlabs, validatePackingList, generateExportPackage } from "@/app/actions/export-packing";

type TabType = "ta" | "sample" | "quote" | "bom" | "packing" | "audit";

interface MerchandisingClientProps {
  initialOrders: any[];
  initialTaSchedules: any[];
  initialSamples: any[];
  initialInquiries: any[];
  initialQuotations: any[];
  initialBoms: any[];
  initialRequisitions: any[];
  initialPackingLists: any[];
  initialAuditLogs: any[];
}

export default function MerchandisingClient({
  initialOrders,
  initialTaSchedules,
  initialSamples,
  initialInquiries,
  initialQuotations,
  initialBoms,
  initialRequisitions,
  initialPackingLists,
  initialAuditLogs,
}: MerchandisingClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTabParam = (searchParams.get("tab") as TabType) || "ta";

  const [activeTab, setActiveTab] = useState<TabType>(activeTabParam);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [expandedScheduleId, setExpandedScheduleId] = useState<string | null>(
    initialTaSchedules[0]?.id || null
  );

  // Modal Visibility States
  const [showTaModal, setShowTaModal] = useState(false);
  const [showSampleModal, setShowSampleModal] = useState(false);
  const [showInquiryModal, setShowInquiryModal] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [showBomModal, setShowBomModal] = useState(false);
  const [showPackingModal, setShowPackingModal] = useState(false);
  const [confirmSampleModal, setConfirmSampleModal] = useState<{
    isOpen: boolean;
    sampleId: string;
    sampleStyleCode: string;
    targetStatus: string;
    courierAwb: string;
    courierCarrier: string;
    rejectionReason: string;
    feedbackComments: string;
  } | null>(null);

  // Form States
  // 1. T&A Schedule Form
  const [taOrderId, setTaOrderId] = useState("");
  const [taExFactory, setTaExFactory] = useState("");

  // 2. Sample Request Form
  const [sampleOrderId, setSampleOrderId] = useState("");
  const [sampleStyleCode, setSampleStyleCode] = useState("");
  const [sampleStyleName, setSampleStyleName] = useState("");
  const [sampleType, setSampleType] = useState<any>("FIT");

  // 3. Inquiry & Quote Form
  const [inqBuyerName, setInqBuyerName] = useState("");
  const [inqBuyerEmail, setInqBuyerEmail] = useState("");
  const [inqStyleCode, setInqStyleCode] = useState("");
  const [inqStyleDesc, setInqStyleDesc] = useState("");

  // Quote Form Slabs
  const [quoteInquiryId, setQuoteInquiryId] = useState("");
  const [quoteIncoterm, setQuoteIncoterm] = useState<any>("FOB");
  const [quoteValidUntil, setQuoteValidUntil] = useState("");
  const [slab1Qty, setSlab1Qty] = useState("500");
  const [slab1Price, setSlab1Price] = useState("12.50");
  const [slab2Qty, setSlab2Qty] = useState("1000");
  const [slab2Price, setSlab2Price] = useState("11.20");

  // 4. BOM Form
  const [bomOrderId, setBomOrderId] = useState("");
  const [bomStyleCode, setBomStyleCode] = useState("");
  const [bomStyleName, setBomStyleName] = useState("");
  const [bomPcs, setBomPcs] = useState("1000");
  const [fabricConsumption, setFabricConsumption] = useState("0.25"); // kg per pc
  const [dyeingWastagePct, setDyeingWastagePct] = useState("5"); // 5%

  // 5. Packing Form
  const [packingOrderId, setPackingOrderId] = useState("");
  const [containerNo, setContainerNo] = useState("");
  const [sealNo, setSealNo] = useState("");
  const [cartonStart, setCartonStart] = useState("1");
  const [cartonEnd, setCartonEnd] = useState("50");
  const [pcsPerBox, setPcsPerBox] = useState("20");
  const [boxL, setBoxL] = useState("60");
  const [boxW, setBoxW] = useState("40");
  const [boxH, setBoxH] = useState("40");
  const [boxGrossKg, setBoxGrossKg] = useState("12.5");
  const [boxNetKg, setBoxNetKg] = useState("11.0");

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    router.replace(`/dashboard/merchandising?tab=${tab}`);
  };

  // ==========================================
  // ACTION HANDLERS
  // ==========================================

  // 1. Generate T&A Schedule
  const handleGenerateTa = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("generateTa");
    const res = await generateOrderTaSchedule({
      orderId: taOrderId,
      targetExFactoryDate: taExFactory,
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("T&A Critical Path Schedule generated!");
      setShowTaModal(false);
      router.refresh();
    }
  };

  // 2. Update Milestone Progress (Trigger Cascading Delay)
  const handleMilestoneUpdate = async (executionId: string, status: any, actualDate?: string) => {
    setLoadingAction(`milestone-${executionId}`);
    const res = await updateMilestoneProgress({
      executionId,
      status,
      actualDate: actualDate || new Date().toISOString(),
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success(`Milestone updated to ${status}!`);
      router.refresh();
    }
  };

  // 3. Create Sample Request
  const handleCreateSample = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("createSample");
    const res = await createSampleRequest({
      orderId: sampleOrderId || null,
      styleCode: sampleStyleCode,
      styleName: sampleStyleName,
      sampleType,
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Sample Request created!");
      setShowSampleModal(false);
      router.refresh();
    }
  };

  // 4. Update Sample Status with Confirmation & Tiny Inline Loader
  const openSampleStatusModal = (sample: any, targetStatus: string) => {
    setConfirmSampleModal({
      isOpen: true,
      sampleId: sample.id,
      sampleStyleCode: sample.styleCode,
      targetStatus,
      courierAwb: "DHL-998823",
      courierCarrier: "DHL Express",
      rejectionReason: "Fabric shade mismatch / fit tolerance issue",
      feedbackComments: "Pattern width adjustment required for next revision.",
    });
  };

  const executeSampleStatusChange = async () => {
    if (!confirmSampleModal) return;
    const { sampleId, targetStatus, courierAwb, courierCarrier, feedbackComments } = confirmSampleModal;
    setLoadingAction(`sample-${sampleId}-${targetStatus}`);

    const res = await updateSampleStatus({
      sampleRequestId: sampleId,
      status: targetStatus as any,
      courierAwb: targetStatus === "DISPATCHED" ? courierAwb : undefined,
      courierCarrier: targetStatus === "DISPATCHED" ? courierCarrier : undefined,
      feedbackComments: targetStatus === "REJECTED_RESUBMIT" ? feedbackComments : undefined,
      rejectionReasons: targetStatus === "REJECTED_RESUBMIT" ? [feedbackComments] : undefined,
    });

    setLoadingAction(null);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success(`Sample status updated to ${targetStatus.replace(/_/g, " ")}!`);
      setConfirmSampleModal(null);
      router.refresh();
    }
  };

  // 5. Create Inquiry & Quotation
  const handleCreateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("createInq");
    const res = await createInquiry({
      buyerName: inqBuyerName,
      buyerEmail: inqBuyerEmail,
      styleCode: inqStyleCode,
      styleDescription: inqStyleDesc,
      garmentCategory: "Knitwear",
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Buyer inquiry created!");
      setShowInquiryModal(false);
      router.refresh();
    }
  };

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("createQuote");
    const res = await createQuotation({
      inquiryId: quoteInquiryId || null,
      incoterm: quoteIncoterm,
      validUntil: quoteValidUntil || new Date(Date.now() + 30 * 86400000).toISOString(),
      slabs: [
        { minQuantity: parseInt(slab1Qty), unitPriceUSD: parseFloat(slab1Price), marginPct: 0.12 },
        { minQuantity: parseInt(slab2Qty), unitPriceUSD: parseFloat(slab2Price), marginPct: 0.15 },
      ],
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Multi-slab Quotation created!");
      setShowQuoteModal(false);
      router.refresh();
    }
  };

  // 6. Convert Quotation to Production Order
  const handleConvertQuoteToOrder = async (quotationId: string, slabId: string) => {
    setLoadingAction(`convertQuote-${quotationId}`);
    const exFactory = new Date(Date.now() + 45 * 86400000).toISOString();
    const res = await acceptQuotationAndConvertToOrder({
      quotationId,
      selectedSlabId: slabId,
      targetExFactoryDate: exFactory,
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Quotation accepted & production Order created!");
      router.refresh();
    }
  };

  // 7. Generate Style BOM & Indents
  const handleCreateBom = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("createBom");
    const pcs = parseInt(bomPcs) || 1000;
    const cons = parseFloat(fabricConsumption) || 0.25;
    const wastage = (parseFloat(dyeingWastagePct) || 5) / 100;

    const res = await generateStyleBOM({
      orderId: bomOrderId || null,
      styleCode: bomStyleCode,
      styleName: bomStyleName,
      totalOrderPcs: pcs,
      items: [
        {
          category: "FABRIC",
          itemName: "Single Jersey 100% Cotton 180 GSM",
          unitOfMeasure: "kg",
          consumptionPerPc: cons,
          wastageAllowancePct: wastage,
        },
        {
          category: "TRIMS_ACCESSORIES",
          itemName: "Main Brand Label & Care Label",
          unitOfMeasure: "pcs",
          consumptionPerPc: 1,
          wastageAllowancePct: 0.02,
        },
        {
          category: "PACKAGING",
          itemName: "Export Polybag (12x15 in)",
          unitOfMeasure: "pcs",
          consumptionPerPc: 1,
          wastageAllowancePct: 0.03,
        },
      ],
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Style BOM & Fabric Requirement calculated!");
      setShowBomModal(false);
      router.refresh();
    }
  };

  const handleGenerateIndents = async (bomId: string) => {
    setLoadingAction(`indent-${bomId}`);
    const res = await generateMaterialRequisitions({ bomId });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success(`Generated ${res.requisitionNumbers?.length} split Purchase Indents!`);
      router.refresh();
    }
  };

  // 8. Create Packing Matrix & Validate
  const handleCreatePackingList = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("createPacking");
    const res = await createPackingList({
      orderId: packingOrderId,
      containerNumber: containerNo || "TGBU-948201",
      sealNumber: sealNo || "SL-49201",
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      // Add carton slabs immediately
      const listId = res.packingListId!;
      const end = parseInt(cartonEnd) || 50;
      const start = parseInt(cartonStart) || 1;
      const boxPcs = parseInt(pcsPerBox) || 20;

      await addCartonSlabs({
        packingListId: listId,
        cartonSlabs: [
          {
            cartonNumberStart: start,
            cartonNumberEnd: end,
            styleCode: "STYLE-001",
            color: "Navy Blue",
            sizeRatioBreakdown: { S: 5, M: 10, L: 5 },
            grossWeightPerCartonKg: parseFloat(boxGrossKg) || 12.5,
            netWeightPerCartonKg: parseFloat(boxNetKg) || 11.0,
            lengthCm: parseFloat(boxL) || 60,
            widthCm: parseFloat(boxW) || 40,
            heightCm: parseFloat(boxH) || 40,
          },
        ],
      });

      toast.success("Packing Matrix & CBM calculated!");
      setShowPackingModal(false);
      router.refresh();
    }
  };

  const handleValidatePacking = async (packingListId: string) => {
    setLoadingAction(`valPacking-${packingListId}`);
    const res = await validatePackingList({ packingListId });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Packing List strictly validated against Commercial Invoice!");
      router.refresh();
    }
  };

  const handleGenerateExportDoc = async (packingListId: string) => {
    setLoadingAction(`expDoc-${packingListId}`);
    const res = await generateExportPackage({
      packingListId,
      commercialInvoiceNo: `INV-${new Date().getFullYear()}-099`,
      billOfLadingNo: "BL-MAERSK-948201",
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success(`Export Package ${res.packageNumber} generated!`);
      router.refresh();
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto w-full font-sans">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Merchandising Suite</span>
            <Sparkles className="h-5 w-5 text-emerald-600" />
          </h2>
          <p className="text-slate-500 text-sm mt-1">
            End-to-end Critical Path T&A, Sample Lifecycle, Quotation Slabs, BOM Indents, and Export CBM Engine.
          </p>
        </div>

        {/* Action Button depending on tab */}
        <div className="flex items-center gap-3">
          {activeTab === "ta" && (
            <button
              onClick={() => setShowTaModal(true)}
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Generate T&A Schedule</span>
            </button>
          )}
          {activeTab === "sample" && (
            <button
              onClick={() => setShowSampleModal(true)}
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Request Sample</span>
            </button>
          )}
          {activeTab === "quote" && (
            <div className="flex gap-2">
              <button
                onClick={() => setShowInquiryModal(true)}
                className="bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>New Inquiry</span>
              </button>
              <button
                onClick={() => setShowQuoteModal(true)}
                className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create Quotation</span>
              </button>
            </div>
          )}
          {activeTab === "bom" && (
            <button
              onClick={() => setShowBomModal(true)}
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Calculate Style BOM</span>
            </button>
          )}
          {activeTab === "packing" && (
            <button
              onClick={() => setShowPackingModal(true)}
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create Packing List</span>
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shadow-inner overflow-x-auto">
        <button
          onClick={() => handleTabChange("ta")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all shrink-0 cursor-pointer ${
            activeTab === "ta"
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <CalendarCheck className="h-4 w-4 text-emerald-600" />
          <span>1. T&A Critical Path</span>
          <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600 font-mono">
            {initialTaSchedules.length}
          </span>
        </button>

        <button
          onClick={() => handleTabChange("sample")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all shrink-0 cursor-pointer ${
            activeTab === "sample"
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <Layers className="h-4 w-4 text-emerald-600" />
          <span>2. Sample Lifecycle</span>
          <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600 font-mono">
            {initialSamples.length}
          </span>
        </button>

        <button
          onClick={() => handleTabChange("quote")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all shrink-0 cursor-pointer ${
            activeTab === "quote"
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <FileText className="h-4 w-4 text-emerald-600" />
          <span>3. Quotation & Slabs</span>
          <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600 font-mono">
            {initialQuotations.length}
          </span>
        </button>

        <button
          onClick={() => handleTabChange("bom")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all shrink-0 cursor-pointer ${
            activeTab === "bom"
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <Boxes className="h-4 w-4 text-emerald-600" />
          <span>4. BOM & Indents</span>
          <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600 font-mono">
            {initialBoms.length}
          </span>
        </button>

        <button
          onClick={() => handleTabChange("packing")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all shrink-0 cursor-pointer ${
            activeTab === "packing"
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <Package className="h-4 w-4 text-emerald-600" />
          <span>5. Export CBM Engine</span>
          <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-600 font-mono">
            {initialPackingLists.length}
          </span>
        </button>

        <button
          onClick={() => handleTabChange("audit")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all shrink-0 cursor-pointer ${
            activeTab === "audit"
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <History className="h-4 w-4 text-emerald-600" />
          <span>Audit Stream</span>
        </button>
      </div>

      {/* ===================================================== */}
      {/* TAB 1: TIME & ACTION (T&A) CRITICAL PATH              */}
      {/* ===================================================== */}
      {activeTab === "ta" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {initialTaSchedules.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4 shadow-sm">
              <CalendarCheck className="h-12 w-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900">No Time &amp; Action Schedules Generated</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto">
                Generate backward/forward T&amp;A schedules calculated off target Ex-Factory dates with automatic cascading delay recalculation.
              </p>
              <button
                onClick={() => setShowTaModal(true)}
                className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all"
              >
                Generate T&amp;A Schedule
              </button>
            </div>
          ) : (
            initialTaSchedules.map((schedule) => {
              const isExpanded = expandedScheduleId === schedule.id;
              const completedCount = schedule.executions.filter((m: any) => m.status === "COMPLETED").length;
              const totalCount = schedule.executions.length;

              return (
                <div key={schedule.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm transition-all">
                  {/* Clickable Order Header */}
                  <div
                    onClick={() => setExpandedScheduleId(isExpanded ? null : schedule.id)}
                    className={`p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors cursor-pointer select-none ${
                      isExpanded ? "bg-slate-100/80 border-b border-slate-200" : "bg-slate-50/70 hover:bg-slate-100/90"
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`p-2 rounded-xl border transition-all ${isExpanded ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-500 border-slate-200"}`}>
                        {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="text-base font-extrabold text-slate-900 font-mono">
                            PO #{schedule.order?.poNumber || "N/A"}
                          </span>
                          <span className="text-sm text-slate-600 font-semibold">{schedule.order?.buyerName}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase border ${
                              schedule.overallStatus === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : schedule.overallStatus === "DELAYED"
                                ? "bg-red-50 text-red-700 border-red-200"
                                : schedule.overallStatus === "AT_RISK"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                          >
                            {schedule.overallStatus.replace("_", " ")}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                          <span>
                            Target Ex-Factory:{" "}
                            <strong className="text-slate-700">
                              {new Date(schedule.targetExFactoryDate).toLocaleDateString()}
                            </strong>
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                            {completedCount} / {totalCount} Milestones Done
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 flex items-center gap-4">
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <Clock className="h-4 w-4" />
                        <span>Recalculated: {new Date(schedule.lastRecalculatedAt).toLocaleTimeString()}</span>
                      </div>
                      <span className="text-xs font-bold text-emerald-600 hover:text-emerald-700 underline">
                        {isExpanded ? "Hide T&A Schedule ▲" : "Open T&A Schedule ▼"}
                      </span>
                    </div>
                  </div>

                  {/* Milestone Executions Table (Only rendered when expanded) */}
                  {isExpanded && (
                    <div className="overflow-x-auto animate-in fade-in duration-200">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100/60 border-b border-slate-200 font-semibold text-slate-500 uppercase tracking-wider">
                            <th className="px-5 py-3">Milestone</th>
                            <th className="px-5 py-3">Prerequisite</th>
                            <th className="px-5 py-3">Planned Date</th>
                            <th className="px-5 py-3">Revised / Actual</th>
                            <th className="px-5 py-3">Variance</th>
                            <th className="px-5 py-3">Status</th>
                            <th className="px-5 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {schedule.executions.map((m: any) => {
                            const isCompleted = m.status === "COMPLETED";
                            const isDelayed = m.status === "DELAYED";
                            const isRisk = m.status === "AT_RISK";

                            return (
                              <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                                <td className="px-5 py-3.5 font-bold text-slate-900">{m.name}</td>
                                <td className="px-5 py-3.5 text-slate-500 font-mono text-[11px]">
                                  {m.prerequisiteType ? m.prerequisiteType.replace("_", " ") : "—"}
                                </td>
                                <td className="px-5 py-3.5 font-mono text-slate-700">
                                  {new Date(m.plannedDate).toLocaleDateString()}
                                </td>
                                <td className="px-5 py-3.5 font-mono">
                                  {m.actualDate ? (
                                    <span className="text-emerald-600 font-bold">
                                      {new Date(m.actualDate).toLocaleDateString()}
                                    </span>
                                  ) : m.revisedDate ? (
                                    <span className="text-amber-600 font-bold">
                                      {new Date(m.revisedDate).toLocaleDateString()}
                                    </span>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td className="px-5 py-3.5 font-mono font-bold">
                                  {m.varianceDays > 0 ? (
                                    <span className="text-red-600">+{m.varianceDays}d delay</span>
                                  ) : (
                                    <span className="text-slate-400">0d</span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      isCompleted
                                        ? "bg-emerald-100 text-emerald-800"
                                        : isDelayed
                                        ? "bg-red-100 text-red-800"
                                        : isRisk
                                        ? "bg-amber-100 text-amber-800"
                                        : "bg-slate-100 text-slate-700"
                                    }`}
                                  >
                                    {m.status}
                                  </span>
                                </td>
                                <td className="px-5 py-3.5 text-right space-x-2">
                                  {!isCompleted && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleMilestoneUpdate(m.id, "COMPLETED");
                                      }}
                                      disabled={loadingAction === `milestone-${m.id}`}
                                      className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg font-bold text-[11px] transition-colors cursor-pointer"
                                    >
                                      Complete
                                    </button>
                                  )}
                                  {!isCompleted && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const delayedDate = new Date(new Date(m.plannedDate).getTime() + 5 * 86400000).toISOString();
                                        handleMilestoneUpdate(m.id, "DELAYED", delayedDate);
                                      }}
                                      disabled={loadingAction === `milestone-${m.id}`}
                                      className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-bold text-[11px] transition-colors cursor-pointer"
                                    >
                                      +5d Delay
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ===================================================== */}
      {/* TAB 2: SAMPLE LIFECYCLE STATE MACHINE                 */}
      {/* ===================================================== */}
      {activeTab === "sample" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {initialSamples.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4 shadow-sm">
              <Layers className="h-12 w-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900">No Sample Requests Tracked</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto">
                Track PROTO, FIT, SIZE SET, and PP samples across revisions with AWB courier logs and automatic T&amp;A milestone completion.
              </p>
              <button
                onClick={() => setShowSampleModal(true)}
                className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all"
              >
                Request Sample
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {initialSamples.map((sample) => (
                <div key={sample.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                  <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900">{sample.styleCode}</span>
                        <span className="text-xs px-2 py-0.5 bg-slate-100 rounded text-slate-600 font-mono">
                          Rev {sample.currentRevision}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{sample.styleName}</p>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                        sample.status === "APPROVED" || sample.status === "APPROVED_WITH_COMMENTS"
                          ? "bg-emerald-100 text-emerald-800"
                          : sample.status === "REJECTED_RESUBMIT"
                          ? "bg-red-100 text-red-800"
                          : sample.status === "DISPATCHED"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {sample.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  {/* Revisions Breakdown */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Revision History</p>
                    {sample.revisions.map((rev: any) => (
                      <div key={rev.id} className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                        <div className="flex justify-between font-bold text-slate-800">
                          <span>Revision {rev.revisionNumber}</span>
                          <span className="font-mono">{rev.courierAwb ? `AWB: ${rev.courierAwb}` : "Not Dispatched"}</span>
                        </div>
                        {rev.feedbackComments && (
                          <p className="text-slate-600 italic">&ldquo;{rev.feedbackComments}&rdquo;</p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Action Controls */}
                  <div className="flex gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => openSampleStatusModal(sample, "DISPATCHED")}
                      disabled={loadingAction === `sample-${sample.id}-DISPATCHED`}
                      className="flex-1 py-2 bg-blue-50 text-blue-700 font-bold text-xs rounded-xl hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {loadingAction === `sample-${sample.id}-DISPATCHED` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                      ) : (
                        <Truck className="h-3.5 w-3.5" />
                      )}
                      <span>Dispatch</span>
                    </button>

                    <button
                      onClick={() => openSampleStatusModal(sample, "APPROVED")}
                      disabled={loadingAction === `sample-${sample.id}-APPROVED`}
                      className="flex-1 py-2 bg-emerald-50 text-emerald-700 font-bold text-xs rounded-xl hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {loadingAction === `sample-${sample.id}-APPROVED` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <span>Approve &amp; T&amp;A</span>
                    </button>

                    <button
                      onClick={() => openSampleStatusModal(sample, "REJECTED_RESUBMIT")}
                      disabled={loadingAction === `sample-${sample.id}-REJECTED_RESUBMIT`}
                      className="flex-1 py-2 bg-red-50 text-red-700 font-bold text-xs rounded-xl hover:bg-red-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {loadingAction === `sample-${sample.id}-REJECTED_RESUBMIT` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-red-700" />
                      ) : (
                        <X className="h-3.5 w-3.5" />
                      )}
                      <span>Reject &amp; Rev</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================== */}
      {/* TAB 3: QUOTATION & SLABS                             */}
      {/* ===================================================== */}
      {activeTab === "quote" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {initialQuotations.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4 shadow-sm">
              <FileText className="h-12 w-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900">No Quotations Issued</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto">
                Create tiered quantity pricing slabs (500 pcs @ $12.50, 1000 pcs @ $11.20) with 1-click conversion to production Order.
              </p>
              <button
                onClick={() => setShowQuoteModal(true)}
                className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all"
              >
                Create Quotation
              </button>
            </div>
          ) : (
            initialQuotations.map((quote) => {
              const latestRev = quote.revisions[0];
              const isConverted = quote.status === "CONVERTED_TO_ORDER";

              return (
                <div key={quote.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                  <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-extrabold text-slate-900 font-mono text-base">{quote.quotationNumber}</span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                          {quote.incoterm} ({quote.currency})
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Buyer: {quote.inquiry?.buyerName || "Commercial Buyer"}</p>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                        isConverted ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {quote.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  {/* Quantity Pricing Slabs */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tiered Quantity Slabs</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {latestRev?.slabs.map((slab: any) => (
                        <div key={slab.id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                          <p className="text-xs font-extrabold text-slate-900 font-mono">{slab.minQuantity.toLocaleString()}+ Pcs</p>
                          <p className="text-lg font-black text-emerald-700">${slab.unitPriceUSD.toFixed(2)} / pc</p>

                          {!isConverted && (
                            <button
                              onClick={() => handleConvertQuoteToOrder(quote.id, slab.id)}
                              disabled={loadingAction === `convertQuote-${quote.id}`}
                              className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span>Accept &amp; Convert to Order</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ===================================================== */}
      {/* TAB 4: BOM & INDENTS ENGINE                           */}
      {/* ===================================================== */}
      {activeTab === "bom" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {initialBoms.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4 shadow-sm">
              <Boxes className="h-12 w-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900">No Style BOMs Calculated</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto">
                Auto-calculate required fabric weight ($kg$) with knitting/dyeing wastage allowances and split category purchase indents.
              </p>
              <button
                onClick={() => setShowBomModal(true)}
                className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all"
              >
                Calculate Style BOM
              </button>
            </div>
          ) : (
            initialBoms.map((bom) => (
              <div key={bom.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                  <div>
                    <span className="font-extrabold text-slate-900 text-base">{bom.styleCode}</span>
                    <span className="text-xs text-slate-500 ml-2">({bom.styleName})</span>
                    <p className="text-xs text-slate-500 mt-1">
                      Order Quantity: <strong className="text-slate-800">{bom.totalOrderPcs.toLocaleString()} pcs</strong> | Calculated Fabric:{" "}
                      <strong className="text-emerald-700 font-mono">{bom.totalCalculatedFabricKg} kg</strong>
                    </p>
                  </div>

                  <button
                    onClick={() => handleGenerateIndents(bom.id)}
                    disabled={loadingAction === `indent-${bom.id}`}
                    className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Generate 4 Split Indents</span>
                  </button>
                </div>

                {/* BOM Items Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase">
                        <th className="px-4 py-2">Category</th>
                        <th className="px-4 py-2">Material</th>
                        <th className="px-4 py-2">Consumption/pc</th>
                        <th className="px-4 py-2">Wastage %</th>
                        <th className="px-4 py-2">Calculated Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bom.items.map((item: any) => (
                        <tr key={item.id}>
                          <td className="px-4 py-2.5 font-bold text-slate-700">{item.category}</td>
                          <td className="px-4 py-2.5 text-slate-900 font-medium">{item.itemName}</td>
                          <td className="px-4 py-2.5 font-mono">{item.consumptionPerPc} {item.unitOfMeasure}</td>
                          <td className="px-4 py-2.5 font-mono text-amber-700">{(item.wastageAllowancePct * 100).toFixed(1)}%</td>
                          <td className="px-4 py-2.5 font-mono font-bold text-emerald-700">
                            {item.calculatedRequirementQty.toLocaleString()} {item.unitOfMeasure}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ===================================================== */}
      {/* TAB 5: EXPORT PACKING & CBM MATRIX ENGINE             */}
      {/* ===================================================== */}
      {activeTab === "packing" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {initialPackingLists.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4 shadow-sm">
              <Package className="h-12 w-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900">No Packing Lists Created</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto">
                Allocate multi-carton ratio matrices, auto-calculate CBM ($m^3$) and weights, and strictly validate against commercial invoice lines.
              </p>
              <button
                onClick={() => setShowPackingModal(true)}
                className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all"
              >
                Create Packing List
              </button>
            </div>
          ) : (
            initialPackingLists.map((pkl) => (
              <div key={pkl.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-extrabold text-slate-900 font-mono text-base">{pkl.packingListNumber}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          pkl.isValidated ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {pkl.isValidated ? "STRICTLY VALIDATED" : "PENDING VALIDATION"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Container #: <strong className="text-slate-800">{pkl.containerNumber || "N/A"}</strong> | Total Cartons:{" "}
                      <strong className="text-slate-800">{pkl.totalCartons}</strong> | Packed Units:{" "}
                      <strong className="text-slate-800">{pkl.totalPcsPacked.toLocaleString()} pcs</strong> | Volume:{" "}
                      <strong className="text-emerald-700 font-mono">{pkl.totalCbm} m³ (CBM)</strong>
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {!pkl.isValidated ? (
                      <button
                        onClick={() => handleValidatePacking(pkl.id)}
                        disabled={loadingAction === `valPacking-${pkl.id}`}
                        className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Validate Order Match</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleGenerateExportDoc(pkl.id)}
                        disabled={loadingAction === `expDoc-${pkl.id}`}
                        className="bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="h-4 w-4" />
                        <span>Generate Export Package</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ===================================================== */}
      {/* TAB 6: AUDIT EVENT STREAM                             */}
      {/* ===================================================== */}
      {activeTab === "audit" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <History className="h-5 w-5 text-emerald-600" />
            <h3 className="text-base font-extrabold text-slate-900">Append-Only Audit Log Event Stream</h3>
          </div>

          <div className="space-y-3">
            {initialAuditLogs.map((log) => (
              <div key={log.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-emerald-700 uppercase">{log.module}</span>
                    <span className="font-bold text-slate-900">{log.action}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">Entity: {log.entityType} ({log.entityId})</p>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* MODAL 1: GENERATE T&A SCHEDULE                        */}
      {/* ===================================================== */}
      {showTaModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Generate T&amp;A Critical Path</h3>
              <button onClick={() => setShowTaModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateTa} className="space-y-4 text-left">
              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Select Order *</label>
                <select
                  required
                  value={taOrderId}
                  onChange={(e) => setTaOrderId(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                >
                  <option value="">Select Order...</option>
                  {initialOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      PO #{o.poNumber || "N/A"} - {o.buyerName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Target Ex-Factory Date *</label>
                <input
                  type="date"
                  required
                  value={taExFactory}
                  onChange={(e) => setTaExFactory(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTaModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "generateTa"}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all"
                >
                  Generate Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* MODAL 2: REQUEST SAMPLE                               */}
      {/* ===================================================== */}
      {showSampleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Request Sample Development</h3>
              <button onClick={() => setShowSampleModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSample} className="space-y-4 text-left">
              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Style Code *</label>
                <input
                  type="text"
                  required
                  value={sampleStyleCode}
                  onChange={(e) => setSampleStyleCode(e.target.value)}
                  placeholder="e.g. ST-2026-POLO"
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Style Name *</label>
                <input
                  type="text"
                  required
                  value={sampleStyleName}
                  onChange={(e) => setSampleStyleName(e.target.value)}
                  placeholder="e.g. Men's Pique Polo"
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Sample Type *</label>
                <select
                  value={sampleType}
                  onChange={(e) => setSampleType(e.target.value as any)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                >
                  <option value="PROTO">Proto Sample</option>
                  <option value="FIT">Fit Sample</option>
                  <option value="SIZE_SET">Size Set</option>
                  <option value="PP_SAMPLE">Pre-Production (PP) Sample</option>
                  <option value="TOP">Top of Production (TOP)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSampleModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "createSample"}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all"
                >
                  Create Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* MODAL 3: CREATE QUOTATION WITH SLABS                   */}
      {/* ===================================================== */}
      {showQuoteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Create Multi-Slab Quotation</h3>
              <button onClick={() => setShowQuoteModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuote} className="space-y-4 text-left">
              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Incoterm *</label>
                <select
                  value={quoteIncoterm}
                  onChange={(e) => setQuoteIncoterm(e.target.value as any)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                >
                  <option value="FOB">FOB (Free On Board)</option>
                  <option value="CIF">CIF (Cost, Insurance &amp; Freight)</option>
                  <option value="DDP">DDP (Delivered Duty Paid)</option>
                  <option value="LDP">LDP (Landed Duty Paid)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Slab 1 Qty (Pcs)</label>
                  <input
                    type="number"
                    value={slab1Qty}
                    onChange={(e) => setSlab1Qty(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Slab 1 Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={slab1Price}
                    onChange={(e) => setSlab1Price(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Slab 2 Qty (Pcs)</label>
                  <input
                    type="number"
                    value={slab2Qty}
                    onChange={(e) => setSlab2Qty(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Slab 2 Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={slab2Price}
                    onChange={(e) => setSlab2Price(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuoteModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "createQuote"}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all"
                >
                  Create Quotation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* MODAL 4: CALCULATE STYLE BOM                           */}
      {/* ===================================================== */}
      {showBomModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Calculate Style BOM &amp; Fabric</h3>
              <button onClick={() => setShowBomModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBom} className="space-y-4 text-left">
              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Style Code *</label>
                <input
                  type="text"
                  required
                  value={bomStyleCode}
                  onChange={(e) => setBomStyleCode(e.target.value)}
                  placeholder="e.g. ST-TSHIRT-001"
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Style Name *</label>
                <input
                  type="text"
                  required
                  value={bomStyleName}
                  onChange={(e) => setBomStyleName(e.target.value)}
                  placeholder="e.g. Crew Neck Tee 180 GSM"
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Order Pcs</label>
                  <input
                    type="number"
                    value={bomPcs}
                    onChange={(e) => setBomPcs(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Cons/pc (kg)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={fabricConsumption}
                    onChange={(e) => setFabricConsumption(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Wastage %</label>
                  <input
                    type="number"
                    value={dyeingWastagePct}
                    onChange={(e) => setDyeingWastagePct(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBomModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "createBom"}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all"
                >
                  Calculate BOM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* MODAL 5: PACKING LIST MATRIX & CBM                     */}
      {/* ===================================================== */}
      {showPackingModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Create Packing List &amp; Calculate CBM</h3>
              <button onClick={() => setShowPackingModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePackingList} className="space-y-4 text-left">
              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Select Order *</label>
                <select
                  required
                  value={packingOrderId}
                  onChange={(e) => setPackingOrderId(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                >
                  <option value="">Select Order...</option>
                  {initialOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      PO #{o.poNumber || "N/A"} - {o.buyerName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Carton No. Start</label>
                  <input
                    type="number"
                    value={cartonStart}
                    onChange={(e) => setCartonStart(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Carton No. End</label>
                  <input
                    type="number"
                    value={cartonEnd}
                    onChange={(e) => setCartonEnd(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">L (cm)</label>
                  <input
                    type="number"
                    value={boxL}
                    onChange={(e) => setBoxL(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">W (cm)</label>
                  <input
                    type="number"
                    value={boxW}
                    onChange={(e) => setBoxW(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">H (cm)</label>
                  <input
                    type="number"
                    value={boxH}
                    onChange={(e) => setBoxH(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPackingModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "createPacking"}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-all"
                >
                  Create &amp; Calculate CBM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* MODAL 6: SAMPLE STATUS CHANGE CONFIRMATION POPUP     */}
      {/* ===================================================== */}
      {confirmSampleModal && confirmSampleModal.isOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-100 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-base">Confirm Sample Status Update</h3>
              </div>
              <button
                onClick={() => setConfirmSampleModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-left">
              <p className="text-xs text-slate-600">
                Are you sure you want to update status for style{" "}
                <strong className="text-slate-900 font-mono">{confirmSampleModal.sampleStyleCode}</strong>?
              </p>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Target Status</span>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                    confirmSampleModal.targetStatus === "APPROVED"
                      ? "bg-emerald-100 text-emerald-800"
                      : confirmSampleModal.targetStatus === "REJECTED_RESUBMIT"
                      ? "bg-red-100 text-red-800"
                      : "bg-blue-100 text-blue-800"
                  }`}
                >
                  {confirmSampleModal.targetStatus.replace(/_/g, " ")}
                </span>
              </div>

              {confirmSampleModal.targetStatus === "APPROVED" && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Automatic T&amp;A Milestone Completion</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 leading-relaxed">
                    Approving this sample will automatically mark the linked T&amp;A milestone (e.g. Fit Approval / PP Meeting) as Completed.
                  </p>
                </div>
              )}

              {confirmSampleModal.targetStatus === "DISPATCHED" && (
                <div className="space-y-2 pt-1">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">Courier AWB / Tracking #</label>
                    <input
                      type="text"
                      value={confirmSampleModal.courierAwb}
                      onChange={(e) => setConfirmSampleModal({ ...confirmSampleModal, courierAwb: e.target.value })}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                      placeholder="e.g. DHL-998823"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">Carrier Company</label>
                    <input
                      type="text"
                      value={confirmSampleModal.courierCarrier}
                      onChange={(e) => setConfirmSampleModal({ ...confirmSampleModal, courierCarrier: e.target.value })}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                      placeholder="e.g. DHL Express / FedEx"
                    />
                  </div>
                </div>
              )}

              {confirmSampleModal.targetStatus === "REJECTED_RESUBMIT" && (
                <div className="space-y-2 pt-1">
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-[11px] text-amber-800">
                    <strong>Note:</strong> Rejection will automatically increment revision count and spawn Revision N+1.
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">Rejection Reason &amp; Buyer Feedback</label>
                    <textarea
                      rows={2}
                      value={confirmSampleModal.feedbackComments}
                      onChange={(e) => setConfirmSampleModal({ ...confirmSampleModal, feedbackComments: e.target.value })}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                      placeholder="Describe fit / fabric / workmanship defects..."
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSampleModal(null)}
                disabled={loadingAction?.startsWith("sample-")}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeSampleStatusChange()}
                disabled={loadingAction?.startsWith("sample-")}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {loadingAction?.startsWith("sample-") ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Confirm Change</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
