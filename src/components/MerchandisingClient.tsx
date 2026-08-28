"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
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
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { generateOrderTaSchedule, updateMilestoneProgress } from "@/app/actions/ta";
import { initializeOrderTaSchedule, logMilestoneProgress, applyCascadeShift, updateMilestoneOffset } from "@/app/actions/t-and-a";
import { createSampleRequest, updateSampleStatus, linkSampleToOrder, dispatchSample, logBuyerReceipt, approveSample, rejectSample } from "@/app/actions/sample";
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
  initialCostingSheets?: any[];
  initialTaTemplates?: any[];
}

const DEFAULT_MILESTONES = [
  { name: "Proto Sample Approval", milestoneType: "PROTO_SAMPLE", daysOffset: -50, anchorReference: "EX_FACTORY" },
  { name: "Lab Dip Approval", milestoneType: "LAB_DIP_SUBMISSION", daysOffset: -40, anchorReference: "EX_FACTORY" },
  { name: "Yarn Booking / Indent", milestoneType: "YARN_BOOKING", daysOffset: -45, anchorReference: "EX_FACTORY" },
  { name: "Fabric Knitting / Weaving", milestoneType: "FABRIC_KNITTING_WEAVING", daysOffset: -35, anchorReference: "EX_FACTORY" },
  { name: "Trims & Accessories Sourcing", milestoneType: "TRIM_SOURCING", daysOffset: -30, anchorReference: "EX_FACTORY" },
  { name: "Fit Sample Approval", milestoneType: "FIT_SAMPLE", daysOffset: -25, anchorReference: "EX_FACTORY" },
  { name: "Size Set Approval", milestoneType: "SIZE_SET", daysOffset: -20, anchorReference: "EX_FACTORY" },
  { name: "Pre-Production (PP) Meeting", milestoneType: "PP_MEETING", daysOffset: -15, anchorReference: "EX_FACTORY" },
  { name: "Planned Cutting Date (PCD)", milestoneType: "PLANNED_CUTTING_DATE", daysOffset: -12, anchorReference: "EX_FACTORY" },
  { name: "Bulk Sewing Start", milestoneType: "BULK_SEWING", daysOffset: -10, anchorReference: "EX_FACTORY" },
  { name: "Top of Production (TOP) Sample", milestoneType: "TOP_SAMPLE", daysOffset: -7, anchorReference: "EX_FACTORY" },
  { name: "Final Quality Inspection", milestoneType: "FINAL_INSPECTION", daysOffset: -2, anchorReference: "EX_FACTORY" },
  { name: "Ex-Factory Handover", milestoneType: "EX_FACTORY_DATE", daysOffset: 0, anchorReference: "EX_FACTORY" },
];

