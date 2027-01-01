"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, Upload, FileText, Save, Send, Loader2, AlertCircle, Mail, Check, X, ShieldCheck, Ruler } from "lucide-react";
import { toast } from "react-hot-toast";
import {
  createOrUpdateDraftInquiry,
  submitInquiry,
  lookupFactoryByOwnerEmail,
} from "@/app/actions/inquiry";
import { PortalToggle } from "@/components/PortalToggle";

import { fields, sizes } from "@/lib/workflow-data";

interface Props {
  availableFactories: Array<{ id: string; name: string; location: string; productType: string }>;
  draftInquiry?: import("@prisma/client").Prisma.InquiryGetPayload<{include:{styles:true;attachments:true;recipients:true}}> | null;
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
  gsm: string | number;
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

}: Props) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);

  // -----------------------------------------------------------------
  // 1. MULTI-SUPPLIER SELECTION STATE
  // -----------------------------------------------------------------
  const [factories, setFactories] = useState<
    Array<{ id: string; name: string; location: string; productType: string }>
  >(initialAvailableFactories);

  // Selected recipient IDs (can select multiple factories)
  const initialSelectedRecipients = draftInquiry?.recipients?.map((r) => r.supplierOrgId) ||
    (draftInquiry?.organizationId ? [draftInquiry.organizationId] : initialAvailableFactories.slice(0, 1).map((f) => f.id));

  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>(initialSelectedRecipients);

  const [ownerEmailInput, setOwnerEmailInput] = useState("");
  const [isSearchingFactory, setIsSearchingFactory] = useState(false);
  const [factoryLookupError, setFactoryLookupError] = useState<string | null>(null);

  // -----------------------------------------------------------------
  // 2. INQUIRY HEADER / GENERAL INFORMATION
  // -----------------------------------------------------------------
  const [title, setTitle] = useState<string>(draftInquiry?.title || "");
  const [referenceNumber, setReferenceNumber] = useState<string>(draftInquiry?.referenceNumber || "");
  const [inquiryType] = useState<string>(draftInquiry?.inquiryType || "NEW_INQUIRY");
  const [productCategory, setProductCategory] = useState<string>(
    draftInquiry?.productCategory || "Knitwear"
  );
  const [currency, setCurrency] = useState<string>(draftInquiry?.currency || "USD");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">(
    draftInquiry?.priority === "HIGH" || draftInquiry?.priority === "URGENT" ? draftInquiry.priority : "NORMAL"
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

  // -----------------------------------------------------------------
  // 3. MULTIPLE STYLES & SIZES PER INQUIRY
  // -----------------------------------------------------------------
  const initialStyles: StyleLineItem[] = draftInquiry?.styles?.length
    ? draftInquiry.styles.map((s) => ({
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
        sizeBreakdown: s.sizeBreakdown ? sizes(s.sizeBreakdown) : { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
      }))
    : [
        {
          buyerStyleCode: "POLO-01",
          productName: "Men's Pique Polo Shirt",
          productCategory: "Knitwear",
          garmentDescription: "Classic fit polo with rib collar, 3-button placket, side vents",
          fabricComposition: "100% Combed Ringspun Cotton",
          fabricType: "Pique Knit",
          gsm: 220,
          color: "Navy / White / Heather Grey",
          colorReferences: "Pantone 19-3921 TCX, 11-0601 TCX",
          sizeRange: "S - 2XL",
          quantity: 6000,
          targetPrice: 6.85,
          requestedMoq: 1000,
          packagingRequirements: "Individual polybag with desiccant, 48 pcs per export carton",
          labelRequirements: "Woven main brand label, satin wash care label, size pip",
          specialInstructions: "Bio-polish wash for low pilling surface finish",
          sizeBreakdown: { S: 1000, M: 2000, L: 1800, XL: 800, XXL: 400 },
        },
      ];

  const [styles, setStyles] = useState<StyleLineItem[]>(initialStyles);

  // -----------------------------------------------------------------
  // 4. TECHNICAL & COMMERCIAL SPECIFICATIONS
  // -----------------------------------------------------------------
  const [knittingSpecs] = useState<string>(
    String(fields(draftInquiry?.technicalSpecs).knittingSpecs ?? "") || ""
  );
  const [dyeingSpecs] = useState<string>(
    String(fields(draftInquiry?.technicalSpecs).dyeingSpecs ?? "") || ""
  );
  const [printEmbroiderySpecs] = useState<string>(
    String(fields(draftInquiry?.technicalSpecs).printEmbroiderySpecs ?? "") || ""
  );
  const [washFinishSpecs] = useState<string>(
    String(fields(draftInquiry?.technicalSpecs).washFinishSpecs ?? "") || ""
  );
  const [certifications] = useState<string>(
    String(fields(draftInquiry?.technicalSpecs).certifications ?? "") || "OEKO-TEX Standard 100, GOTS Certified Organic"
  );

  const [incoterm, setIncoterm] = useState<import("@prisma/client").Incoterm>(
    draftInquiry?.incoterm || "FOB"
  );
  const [paymentTerms, setPaymentTerms] = useState<string>(
    draftInquiry?.paymentTerms || "Letter of Credit (L/C) at sight / 30 Days TT"
  );
  const [sampleRequirement] = useState<string>(
    String(fields(draftInquiry?.commercialRequirements).sampleRequirement ?? "") || "Proto Sample + Fit Sample + PP Approval"
  );

  // -----------------------------------------------------------------
  // 5. ATTACHMENTS & TECH PACKS
  // -----------------------------------------------------------------
  const [attachments, setAttachments] = useState<{fileName:string;fileSize:number;fileType:string;r2Key:string;visibility:string}[]>(draftInquiry?.attachments || []);
  const [isUploading, setIsUploading] = useState(false);

  // Supplier Toggle Handlers
  const toggleRecipient = (factoryId: string) => {
    setSelectedRecipientIds((prev) =>
      prev.includes(factoryId) ? prev.filter((id) => id !== factoryId) : [...prev, factoryId]
    );
  };

  const handleLookupFactoryByEmail = async () => {
    const trimmed = ownerEmailInput.trim();
    if (!trimmed) {
      setFactoryLookupError("Please enter the factory owner's registered email address.");
      return;
    }
    setFactoryLookupError(null);
    setIsSearchingFactory(true);

    try {
      const res = await lookupFactoryByOwnerEmail(trimmed);
      if (res.error || !res.data) {
        setFactoryLookupError(res.error || "No verified factory found for this email.");
        return;
      }

      const foundOrg = res.data;
      // Add to factories list if not already present
      setFactories((prev) => {
        if (!prev.some((f) => f.id === foundOrg.id)) {
          return [foundOrg, ...prev];
        }
        return prev;
      });

      // Auto-select this factory
      setSelectedRecipientIds((prev) => {
        if (!prev.includes(foundOrg.id)) {
          return [...prev, foundOrg.id];
        }
        return prev;
      });

      setOwnerEmailInput("");
      toast.success(`Factory "${foundOrg.name}" added to recipients!`);
    } catch (err) {
      setFactoryLookupError((err instanceof Error && err.message) || "Failed to search for factory.");
    } finally {
      setIsSearchingFactory(false);
    }
  };

  // Computed total quantity across all styles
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
        sizeBreakdown: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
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

  const handleStyleChange = (index: number, field: keyof StyleLineItem, val: StyleLineItem[keyof StyleLineItem]) => {
    const updated = [...styles];
    updated[index] = { ...updated[index], [field]: val };
    setStyles(updated);
  };

  const handleSizeQtyChange = (styleIndex: number, size: string, qty: number) => {
    const updated = [...styles];
    const currentBreakdown = { ...updated[styleIndex].sizeBreakdown };
    currentBreakdown[size] = qty;
    updated[styleIndex].sizeBreakdown = currentBreakdown;

    const totalFromBreakdown = Object.values(currentBreakdown).reduce((a, b) => a + (Number(b) || 0), 0);
    if (totalFromBreakdown > 0) {
      updated[styleIndex].quantity = totalFromBreakdown;
    }
    setStyles(updated);
  };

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
          signal: AbortSignal.timeout(60000),
          headers: { "Idempotency-Key": crypto.randomUUID() },
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to upload document");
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
    } catch (err) {
      console.error(err);
      toast.error((err instanceof Error && err.message) || "Failed to attach document");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const buildPayload = () => {
    return {
      id: draftInquiry?.id,
      recipientOrgIds: selectedRecipientIds,
      title: title || `${buyerProfile.companyName || "Buyer"} - ${productCategory} RFQ`,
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
    if (selectedRecipientIds.length === 0) {
      toast.error("Please select at least one factory recipient.");
      return;
    }
    setIsSavingDraft(true);
    try {
      const res = await createOrUpdateDraftInquiry(buildPayload());
      if (res.error) throw new Error(res.error);
      toast.success("Draft saved successfully!");
      router.push("/buyer-portal/inquiries");
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to save draft");
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleOpenReview = () => {
    if (selectedRecipientIds.length === 0) {
      toast.error("Please select at least one supplier factory.");
      return;
    }
    if (!title.trim()) {
      toast.error("Please provide an inquiry title.");
      return;
    }
    if (computedTotalQty <= 0) {
      toast.error("Please enter quantities for your product styles.");
      return;
    }
    setShowReviewModal(true);
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    try {
      // 1. Save draft with all recipients
      const saveRes = await createOrUpdateDraftInquiry(buildPayload());
      if (saveRes.error || !saveRes.data) throw new Error(saveRes.error || "Failed to prepare inquiry.");

      // 2. Submit Inquiry
      const submitRes = await submitInquiry(saveRes.data.id);
      if (submitRes.error || !submitRes.data) throw new Error(submitRes.error || "Failed to submit inquiry.");

      toast.success(`Inquiry #${submitRes.data.inquiryNumber} successfully dispatched to ${submitRes.data.recipientCount} supplier(s)!`);
      setShowReviewModal(false);
      router.push("/buyer-portal/inquiries");
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to submit inquiry");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans pb-32">
      {/* Top Header */}
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md md:sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 min-h-16 flex flex-wrap gap-y-3 items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/buyer-portal/inquiries"
              className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-base font-extrabold text-zinc-950">
                {draftInquiry ? `Edit Draft #${draftInquiry.inquiryNumber}` : "Create Apparel RFQ / Sourcing Inquiry"}
              </h1>
              <p className="text-xs text-zinc-500">
                Send specifications to one or multiple supplier factories simultaneously.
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
              onClick={handleOpenReview}
              disabled={isSubmitting || isSavingDraft}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm shadow-emerald-600/20 active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Review & Submit ({selectedRecipientIds.length})
            </button>
          </div>
        </div>
      </header>

      {/* Main Form Content */}
      <main className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {/* Section 1: Target Suppliers (Multiple Factories) */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-100 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
                1
              </div>
              <div>
                <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                  Select Supplier Factories ({selectedRecipientIds.length} Selected)
                </h2>
                <p className="text-xs text-zinc-500">
                  Send this inquiry to one or multiple factories. Each factory receives an isolated RFQ.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold px-2.5 py-1 bg-zinc-100 rounded-lg text-zinc-700">
              Multi-Supplier RFQ
            </span>
          </div>

          <div className="space-y-4">
            {/* Available Verified Factories Checkbox Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {factories.map((f) => {
                const isSelected = selectedRecipientIds.includes(f.id);
                return (
                  <div
                    key={f.id}
                    onClick={() => toggleRecipient(f.id)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected
                        ? "bg-emerald-50/60 border-emerald-500/80 ring-2 ring-emerald-500/10 shadow-xs"
                        : "bg-zinc-50/50 border-zinc-200 hover:border-zinc-300"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center mt-0.5 transition-colors ${
                          isSelected ? "bg-emerald-600 text-white" : "border border-zinc-300 bg-white"
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-950">{f.name}</h4>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {f.location} • {f.productType}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600 shrink-0">
                      Verified
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Connect Factory by Owner Email */}
            <div className="pt-3 border-t border-zinc-100">
              <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                Invite / Connect Another Factory by Owner Email
              </label>
              <div className="flex gap-2">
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
                    placeholder="e.g. owner@garmentfactory.com"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleLookupFactoryByEmail}
                  disabled={isSearchingFactory || !ownerEmailInput.trim()}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-zinc-950 text-white hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  {isSearchingFactory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Add Supplier
                </button>
              </div>
              {factoryLookupError && (
                <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {factoryLookupError}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Header & Commercial Terms */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-100 mb-6">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
              2
            </div>
            <div>
              <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                General RFQ Details & Commercial Requirements
              </h2>
              <p className="text-xs text-zinc-500">
                Specify title, delivery deadlines, currency, and Incoterms.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">
                Inquiry / RFQ Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. SS26 Men's Pique Polo & Heavyweight Fleece Collection"
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Buyer Reference / Season</label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. BUYER-SS26-004"
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Product Category</label>
              <select
                value={productCategory}
                onChange={(e) => setProductCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              >
                <option value="Knitwear">Knitwear / T-Shirts / Polos / Hoodies</option>
                <option value="Woven Garments">Woven Garments / Shirts / Pants</option>
                <option value="Denim & Bottoms">Denim &amp; Bottoms</option>
                <option value="Activewear">Activewear &amp; Performance</option>
                <option value="Outerwear">Outerwear &amp; Jackets</option>
                <option value="Home Textiles">Home Textiles &amp; Towels</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Priority Level</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              >
                <option value="NORMAL">Normal Priority</option>
                <option value="HIGH">High Priority</option>
                <option value="URGENT">Urgent Sourcing</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Quotation Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="PKR">PKR (₨)</option>
                <option value="BDT">BDT (৳)</option>
                <option value="INR">INR (₹)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Required Ex-Factory Date</label>
              <input
                type="date"
                value={requiredExFactoryDate}
                onChange={(e) => setRequiredExFactoryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Target Delivery / Port Arrival</label>
              <input
                type="date"
                value={targetDeliveryDate}
                onChange={(e) => setTargetDeliveryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Incoterms</label>
              <select
                value={incoterm}
                onChange={(e) => setIncoterm(e.target.value as typeof incoterm)}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              >
                <option value="FOB">FOB — Free on Board (Standard)</option>
                <option value="CIF">CIF — Cost, Insurance &amp; Freight</option>
                <option value="DDP">DDP — Delivered Duty Paid</option>
                <option value="EXW">EXW — Ex Works</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Destination Country</label>
              <input
                type="text"
                value={destinationCountry}
                onChange={(e) => setDestinationCountry(e.target.value)}
                placeholder="e.g. United States / Germany"
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Destination Port (Optional)</label>
              <input
                type="text"
                value={destinationPort}
                onChange={(e) => setDestinationPort(e.target.value)}
                placeholder="e.g. Port of Los Angeles / Hamburg"
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700">Payment Terms</label>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="e.g. L/C at sight, 30% advance 70% against BL"
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Multiple Styles & Product Matrix */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
                3
              </div>
              <div>
                <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                  Styles &amp; Apparel Specifications ({styles.length} Styles • {computedTotalQty.toLocaleString()} Pcs)
                </h2>
                <p className="text-xs text-zinc-500">
                  Add multiple garment styles per RFQ with fabric compositions, colors, and size ratios.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddStyle}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" /> Add Another Style
            </button>
          </div>

          <div className="space-y-6">
            {styles.map((style, idx) => (
              <div
                key={idx}
                className="p-5 rounded-2xl border border-zinc-200/90 bg-zinc-50/40 space-y-5 relative"
              >
                {/* Style Top Bar */}
                <div className="flex items-center justify-between pb-3 border-b border-zinc-200/70">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-zinc-950 text-white font-mono font-bold text-xs flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <h3 className="text-xs font-extrabold text-zinc-900">
                      Style #{idx + 1}: {style.buyerStyleCode || `Style ${idx + 1}`}
                    </h3>
                  </div>

                  {styles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStyle(idx)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title="Remove Style"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Buyer Style Code / SKU</label>
                    <input
                      type="text"
                      value={style.buyerStyleCode}
                      onChange={(e) => handleStyleChange(idx, "buyerStyleCode", e.target.value)}
                      placeholder="e.g. POLO-SS26-01"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium text-zinc-900"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Garment / Product Name</label>
                    <input
                      type="text"
                      value={style.productName}
                      onChange={(e) => handleStyleChange(idx, "productName", e.target.value)}
                      placeholder="e.g. Heavyweight Organic French Terry Hoodie"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium text-zinc-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Total Style Quantity (pcs)</label>
                    <input
                      type="number"
                      value={style.quantity}
                      onChange={(e) => handleStyleChange(idx, "quantity", e.target.value ? parseInt(e.target.value) : "")}
                      placeholder="e.g. 5000"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-bold text-emerald-800"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Fabric Composition</label>
                    <input
                      type="text"
                      value={style.fabricComposition}
                      onChange={(e) => handleStyleChange(idx, "fabricComposition", e.target.value)}
                      placeholder="e.g. 100% Combed Ringspun Cotton"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium text-zinc-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Fabric Construction / Type</label>
                    <input
                      type="text"
                      value={style.fabricType}
                      onChange={(e) => handleStyleChange(idx, "fabricType", e.target.value)}
                      placeholder="e.g. Single Jersey / Interlock / Pique"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium text-zinc-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Fabric GSM (Weight)</label>
                    <input
                      type="number"
                      value={style.gsm}
                      onChange={(e) => handleStyleChange(idx, "gsm", e.target.value)}
                      placeholder="e.g. 240"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium text-zinc-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Target Price ({currency})</label>
                    <input
                      type="number"
                      step="0.01"
                      value={style.targetPrice}
                      onChange={(e) => handleStyleChange(idx, "targetPrice", e.target.value ? parseFloat(e.target.value) : "")}
                      placeholder="e.g. 7.50 (Optional)"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium text-zinc-900"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Colorways &amp; Pantone Codes</label>
                    <input
                      type="text"
                      value={style.color}
                      onChange={(e) => handleStyleChange(idx, "color", e.target.value)}
                      placeholder="e.g. Black (19-4008), Vintage Ecru, Forest Green"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium text-zinc-900"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-zinc-700">Garment Fit &amp; Construction Notes</label>
                    <input
                      type="text"
                      value={style.garmentDescription}
                      onChange={(e) => handleStyleChange(idx, "garmentDescription", e.target.value)}
                      placeholder="e.g. Relaxed drop shoulder, 1x1 cotton rib collar, flatlock seams"
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white border border-zinc-200 font-medium text-zinc-900"
                    />
                  </div>
                </div>

                {/* Size & Quantity Breakdown Matrix */}
                <div className="p-3.5 rounded-xl bg-white border border-zinc-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Ruler className="w-3.5 h-3.5 text-zinc-500" /> Size Breakdown Matrix (pcs)
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500">
                      Total: {Object.values(style.sizeBreakdown || {}).reduce((a, b) => a + (Number(b) || 0), 0).toLocaleString()} pcs
                    </span>
                  </div>

                  <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                    {["XS", "S", "M", "L", "XL", "2XL", "3XL"].map((sz) => (
                      <div key={sz} className="space-y-1 text-center">
                        <span className="text-[10px] font-bold font-mono text-zinc-500 block">{sz}</span>
                        <input
                          type="number"
                          value={style.sizeBreakdown[sz] ?? ""}
                          onChange={(e) => handleSizeQtyChange(idx, sz, parseInt(e.target.value) || 0)}
                          placeholder="0"
                          className="w-full text-center px-1.5 py-1.5 rounded-lg text-xs bg-zinc-50 border border-zinc-200 font-medium text-zinc-900"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 4: Tech Packs & Artwork Attachments */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-100 mb-6">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
              4
            </div>
            <div>
              <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                Tech Packs, Measurement Charts &amp; Artwork Attachments
              </h2>
              <p className="text-xs text-zinc-500">
                Upload PDF tech packs, Excel measurement sheets, reference images, and branding assets.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Upload Box */}
            <div className="border-2 border-dashed border-zinc-200 rounded-2xl p-6 text-center hover:border-emerald-500/50 transition-colors bg-zinc-50/50 relative">
              <input
                type="file"
                multiple
                onChange={handleFileUpload}
                disabled={isUploading}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
              />
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-zinc-500 shadow-xs">
                  {isUploading ? <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> : <Upload className="w-5 h-5" />}
                </div>
                <div>
                  <p className="text-xs font-bold text-zinc-900">
                    {isUploading ? "Uploading documents..." : "Click or drag documents to attach"}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Supports PDF tech packs, Excel sheets, PNG/JPG artwork, ZIP specs (up to 25MB)
                  </p>
                </div>
              </div>
            </div>

            {/* Attachments List */}
            {attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {attachments.map((file, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 rounded-xl border border-zinc-200 bg-white shadow-2xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="truncate">
                        <p className="text-xs font-bold text-zinc-900 truncate">{file.fileName}</p>
                        <p className="text-[10px] text-zinc-400 font-mono">
                          {(file.fileSize / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachments(attachments.filter((_, idx) => idx !== i))}
                      className="p-1 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section 5: Additional Buyer Instructions */}
        <section className="bg-white rounded-2xl border border-zinc-200/80 p-6 shadow-xs">
          <div className="flex items-center gap-2.5 pb-4 border-b border-zinc-100 mb-6">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs border border-emerald-200">
              5
            </div>
            <div>
              <h2 className="text-sm font-black text-zinc-950 uppercase tracking-wide">
                Special Instructions &amp; Compliance Notes
              </h2>
              <p className="text-xs text-zinc-500">
                Any specific packaging, labeling, testing, or compliance guidelines for the factories.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. All garments must pass AQL 1.5 final audit. Lab dips required within 7 days of quotation acceptance. Fabric must be pre-shrunk with max 3% residual shrinkage."
              className="w-full p-3.5 rounded-xl text-xs bg-zinc-50 border border-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-medium text-zinc-900 leading-relaxed"
            />
          </div>
        </section>
      </main>

      {/* Review & Submission Confirmation Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-zinc-200 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-zinc-950">Review &amp; Confirm RFQ Submission</h3>
                  <p className="text-xs text-zinc-500">Please verify your inquiry summary before sending.</p>
                </div>
              </div>
              <button
                onClick={() => setShowReviewModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-3 text-xs">
              <div className="flex justify-between pb-2 border-b border-zinc-200/60">
                <span className="text-zinc-500 font-medium">Inquiry Title:</span>
                <span className="font-bold text-zinc-900 text-right truncate max-w-[240px]">{title}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-zinc-200/60">
                <span className="text-zinc-500 font-medium">Target Suppliers:</span>
                <span className="font-bold text-emerald-700">
                  {selectedRecipientIds.length} Factory(ies)
                </span>
              </div>
              <div className="flex justify-between pb-2 border-b border-zinc-200/60">
                <span className="text-zinc-500 font-medium">Styles Included:</span>
                <span className="font-bold text-zinc-900">{styles.length} Style(s)</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-zinc-200/60">
                <span className="text-zinc-500 font-medium">Total Quantity:</span>
                <span className="font-bold text-zinc-900">{computedTotalQty.toLocaleString()} Pcs</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-zinc-200/60">
                <span className="text-zinc-500 font-medium">Incoterm &amp; Currency:</span>
                <span className="font-bold text-zinc-900">{incoterm} • {currency}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-zinc-200/60">
                <span className="text-zinc-500 font-medium">Ex-Factory Deadline:</span>
                <span className="font-bold text-zinc-900">{requiredExFactoryDate || "Not Specified"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 font-medium">Attached Documents:</span>
                <span className="font-bold text-zinc-900">{attachments.length} Document(s)</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 leading-relaxed">
              <span className="font-bold">Multi-tenant Isolation:</span> Each selected factory receives an isolated RFQ instance.
              Factories cannot see each other&apos;s identity, quotations, or pricing.
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 transition-colors"
              >
                Back to Edit
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Confirm &amp; Send RFQ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
