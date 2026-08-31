"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Plus,
  Trash2,
  Upload,
  FileText,
  Save,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Package,
  Layers,
  Sparkles,
  Info,
  Mail,
  Search,
  Check,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  createOrUpdateDraftInquiry,
  submitInquiry,
  lookupFactoryByOwnerEmail,
} from "@/app/actions/inquiry";
import { PortalToggle } from "@/components/PortalToggle";

interface Props {
  availableFactories: Array<{ id: string; name: string; location: string; productType: string }>;
  draftInquiry?: any;
  buyerProfile: {
    id: string;
    userId?: string;
    email: string;
    companyName: string;
    firstName: string;
    lastName: string;
    country?: string;
  };
  hasFactoryOrg?: boolean;
  userRole?: string | null;
  orgName?: string;
}

interface StyleLineItem {
  id?: string;
  buyerStyleCode: string;
  productName: string;
  productCategory: string;
  garmentDescription: string;
  fabricComposition: string;
  fabricType: string;
  gsm: string;
  color: string;
  colorReferences: string;
  sizeRange: string;
  quantity: number | "";
  targetPrice: number | "";
  requestedMoq: number | "";
  packagingRequirements: string;
  labelRequirements: string;
  specialInstructions: string;
  sizeBreakdown: Record<string, number>;
}