function deserializeNotes(notesStr?: string | null) {
  try {
    if (notesStr && notesStr.startsWith("{")) {
      const parsed = JSON.parse(notesStr);
      return {
        anchor: (parsed.anchor || "EX_FACTORY") as "EX_FACTORY" | "PCD",
        text: (parsed.text || "") as string,
      };
    }
  } catch (e) {}
  return { anchor: "EX_FACTORY" as const, text: notesStr || "" };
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
  initialCostingSheets = [],
  initialTaTemplates = [],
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

  // Custom Sample action modals
  const [dispatchModalSample, setDispatchModalSample] = useState<any>(null);
  const [rejectModalSample, setRejectModalSample] = useState<any>(null);
  const [rejectionFiles, setRejectionFiles] = useState<File[]>([]);
  const [rejectionComments, setRejectionComments] = useState<string>("");
  const [rejectionTags, setRejectionTags] = useState<string[]>([]);
  const [approveModalSample, setApproveModalSample] = useState<any>(null);
  const [convertModalQuote, setConvertModalQuote] = useState<any>(null);

  // State for quote status filters
  const [quoteStatusFilter, setQuoteStatusFilter] = useState<string>("all");

  // 1. T&A Schedule Form
  const [taOrderId, setTaOrderId] = useState("");
  const [taExFactory, setTaExFactory] = useState("");
  const [taTemplateId, setTaTemplateId] = useState("");
  const [taTargetPcd, setTaTargetPcd] = useState("");
  const [taMilestones, setTaMilestones] = useState<any[]>([]);

  // T&A Delay & Cascade Modal States
  const [showDelayModal, setShowDelayModal] = useState(false);
  const [delayModalData, setDelayModalData] = useState<{
    milestoneId: string;
    scheduleId: string;
    name: string;
    plannedDate: string;
    varianceDays: number;
    downstreamMilestones: any[];
  } | null>(null);
  const [delayActualDate, setDelayActualDate] = useState("");
  const [delayManualDays, setDelayManualDays] = useState(0);
  const [delayCascadeScope, setDelayCascadeScope] = useState<"all" | "pcd" | "none">("all");
  const [delayReason, setDelayReason] = useState("Production delays / fabric issue");

  // 2. Sample Request Form
  const [sampleOrderId, setSampleOrderId] = useState("");
  const [sampleStyleCode, setSampleStyleCode] = useState("");
  const [sampleStyleName, setSampleStyleName] = useState("");
  const [sampleType, setSampleType] = useState<any>("PROTO");
  const [sampleBuyerName, setSampleBuyerName] = useState("");
  const [sampleBuyerEmail, setSampleBuyerEmail] = useState("");
  const [sampleTargetDate, setSampleTargetDate] = useState("");
  const [sampleNotes, setSampleNotes] = useState("");

  // 3. Inquiry & Quote Form
  const [inqBuyerName, setInqBuyerName] = useState("");
  const [inqBuyerEmail, setInqBuyerEmail] = useState("");
  const [inqStyleCode, setInqStyleCode] = useState("");
  const [inqStyleDesc, setInqStyleDesc] = useState("");

  // Quote Form fields
  const [quoteInquiryId, setQuoteInquiryId] = useState("");
  const [quoteBuyerName, setQuoteBuyerName] = useState("");
  const [quoteBuyerEmail, setQuoteBuyerEmail] = useState("");
  const [quoteSeason, setQuoteSeason] = useState("Fall 2026");
  const [quoteStyleCode, setQuoteStyleCode] = useState("");
  const [quoteStyleDesc, setQuoteStyleDesc] = useState("");
  const [quoteExFactory, setQuoteExFactory] = useState("");
  const [quoteCostingSheetId, setQuoteCostingSheetId] = useState("");
  const [quoteIncoterm, setQuoteIncoterm] = useState<any>("FOB");
  const [quoteCurrency, setQuoteCurrency] = useState("USD");
  const [quoteValidUntil, setQuoteValidUntil] = useState("");
  const [quoteSlabs, setQuoteSlabs] = useState<any[]>([
    { minQuantity: 500, maxQuantity: 999, unitPriceUSD: 12.50, marginPct: 0.12 },
  ]);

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
  const handleTemplateChange = (templateId: string) => {
    setTaTemplateId(templateId);
    if (!templateId) {
      setTaMilestones([]);
      return;
    }
    if (templateId === "custom") {
      setTaMilestones(DEFAULT_MILESTONES.map((m, idx) => ({ ...m, id: `m-${idx}` })));
      return;
    }
    const template = initialTaTemplates.find((t: any) => t.id === templateId);
    if (template) {
      setTaMilestones(
        template.milestones.map((m: any, idx: number) => ({
          id: `m-${idx}`,
          name: m.name,
          milestoneType: m.milestoneType,
          daysOffset: m.daysOffsetFromTarget,
          anchorReference: "EX_FACTORY",
        }))
      );
    }
  };

  // 1. Generate T&A Schedule
  const handleGenerateTa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taOrderId || !taExFactory) {
      toast.error("Please select an order and a target Ex-Factory date.");
      return;
    }
    if (taMilestones.length === 0) {
      toast.error("Please add at least one milestone step.");
      return;
    }
    const pcdReferenced = taMilestones.some((m) => m.anchorReference === "PCD");
    if (pcdReferenced && !taTargetPcd) {
      toast.error("Please select a Planned Cut Date (PCD) because some milestones reference it.");
      return;
    }

    setLoadingAction("generateTa");
    const res = await initializeOrderTaSchedule({
      orderId: taOrderId,
      templateId: taTemplateId === "custom" ? undefined : taTemplateId || undefined,
      targetExFactoryDate: new Date(taExFactory),
      targetPcd: taTargetPcd ? new Date(taTargetPcd) : undefined,
      customMilestones: taMilestones.map((m) => ({
        name: m.name,
        milestoneType: m.milestoneType,
        daysOffset: m.daysOffset,
        anchorReference: m.anchorReference,
      })),
    });
    setLoadingAction(null);

    if (res && "error" in res) toast.error(res.error);
    else {
      toast.success("Time & Action schedule initialized successfully!");
      setShowTaModal(false);
      setTaOrderId("");
      setTaExFactory("");
      setTaTargetPcd("");
      setTaTemplateId("");
      setTaMilestones([]);
      router.refresh();
    }
  };

  // 2. Update Milestone Progress (Trigger Cascading Delay)
  const handleMilestoneUpdate = async (executionId: string, status: any, actualDate?: string, notes?: string) => {
    setLoadingAction(`milestone-${executionId}`);
    const res = await logMilestoneProgress({
      milestoneId: executionId,
      actualDate: status === "COMPLETED" ? new Date(actualDate || new Date()) : undefined,
      manualDelayDays: status === "DELAYED" ? 5 : undefined,
      notes,
    });
    setLoadingAction(null);

    if (res && "error" in res) {
      toast.error(res.error);
      return;
    }

    if (res && "data" in res && res.data.requiresCascadePrompt) {
      setDelayModalData({
        milestoneId: executionId,
        scheduleId: res.data.milestone.scheduleId,
        name: res.data.milestone.name,
        plannedDate: new Date(res.data.milestone.plannedDate).toISOString(),
        varianceDays: res.data.milestone.varianceDays,
        downstreamMilestones: res.data.downstreamMilestones,
      });
      setDelayActualDate(actualDate || "");
      setDelayManualDays(res.data.milestone.varianceDays);
      setShowDelayModal(true);
    } else {
      toast.success(`Milestone progress saved!`);
      router.refresh();
    }
  };

  // Interactive Delay Confirmation
  const handleConfirmCascade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delayModalData) return;

    setLoadingAction("cascade-submit");

    let affectedIds: string[] = [];
    if (delayCascadeScope === "all") {
      affectedIds = delayModalData.downstreamMilestones.map((m) => m.id);
    } else if (delayCascadeScope === "pcd") {
      affectedIds = delayModalData.downstreamMilestones
        .filter((m) => {
          const nameLower = m.name.toLowerCase();
          const isPostPcd =
            nameLower.includes("sewing") ||
            nameLower.includes("top") ||
            nameLower.includes("inspection") ||
            nameLower.includes("ex-factory") ||
            nameLower.includes("factory");
          return !isPostPcd;
        })
        .map((m) => m.id);
    }

    const res = await applyCascadeShift({
      scheduleId: delayModalData.scheduleId,
      fromMilestoneId: delayModalData.milestoneId,
      shiftDays: delayModalData.varianceDays,
      affectedMilestoneIds: affectedIds,
      reason: delayReason,
    });

    setLoadingAction(null);
    if (res && "error" in res) {
      toast.error(res.error);
    } else if (res && "data" in res) {
      toast.success(
        `Cascade applied! Shifted ${res.data.updatedCount} downstream milestones.`
      );
      setShowDelayModal(false);
      setDelayModalData(null);
      router.refresh();
    }
  };

  // Inline Offset Days Update
  const handleOffsetUpdate = async (milestoneId: string, daysOffset: number) => {
    setLoadingAction(`offset-${milestoneId}`);
    const res = await updateMilestoneOffset({
      milestoneId,
      daysOffset,
    });
    setLoadingAction(null);
    if (res && "error" in res) {
      toast.error(res.error);
    } else {
      toast.success("Milestone lead time offset updated!");
      router.refresh();
    }
  };

  // 3. Create Sample Request
  const handleCreateSample = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction("createSample");
    const res = await createSampleRequest({
      orderId: sampleOrderId || null,
      inquiryId: quoteInquiryId || null,
      styleCode: sampleStyleCode,
      styleName: sampleStyleName,
      sampleType,
      buyerName: sampleBuyerName || null,
      buyerEmail: sampleBuyerEmail || null,
      targetDate: sampleTargetDate || null,
      notes: sampleNotes || null,
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Sample Request created!");
      setShowSampleModal(false);
      // Reset form states
      setSampleOrderId("");
      setSampleStyleCode("");
      setSampleStyleName("");
      setSampleBuyerName("");
      setSampleBuyerEmail("");
      setSampleTargetDate("");
      setSampleNotes("");
      router.refresh();
    }
  };

  // Custom Sample Operations
  const handleDispatchSampleSubmit = async (sampleId: string, carrier: string, awb: string) => {
    setLoadingAction(`dispatch-${sampleId}`);
    const res = await dispatchSample(sampleId, { courierCarrier: carrier, courierAwb: awb });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Sample Dispatched!");
      setDispatchModalSample(null);
      router.refresh();
    }
  };

  const handleLogReceiptSubmit = async (sampleId: string) => {
    setLoadingAction(`receipt-${sampleId}`);
    const res = await logBuyerReceipt(sampleId, new Date());
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Receipt Logged!");
      router.refresh();
    }
  };

  const handleApproveSampleSubmit = async (sampleId: string) => {
    setLoadingAction(`approve-${sampleId}`);
    const res = await approveSample(sampleId);
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Sample Approved & T&A Milestone completed!");
      setApproveModalSample(null);
      router.refresh();
    }
  };

  const handleRejectSampleSubmit = async (sampleId: string, tags: string[], comments: string, attachmentsUrl: string) => {
    setLoadingAction(`reject-${sampleId}`);
    const rejectionAttachments = attachmentsUrl.split(",").map(url => url.trim()).filter(url => url.length > 0);
    const res = await rejectSample(sampleId, { rejectionTags: tags, feedbackComments: comments, rejectionAttachments });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Sample Rejected & new revision created!");
      setRejectModalSample(null);
      setRejectionFiles([]); // Clear selected files
      setRejectionComments("");
      setRejectionTags([]);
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

    const parsedSlabs = quoteSlabs.map((s) => ({
      minQuantity: parseInt(s.minQuantity) || 0,
      maxQuantity: s.maxQuantity ? parseInt(s.maxQuantity) : null,
      unitPriceUSD: parseFloat(s.unitPriceUSD) || 0.0,
      marginPct: parseFloat(s.marginPct) || 0.12,
    }));

    if (parsedSlabs.length === 0) {
      toast.error("At least one quantity pricing slab is required");
      setLoadingAction(null);
      return;
    }

    const res = await createQuotation({
      inquiryId: quoteInquiryId || null,
      costingSheetId: quoteCostingSheetId || null,
      validUntil: quoteValidUntil || new Date(Date.now() + 30 * 86400000).toISOString(),
      incoterm: quoteIncoterm,
      currency: quoteCurrency,
      buyerName: quoteBuyerName || null,
      buyerEmail: quoteBuyerEmail || null,
      season: quoteSeason || null,
      styleCode: quoteStyleCode || null,
      styleDescription: quoteStyleDesc || null,
      targetExFactoryDate: quoteExFactory || null,
      slabs: parsedSlabs,
    });

    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Multi-slab Quotation created!");
      setShowQuoteModal(false);
      // Reset quote form
      setQuoteInquiryId("");
      setQuoteBuyerName("");
      setQuoteBuyerEmail("");
      setQuoteSeason("Fall 2026");
      setQuoteStyleCode("");
      setQuoteStyleDesc("");
      setQuoteExFactory("");
      setQuoteCostingSheetId("");
      setQuoteSlabs([{ minQuantity: 500, maxQuantity: 999, unitPriceUSD: 12.5, marginPct: 0.12 }]);
      router.refresh();
    }
  };

  // 6. Convert Quotation to Production Order
  const handleConvertQuoteToOrder = async (quotationId: string, slabId: string, poNo: string, deadline: string, sizes: any) => {
    setLoadingAction(`convertQuote-${quotationId}`);
    const res = await acceptQuotationAndConvertToOrder({
      quotationId,
      selectedSlabId: slabId,
      targetExFactoryDate: new Date(deadline).toISOString(),
      buyerPoNumber: poNo,
      sizeBreakdown: sizes,
    });
    setLoadingAction(null);
    if (res?.error) toast.error(res.error);
    else {
      toast.success("Quotation accepted & production Order created!");
      setConvertModalQuote(null);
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
            <Sparkles className="h-5 w-5 text-[#8BC53D]" />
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
              className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-[#547F24] active:scale-95 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Generate T&A Schedule</span>
            </button>
          )}
          {activeTab === "sample" && (
            <button
              onClick={() => setShowSampleModal(true)}
              className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-[#547F24] active:scale-95 transition-all shadow-sm cursor-pointer"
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
                className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-[#547F24] active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create Quotation</span>
              </button>
            </div>
          )}
          {activeTab === "bom" && (
            <button
              onClick={() => setShowBomModal(true)}
              className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-[#547F24] active:scale-95 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Calculate Style BOM</span>
            </button>
          )}
          {activeTab === "packing" && (
            <button
              onClick={() => setShowPackingModal(true)}
              className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-[#547F24] active:scale-95 transition-all shadow-sm cursor-pointer"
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
          <CalendarCheck className="h-4 w-4 text-[#8BC53D]" />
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
          <Layers className="h-4 w-4 text-[#8BC53D]" />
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
          <FileText className="h-4 w-4 text-[#8BC53D]" />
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
          <Boxes className="h-4 w-4 text-[#8BC53D]" />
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
          <Package className="h-4 w-4 text-[#8BC53D]" />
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
          <History className="h-4 w-4 text-[#8BC53D]" />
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
                className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-[#547F24] transition-all"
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
                      <div className={`p-2 rounded-xl border transition-all ${isExpanded ? "bg-[#8BC53D] text-white border-[#8BC53D]" : "bg-white text-slate-500 border-slate-200"}`}>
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
                                ? "bg-[#E2F0CC] text-[#547F24] border-[#D4E4C1]"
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
                            <strong className="text-slate-700 font-mono">
                              {new Date(schedule.targetExFactoryDate).toLocaleDateString()}
                            </strong>
                          </span>
                          {schedule.targetPcd && (
                            <>
                              <span>•</span>
                              <span>
                                PCD:{" "}
                                <strong className="text-slate-700 font-mono">
                                  {new Date(schedule.targetPcd).toLocaleDateString()}
                                </strong>
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span className="font-semibold text-[#547F24] bg-[#E2F0CC] px-2 py-0.5 rounded border border-emerald-100">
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
                      <span className="text-xs font-bold text-[#8BC53D] hover:text-[#547F24] underline">
                        {isExpanded ? "Hide T&A Schedule ▲" : "Open T&A Schedule ▼"}
                      </span>
                    </div>
                  </div>

                  {/* Milestone Executions Table & Summary (Only rendered when expanded) */}
                  {isExpanded && (
                    <div className="p-5 space-y-6">
                      {/* Summary Bar */}
                      {(() => {
                        const elapsed = Math.max(0, Math.round((Date.now() - new Date(schedule.createdAt).getTime()) / (1000 * 3600 * 24)));
                        const remaining = Math.round((new Date(schedule.targetExFactoryDate).getTime() - Date.now()) / (1000 * 3600 * 24));
                        const health = schedule.overallStatus;
                        
                        return (
                          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 shadow-sm">
                            <div className="space-y-0.5">
                              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Target Ex-Factory</span>
                              <p className="text-xs font-mono font-extrabold text-slate-800">{new Date(schedule.targetExFactoryDate).toLocaleDateString()}</p>
                            </div>
                            <div className="space-y-0.5">
                              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Planned Cut Date (PCD)</span>
                              <p className="text-xs font-mono font-extrabold text-slate-800">{schedule.targetPcd ? new Date(schedule.targetPcd).toLocaleDateString() : "Not Specified"}</p>
                            </div>
                            <div className="space-y-0.5">
                              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Elapsed Time</span>
                              <p className="text-xs font-extrabold text-slate-800">{elapsed} Days Since Init</p>
                            </div>
                            <div className="space-y-0.5">
                              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Remaining Time</span>
                              <p className={`text-xs font-extrabold ${remaining < 0 ? "text-red-600" : remaining <= 7 ? "text-amber-600" : "text-emerald-600"}`}>
                                {remaining < 0 ? `${Math.abs(remaining)} Days Overdue` : `${remaining} Days Left`}
                              </p>
                            </div>
                            <div className="space-y-0.5 col-span-2 md:col-span-1">
                              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">T&A Status Health</span>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className={`h-2.5 w-2.5 rounded-full ${
                                  health === "COMPLETED" ? "bg-emerald-500" : health === "DELAYED" ? "bg-red-500" : health === "AT_RISK" ? "bg-amber-500" : "bg-blue-500"
                                }`} />
                                <span className="text-xs font-extrabold text-slate-800">{health.replace("_", " ")}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Execution Table */}
                      <div className="overflow-x-auto border border-slate-100 rounded-xl">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100/60 border-b border-slate-200 font-semibold text-slate-500 uppercase tracking-wider">
                              <th className="px-5 py-3">Milestone Name</th>
                              <th className="px-5 py-3">Anchor Reference</th>
                              <th className="px-5 py-3">Offset (Days)</th>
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
                              
                              // Deserialize anchor reference
                              const deserialized = deserializeNotes(m.notes);

                              return (
                                <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="px-5 py-3.5 font-bold text-slate-900">{m.name}</td>
                                  <td className="px-5 py-3.5 font-semibold text-slate-600">
                                    <span className="px-2 py-0.5 rounded-sm bg-slate-100 border border-slate-200 text-[10px]">
                                      {deserialized.anchor === "PCD" ? "PCD" : "Ex-Factory"}
                                    </span>
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <input
                                      type="number"
                                      defaultValue={m.daysOffset}
                                      disabled={loadingAction === `offset-${m.id}`}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          const val = parseInt((e.target as HTMLInputElement).value);
                                          if (!isNaN(val)) {
                                            handleOffsetUpdate(m.id, val);
                                          }
                                        }
                                      }}
                                      onBlur={(e) => {
                                        const val = parseInt(e.target.value);
                                        if (!isNaN(val) && val !== m.daysOffset) {
                                          handleOffsetUpdate(m.id, val);
                                        }
                                      }}
                                      className="w-16 px-2 py-1 bg-white border border-slate-300 rounded text-center text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                      title="Press Enter to update offset"
                                    />
                                  </td>
                                  <td className="px-5 py-3.5 font-mono text-slate-700">
                                    {new Date(m.plannedDate).toLocaleDateString()}
                                  </td>
                                  <td className="px-5 py-3.5 font-mono">
                                    {m.actualDate ? (
                                      <span className="text-[#8BC53D] font-bold">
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
                                    ) : m.varianceDays < 0 ? (
                                      <span className="text-emerald-600">{m.varianceDays}d early</span>
                                    ) : (
                                      <span className="text-slate-400">0d</span>
                                    )}
                                  </td>
                                  <td className="px-5 py-3.5">
                                    {/* Status criteria badges */}
                                    {isCompleted ? (
                                      m.varianceDays > 0 && m.varianceDays <= 3 ? (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                          Late +{m.varianceDays} days
                                        </span>
                                      ) : m.varianceDays >= 4 ? (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
                                          Late +{m.varianceDays} days
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#E2F0CC] text-emerald-800 border border-emerald-200">
                                          Completed
                                        </span>
                                      )
                                    ) : isDelayed || (new Date(m.plannedDate).getTime() < Date.now() && !m.actualDate) ? (
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
                                        Delayed
                                      </span>
                                    ) : isRisk ? (
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                        At Risk
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                        On Track
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-5 py-3.5 text-right">
                                    {!isCompleted && (
                                      <div className="flex justify-end items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                        <input
                                          type="date"
                                          defaultValue={new Date().toISOString().substring(0, 10)}
                                          id={`log-date-${m.id}`}
                                          className="px-2 py-1 border border-slate-300 rounded text-xs font-mono w-28 bg-white"
                                        />
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const el = document.getElementById(`log-date-${m.id}`) as HTMLInputElement;
                                            handleMilestoneUpdate(m.id, "COMPLETED", el?.value);
                                          }}
                                          disabled={loadingAction?.startsWith("milestone-")}
                                          className="px-2.5 py-1 bg-[#E2F0CC] hover:bg-[#cbe39d] text-[#547F24] border border-[#D4E4C1] rounded-lg font-bold text-[11px] transition-colors cursor-pointer"
                                        >
                                          Log Date
                                        </button>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleMilestoneUpdate(m.id, "DELAYED");
                                          }}
                                          disabled={loadingAction?.startsWith("milestone-")}
                                          className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-bold text-[11px] transition-colors cursor-pointer"
                                        >
                                          Flag Delay
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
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
          {/* Stale dispatched samples alert banner */}
          {(() => {
            const nowTime = Date.now();
            const staleSamples = initialSamples.filter((s) => {
              if (s.status !== "DISPATCHED") return false;
              const latestRev = s.revisions[0];
              if (!latestRev || !latestRev.dispatchedAt) return false;
              const dispatchTime = new Date(latestRev.dispatchedAt).getTime();
              return nowTime - dispatchTime > 7 * 86400000;
            });

            if (staleSamples.length > 0) {
              return (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-center gap-3 text-xs">
                  <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
                  <div>
                    <span className="font-extrabold block">Attention Required</span>
                    <span>There are {staleSamples.length} sample requests in DISPATCHED status for over 7 days with no buyer feedback.</span>
                  </div>
                </div>
              );
            }
            return null;
          })()}

          {initialSamples.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4 shadow-sm">
              <Layers className="h-12 w-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900">No Sample Requests Tracked</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto">
                Track PROTO, FIT, SIZE SET, and PP samples across revisions with AWB courier logs and automatic T&amp;A milestone completion.
              </p>
              <button
                onClick={() => setShowSampleModal(true)}
                className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-[#547F24] transition-all cursor-pointer"
              >
                Request Sample
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Group samples by Style Code */}
              {(() => {
                const samplesByStyle: Record<string, any[]> = {};
                initialSamples.forEach((sample) => {
                  const key = sample.styleCode || "Unknown Style";
                  if (!samplesByStyle[key]) samplesByStyle[key] = [];
                  samplesByStyle[key].push(sample);
                });

                return Object.entries(samplesByStyle).map(([styleCode, samples]) => {
                  const styleName = samples[0]?.styleName || "Custom Garment";
                  return (
                    <div key={styleCode} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                      <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between">
                        <div>
                          <span className="font-extrabold text-slate-900 text-sm">{styleCode}</span>
                          <span className="text-xs text-slate-500 ml-2">&bull; {styleName}</span>
                        </div>
                        <span className="text-[10px] bg-slate-200/60 text-slate-700 px-2 py-0.5 rounded-md font-mono">
                          {samples.length} Requests
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {samples.map((sample) => {
                          const getSampleTypeColor = (type: string) => {
                            switch (type) {
                              case "PROTO":
                                return "bg-[#FEF9C3] text-[#A16207] border-[#FEF08A]";
                              case "FIT":
                                return "bg-[#F1F6EC] text-[#547F24] border-[#E2F0CC]";
                              case "SIZE_SET":
                                return "bg-[#E2F0CC] text-[#547F24] border-[#8BC53D]/30";
                              case "PP_SAMPLE":
                                return "bg-orange-50 text-orange-800 border-orange-200";
                              case "TOP":
                                return "bg-emerald-50 text-emerald-800 border-emerald-200";
                              case "SHIPPING_SAMPLE":
                                return "bg-teal-50 text-teal-800 border-teal-200";
                              default:
                                return "bg-slate-100 text-slate-800 border-slate-200";
                            }
                          };

                          const latestRev = sample.revisions[0];
                          const hasStaleDispatched =
                            sample.status === "DISPATCHED" &&
                            latestRev?.dispatchedAt &&
                            Date.now() - new Date(latestRev.dispatchedAt).getTime() > 7 * 86400000;

                          return (
                            <div key={sample.id} className="p-5 space-y-4">
                              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                                <div className="flex items-center gap-2">
                                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getSampleTypeColor(sample.sampleType)}`}>
                                    {sample.sampleType}
                                  </span>
                                  <span className="text-xs text-slate-500 font-mono">Revision {sample.currentRevision}</span>
                                  {hasStaleDispatched && (
                                    <span className="text-[10px] font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded border border-red-200 animate-pulse">
                                      Stale (No Feedback)
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                    sample.status === "APPROVED" || sample.status === "APPROVED_WITH_COMMENTS"
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : sample.status === "REJECTED_RESUBMIT"
                                      ? "bg-red-50 text-red-700 border-red-200"
                                      : sample.status === "DISPATCHED"
                                      ? "bg-blue-50 text-blue-700 border-blue-200"
                                      : "bg-amber-50 text-amber-700 border-amber-200"
                                  }`}>
                                    {sample.status.replace(/_/g, " ")}
                                  </span>
                                </div>
                              </div>

                              {/* Revision Timeline Collapse */}
                              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
                                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                  <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Revision History Logs</span>
                                  <span className="text-[10px] text-slate-400 font-mono">Latest Rev #{sample.currentRevision}</span>
                                </div>

                                <div className="relative border-l border-slate-200 pl-4 ml-1.5 space-y-4">
                                  {sample.revisions.map((rev: any) => (
                                    <div key={rev.id} className="text-xs relative">
                                      <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-slate-300" />
                                      <div className="flex justify-between font-bold text-slate-800">
                                        <span>Revision {rev.revisionNumber} ({rev.status.replace(/_/g, " ")})</span>
                                        {rev.courierAwb ? (
                                          <span className="font-mono text-blue-600 underline">
                                            {rev.courierCarrier}: {rev.courierAwb}
                                          </span>
                                        ) : (
                                          <span className="text-slate-400 font-mono">Not Dispatched</span>
                                        )}
                                      </div>
                                      
                                      {rev.dispatchedAt && (
                                        <p className="text-slate-400 text-[10px] font-mono mt-0.5">
                                          Dispatched: {new Date(rev.dispatchedAt).toLocaleDateString()}
                                          {rev.deliveredAt && ` &bull; Delivered: ${new Date(rev.deliveredAt).toLocaleDateString()}`}
                                        </p>
                                      )}

                                      {rev.feedbackComments && (
                                        <p className="text-slate-600 italic mt-1 font-sans bg-white p-2 rounded border border-slate-100">
                                          &ldquo;{rev.feedbackComments}&rdquo;
                                        </p>
                                      )}

                                      {rev.rejectionTags && rev.rejectionTags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-1">
                                          {rev.rejectionTags.map((tag: string) => (
                                            <span key={tag} className="bg-red-50 text-red-700 text-[9px] px-1.5 py-0.5 rounded border border-red-100 font-bold">
                                              {tag}
                                            </span>
                                          ))}
                                        </div>
                                      )}

                                      {rev.rejectionAttachments && rev.rejectionAttachments.length > 0 && (
                                        <div className="flex flex-wrap gap-2 mt-2">
                                          {rev.rejectionAttachments.map((url: string, idx: number) => (
                                            <a key={idx} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[10px] text-slate-700 hover:text-blue-700 hover:bg-blue-50 bg-white px-2 py-1 rounded border border-slate-200 transition-colors font-medium">
                                              <FileText className="h-3 w-3 text-slate-400" />
                                              Attachment {idx + 1}
                                            </a>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Workflows control buttons depending on current status */}
                              <div className="flex flex-wrap gap-2 pt-2">
                                {["REQUESTED", "IN_DEVELOPMENT"].includes(sample.status) && (
                                  <button
                                    onClick={() => setDispatchModalSample(sample)}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Truck className="h-3.5 w-3.5" />
                                    <span>Dispatch Sample</span>
                                  </button>
                                )}

                                {sample.status === "DISPATCHED" && (
                                  <button
                                    onClick={() => handleLogReceiptSubmit(sample.id)}
                                    disabled={loadingAction === `receipt-${sample.id}`}
                                    className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                  >
                                    {loadingAction === `receipt-${sample.id}` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                                    ) : (
                                      <Clock className="h-3.5 w-3.5" />
                                    )}
                                    <span>Log Buyer Receipt</span>
                                  </button>
                                )}

                                {sample.status === "UNDER_BUYER_REVIEW" && (
                                  <>
                                    <button
                                      onClick={() => setApproveModalSample(sample)}
                                      className="px-4 py-2 bg-[#8BC53D] hover:bg-[#547F24] text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Approve Sample</span>
                                    </button>
                                    <button
                                      onClick={() => setRejectModalSample(sample)}
                                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      <span>Reject &amp; Resubmit</span>
                                    </button>
                                  </>
                                )}

                                {sample.status === "APPROVED" && (
                                  <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-bold bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Sample Approved</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </div>
      )}

      {/* ===================================================== */}
      {/* TAB 3: QUOTATION & SLABS                             */}
      {/* ===================================================== */}
      {activeTab === "quote" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Status Filter Bar */}
          <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 max-w-fit overflow-x-auto">
            {["all", "DRAFT", "SENT_TO_BUYER", "NEGOTIATING", "ACCEPTED", "REJECTED", "CONVERTED_TO_ORDER"].map((f) => (
              <button
                key={f}
                onClick={() => setQuoteStatusFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  quoteStatusFilter === f
                    ? "bg-white text-slate-900 shadow-xs border border-slate-200"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {f === "all" ? "All Quotations" : f.replace(/_/g, " ")}
              </button>
            ))}
          </div>

          {initialQuotations.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4 shadow-sm">
              <FileText className="h-12 w-12 text-slate-300 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900">No Quotations Issued</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto">
                Create tiered quantity pricing slabs (500 pcs @ $12.50, 1000 pcs @ $11.20) with 1-click conversion to production Order.
              </p>
              <button
                onClick={() => setShowQuoteModal(true)}
                className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-[#547F24] transition-all cursor-pointer"
              >
                Create Quotation
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase font-mono">
                      <th className="px-5 py-3">QT#</th>
                      <th className="px-5 py-3">Buyer Name</th>
                      <th className="px-5 py-3">Style &amp; Season</th>
                      <th className="px-5 py-3 text-center">Incoterm</th>
                      <th className="px-5 py-3 text-center">Slabs</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Created</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      const filtered = initialQuotations.filter((q) => {
                        if (quoteStatusFilter === "all") return true;
                        return q.status === quoteStatusFilter;
                      });

                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                              No quotations found matching filter.
                            </td>
                          </tr>
                        );
                      }

                      return filtered.map((quote) => {
                        const latestRev = quote.revisions[0];
                        const getStatusBadge = (status: string) => {
                          switch (status) {
                            case "DRAFT":
                              return "bg-slate-100 text-slate-700 border-slate-200";
                            case "SENT_TO_BUYER":
                              return "bg-blue-50 text-blue-700 border-blue-200";
                            case "NEGOTIATING":
                              return "bg-amber-50 text-amber-700 border-amber-200";
                            case "ACCEPTED":
                              return "bg-emerald-50 text-emerald-700 border-emerald-200";
                            case "REJECTED":
                              return "bg-red-50 text-red-700 border-red-200";
                            case "CONVERTED_TO_ORDER":
                              return "bg-purple-50 text-purple-700 border-purple-200";
                            default:
                              return "bg-slate-100 text-slate-700 border-slate-200";
                          }
                        };

                        return (
                          <tr key={quote.id} className="hover:bg-slate-50/50">
                            <td className="px-5 py-4 font-bold font-mono text-slate-900">{quote.quotationNumber}</td>
                            <td className="px-5 py-4 text-slate-700 font-bold">
                              {quote.buyerName || quote.inquiry?.buyerName || "—"}
                            </td>
                            <td className="px-5 py-4">
                              <span className="text-slate-800 font-bold block">{quote.styleCode || quote.inquiry?.styleCode || "—"}</span>
                              <span className="text-slate-500 text-[10px]">{quote.season || "—"}</span>
                            </td>
                            <td className="px-5 py-4 text-center font-mono font-bold text-slate-600">{quote.incoterm}</td>
                            <td className="px-5 py-4 text-center font-mono font-bold text-slate-800">{latestRev?.slabs?.length || 0} Slabs</td>
                            <td className="px-5 py-4">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(quote.status)}`}>
                                {quote.status.replace(/_/g, " ")}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-slate-500 font-mono">{new Date(quote.createdAt).toLocaleDateString()}</td>
                            <td className="px-5 py-4 text-right">
                              <div className="flex justify-end gap-1.5">
                                <Link
                                  href={`/dashboard/merchandising/quotations/${quote.id}`}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] rounded border border-slate-200 transition-colors"
                                >
                                  View Details &rarr;
                                </Link>

                                {quote.status === "ACCEPTED" && (
                                  <button
                                    onClick={() => setConvertModalQuote(quote)}
                                    className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] rounded transition-colors cursor-pointer"
                                  >
                                    Convert
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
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
                className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-[#547F24] transition-all"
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
                      <strong className="text-[#547F24] font-mono">{bom.totalCalculatedFabricKg} kg</strong>
                    </p>
                  </div>

                  <button
                    onClick={() => handleGenerateIndents(bom.id)}
                    disabled={loadingAction === `indent-${bom.id}`}
                    className="bg-[#8BC53D] text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-[#547F24] transition-all flex items-center gap-1.5 cursor-pointer"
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
                          <td className="px-4 py-2.5 font-mono font-bold text-[#547F24]">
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
                className="bg-[#8BC53D] text-white px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-[#547F24] transition-all"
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
                          pkl.isValidated ? "bg-[#E2F0CC] text-[#547F24] border-[#D4E4C1]" : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {pkl.isValidated ? "STRICTLY VALIDATED" : "PENDING VALIDATION"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Container #: <strong className="text-slate-800">{pkl.containerNumber || "N/A"}</strong> | Total Cartons:{" "}
                      <strong className="text-slate-800">{pkl.totalCartons}</strong> | Packed Units:{" "}
                      <strong className="text-slate-800">{pkl.totalPcsPacked.toLocaleString()} pcs</strong> | Volume:{" "}
                      <strong className="text-[#547F24] font-mono">{pkl.totalCbm} m³ (CBM)</strong>
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {!pkl.isValidated ? (
                      <button
                        onClick={() => handleValidatePacking(pkl.id)}
                        disabled={loadingAction === `valPacking-${pkl.id}`}
                        className="bg-[#8BC53D] text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-[#547F24] transition-all flex items-center gap-1.5 cursor-pointer"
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
            <History className="h-5 w-5 text-[#8BC53D]" />
            <h3 className="text-base font-extrabold text-slate-900">Append-Only Audit Log Event Stream</h3>
          </div>

          <div className="space-y-3">
            {initialAuditLogs.map((log) => (
              <div key={log.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#547F24] uppercase">{log.module}</span>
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Generate Configurable T&amp;A Critical Path</h3>
              <button onClick={() => setShowTaModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateTa} className="space-y-4 text-left">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Select Order *</label>
                  <select
                    required
                    value={taOrderId}
                    onChange={(e) => setTaOrderId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800"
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
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-800"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Planned Cut Date (PCD)</label>
                  <input
                    type="date"
                    value={taTargetPcd}
                    onChange={(e) => setTaTargetPcd(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-800"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">T&amp;A Milestone Template</label>
                  <select
                    value={taTemplateId}
                    onChange={(e) => handleTemplateChange(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800"
                  >
                    <option value="">Select Template Type...</option>
                    <option value="custom">Custom Build / Ad-hoc</option>
                    {initialTaTemplates.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.productCategory})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Milestones lead time config table */}
              {taMilestones.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex justify-between items-center">
                    <span className="text-xs uppercase font-extrabold text-slate-700 tracking-wider">Configure Milestone Step Offsets &amp; Lead Times</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newId = `m-custom-${Date.now()}`;
                        setTaMilestones([
                          ...taMilestones,
                          {
                            id: newId,
                            name: "New Custom Step",
                            milestoneType: "CUSTOM",
                            daysOffset: 0,
                            anchorReference: "EX_FACTORY",
                          },
                        ]);
                      }}
                      className="text-[#8BC53D] hover:text-[#547F24] text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Milestone Step</span>
                    </button>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto shadow-inner">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wide">
                          <th className="px-4 py-2 w-1/3">Step Name</th>
                          <th className="px-4 py-2">Type</th>
                          <th className="px-4 py-2 text-center w-20">Offset (Days)</th>
                          <th className="px-4 py-2">Anchor</th>
                          <th className="px-4 py-2 font-mono">Date Preview</th>
                          <th className="px-4 py-2 text-center w-24">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {taMilestones.map((m, idx) => {
                          // Date preview calculation helper
                          let computedPreview = "—";
                          if (taExFactory) {
                            const baseDate = m.anchorReference === "PCD" && taTargetPcd ? new Date(taTargetPcd) : new Date(taExFactory);
                            if (!isNaN(baseDate.getTime())) {
                              const planned = new Date(baseDate.getTime() + m.daysOffset * 24 * 60 * 60 * 1000);
                              computedPreview = planned.toLocaleDateString();
                            }
                          }

                          return (
                            <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-4 py-1.5">
                                <input
                                  type="text"
                                  required
                                  value={m.name}
                                  onChange={(e) => {
                                    const updated = [...taMilestones];
                                    updated[idx].name = e.target.value;
                                    setTaMilestones(updated);
                                  }}
                                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-xs"
                                />
                              </td>
                              <td className="px-4 py-1.5">
                                <select
                                  value={m.milestoneType}
                                  onChange={(e) => {
                                    const updated = [...taMilestones];
                                    updated[idx].milestoneType = e.target.value;
                                    setTaMilestones(updated);
                                  }}
                                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
                                >
                                  <option value="PROTO_SAMPLE">Proto Sample</option>
                                  <option value="LAB_DIP_SUBMISSION">Lab Dip</option>
                                  <option value="YARN_BOOKING">Yarn Booking</option>
                                  <option value="FABRIC_KNITTING_WEAVING">Fabric Knitting</option>
                                  <option value="TRIM_SOURCING">Trim Sourcing</option>
                                  <option value="FIT_SAMPLE">Fit Sample</option>
                                  <option value="SIZE_SET">Size Set</option>
                                  <option value="PP_MEETING">PP Meeting</option>
                                  <option value="PLANNED_CUTTING_DATE">PCD Milestone</option>
                                  <option value="BULK_SEWING">Bulk Sewing</option>
                                  <option value="TOP_SAMPLE">TOP Sample</option>
                                  <option value="FINAL_INSPECTION">Final Inspection</option>
                                  <option value="EX_FACTORY_DATE">Ex-Factory</option>
                                  <option value="CUSTOM">Custom Type</option>
                                </select>
                              </td>
                              <td className="px-4 py-1.5 text-center">
                                <input
                                  type="number"
                                  value={m.daysOffset}
                                  onChange={(e) => {
                                    const updated = [...taMilestones];
                                    updated[idx].daysOffset = parseInt(e.target.value) || 0;
                                    setTaMilestones(updated);
                                  }}
                                  className="w-16 px-1.5 py-1 bg-white border border-slate-200 rounded text-center text-xs font-mono font-bold"
                                />
                              </td>
                              <td className="px-4 py-1.5">
                                <select
                                  value={m.anchorReference}
                                  onChange={(e) => {
                                    const updated = [...taMilestones];
                                    updated[idx].anchorReference = e.target.value as any;
                                    setTaMilestones(updated);
                                  }}
                                  className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
                                >
                                  <option value="EX_FACTORY">Ex-Factory</option>
                                  <option value="PCD">PCD Anchor</option>
                                </select>
                              </td>
                              <td className="px-4 py-1.5 font-mono text-slate-500">{computedPreview}</td>
                              <td className="px-4 py-1.5 text-center flex justify-center gap-1.5 items-center">
                                {/* Reorder UP */}
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => {
                                    const updated = [...taMilestones];
                                    const temp = updated[idx];
                                    updated[idx] = updated[idx - 1];
                                    updated[idx - 1] = temp;
                                    setTaMilestones(updated);
                                  }}
                                  className="p-1 hover:bg-slate-100 rounded text-slate-500 disabled:opacity-40"
                                  title="Move Up"
                                >
                                  ▲
                                </button>
                                {/* Reorder DOWN */}
                                <button
                                  type="button"
                                  disabled={idx === taMilestones.length - 1}
                                  onClick={() => {
                                    const updated = [...taMilestones];
                                    const temp = updated[idx];
                                    updated[idx] = updated[idx + 1];
                                    updated[idx + 1] = temp;
                                    setTaMilestones(updated);
                                  }}
                                  className="p-1 hover:bg-slate-100 rounded text-slate-500 disabled:opacity-40"
                                  title="Move Down"
                                >
                                  ▼
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTaMilestones(taMilestones.filter((row) => row.id !== m.id));
                                  }}
                                  className="p-1 hover:bg-slate-100 text-red-500 rounded"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowTaModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "generateTa" || taMilestones.length === 0}
                  className="px-5 py-2 rounded-xl bg-[#8BC53D] text-white text-xs font-bold hover:bg-[#547F24] transition-all disabled:opacity-50"
                >
                  Initialize T&amp;A Schedule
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Request Sample Development</h3>
              <button onClick={() => setShowSampleModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSample} className="space-y-4 text-left">
              <div className="grid grid-cols-2 gap-3">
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
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                    <option value="SHIPPING_SAMPLE">Shipping Sample</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Target Date</label>
                  <input
                    type="date"
                    value={sampleTargetDate}
                    onChange={(e) => setSampleTargetDate(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Buyer Name</label>
                  <input
                    type="text"
                    value={sampleBuyerName}
                    onChange={(e) => setSampleBuyerName(e.target.value)}
                    placeholder="Buyer Name"
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Buyer Email</label>
                  <input
                    type="email"
                    value={sampleBuyerEmail}
                    onChange={(e) => setSampleBuyerEmail(e.target.value)}
                    placeholder="buyer@example.com"
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Link to Inquiry (Pre-PO)</label>
                  <select
                    value={quoteInquiryId}
                    onChange={(e) => setQuoteInquiryId(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="">None</option>
                    {initialInquiries.map((inq) => (
                      <option key={inq.id} value={inq.id}>
                        {inq.inquiryNumber} &bull; {inq.styleCode}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Link to Order (Post-PO)</label>
                  <select
                    value={sampleOrderId}
                    onChange={(e) => setSampleOrderId(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="">None</option>
                    {initialOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        PO #{o.poNumber || "N/A"} - {o.buyerName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Assigned Notes / Specs</label>
                <textarea
                  value={sampleNotes}
                  onChange={(e) => setSampleNotes(e.target.value)}
                  placeholder="Fabric specs, GSM, tolerance guidelines..."
                  rows={2}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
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
                  className="px-5 py-2 rounded-xl bg-[#8BC53D] text-white text-xs font-bold hover:bg-[#547F24] transition-all cursor-pointer"
                >
                  Create Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* T&A ENGINE: DELAY RESOLUTION MODAL                    */}
      {/* ===================================================== */}
      {showDelayModal && delayModalData && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-950 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                <span>Delay Resolution &amp; Cascade Manager</span>
              </h3>
              <button
                onClick={() => {
                  setShowDelayModal(false);
                  setDelayModalData(null);
                  router.refresh();
                }}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmCascade} className="space-y-4 text-left">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs text-amber-900">
                <p className="font-extrabold">
                  Milestone &quot;{delayModalData.name}&quot; has a logged delay of{" "}
                  <span className="underline">{delayModalData.varianceDays} days</span>.
                </p>
                <p className="text-[11px] leading-relaxed">
                  This delay propagates downstream. Review the projected impact below and select your cascade scheduling strategy.
                </p>
              </div>

              {/* Cascade Options */}
              <div className="space-y-2">
                <label className="text-xs uppercase font-extrabold text-slate-500 block">Cascade Strategy Scope</label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <label className="p-3 border border-slate-200 rounded-xl flex items-start gap-2.5 cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="radio"
                      name="cascadeScope"
                      checked={delayCascadeScope === "all"}
                      onChange={() => setDelayCascadeScope("all")}
                      className="mt-1"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">Shift All Downstream</span>
                      <span className="text-[10px] text-slate-500">Cascade +{delayModalData.varianceDays}d to all dependent steps</span>
                    </div>
                  </label>

                  <label className="p-3 border border-slate-200 rounded-xl flex items-start gap-2.5 cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="radio"
                      name="cascadeScope"
                      checked={delayCascadeScope === "pcd"}
                      onChange={() => setDelayCascadeScope("pcd")}
                      className="mt-1"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">Shift Up to PCD Only</span>
                      <span className="text-[10px] text-slate-500">Shift pre-PCD steps only, keeping sewing start on-track</span>
                    </div>
                  </label>

                  <label className="p-3 border border-slate-200 rounded-xl flex items-start gap-2.5 cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="radio"
                      name="cascadeScope"
                      checked={delayCascadeScope === "none"}
                      onChange={() => setDelayCascadeScope("none")}
                      className="mt-1"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">Do Not Shift (Absorb)</span>
                      <span className="text-[10px] text-slate-500">Absorb the delay internally without altering downstream dates</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Downstream Impact Preview Table */}
              <div className="space-y-2">
                <span className="text-xs uppercase font-extrabold text-slate-500 block">Projected Impact Preview</span>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                        <th className="px-4 py-2">Milestone Step</th>
                        <th className="px-4 py-2">Current Planned</th>
                        <th className="px-4 py-2">New Projected</th>
                        <th className="px-4 py-2 text-right">Variance Impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {delayModalData.downstreamMilestones.map((m) => {
                        // Compute if this specific milestone is affected under selected scope
                        let affected = false;
                        if (delayCascadeScope === "all") {
                          affected = true;
                        } else if (delayCascadeScope === "pcd") {
                          const nameLower = m.name.toLowerCase();
                          const isPostPcd =
                            nameLower.includes("sewing") ||
                            nameLower.includes("top") ||
                            nameLower.includes("inspection") ||
                            nameLower.includes("ex-factory") ||
                            nameLower.includes("factory");
                          affected = !isPostPcd;
                        }

                        const current = new Date(m.currentPlannedDate);
                        const projected = affected
                          ? new Date(current.getTime() + delayModalData.varianceDays * 24 * 60 * 60 * 1000)
                          : current;

                        return (
                          <tr key={m.id} className="hover:bg-slate-50/50">
                            <td className="px-4 py-2 font-semibold text-slate-800">{m.name}</td>
                            <td className="px-4 py-2 font-mono text-slate-500">{current.toLocaleDateString()}</td>
                            <td className={`px-4 py-2 font-mono font-bold ${affected ? "text-amber-600" : "text-slate-500"}`}>
                              {projected.toLocaleDateString()}
                            </td>
                            <td className="px-4 py-2 text-right">
                              {affected ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 border border-amber-200 text-amber-700 font-mono">
                                  +{delayModalData.varianceDays}d Shift
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 border border-slate-200 text-slate-500">
                                  Absorbed
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Reason Input */}
              <div>
                <label className="text-xs uppercase font-extrabold text-slate-500 block mb-1">Reason for Delay / Cascade Shift *</label>
                <input
                  type="text"
                  required
                  value={delayReason}
                  onChange={(e) => setDelayReason(e.target.value)}
                  placeholder="e.g. Fabric shipment delayed at customs"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 font-semibold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowDelayModal(false);
                    setDelayModalData(null);
                    router.refresh();
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Close &amp; Absorb Delay
                </button>
                <button
                  type="submit"
                  disabled={loadingAction === "cascade-submit"}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  {loadingAction === "cascade-submit" && <Loader2 className="h-3 w-3 animate-spin" />}
                  <span>Apply Date Shift Cascade</span>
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Create Multi-Slab Quotation</h3>
              <button onClick={() => setShowQuoteModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuote} className="space-y-4 text-left">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Buyer Name</label>
                  <input
                    type="text"
                    value={quoteBuyerName}
                    onChange={(e) => setQuoteBuyerName(e.target.value)}
                    placeholder="e.g. Zara USA"
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Buyer Email</label>
                  <input
                    type="email"
                    value={quoteBuyerEmail}
                    onChange={(e) => setQuoteBuyerEmail(e.target.value)}
                    placeholder="buyer@example.com"
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Season</label>
                  <input
                    type="text"
                    value={quoteSeason}
                    onChange={(e) => setQuoteSeason(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Style Code</label>
                  <input
                    type="text"
                    value={quoteStyleCode}
                    onChange={(e) => setQuoteStyleCode(e.target.value)}
                    placeholder="e.g. ST-2026"
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Target Ex-Factory</label>
                  <input
                    type="date"
                    value={quoteExFactory}
                    onChange={(e) => setQuoteExFactory(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Style Description</label>
                <textarea
                  value={quoteStyleDesc}
                  onChange={(e) => setQuoteStyleDesc(e.target.value)}
                  placeholder="Style specification details..."
                  rows={2}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Link to Inquiry</label>
                  <select
                    value={quoteInquiryId}
                    onChange={(e) => setQuoteInquiryId(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900"
                  >
                    <option value="">None</option>
                    {initialInquiries.map((inq) => (
                      <option key={inq.id} value={inq.id}>
                        {inq.inquiryNumber} - {inq.buyerName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Link to Costing Sheet</label>
                  <select
                    value={quoteCostingSheetId}
                    onChange={(e) => setQuoteCostingSheetId(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900"
                  >
                    <option value="">None</option>
                    {initialCostingSheets.map((cs) => (
                      <option key={cs.id} value={cs.id}>
                        {cs.sheetNumber} - {cs.customerName} &bull; {cs.styleCode || ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Incoterm *</label>
                  <select
                    value={quoteIncoterm}
                    onChange={(e) => setQuoteIncoterm(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  >
                    <option value="FOB">FOB</option>
                    <option value="CIF">CIF</option>
                    <option value="EXW">EXW</option>
                    <option value="CFR">CFR</option>
                    <option value="DDP">DDP</option>
                    <option value="LDP">LDP</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Currency *</label>
                  <input
                    type="text"
                    required
                    value={quoteCurrency}
                    onChange={(e) => setQuoteCurrency(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Valid Until *</label>
                  <input
                    type="date"
                    required
                    value={quoteValidUntil}
                    onChange={(e) => setQuoteValidUntil(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-mono"
                  />
                </div>
              </div>

              {/* Dynamic Slabs */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <span className="text-xs uppercase font-extrabold text-slate-700">Quantity Pricing Slabs *</span>
                  <button
                    type="button"
                    onClick={() => setQuoteSlabs([...quoteSlabs, { minQuantity: 1000, maxQuantity: null, unitPriceUSD: 10.0, marginPct: 0.12 }])}
                    className="text-[#8BC53D] hover:text-[#547F24] text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Pricing Slab</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {quoteSlabs.map((slab, idx) => (
                    <div key={idx} className="grid grid-cols-4 gap-2 items-center bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-bold">Min Qty *</span>
                        <input
                          type="number"
                          value={slab.minQuantity}
                          onChange={(e) => {
                            const updated = [...quoteSlabs];
                            updated[idx].minQuantity = parseInt(e.target.value) || 0;
                            setQuoteSlabs(updated);
                          }}
                          required
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-bold">Max Qty</span>
                        <input
                          type="number"
                          value={slab.maxQuantity || ""}
                          placeholder="Infinity"
                          onChange={(e) => {
                            const updated = [...quoteSlabs];
                            updated[idx].maxQuantity = e.target.value ? parseInt(e.target.value) : null;
                            setQuoteSlabs(updated);
                          }}
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-bold">Price (USD) *</span>
                        <input
                          type="number"
                          step="0.01"
                          value={slab.unitPriceUSD}
                          onChange={(e) => {
                            const updated = [...quoteSlabs];
                            updated[idx].unitPriceUSD = parseFloat(e.target.value) || 0.0;
                            setQuoteSlabs(updated);
                          }}
                          required
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <div>
                          <span className="text-[10px] text-slate-400 block font-bold">Margin %</span>
                          <input
                            type="number"
                            step="0.01"
                            value={slab.marginPct}
                            onChange={(e) => {
                              const updated = [...quoteSlabs];
                              updated[idx].marginPct = parseFloat(e.target.value) || 0.0;
                              setQuoteSlabs(updated);
                            }}
                            required
                            className="w-16 px-1.5 py-1 bg-white border border-slate-300 rounded text-xs font-mono"
                          />
                        </div>
                        {quoteSlabs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setQuoteSlabs(quoteSlabs.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-red-500 pt-3"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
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
                  className="px-5 py-2 rounded-xl bg-[#8BC53D] text-white text-xs font-bold hover:bg-[#547F24] transition-all cursor-pointer"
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
                  className="px-5 py-2 rounded-xl bg-[#8BC53D] text-white text-xs font-bold hover:bg-[#547F24] transition-all"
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
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-900"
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
                  className="px-5 py-2 rounded-xl bg-[#8BC53D] text-white text-xs font-bold hover:bg-[#547F24] transition-all cursor-pointer"
                >
                  Create &amp; Calculate CBM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* SAMPLE WORKFLOW CUSTOM ACTION MODALS                   */}
      {/* ===================================================== */}
      
      {/* 1. Dispatch Sample Modal */}
      {dispatchModalSample && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Dispatch Sample Request</h3>
              <button onClick={() => setDispatchModalSample(null)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            {(() => {
              let carrierInput = "DHL Express";
              let awbInput = "";
              return (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleDispatchSampleSubmit(dispatchModalSample.id, carrierInput, awbInput);
                  }}
                  className="space-y-4 text-left"
                >
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Courier Carrier *</label>
                    <input
                      type="text"
                      required
                      defaultValue={carrierInput}
                      onChange={(e) => { carrierInput = e.target.value; }}
                      placeholder="DHL Express / FedEx / TCS"
                      className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-600 block mb-1">AWB / Airway Bill Tracking # *</label>
                    <input
                      type="text"
                      required
                      onChange={(e) => { awbInput = e.target.value; }}
                      placeholder="e.g. 998823"
                      className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDispatchModalSample(null)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loadingAction === `dispatch-${dispatchModalSample.id}`}
                      className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      Confirm Dispatch
                    </button>
                  </div>
                </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* 2. Approve Sample Confirmation Modal */}
      {approveModalSample && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Approve Sample</h3>
              <button onClick={() => setApproveModalSample(null)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="text-xs text-slate-600 leading-relaxed text-left space-y-3">
              <p>
                Are you sure you want to approve this sample request for style{" "}
                <strong className="text-slate-900 font-mono">{approveModalSample.styleCode}</strong>?
              </p>
              <div className="p-3 bg-[#E2F0CC] border border-[#D4E4C1] rounded-xl text-emerald-800 space-y-1">
                <span className="font-bold flex items-center gap-1">
                  <Sparkles className="h-4 w-4 text-[#8BC53D]" />
                  <span>Automatic T&amp;A Milestone Completion</span>
                </span>
                <p className="text-[11px] text-[#547F24]">
                  Approving this sample will automatically mark the linked T&amp;A milestone (e.g. PP_MEETING / FIT_SAMPLE) as Completed.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setApproveModalSample(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={() => handleApproveSampleSubmit(approveModalSample.id)}
                disabled={loadingAction === `approve-${approveModalSample.id}`}
                className="px-5 py-2 rounded-xl bg-[#8BC53D] hover:bg-[#547F24] text-white font-bold text-xs transition-all cursor-pointer disabled:opacity-50"
              >
                Confirm Approval
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Reject & Request Revision Modal */}
      {rejectModalSample && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">Reject &amp; Request Revision</h3>
              <button onClick={() => { setRejectModalSample(null); setRejectionFiles([]); setRejectionComments(""); setRejectionTags([]); }} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            {(() => {
              const toggleTag = (tag: string) => {
                setRejectionTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
              };

              return (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (rejectionTags.length === 0) {
                      toast.error("Please select at least one rejection defect tag.");
                      return;
                    }
                    if (!rejectionComments.trim()) {
                      toast.error("Feedback comments are required.");
                      return;
                    }
                    
                    let uploadedUrls: string[] = [];

                    if (rejectionFiles && rejectionFiles.length > 0) {
                      setLoadingAction(`reject-${rejectModalSample.id}`); // Set loading during upload
                      try {
                        for (let i = 0; i < rejectionFiles.length; i++) {
                          const file = rejectionFiles[i];
                          const res = await fetch("/api/upload/presign", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ filename: file.name, contentType: file.type || "application/octet-stream" }),
                          });
                          if (!res.ok) throw new Error("Failed to get presigned URL");
                          const { signedUrl, publicUrl } = await res.json();
                          
                          const uploadRes = await fetch(signedUrl, {
                            method: "PUT",
                            body: file,
                            headers: { "Content-Type": file.type || "application/octet-stream" }
                          });
                          if (!uploadRes.ok) throw new Error("Upload failed");
                          
                          uploadedUrls.push(publicUrl);
                        }
                      } catch(err: any) {
                        toast.error(err.message || "Failed to upload documents");
                        setLoadingAction(null);
                        return;
                      }
                    }

                    handleRejectSampleSubmit(rejectModalSample.id, rejectionTags, rejectionComments, uploadedUrls.join(","));
                  }}
                  className="space-y-4 text-left"
                >
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs">
                    <strong>Note:</strong> Rejection will automatically increment revision count and spawn a new development revision.
                  </div>

                  <div>
                    <label className="text-xs uppercase font-bold text-slate-600 block mb-1.5">Select Defect Areas *</label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        "Fit",
                        "Color/PMS",
                        "Hand feel",
                        "Stitch quality",
                        "Measurement specs",
                        "Print/Embroidery",
                      ].map((tag) => (
                        <label key={tag} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={rejectionTags.includes(tag)}
                            onChange={() => toggleTag(tag)}
                            className="rounded border-slate-300 text-red-600 focus:ring-red-500"
                          />
                          <span>{tag}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs uppercase font-bold text-slate-600 block mb-1">Feedback Comments *</label>
                    <textarea
                      required
                      rows={2}
                      value={rejectionComments}
                      onChange={(e) => setRejectionComments(e.target.value)}
                      placeholder="Describe fit / fabric / workmanship defects..."
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs uppercase font-bold text-slate-600 block mb-1 flex items-center gap-2">
                      Upload Documents (PDF, Excel, Images)
                    </label>
                    <div className="relative">
                      <input
                        id="rejection-files"
                        type="file"
                        multiple
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            const newFiles = Array.from(e.target.files);
                            setRejectionFiles(prev => [...prev, ...newFiles]);
                          }
                          // Reset the input so the same file can be selected again if removed
                          e.target.value = '';
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        title="Upload Documents"
                      />
                      <div className="w-full flex items-center justify-center gap-2 text-xs p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:border-slate-400 transition-colors">
                        <Plus className="h-4 w-4" />
                        <span className="font-semibold">Click to select files or drag & drop</span>
                      </div>
                    </div>
                    
                    {rejectionFiles.length > 0 && (
                      <div className="mt-3 flex flex-col gap-2">
                        {rejectionFiles.map((file, idx) => (
                          <div key={idx} className="flex items-center justify-between p-2 rounded-lg border border-slate-200 bg-white shadow-sm">
                            <div className="flex items-center gap-2 overflow-hidden">
                              <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                              <span className="text-xs text-slate-700 truncate font-medium">{file.name}</span>
                              <span className="text-[10px] text-slate-400 shrink-0">{(file.size / 1024).toFixed(1)} KB</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRejectionFiles(prev => prev.filter((_, i) => i !== idx));
                              }}
                              className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-1 rounded-md transition-colors shrink-0"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => { setRejectModalSample(null); setRejectionFiles([]); setRejectionComments(""); setRejectionTags([]); }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loadingAction === `reject-${rejectModalSample.id}`}
                      className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      Confirm Rejection
                    </button>
                  </div>
                </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* 4. Convert Quotation to Order Modal */}
      {convertModalQuote && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-purple-600" />
                <h3 className="text-lg font-bold text-slate-900">Convert to Production Order</h3>
              </div>
              <button onClick={() => setConvertModalQuote(null)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            {(() => {
              const slabs = convertModalQuote.revisions[0]?.slabs || [];
              let selectedSlab = "";
              let poNo = "";
              let deadline = convertModalQuote.targetExFactoryDate
                ? new Date(convertModalQuote.targetExFactoryDate).toISOString().split("T")[0]
                : "";
              let sizeS = "300";
              let sizeM = "400";
              let sizeL = "300";

              return (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!selectedSlab) {
                      toast.error("Please select a quantity pricing slab tier.");
                      return;
                    }
                    if (!poNo.trim()) {
                      toast.error("Buyer PO number is required.");
                      return;
                    }
                    if (!deadline) {
                      toast.error("Ex-factory deadline is required.");
                      return;
                    }

                    handleConvertQuoteToOrder(convertModalQuote.id, selectedSlab, poNo, deadline, {
                      S: parseInt(sizeS) || 0,
                      M: parseInt(sizeM) || 0,
                      L: parseInt(sizeL) || 0,
                    });
                  }}
                  className="space-y-4 text-left"
                >
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Select Accepted Price Slabs *</label>
                    <div className="space-y-2">
                      {slabs.map((slab: any) => (
                        <label
                          key={slab.id}
                          className="flex items-center justify-between p-3 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 font-mono text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="selectedSlabOption"
                              value={slab.id}
                              onChange={() => { selectedSlab = slab.id; }}
                              className="h-4 w-4 text-purple-600 border-slate-300 focus:ring-purple-500"
                            />
                            <span className="font-bold text-slate-900">{slab.minQuantity.toLocaleString()} pcs</span>
                          </div>
                          <span className="font-bold text-purple-700">${slab.unitPriceUSD.toFixed(2)}/pc</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs uppercase font-bold text-slate-500 mb-1 block">Buyer PO Number *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. PO-74920"
                      onChange={(e) => { poNo = e.target.value; }}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-xs uppercase font-bold text-slate-500 mb-1 block">Ex-Factory delivery deadline *</label>
                    <input
                      type="date"
                      required
                      defaultValue={deadline}
                      onChange={(e) => { deadline = e.target.value; }}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                    />
                  </div>

                  {/* Size Breakdown */}
                  <div className="pt-2">
                    <span className="text-xs uppercase font-bold text-slate-500 mb-1.5 block">Order Size breakdown</span>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="text-[10px] text-slate-400 block font-bold">Size S</label>
                        <input
                          type="number"
                          defaultValue={sizeS}
                          onChange={(e) => { sizeS = e.target.value; }}
                          className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block font-bold">Size M</label>
                        <input
                          type="number"
                          defaultValue={sizeM}
                          onChange={(e) => { sizeM = e.target.value; }}
                          className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 block font-bold">Size L</label>
                        <input
                          type="number"
                          defaultValue={sizeL}
                          onChange={(e) => { sizeL = e.target.value; }}
                          className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setConvertModalQuote(null)}
                      className="px-5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loadingAction === `convertQuote-${convertModalQuote.id}`}
                      className="px-6 py-2.5 rounded-xl bg-purple-600 text-white text-xs font-bold hover:bg-purple-700 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-2 shadow-sm cursor-pointer"
                    >
                      Confirm Conversion
                    </button>
                  </div>
                </form>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