export default function NewInquiryClient({
  availableFactories: initialAvailableFactories,
  draftInquiry,
  buyerProfile,
  hasFactoryOrg,
  userRole,
  orgName,
}: Props) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  // Factory Selection & Email Lookup State
  const [factories, setFactories] = useState<
    Array<{ id: string; name: string; location: string; productType: string }>
  >(initialAvailableFactories);
  const [factorySelectMode, setFactorySelectMode] = useState<"SELECT" | "BY_EMAIL">(
    initialAvailableFactories.length > 0 ? "SELECT" : "BY_EMAIL"
  );
  const [ownerEmailInput, setOwnerEmailInput] = useState("");
  const [isSearchingFactory, setIsSearchingFactory] = useState(false);
  const [factoryLookupError, setFactoryLookupError] = useState<string | null>(null);
  const [connectedFactoryInfo, setConnectedFactoryInfo] = useState<{
    id: string;
    name: string;
    location: string;
    productType: string;
    ownerName: string;
    ownerEmail: string;
  } | null>(null);

  // Section A: Basic Info
  const [organizationId, setOrganizationId] = useState<string>(
    draftInquiry?.organizationId || initialAvailableFactories[0]?.id || ""
  );
  const [title, setTitle] = useState<string>(draftInquiry?.title || "");
  const [referenceNumber, setReferenceNumber] = useState<string>(draftInquiry?.referenceNumber || "");
  const [inquiryType, setInquiryType] = useState<string>(draftInquiry?.inquiryType || "NEW_INQUIRY");
  const [productCategory, setProductCategory] = useState<string>(
    draftInquiry?.productCategory || "Knitwear"
  );
  const [currency, setCurrency] = useState<string>(draftInquiry?.currency || "USD");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">(
    draftInquiry?.priority || "NORMAL"
  );
  const [targetDeliveryDate, setTargetDeliveryDate] = useState<string>(
    draftInquiry?.targetDeliveryDate
      ? new Date(draftInquiry.targetDeliveryDate).toISOString().split("T")[0]
      : ""
  );
  const [requiredExFactoryDate, setRequiredExFactoryDate] = useState<string>(
    draftInquiry?.requiredExFactoryDate
      ? new Date(draftInquiry.requiredExFactoryDate).toISOString().split("T")[0]
      : ""
  );
  const [destinationCountry, setDestinationCountry] = useState<string>(
    draftInquiry?.destinationCountry || buyerProfile.country || "United States"
  );
  const [destinationPort, setDestinationPort] = useState<string>(draftInquiry?.destinationPort || "");
  const [notes, setNotes] = useState<string>(draftInquiry?.notes || "");

  // Section B: Styles
  const initialStyles: StyleLineItem[] = draftInquiry?.styles?.length
    ? draftInquiry.styles.map((s: any) => ({
        id: s.id,
        buyerStyleCode: s.buyerStyleCode || "",
        productName: s.productName || "",
        productCategory: s.productCategory || "Knitwear",
        garmentDescription: s.garmentDescription || "",
        fabricComposition: s.fabricComposition || "",
        fabricType: s.fabricType || "",
        gsm: s.gsm || "",
        color: s.color || "",
        colorReferences: s.colorReferences || "",
        sizeRange: s.sizeRange || "S-XXL",
        quantity: s.quantity || "",
        targetPrice: s.targetPrice || "",
        requestedMoq: s.requestedMoq || "",
        packagingRequirements: s.packagingRequirements || "",
        labelRequirements: s.labelRequirements || "",
        specialInstructions: s.specialInstructions || "",
        sizeBreakdown: (s.sizeBreakdown as Record<string, number>) || { S: 0, M: 0, L: 0, XL: 0 },
      }))
    : [
        {
          buyerStyleCode: "TS-1001",
          productName: "Classic Heavyweight Tee",
          productCategory: "Knitwear",
          garmentDescription: "Oversized fit, ribbed collar, dropped shoulder",
          fabricComposition: "100% Combed Ringspun Cotton",
          fabricType: "Single Jersey",
          gsm: 240,
          color: "Vintage Black",
          colorReferences: "Pantone 19-3911 TCX",
          sizeRange: "S - 2XL",
          quantity: 5000,
          targetPrice: 7.25,
          requestedMoq: 1000,
          packagingRequirements: "Individual polybag, 50 pcs per export carton",
          labelRequirements: "Woven main label, heat-transfer care label",
          specialInstructions: "Silicone bio-wash for ultra-soft hand feel",
          sizeBreakdown: { S: 1000, M: 2000, L: 1500, XL: 500 },
        },
      ];

  const [styles, setStyles] = useState<StyleLineItem[]>(initialStyles);

  // Section C: Technical Specs
  const [knittingSpecs, setKnittingSpecs] = useState<string>(
    draftInquiry?.technicalSpecs?.knittingSpecs || ""
  );
  const [dyeingSpecs, setDyeingSpecs] = useState<string>(
    draftInquiry?.technicalSpecs?.dyeingSpecs || ""
  );
  const [printEmbroiderySpecs, setPrintEmbroiderySpecs] = useState<string>(
    draftInquiry?.technicalSpecs?.printEmbroiderySpecs || ""
  );
  const [washFinishSpecs, setWashFinishSpecs] = useState<string>(
    draftInquiry?.technicalSpecs?.washFinishSpecs || ""
  );
  const [certifications, setCertifications] = useState<string>(
    draftInquiry?.technicalSpecs?.certifications || "OEKO-TEX Standard 100"
  );

  // Section D: Commercial Specs
  const [incoterm, setIncoterm] = useState<"FOB" | "CIF" | "DDP">(
    draftInquiry?.incoterm || "FOB"
  );
  const [paymentTerms, setPaymentTerms] = useState<string>(
    draftInquiry?.paymentTerms || "Letter of Credit (L/C) at sight"
  );
  const [sampleRequirement, setSampleRequirement] = useState<string>(
    draftInquiry?.commercialRequirements?.sampleRequirement || "Proto Sample + PP Sample"
  );

  // Section E: Attachments
  const [attachments, setAttachments] = useState<any[]>(draftInquiry?.attachments || []);
  const [isUploading, setIsUploading] = useState(false);

  // Handle searching factory by owner email
  const handleLookupFactoryByEmail = async () => {
    const trimmed = ownerEmailInput.trim();
    if (!trimmed) {
      setFactoryLookupError("Please enter the factory owner's email address.");
      return;
    }
    setFactoryLookupError(null);
    setIsSearchingFactory(true);

    try {
      const res = await lookupFactoryByOwnerEmail(trimmed);
      if (res.error || !res.data) {
        setFactoryLookupError(res.error || "This factory does not exist on our systems.");
        setConnectedFactoryInfo(null);
        return;
      }

      const foundOrg = res.data;
      setConnectedFactoryInfo(foundOrg);
      setOrganizationId(foundOrg.id);

      // Add to factories list if not already present
      setFactories((prev) => {
        if (!prev.some((f) => f.id === foundOrg.id)) {
          return [
            {
              id: foundOrg.id,
              name: foundOrg.name,
              location: foundOrg.location,
              productType: foundOrg.productType,
            },
            ...prev,
          ];
        }
        return prev;
      });

      toast.success(`Factory "${foundOrg.name}" verified and connected!`);
    } catch (err: any) {
      setFactoryLookupError(err.message || "Failed to lookup factory.");
    } finally {
      setIsSearchingFactory(false);
    }
  };

  const handleClearEmailLookup = () => {
    setOwnerEmailInput("");
    setConnectedFactoryInfo(null);
    setFactoryLookupError(null);
  };

  // Computed total quantity
  const computedTotalQty = styles.reduce((acc, s) => acc + (Number(s.quantity) || 0), 0);

  const handleAddStyle = () => {
    const newIndex = styles.length + 1;
    setStyles([
      ...styles,
      {
        buyerStyleCode: `STYLE-${newIndex.toString().padStart(2, "0")}`,
        productName: "",
        productCategory,
        garmentDescription: "",
        fabricComposition: "",
        fabricType: "",
        gsm: "",
        color: "",
        colorReferences: "",
        sizeRange: "S - 2XL",
        quantity: "",
        targetPrice: "",
        requestedMoq: "",
        packagingRequirements: "",
        labelRequirements: "",
        specialInstructions: "",
        sizeBreakdown: { S: 0, M: 0, L: 0, XL: 0 },
      },
    ]);
  };

  const handleRemoveStyle = (index: number) => {
    if (styles.length === 1) {
      toast.error("An inquiry must contain at least one product style.");
      return;
    }
    setStyles(styles.filter((_, i) => i !== index));
  };

  const handleStyleChange = (index: number, field: keyof StyleLineItem, val: any) => {
    const updated = [...styles];
    (updated[index] as any)[field] = val;
    setStyles(updated);
  };

  const handleSizeQtyChange = (styleIndex: number, size: string, qty: number) => {
    const updated = [...styles];
    const currentBreakdown = { ...updated[styleIndex].sizeBreakdown };
    currentBreakdown[size] = qty;
    updated[styleIndex].sizeBreakdown = currentBreakdown;

    // Recalculate total quantity for this style if size breakdown matches
    const totalFromBreakdown = Object.values(currentBreakdown).reduce((a, b) => a + (Number(b) || 0), 0);
    if (totalFromBreakdown > 0) {
      updated[styleIndex].quantity = totalFromBreakdown;
    }
    setStyles(updated);
  };

  // File Upload (Uses /api/upload)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);

    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", "inquiries");

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to upload file");
        }

        const data = await res.json();
        setAttachments((prev) => [
          ...prev,
          {
            fileName: data.fileName || file.name,
            fileType: data.fileType || file.type || "application/octet-stream",
            fileSize: data.fileSize || file.size,
            r2Key: data.r2Key,
            visibility: "BUYER_VISIBLE",
          },
        ]);
      }
      toast.success("Document attached successfully");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to attach document");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const buildPayload = () => {
    return {
      id: draftInquiry?.id,
      organizationId,
      title: title || `${buyerProfile.companyName} - ${productCategory} Inquiry`,
      referenceNumber,
      inquiryType,
      productCategory,
      targetTotalQty: computedTotalQty,
      targetDeliveryDate: targetDeliveryDate || undefined,
      requiredExFactoryDate: requiredExFactoryDate || undefined,
      destinationCountry,
      destinationPort,
      currency,
      priority,
      incoterm,
      paymentTerms,
      notes,
      technicalSpecs: {
        knittingSpecs,
        dyeingSpecs,
        printEmbroiderySpecs,
        washFinishSpecs,
        certifications,
      },
      commercialRequirements: {
        sampleRequirement,
        incoterm,
        paymentTerms,
      },
      styles: styles.map((s) => ({
        ...s,
        quantity: Number(s.quantity) || 0,
        targetPrice: s.targetPrice ? Number(s.targetPrice) : undefined,
        gsm: s.gsm ? Number(s.gsm) : undefined,
        requestedMoq: s.requestedMoq ? Number(s.requestedMoq) : undefined,
      })),
      attachments,
    };
  };

  const handleSaveDraft = async () => {
    if (!organizationId) {
      toast.error("Please select a target factory organization.");
      return;
    }
    setIsSavingDraft(true);
    try {
      const res = await createOrUpdateDraftInquiry(buildPayload());
      if (res.error) throw new Error(res.error);
      toast.success("Draft saved successfully!");
      router.push("/buyer-portal/inquiries");
    } catch (err: any) {
      toast.error(err.message || "Failed to save draft");
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSubmit = async () => {
    if (!organizationId) {
      toast.error("Please select a target factory organization.");
      return;
    }
    if (!title) {
      toast.error("Please provide an inquiry title or description.");
      return;
    }
    if (computedTotalQty <= 0) {
      toast.error("Please specify a valid total order quantity.");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Save Draft
      const saveRes = await createOrUpdateDraftInquiry(buildPayload());
      if (saveRes.error || !saveRes.data) throw new Error(saveRes.error || "Failed to save draft inquiry.");

      // 2. Submit Inquiry
      const submitRes = await submitInquiry(saveRes.data.id);
      if (submitRes.error || !submitRes.data) throw new Error(submitRes.error || "Failed to submit inquiry.");

      toast.success(`Inquiry #${submitRes.data.inquiryNumber} submitted successfully!`);
      router.push("/buyer-portal/inquiries");
    } catch (err: any) {
      toast.error(err.message || "Failed to submit inquiry");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-32">
      {/* Top Header */}
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/buyer-portal/inquiries"
              className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-base font-extrabold text-zinc-950">
                {draftInquiry ? `Edit Draft #${draftInquiry.inquiryNumber}` : "Create New Product Inquiry / RFQ"}
              </h1>
              <p className="text-xs text-zinc-500">
                Submit technical and commercial requirements directly to factory management.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {hasFactoryOrg && (
              <div className="hidden sm:block">
                <PortalToggle role={userRole} />
              </div>
            )}
            <button
              onClick={handleSaveDraft}
              disabled={isSavingDraft || isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSavingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Draft
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || isSavingDraft}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm shadow-emerald-600/20 active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Submit to Factory
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {/* Section A: Basic Info */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-100 mb-6">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
              A
            </div>
            <div>
              <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                Section A: Basic Information & Target Factory
              </h2>
              <p className="text-xs text-zinc-500">
                Select the manufacturing partner and key milestone deadlines.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
            {/* Target Factory Selection & Connect */}
            <div className="sm:col-span-2 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-zinc-700">
                  Target Manufacturing Organization <span className="text-red-500">*</span>
                </label>
                <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 text-[11px] font-semibold text-zinc-600">
                  <button
                    type="button"
                    onClick={() => setFactorySelectMode("SELECT")}
                    className={`px-2.5 py-1 rounded-md transition-all ${
                      factorySelectMode === "SELECT"
                        ? "bg-white text-zinc-900 shadow-xs"
                        : "text-zinc-500 hover:text-zinc-900"
                    }`}
                  >
                    Select Partner
                  </button>
                  <button
                    type="button"
                    onClick={() => setFactorySelectMode("BY_EMAIL")}
                    className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 ${
                      factorySelectMode === "BY_EMAIL"
                        ? "bg-white text-emerald-700 shadow-xs"
                        : "text-zinc-500 hover:text-emerald-700"
                    }`}
                  >
                    <Plus className="w-3 h-3" /> Connect by Owner Email
                  </button>
                </div>
              </div>

              {factorySelectMode === "SELECT" ? (
                <div>
                  <select
                    value={organizationId}
                    onChange={(e) => setOrganizationId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
                  >
                    {factories.map((factory) => (
                      <option key={factory.id} value={factory.id}>
                        {factory.name} — {factory.location} ({factory.productType})
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center justify-between mt-1.5 px-0.5">
                    <p className="text-[11px] text-zinc-400">
                      Select from your verified factory partners or{" "}
                      <button
                        type="button"
                        onClick={() => setFactorySelectMode("BY_EMAIL")}
                        className="text-emerald-600 font-semibold hover:underline"
                      >
                        add a new factory using the owner&apos;s email
                      </button>
                      .
                    </p>
                  </div>
                </div>
              ) : (
                /* Connect by Owner Email Mode */
                <div className="space-y-3">
                  {!connectedFactoryInfo ? (
                    <div className="space-y-2">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="relative flex-1">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                            <Mail className="w-4 h-4" />
                          </div>
                          <input
                            type="email"
                            value={ownerEmailInput}
                            onChange={(e) => {
                              setOwnerEmailInput(e.target.value);
                              if (factoryLookupError) setFactoryLookupError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleLookupFactoryByEmail();
                              }
                            }}
                            placeholder="Enter factory owner's registered email (e.g. owner@factory.com)..."
                            className={`w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border font-medium focus:outline-hidden focus:ring-2 transition-all ${
                              factoryLookupError
                                ? "border-red-300 focus:ring-red-500/20 focus:border-red-500 text-red-900"
                                : "border-zinc-200 focus:ring-emerald-500/20 focus:border-emerald-500 text-zinc-900"
                            }`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleLookupFactoryByEmail}
                          disabled={isSearchingFactory || !ownerEmailInput.trim()}
                          className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-xs active:scale-95 shrink-0"
                        >
                          {isSearchingFactory ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Searching...</span>
                            </>
                          ) : (
                            <>
                              <Search className="w-3.5 h-3.5" />
                              <span>Find & Connect</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Error Message */}
                      {factoryLookupError && (
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200/80 text-red-800 text-xs">
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold">{factoryLookupError}</p>
                            <p className="text-[11px] text-red-600 mt-0.5">
                              Please double check the email address with your supplier or invite them to register an account on the platform.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Verified & Connected Factory Card */
                    <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/90 text-xs space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-black text-sm text-zinc-900">
                                {connectedFactoryInfo.name}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <Check className="w-3 h-3" /> Connected
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-600 mt-0.5">
                              {connectedFactoryInfo.location} • {connectedFactoryInfo.productType}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleClearEmailLookup}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-600 hover:text-zinc-900 hover:bg-emerald-100/60 transition-colors flex items-center gap-1"
                          title="Change Factory"
                        >
                          <RotateCcw className="w-3 h-3" /> Change
                        </button>
                      </div>

                      <div className="pt-2 border-t border-emerald-200/60 flex items-center justify-between text-[11px] text-zinc-600">
                        <div className="flex items-center gap-1.5">
                          <span className="text-zinc-500">Owner Contact:</span>
                          <span className="font-semibold text-zinc-800">{connectedFactoryInfo.ownerName}</span>
                          <span className="text-zinc-400">({connectedFactoryInfo.ownerEmail})</span>
                        </div>
                        <span className="text-emerald-700 font-semibold">Direct Inquiry Routing Active</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Priority */}
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Inquiry Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              >
                <option value="NORMAL">Normal Priority</option>
                <option value="HIGH">High Priority</option>
                <option value="URGENT">Urgent (Immediate Review)</option>
              </select>
            </div>

            {/* Inquiry Title */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Inquiry Title / Program Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. SS27 Heavyweight Organic Cotton Collection"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              />
            </div>

            {/* Buyer Reference Number */}
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Buyer Reference / RFQ #</label>
              <input
                type="text"
                placeholder="e.g. RFQ-ABC-094"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              />
            </div>

            {/* Product Category */}
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Product Category</label>
              <select
                value={productCategory}
                onChange={(e) => setProductCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              >
                <option value="Knitwear">Knitwear (Tees, Hoodies, Polos)</option>
                <option value="Woven">Woven (Shirts, Trousers)</option>
                <option value="Activewear">Activewear & Performance</option>
                <option value="Denim">Denim</option>
                <option value="Outerwear">Outerwear & Jackets</option>
              </select>
            </div>

            {/* Currency */}
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Target Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            {/* Target Delivery Date */}
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">In-Store Delivery Date</label>
              <input
                type="date"
                value={targetDeliveryDate}
                onChange={(e) => setTargetDeliveryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              />
            </div>

            {/* Required Ex-Factory Date */}
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Required Ex-Factory Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={requiredExFactoryDate}
                onChange={(e) => setRequiredExFactoryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              />
            </div>

            {/* Destination Country */}
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Destination Country</label>
              <input
                type="text"
                placeholder="e.g. United States"
                value={destinationCountry}
                onChange={(e) => setDestinationCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              />
            </div>

            {/* Destination Port */}
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Destination Port / Airport</label>
              <input
                type="text"
                placeholder="e.g. Port of Los Angeles (LAX / LGB)"
                value={destinationPort}
                onChange={(e) => setDestinationPort(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 font-medium"
              />
            </div>
          </div>
        </section>

        {/* Section B: Multi-Style Line Items */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
                B
              </div>
              <div>
                <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                  Section B: Requested Styles & Quantities ({styles.length} Style{styles.length !== 1 ? "s" : ""})
                </h2>
                <p className="text-xs text-zinc-500">
                  Total Program Quantity:{" "}
                  <span className="font-bold text-emerald-700">{computedTotalQty.toLocaleString()} pcs</span>
                </p>
              </div>
            </div>

            <button
              onClick={handleAddStyle}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Style Line
            </button>
          </div>

          <div className="space-y-6">
            {styles.map((style, idx) => (
              <div
                key={idx}
                className="p-5 rounded-2xl border border-zinc-200/90 bg-zinc-50/50 space-y-4 relative group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-zinc-900 bg-white px-3 py-1 rounded-lg border border-zinc-200 shadow-2xs">
                    Style #{idx + 1}
                  </span>
                  {styles.length > 1 && (
                    <button
                      onClick={() => handleRemoveStyle(idx)}
                      className="text-xs font-bold text-red-500 hover:text-red-700 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">Buyer Style Code *</label>
                    <input
                      type="text"
                      placeholder="e.g. TS-1001"
                      value={style.buyerStyleCode}
                      onChange={(e) => handleStyleChange(idx, "buyerStyleCode", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">Product Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Heavyweight Tee"
                      value={style.productName}
                      onChange={(e) => handleStyleChange(idx, "productName", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">Fabric Composition *</label>
                    <input
                      type="text"
                      placeholder="e.g. 100% Combed Cotton"
                      value={style.fabricComposition}
                      onChange={(e) => handleStyleChange(idx, "fabricComposition", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">Fabric Type / Knit</label>
                    <input
                      type="text"
                      placeholder="e.g. Single Jersey / Fleece"
                      value={style.fabricType}
                      onChange={(e) => handleStyleChange(idx, "fabricType", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">Fabric GSM</label>
                    <input
                      type="number"
                      placeholder="e.g. 240"
                      value={style.gsm}
                      onChange={(e) => handleStyleChange(idx, "gsm", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">Color / Pantone</label>
                    <input
                      type="text"
                      placeholder="e.g. Vintage Black (TCX)"
                      value={style.color}
                      onChange={(e) => handleStyleChange(idx, "color", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">Style Quantity (pcs) *</label>
                    <input
                      type="number"
                      placeholder="e.g. 5000"
                      value={style.quantity}
                      onChange={(e) => handleStyleChange(idx, "quantity", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-black text-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-700 mb-1">Target Unit Price ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 7.50"
                      value={style.targetPrice}
                      onChange={(e) => handleStyleChange(idx, "targetPrice", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium"
                    />
                  </div>
                </div>

                {/* Size Matrix Breakdown */}
                <div className="bg-white p-3.5 rounded-xl border border-zinc-200/80">
                  <div className="text-[11px] font-bold text-zinc-700 mb-2 flex items-center justify-between">
                    <span>Size Breakdown Matrix:</span>
                    <span className="text-[10px] text-zinc-500 font-normal">
                      Sum: {Object.values(style.sizeBreakdown).reduce((a, b) => a + (Number(b) || 0), 0)} pcs
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {["XS", "S", "M", "L", "XL", "2XL"].map((size) => (
                      <div key={size} className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-zinc-500 w-7">{size}:</span>
                        <input
                          type="number"
                          placeholder="0"
                          value={style.sizeBreakdown[size] || ""}
                          onChange={(e) => handleSizeQtyChange(idx, size, parseInt(e.target.value) || 0)}
                          className="w-full px-2 py-1 rounded text-xs bg-zinc-50 border border-zinc-200 font-medium"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Packaging (e.g. Individual polybag, 50 pcs per carton)"
                    value={style.packagingRequirements}
                    onChange={(e) => handleStyleChange(idx, "packagingRequirements", e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200"
                  />
                  <input
                    type="text"
                    placeholder="Special instructions (e.g. Bio-wash, pre-shrunk, drop-tail)"
                    value={style.specialInstructions}
                    onChange={(e) => handleStyleChange(idx, "specialInstructions", e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section C: Technical Requirements */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-100 mb-6">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
              C
            </div>
            <div>
              <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                Section C: Technical & Embellishment Specifications
              </h2>
              <p className="text-xs text-zinc-500">Optional technical details for accurate costing and lab dips.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Printing / Embroidery Requirements
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Water-based screen print on front chest, 3D puff embroidery on nape"
                value={printEmbroiderySpecs}
                onChange={(e) => setPrintEmbroiderySpecs(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Washing & Finishing Specifications
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Silicone softener wash, enzyme treatment, pre-shrunk to max 3% shrinkage"
                value={washFinishSpecs}
                onChange={(e) => setWashFinishSpecs(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden font-medium"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Compliance & Testing Certifications
              </label>
              <input
                type="text"
                placeholder="e.g. OEKO-TEX Standard 100, GOTS Certified Organic, BSCI Audited"
                value={certifications}
                onChange={(e) => setCertifications(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden font-medium"
              />
            </div>
          </div>
        </section>

        {/* Section D: Commercial Requirements */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-100 mb-6">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
              D
            </div>
            <div>
              <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                Section D: Commercial Terms & Sampling
              </h2>
              <p className="text-xs text-zinc-500">Commercial trade terms and sample stages required.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Trade Incoterm</label>
              <select
                value={incoterm}
                onChange={(e) => setIncoterm(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              >
                <option value="FOB">FOB (Free On Board)</option>
                <option value="CIF">CIF (Cost, Insurance, Freight)</option>
                <option value="DDP">DDP (Delivered Duty Paid)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Preferred Payment Terms</label>
              <input
                type="text"
                placeholder="e.g. L/C at sight, 30% TT advance"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">Sampling Requirements</label>
              <input
                type="text"
                placeholder="e.g. Proto Sample + Size Set + TOP"
                value={sampleRequirement}
                onChange={(e) => setSampleRequirement(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 font-medium"
              />
            </div>
          </div>
        </section>

        {/* Section E: Tech Packs & Documents */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-100 mb-6">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
              E
            </div>
            <div>
              <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                Section E: Tech Packs, Spec Sheets & Artwork
              </h2>
              <p className="text-xs text-zinc-500">Attach measurement tables, CAD designs, or artwork files.</p>
            </div>
          </div>

          <div className="border-2 border-dashed border-zinc-200 rounded-2xl p-6 text-center hover:bg-zinc-50/50 transition-colors">
            <Upload className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-zinc-800">Drag & drop files or click to browse</p>
            <p className="text-[10px] text-zinc-400 mt-1">Supports PDF, Excel (.xlsx), PNG, JPG up to 25MB</p>
            <input
              type="file"
              multiple
              onChange={handleFileUpload}
              className="mt-3 text-xs text-zinc-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
            />
          </div>

          {attachments.length > 0 && (
            <div className="mt-4 space-y-2">
              {attachments.map((att, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <span className="font-medium text-zinc-900">{att.fileName}</span>
                    <span className="text-[10px] text-zinc-400">
                      ({(att.fileSize / 1024).toFixed(0)} KB)
                    </span>
                  </div>
                  <button
                    onClick={() => setAttachments(attachments.filter((_, idx) => idx !== i))}
                    className="text-zinc-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
