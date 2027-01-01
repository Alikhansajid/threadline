"use client";

type SharedOrder = import("@prisma/client").Prisma.OrderBuyerAccessGetPayload<{
  include: {
    organization: {select:{id:true; name:true; location:true}};
    order: {include:{stages:true;lineItems:{include:{stageProgress:true}}}};
  }
}>;

import {ServerPager,useListRoute} from "@/components/ServerPager";
import {useRouter} from "next/navigation";
import { confirmAction } from "@/lib/confirm-action";
import React, { useState } from "react";
import { Building2, Package, Clock, AlertCircle, Plus, ExternalLink, Edit2, CheckCircle2, Calendar, MapPin, Mail, Phone, Filter, X, ChevronRight, TrendingUp, History, FileText, Search, Sparkles, Check, FileCheck, Layers, Printer, Download, Receipt, ShieldCheck } from "lucide-react";
import { toast } from "react-hot-toast";
import { createExternalFactory, updateExternalFactory, deleteExternalFactory, createExternalOrder, updateExternalOrder, updateExternalOrderStatus, logExternalTracking } from "@/app/actions/portal";
import {
  acceptSharedOrder,
  declineSharedOrder,
  getOrderInvoicesAndDocs,
} from "@/app/actions/buyer";
import { InvoiceViewerModal } from "@/components/InvoiceViewerModal";

interface TrackingEntry {
  id: string;
  stageName: string;
  unitsCompleted: number | null;
  loggedAt: Date | string;
  source: string;
  notes: string | null;
}

interface ExternalFactory {
  id: string;
  factoryName: string;
  contactPerson: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  location: string | null;
  notes: string | null;
  createdAt: Date | string;
  placedOrders?: { id: string; status: string; totalQty: number }[];
}

interface ExternalOrder {
  id: string;
  externalFactoryId: string;
  poNumber: string | null;
  styleDescription: string;
  totalQty: number;
  unitPrice: number | null;
  currency: string;
  deadline: Date | string | null;
  paymentTerms: string | null;
  incoterm: string | null;
  portalUrl: string | null;
  status: string; // PENDING | IN_PRODUCTION | SHIPPED | COMPLETED
  notes: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  externalFactory: ExternalFactory;
  trackingEntries: TrackingEntry[];
}

interface BuyerModeClientProps {
  initialFactories: ExternalFactory[];
  initialOrders: ExternalOrder[];
  stats:{total:number;matched:number;active:number;units:number;due:number;awaiting:number;factories:Record<string,number>};
  pendingSharedOrders?: SharedOrder[];
  acceptedSharedOrders?: SharedOrder[];
}

export function BuyerModeClient({
  initialFactories,
  initialOrders,stats,
  pendingSharedOrders = [],
  acceptedSharedOrders = [],
}: BuyerModeClientProps) {
  const [factories, setFactories] = useState<ExternalFactory[]>(initialFactories);
  const [orders, setOrders] = useState<ExternalOrder[]>(initialOrders);
  const [pendingShares, setPendingShares] = useState(pendingSharedOrders);
  const [acceptedShares, setAcceptedShares] = useState(acceptedSharedOrders);
  const [orderSourceFilter, setOrderSourceFilter] = useState<"ALL" | "SHARED" | "EXTERNAL">("ALL");
  const [respondingAccessId, setRespondingAccessId] = useState<string | null>(null);

  // Selected Shared Order Detail Drawer
  const [selectedSharedOrder, setSelectedSharedOrder] = useState<SharedOrder | null>(null);
  const [sharedOrderDocs, setSharedOrderDocs] = useState<NonNullable<Awaited<ReturnType<typeof getOrderInvoicesAndDocs>>["data"]> | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [activeSharedTab, setActiveSharedTab] = useState<"tracking" | "documents">("tracking");

  // Invoice Viewer Modal state
  const [activeInvoice, setActiveInvoice] = useState<import("@prisma/client").InvoiceRecord | null>(null);
  const [activeInvoiceOrg, setActiveInvoiceOrg] = useState<SharedOrder["organization"] | null>(null);

  const router=useRouter();
  const {params,change,value:searchQuery,draft:searchQueryInput,search:setSearchQuery}=useListRoute();
  const selectedFactoryFilter=params.get("factory")||"ALL";
  const setSelectedFactoryFilter=(v:string)=>change({factory:v==="ALL"?"":v,q:searchQueryInput});
  const [source,setSource]=useState(initialOrders);
  if(source!==initialOrders){
    setSource(initialOrders);setOrders(initialOrders);setFactories(initialFactories);
  }

  // Modals state
  const [isAddFactoryOpen, setIsAddFactoryOpen] = useState(false);
  const [editingFactory, setEditingFactory] = useState<ExternalFactory | null>(null);

  const [isAddOrderOpen, setIsAddOrderOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<ExternalOrder | null>(null);

  const [logTrackingOrder, setLogTrackingOrder] = useState<ExternalOrder | null>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<ExternalOrder | null>(null);

  const handleAcceptSharedOrder = async (accessId: string) => {
    setRespondingAccessId(accessId);
    try {
      const res = await acceptSharedOrder(accessId);
      if (res.error) throw new Error(res.error);
      toast.success("Order accepted! Moved to your active tracking list.");
      const item = pendingShares.find((p) => p.id === accessId);
      if (item) {
        setPendingShares((prev) => prev.filter((p) => p.id !== accessId));
        setAcceptedShares((prev) => [{ ...item, status: "ACCEPTED", acceptedAt: new Date() }, ...prev]);
      }
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to accept order");
    } finally {
      setRespondingAccessId(null);
    }
  };

  const handleDeclineSharedOrder = async (accessId: string) => {
    if (!await confirmAction("Are you sure you want to decline this shared order?", "Decline order", true)) return;
    setRespondingAccessId(accessId);
    try {
      const res = await declineSharedOrder(accessId);
      if (res.error) throw new Error(res.error);
      toast.success("Shared order declined.");
      setPendingShares((prev) => prev.filter((p) => p.id !== accessId));
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to decline order");
    } finally {
      setRespondingAccessId(null);
    }
  };

  const handleOpenSharedOrderDetail = async (share: SharedOrder) => {
    setSharedOrderDocs(null);
    setSelectedSharedOrder(share);
    setActiveSharedTab("tracking");
    setLoadingDocs(true);
    try {
      const res = await getOrderInvoicesAndDocs(share.orderId);
      if (res.success && res.data) {
        setSharedOrderDocs(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch order documents & invoices:", err);
    } finally {
      setLoadingDocs(false);
    }
  };

  const [loading, setLoading] = useState(false);

  // Factory Form State
  const [factoryForm, setFactoryForm] = useState({
    factoryName: "",
    contactPerson: "",
    contactEmail: "",
    contactPhone: "",
    location: "",
    notes: "",
  });

  // Order Form State
  const [orderForm, setOrderForm] = useState({
    externalFactoryId: "",
    poNumber: "",
    styleDescription: "",
    totalQty: "",
    unitPrice: "",
    currency: "USD",
    deadline: "",
    paymentTerms: "",
    incoterm: "",
    portalUrl: "",
    notes: "",
  });

  // Tracking Form State
  const [trackingForm, setTrackingForm] = useState({
    stageName: "",
    unitsCompleted: "",
    notes: "",
    loggedAt: new Date().toISOString().split("T")[0],
  });

  // ───────────────────────────────────────────────────────────────────────────
  // Computed Metrics
  // ───────────────────────────────────────────────────────────────────────────

  const sharedUnits = acceptedShares.reduce((acc, s) => {
    const pcs = s.order?.lineItems?.reduce((sum: number, li) => sum + li.totalQty, 0) || 0;
    return acc + pcs;
  }, 0);
  const totalUnitsOrdered=stats.units+sharedUnits;
  const activeOrdersCount=stats.active+acceptedShares.length;
  const awaitingUpdatesCount=stats.awaiting;
  const upcomingDeadlinesCount=stats.due+acceptedShares.filter(s=>s.order?.deadline && new Date(s.order.deadline).getTime()<=new Date().getTime()+14*86400000).length;
  const filteredOrders=orders;
  const filteredShares = acceptedShares.filter((s) => {
    if (selectedFactoryFilter !== "ALL" && s.organizationId !== selectedFactoryFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchPo = s.order?.poNumber?.toLowerCase().includes(q) || s.order?.buyerName?.toLowerCase().includes(q);
      const matchOrg = s.organization?.name?.toLowerCase().includes(q);
      const matchStyle = s.order?.lineItems?.some((li) => li.styleName?.toLowerCase().includes(q));
      if (!matchPo && !matchOrg && !matchStyle) return false;
    }
    return true;
  });

  // ───────────────────────────────────────────────────────────────────────────
  // Factory Handlers
  // ───────────────────────────────────────────────────────────────────────────
  const openAddFactory = () => {
    setEditingFactory(null);
    setFactoryForm({
      factoryName: "",
      contactPerson: "",
      contactEmail: "",
      contactPhone: "",
      location: "",
      notes: "",
    });
    setIsAddFactoryOpen(true);
  };

  const openEditFactory = (f: ExternalFactory) => {
    setEditingFactory(f);
    setFactoryForm({
      factoryName: f.factoryName,
      contactPerson: f.contactPerson || "",
      contactEmail: f.contactEmail || "",
      contactPhone: f.contactPhone || "",
      location: f.location || "",
      notes: f.notes || "",
    });
    setIsAddFactoryOpen(true);
  };

  const handleSaveFactory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factoryForm.factoryName.trim()) {
      toast.error("Factory name is required");
      return;
    }

    setLoading(true);
    try {
      if (editingFactory) {
        const res = await updateExternalFactory({
          id: editingFactory.id,
          ...factoryForm,
        });
        if (res.error) throw new Error(res.error);
        setFactories((prev) =>
          prev.map((f) => (f.id === editingFactory.id ? { ...f, ...res.data } : f))
        );
        toast.success("External factory updated");
      } else {
        const res = await createExternalFactory(factoryForm);
        if (res.error) throw new Error(res.error);
        if (!res.data) throw new Error("Factory unavailable.");
        const created = res.data;
        setFactories((prev) => [created, ...prev]);
        toast.success("External factory added");
      }
      setIsAddFactoryOpen(false);
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to save factory");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFactory = async (id: string) => {
    if (!await confirmAction("Are you sure you want to delete this factory? Associated orders will also be affected.", "Delete factory", true)) {
      return;
    }
    setLoading(true);
    try {
      const res = await deleteExternalFactory(id);
      if (res.error) throw new Error(res.error);
      setFactories((prev) => prev.filter((f) => f.id !== id));
      router.refresh();
      setOrders((prev) => prev.filter((o) => o.externalFactoryId !== id));
      toast.success("Factory deleted");
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to delete factory");
    } finally {
      setLoading(false);
    }
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Order Handlers
  // ───────────────────────────────────────────────────────────────────────────
  const openAddOrder = () => {
    if (factories.length === 0) {
      toast.error("Please add at least one external factory first");
      setIsAddFactoryOpen(true);
      return;
    }
    setEditingOrder(null);
    setOrderForm({
      externalFactoryId: factories[0]?.id || "",
      poNumber: "",
      styleDescription: "",
      totalQty: "",
      unitPrice: "",
      currency: "USD",
      deadline: "",
      paymentTerms: "",
      incoterm: "",
      portalUrl: "",
      notes: "",
    });
    setIsAddOrderOpen(true);
  };

  const openEditOrder = (order: ExternalOrder) => {
    setEditingOrder(order);
    setOrderForm({
      externalFactoryId: order.externalFactoryId,
      poNumber: order.poNumber || "",
      styleDescription: order.styleDescription,
      totalQty: String(order.totalQty),
      unitPrice: order.unitPrice != null ? String(order.unitPrice) : "",
      currency: order.currency || "USD",
      deadline: order.deadline ? new Date(order.deadline).toISOString().split("T")[0] : "",
      paymentTerms: order.paymentTerms || "",
      incoterm: order.incoterm || "",
      portalUrl: order.portalUrl || "",
      notes: order.notes || "",
    });
    setIsAddOrderOpen(true);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderForm.externalFactoryId) {
      toast.error("Please select a factory");
      return;
    }
    if (!orderForm.styleDescription.trim()) {
      toast.error("Style description is required");
      return;
    }
    const qty = parseInt(orderForm.totalQty, 10);
    if (isNaN(qty) || qty <= 0) {
      toast.error("Please enter a valid total quantity");
      return;
    }

    setLoading(true);
    try {
      if (editingOrder) {
        const res = await updateExternalOrder({
          id: editingOrder.id,
          externalFactoryId: orderForm.externalFactoryId,
          poNumber: orderForm.poNumber,
          styleDescription: orderForm.styleDescription,
          totalQty: qty,
          unitPrice: orderForm.unitPrice ? parseFloat(orderForm.unitPrice) : null,
          currency: orderForm.currency,
          deadline: orderForm.deadline ? new Date(orderForm.deadline) : null,
          paymentTerms: orderForm.paymentTerms,
          incoterm: orderForm.incoterm,
          portalUrl: orderForm.portalUrl,
          notes: orderForm.notes,
        });
        if (res.error) throw new Error(res.error);

        const factory = factories.find((f) => f.id === orderForm.externalFactoryId) || editingOrder.externalFactory;
        const updated = { ...editingOrder, ...res.data, externalFactory: factory };
        router.refresh();
        setOrders((prev) => prev.map((o) => (o.id === editingOrder.id ? updated : o)));
        if (selectedOrderDetail?.id === editingOrder.id) {
          setSelectedOrderDetail(updated);
        }
        toast.success("Order updated");
      } else {
        const res = await createExternalOrder({
          externalFactoryId: orderForm.externalFactoryId,
          poNumber: orderForm.poNumber,
          styleDescription: orderForm.styleDescription,
          totalQty: qty,
          unitPrice: orderForm.unitPrice ? parseFloat(orderForm.unitPrice) : null,
          currency: orderForm.currency,
          deadline: orderForm.deadline ? new Date(orderForm.deadline) : null,
          paymentTerms: orderForm.paymentTerms,
          incoterm: orderForm.incoterm,
          portalUrl: orderForm.portalUrl,
          notes: orderForm.notes,
        });
        if (res.error) throw new Error(res.error);

        const factory = factories.find((f) => f.id === orderForm.externalFactoryId)!;
        if (!res.data) throw new Error("Order unavailable.");
        const created: ExternalOrder = {
          ...res.data,
          externalFactory: factory,
          trackingEntries: [],
        };
        router.refresh();
        setOrders((prev) => [created, ...prev]);
        toast.success("External order placed");
      }
      setIsAddOrderOpen(false);
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to save order");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsReceived = async (orderId: string) => {
    setLoading(true);
    try {
      const res = await updateExternalOrderStatus({
        externalOrderId: orderId,
        status: "COMPLETED",
      });
      if (res.error) throw new Error(res.error);

      router.refresh();
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: "COMPLETED" } : o))
      );
      if (selectedOrderDetail?.id === orderId) {
        setSelectedOrderDetail((prev) => (prev ? { ...prev, status: "COMPLETED" } : null));
      }
      toast.success("Order marked as received & completed!");
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to update status");
    } finally {
      setLoading(false);
    }
  };

  // ───────────────────────────────────────────────────────────────────────────
  // Tracking Handlers
  // ───────────────────────────────────────────────────────────────────────────
  const openLogTracking = (order: ExternalOrder) => {
    setLogTrackingOrder(order);
    setTrackingForm({
      stageName: "",
      unitsCompleted: "",
      notes: "",
      loggedAt: new Date().toISOString().split("T")[0],
    });
  };

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTrackingOrder) return;
    if (!trackingForm.stageName.trim()) {
      toast.error("Stage name is required");
      return;
    }

    setLoading(true);
    try {
      const units = trackingForm.unitsCompleted ? parseInt(trackingForm.unitsCompleted, 10) : null;
      const res = await logExternalTracking({
        externalOrderId: logTrackingOrder.id,
        stageName: trackingForm.stageName,
        unitsCompleted: units,
        notes: trackingForm.notes,
        loggedAt: trackingForm.loggedAt ? new Date(trackingForm.loggedAt) : new Date(),
        source: "MANUAL",
      });
      if (res.error) throw new Error(res.error);

      const newEntry = res.data;
      if (!newEntry) throw new Error("Tracking entry unavailable.");
      const updatedOrders = orders.map((o) => {
        if (o.id === logTrackingOrder.id) {
          const nextStatus = o.status === "PENDING" ? "IN_PRODUCTION" : o.status;
          return {
            ...o,
            status: nextStatus,
            trackingEntries: [newEntry, ...(o.trackingEntries || [])],
          };
        }
        return o;
      });

      router.refresh();
      setOrders(updatedOrders);
      if (selectedOrderDetail?.id === logTrackingOrder.id) {
        const found = updatedOrders.find((o) => o.id === logTrackingOrder.id);
        if (found) setSelectedOrderDetail(found);
      }

      toast.success("Tracking update recorded");
      setLogTrackingOrder(null);
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to log tracking");
    } finally {
      setLoading(false);
    }
  };

  // Status badge styling
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            PENDING
          </span>
        );
      case "IN_PRODUCTION":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            IN PRODUCTION
          </span>
        );
      case "SHIPPED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            SHIPPED
          </span>
        );
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#E2F0CC] text-[#547F24] border border-[#D4E4C1]">
            <CheckCircle2 className="w-3 h-3 text-[#547F24]" />
            COMPLETED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* ─── PAGE TITLE & HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-[#E2F0CC] text-[#547F24] border border-[#D4E4C1] mb-2">
            <Building2 className="w-3.5 h-3.5" />
            <span>Buyer Sourcing Dashboard</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            My Sourcing Orders
          </h1>
          <p className="text-slate-600 text-sm mt-1">
            Orders you&apos;ve placed with external factories and sub-contractors
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openAddFactory}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D4E4C1] bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Building2 className="w-4 h-4 text-[#8BC53D]" />
            <span>Add External Factory</span>
          </button>

          <button
            type="button"
            onClick={openAddOrder}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8BC53D] hover:bg-[#78ab33] text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add External Order</span>
          </button>
        </div>
      </div>

      {/* ─── INCOMING SHARED ORDERS (PENDING ACCEPTANCE) ─── */}
      {pendingShares.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-2 border-amber-400/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500" />
              </span>
              <h2 className="font-extrabold text-slate-900 text-base tracking-tight flex items-center gap-2">
                <span>Incoming Order Invitations</span>
                <span className="bg-amber-100 text-amber-900 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border border-amber-200">
                  {pendingShares.length} Awaiting Acceptance
                </span>
              </h2>
            </div>
            <p className="text-xs text-amber-900/80 font-medium">
              Accept orders below to activate live milestone tracking and access invoices & documentation
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingShares.map((share) => {
              const totalPcs = share.order?.lineItems?.reduce((sum: number, li) => sum + li.totalQty, 0) || 0;
              const styles = share.order?.lineItems?.map((li) => li.styleName).filter(Boolean).join(", ") || "Garment Order";

              return (
                <div
                  key={share.id}
                  className="bg-white rounded-xl p-4 border border-amber-200/90 shadow-xs flex flex-col justify-between gap-3 hover:border-amber-300 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs text-slate-900 truncate">
                        {share.order?.poNumber ? `PO #${share.order.poNumber}` : share.order?.buyerName || "Order"}
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        Threadline Verified
                      </span>
                    </div>

                    <div className="text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                        <Building2 className="w-3.5 h-3.5 text-[#8BC53D] shrink-0" />
                        <span className="truncate">{share.organization?.name}</span>
                        {share.organization?.location && (
                          <span className="text-slate-400 font-normal">({share.organization.location})</span>
                        )}
                      </div>
                      <div className="text-slate-600 truncate">
                        Style: <span className="font-semibold text-slate-800">{styles}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono pt-1 text-slate-500">
                        <span>Quantity: <strong className="text-slate-900">{totalPcs.toLocaleString()} pcs</strong></span>
                        {share.order?.deadline && (
                          <span>Due: {new Date(share.order.deadline).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={respondingAccessId === share.id}
                      onClick={() => handleDeclineSharedOrder(share.id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      Decline
                    </button>

                    <button
                      type="button"
                      disabled={respondingAccessId === share.id}
                      onClick={() => handleAcceptSharedOrder(share.id)}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50 active:scale-95 cursor-pointer"
                    >
                      {respondingAccessId === share.id ? (
                        <span>Accepting...</span>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept Order</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── SUMMARY STATS CARDS ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active Orders */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Orders</p>
            <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{activeOrdersCount}</h3>
            <p className="text-[11px] text-slate-500 mt-1">In pipeline or production</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Package className="w-6 h-6" />
          </div>
        </div>

        {/* Awaiting Updates */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Awaiting Updates</p>
            <h3 className={`text-2xl font-extrabold mt-1 ${awaitingUpdatesCount > 0 ? "text-amber-600" : "text-slate-900"}`}>
              {awaitingUpdatesCount}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">No log in last 7 days</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
        </div>

        {/* Total Units Ordered */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Units Ordered</p>
            <h3 className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalUnitsOrdered.toLocaleString()}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">Across all sourcing orders</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Upcoming Deadlines</p>
            <h3 className="text-2xl font-extrabold text-slate-900 mt-1">
              {upcomingDeadlinesCount}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">Due within 14 days</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ─── EXTERNAL FACTORIES SECTION ─── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#8BC53D]" />
            <h2 className="text-lg font-extrabold text-slate-900">Partner Factories</h2>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
              {factories.length}
            </span>
          </div>
        </div>

        {factories.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#F1F6EA] text-[#547F24] flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">No external factories added yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Add the supplier factories and vendors you outsource to or buy goods from.
            </p>
            <button
              onClick={openAddFactory}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8BC53D] text-white text-xs font-bold hover:bg-[#78ab33] transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Your First Factory</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {factories.map((f) => {
              const activeCount=stats.factories[f.id]??0;
              return (
                <div
                  key={f.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-[#8BC53D] transition-all space-y-3 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-xl bg-[#E2F0CC] text-[#547F24] flex items-center justify-center font-bold text-sm shrink-0">
                          {f.factoryName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm leading-snug">
                            {f.factoryName}
                          </h3>
                          {f.location && (
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                              <span className="truncate">{f.location}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                        {activeCount} active {activeCount === 1 ? "order" : "orders"}
                      </span>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                      {f.contactPerson && (
                        <div className="font-medium text-slate-800">
                          Contact: {f.contactPerson}
                        </div>
                      )}
                      {f.contactEmail && (
                        <div className="flex items-center gap-1.5 text-slate-500">
                          <Mail className="w-3 h-3 text-slate-400" />
                          <span className="truncate">{f.contactEmail}</span>
                        </div>
                      )}
                      {f.contactPhone && (
                        <div className="flex items-center gap-1.5 text-slate-500">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{f.contactPhone}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedFactoryFilter(f.id)}
                      className="text-xs font-bold text-[#547F24] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>View Orders</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditFactory(f)}
                        className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Edit factory"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFactory(f.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                        title="Delete factory"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── ORDERS TABLE SECTION ─── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Package className="w-5 h-5 text-[#8BC53D]" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Sourcing Purchase Orders</h2>
              <p className="text-xs text-slate-500">Track production progress across all suppliers</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Factory Filter */}
            <div className="flex items-center gap-1.5 bg-[#F8FBF4] px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={selectedFactoryFilter}
                onChange={(e) => setSelectedFactoryFilter(e.target.value)}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Factories ({stats.total + acceptedShares.length})</option>
                {factories.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.factoryName}
                  </option>
                ))}
              </select>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search PO or style..."
                value={searchQueryInput}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-[#F8FBF4] border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#8BC53D] w-44"
              />
            </div>
          </div>
        </div>

        {/* Source Filter Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <button
            type="button"
            onClick={() => setOrderSourceFilter("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              orderSourceFilter === "ALL"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All Orders ({stats.total + acceptedShares.length})
          </button>
          <button
            type="button"
            onClick={() => setOrderSourceFilter("SHARED")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              orderSourceFilter === "SHARED"
                ? "bg-[#8BC53D] text-[#011207] shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Live Shared Orders ({acceptedShares.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setOrderSourceFilter("EXTERNAL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              orderSourceFilter === "EXTERNAL"
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            External Orders ({stats.total})
          </button>
        </div>

        {orderSourceFilter!=="SHARED" && <ServerPager total={stats.matched} label="supplier orders"/>}
        {((orderSourceFilter === "ALL" && filteredOrders.length === 0 && filteredShares.length === 0) ||
          (orderSourceFilter === "EXTERNAL" && filteredOrders.length === 0) ||
          (orderSourceFilter === "SHARED" && filteredShares.length === 0)) ? (
          <div className="text-center py-12 space-y-3">
            <Package className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">No orders found</h3>
            <p className="text-xs text-slate-500">
              {stats.total === 0 && acceptedShares.length === 0
                ? "Place your first external order or accept a shared factory order to start tracking procurement."
                : "No orders match the current filter or search criteria."}
            </p>
            {stats.total === 0 && (
              <button
                type="button"
                onClick={openAddOrder}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8BC53D] text-white text-xs font-bold hover:bg-[#78ab33] transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add External Order</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 font-bold uppercase border-b border-slate-200">
                  <th className="px-4 py-3">PO #</th>
                  <th className="px-4 py-3">Factory</th>
                  <th className="px-4 py-3">Style</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Update</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {/* 1. Accepted Live Shared Orders */}
                {(orderSourceFilter === "ALL" || orderSourceFilter === "SHARED") &&
                  filteredShares.map((share) => {
                    const totalPcs =
                      share.order?.lineItems?.reduce((sum: number, li) => sum + li.totalQty, 0) || 0;
                    const styles =
                      share.order?.lineItems?.map((li) => li.styleName).filter(Boolean).slice(0, 2).join(", ") ||
                      "Garment Order";

                    return (
                      <tr
                        key={`share-${share.id}`}
                        className="hover:bg-emerald-50/50 transition-colors group cursor-pointer bg-emerald-50/20"
                        onClick={() => handleOpenSharedOrderDetail(share)}
                      >
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          <div className="flex items-center gap-1.5">
                            <span>{share.order?.poNumber ? `PO #${share.order.poNumber}` : share.order?.buyerName || "PO N/A"}</span>
                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                              LIVE
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#8BC53D]" />
                            <span>{share.organization?.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-[180px] truncate" title={styles}>
                          {styles}
                        </td>
                        <td className="px-4 py-3 font-bold font-mono text-slate-900">
                          {totalPcs.toLocaleString()} pcs
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {share.order?.deadline ? (
                            <span className="flex items-center gap-1 font-mono text-[11px]">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {new Date(share.order.deadline).toLocaleDateString()}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            LIVE TRACKING
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500 text-[11px]">
                          <span className="font-semibold text-slate-800">
                            {share.order?.stages?.length ? `${share.order.stages.length} Production Stages` : "Connected"}
                          </span>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Accepted {share.acceptedAt ? new Date(share.acceptedAt).toLocaleDateString() : "Active"}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenSharedOrderDetail(share)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 transition-all shadow-xs cursor-pointer active:scale-95"
                              title="Track milestones and view invoices"
                            >
                              <FileCheck className="w-3 h-3" />
                              <span>Track & Docs</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                {/* 2. External Sourcing Orders */}
                {(orderSourceFilter === "ALL" || orderSourceFilter === "EXTERNAL") &&
                  filteredOrders.map((order) => {
                  const lastLog = order.trackingEntries?.[0];
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                      onClick={() => setSelectedOrderDetail(order)}
                    >
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {order.poNumber || "N/A"}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {order.externalFactory.factoryName}
                      </td>
                      <td className="px-4 py-3 max-w-[180px] truncate" title={order.styleDescription}>
                        {order.styleDescription}
                      </td>
                      <td className="px-4 py-3 font-bold font-mono">
                        {order.totalQty.toLocaleString()} pcs
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {order.deadline ? (
                          <span className="flex items-center gap-1 font-mono text-[11px]">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {new Date(order.deadline).toLocaleDateString()}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(order.status)}</td>
                      <td className="px-4 py-3 text-slate-500 text-[11px]">
                        {lastLog ? (
                          <div>
                            <span className="font-semibold text-slate-800">{lastLog.stageName}</span>
                            {lastLog.unitsCompleted && (
                              <span className="text-slate-400 ml-1">({lastLog.unitsCompleted}u)</span>
                            )}
                            <div className="text-[10px] text-slate-400 font-mono">
                              {new Date(lastLog.loggedAt).toLocaleDateString()}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">No updates</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Log Update */}
                          <button
                            type="button"
                            onClick={() => openLogTracking(order)}
                            className="px-2.5 py-1 rounded-lg bg-[#E2F0CC] hover:bg-[#D4E4C1] text-[#547F24] font-bold text-[11px] transition-colors cursor-pointer"
                            title="Log Tracking Update"
                          >
                            Log Update
                          </button>

                          {/* Open External Portal */}
                          {order.portalUrl && (
                            <a
                              href={order.portalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] inline-flex items-center gap-1 transition-colors"
                              title="Open supplier's portal link in new tab"
                            >
                              <span>Portal</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}

                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => openEditOrder(order)}
                            className="p-1 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100"
                            title="Edit Order"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Mark as received */}
                          {order.status !== "COMPLETED" && (
                            <button
                              type="button"
                              onClick={() => handleMarkAsReceived(order.id)}
                              className="p-1 text-slate-400 hover:text-[#547F24] rounded-md hover:bg-[#E2F0CC]"
                              title="Mark as Received & Completed"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ─── MODAL: ADD / EDIT EXTERNAL FACTORY ─── */}
      {isAddFactoryOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#8BC53D]" />
                <span>{editingFactory ? "Edit Supplier Factory" : "Add Supplier Factory"}</span>
              </h3>
              <button
                onClick={() => setIsAddFactoryOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFactory} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Factory Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Crescent Knitwear Ltd."
                  value={factoryForm.factoryName}
                  onChange={(e) => setFactoryForm({ ...factoryForm, factoryName: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Mr. Tariq"
                    value={factoryForm.contactPerson}
                    onChange={(e) => setFactoryForm({ ...factoryForm, contactPerson: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Location / City</label>
                  <input
                    type="text"
                    placeholder="e.g. Lahore, PK"
                    value={factoryForm.location}
                    onChange={(e) => setFactoryForm({ ...factoryForm, location: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="sales@supplier.com"
                    value={factoryForm.contactEmail}
                    onChange={(e) => setFactoryForm({ ...factoryForm, contactEmail: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Phone</label>
                  <input
                    type="tel"
                    placeholder="+92 300 1234567"
                    value={factoryForm.contactPhone}
                    onChange={(e) => setFactoryForm({ ...factoryForm, contactPhone: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes / Terms</label>
                <textarea
                  rows={2}
                  placeholder="Specializations, MOQ, terms..."
                  value={factoryForm.notes}
                  onChange={(e) => setFactoryForm({ ...factoryForm, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddFactoryOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl bg-[#8BC53D] hover:bg-[#78ab33] text-white font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {loading ? "Saving..." : editingFactory ? "Save Changes" : "Create Factory"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: ADD / EDIT EXTERNAL ORDER ─── */}
      {isAddOrderOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl my-8 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Package className="w-4 h-4 text-[#8BC53D]" />
                <span>{editingOrder ? "Edit Sourcing Order" : "Place Sourcing Order"}</span>
              </h3>
              <button
                onClick={() => setIsAddOrderOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Select Supplier Factory <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={orderForm.externalFactoryId}
                    onChange={(e) => setOrderForm({ ...orderForm, externalFactoryId: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                  >
                    <option value="">Select factory...</option>
                    {factories.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.factoryName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">PO Number</label>
                  <input
                    type="text"
                    placeholder="e.g. PO-EXT-2026-001"
                    value={orderForm.poNumber}
                    onChange={(e) => setOrderForm({ ...orderForm, poNumber: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Style Description <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 100% Cotton French Terry Heavyweight Hoodie"
                  value={orderForm.styleDescription}
                  onChange={(e) => setOrderForm({ ...orderForm, styleDescription: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Total Qty <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 2500"
                    value={orderForm.totalQty}
                    onChange={(e) => setOrderForm({ ...orderForm, totalQty: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D] font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Unit Price</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 6.50"
                    value={orderForm.unitPrice}
                    onChange={(e) => setOrderForm({ ...orderForm, unitPrice: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D] font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Currency</label>
                  <select
                    value={orderForm.currency}
                    onChange={(e) => setOrderForm({ ...orderForm, currency: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D] font-bold"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="PKR">PKR (₨)</option>
                    <option value="BDT">BDT (৳)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Delivery Deadline <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={orderForm.deadline}
                    onChange={(e) => setOrderForm({ ...orderForm, deadline: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D] font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Incoterm</label>
                  <input
                    type="text"
                    placeholder="e.g. FOB Karachi / CIF"
                    value={orderForm.incoterm}
                    onChange={(e) => setOrderForm({ ...orderForm, incoterm: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Payment Terms</label>
                <input
                  type="text"
                  placeholder="e.g. 30% Advance, 70% against BL copy"
                  value={orderForm.paymentTerms}
                  onChange={(e) => setOrderForm({ ...orderForm, paymentTerms: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Supplier Portal URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://supplier.com/buyer/tracking/abc123"
                  value={orderForm.portalUrl}
                  onChange={(e) => setOrderForm({ ...orderForm, portalUrl: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D] font-mono text-[11px]"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">
                  If the supplier provides their own tracking link (Threadline or external), paste it here.
                </p>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes</label>
                <textarea
                  rows={2}
                  placeholder="Fabric specs, GSM, tolerance guidelines..."
                  value={orderForm.notes}
                  onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddOrderOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl bg-[#8BC53D] hover:bg-[#78ab33] text-white font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {loading ? "Saving..." : editingOrder ? "Save Changes" : "Place Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: LOG TRACKING UPDATE ─── */}
      {logTrackingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#8BC53D]" />
                  <span>Log Tracking Update</span>
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  PO: {logTrackingOrder.poNumber || "N/A"} ({logTrackingOrder.externalFactory.factoryName})
                </p>
              </div>
              <button
                onClick={() => setLogTrackingOrder(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTracking} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Stage Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cutting, Stitching, Washing, Packing, Shipped"
                  value={trackingForm.stageName}
                  onChange={(e) => setTrackingForm({ ...trackingForm, stageName: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Units Completed</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 500"
                    value={trackingForm.unitsCompleted}
                    onChange={(e) => setTrackingForm({ ...trackingForm, unitsCompleted: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D] font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date Logged</label>
                  <input
                    type="date"
                    required
                    value={trackingForm.loggedAt}
                    onChange={(e) => setTrackingForm({ ...trackingForm, loggedAt: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Notes / Factory Update</label>
                <textarea
                  rows={3}
                  placeholder="Summary of communication with factory or inspection findings..."
                  value={trackingForm.notes}
                  onChange={(e) => setTrackingForm({ ...trackingForm, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F8FBF4] border border-slate-200 rounded-xl focus:outline-none focus:border-[#8BC53D]"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setLogTrackingOrder(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl bg-[#8BC53D] hover:bg-[#78ab33] text-white font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {loading ? "Recording..." : "Record Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── DRAWER / MODAL: ORDER DETAIL TIMELINE ─── */}
      {selectedOrderDetail && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-end p-0 sm:p-4">
          <div className="bg-white h-full sm:h-auto sm:max-h-[90vh] w-full sm:max-w-2xl sm:rounded-2xl border-l sm:border border-slate-200 p-6 space-y-6 shadow-2xl overflow-y-auto flex flex-col justify-between animate-in slide-in-from-right duration-200">
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[#547F24] bg-[#E2F0CC] px-2 py-0.5 rounded-full">
                      PO: {selectedOrderDetail.poNumber || "N/A"}
                    </span>
                    {getStatusBadge(selectedOrderDetail.status)}
                  </div>
                  <h2 className="text-xl font-extrabold text-slate-900 mt-2">
                    {selectedOrderDetail.styleDescription}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    Supplier: <strong className="text-slate-800">{selectedOrderDetail.externalFactory.factoryName}</strong>
                  </p>
                </div>

                <button
                  onClick={() => setSelectedOrderDetail(null)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Order Key Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 font-bold block">TOTAL QTY</span>
                  <span className="text-slate-900 font-extrabold font-mono text-sm">
                    {selectedOrderDetail.totalQty.toLocaleString()} pcs
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block">UNIT PRICE</span>
                  <span className="text-slate-900 font-extrabold font-mono text-sm">
                    {selectedOrderDetail.unitPrice != null
                      ? `${selectedOrderDetail.currency} ${selectedOrderDetail.unitPrice.toFixed(2)}`
                      : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block">DEADLINE</span>
                  <span className="text-slate-900 font-semibold font-mono text-xs">
                    {selectedOrderDetail.deadline
                      ? new Date(selectedOrderDetail.deadline).toLocaleDateString()
                      : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block">INCOTERM</span>
                  <span className="text-slate-900 font-semibold text-xs">
                    {selectedOrderDetail.incoterm || "—"}
                  </span>
                </div>
              </div>

              {/* Portal Live Link / Iframe */}
              {selectedOrderDetail.portalUrl && (
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-bold text-blue-950">
                        Live Supplier Tracking Portal
                      </span>
                    </div>
                    <a
                      href={selectedOrderDetail.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-xs"
                    >
                      <span>Open Live Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="border border-blue-200 rounded-lg overflow-hidden bg-white h-48 relative">
                    <iframe
                      src={selectedOrderDetail.portalUrl}
                      title="Buyer Portal"
                      className="w-full h-full border-0"
                      sandbox="allow-scripts allow-same-origin"
                    />
                  </div>
                </div>
              )}

              {/* Vertical Tracking Timeline */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <History className="w-4 h-4 text-[#8BC53D]" />
                    <span>Production Tracking Timeline</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => openLogTracking(selectedOrderDetail)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#547F24] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log Entry</span>
                  </button>
                </div>

                {(!selectedOrderDetail.trackingEntries || selectedOrderDetail.trackingEntries.length === 0) ? (
                  <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                    No tracking updates logged yet for this order.
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#D4E4C1]">
                    {selectedOrderDetail.trackingEntries.map((entry) => (
                      <div key={entry.id} className="relative space-y-1 text-xs">
                        <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-[#8BC53D] ring-4 ring-white" />
                        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 text-sm">
                              {entry.stageName}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {new Date(entry.loggedAt).toLocaleDateString()}
                            </span>
                          </div>

                          {entry.unitsCompleted != null && (
                            <div className="text-[11px] text-[#547F24] font-bold">
                              Units Completed: {entry.unitsCompleted.toLocaleString()} pcs
                            </div>
                          )}

                          {entry.notes && (
                            <p className="text-slate-600 text-xs leading-relaxed bg-slate-50 p-2 rounded-lg mt-1 border border-slate-100">
                              {entry.notes}
                            </p>
                          )}

                          <div className="text-[10px] text-slate-400 font-mono pt-1">
                            Source: {entry.source}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedOrderDetail(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    openEditOrder(selectedOrderDetail);
                    setSelectedOrderDetail(null);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
                >
                  Edit Order
                </button>

                {selectedOrderDetail.status !== "COMPLETED" && (
                  <button
                    type="button"
                    onClick={() => handleMarkAsReceived(selectedOrderDetail.id)}
                    className="px-4 py-2 rounded-xl bg-[#8BC53D] hover:bg-[#78ab33] text-white text-xs font-bold transition-all shadow-xs"
                  >
                    Mark as Received
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── SHARED ORDER LIVE TRACKING & DOCUMENTS DRAWER ─── */}
      {selectedSharedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setSelectedSharedOrder(null)}
        >
          <div
            className="w-full max-w-2xl bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-6 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6">
              {/* Header */}
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-base font-extrabold text-slate-900">
                      {selectedSharedOrder.order?.poNumber
                        ? `PO #${selectedSharedOrder.order.poNumber}`
                        : selectedSharedOrder.order?.buyerName || "Production Order"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Threadline Verified</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <Building2 className="w-3.5 h-3.5 text-[#8BC53D]" />
                    <span className="font-bold text-slate-800">{selectedSharedOrder.organization?.name}</span>
                    {selectedSharedOrder.organization?.location && (
                      <span className="text-slate-400">({selectedSharedOrder.organization.location})</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedSharedOrder(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tab Navigation: Tracking vs Documents */}
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <button
                  type="button"
                  onClick={() => setActiveSharedTab("tracking")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    activeSharedTab === "tracking"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-[#8BC53D]" />
                  <span>Live Production Tracking</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSharedTab("documents")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    activeSharedTab === "documents"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-blue-500" />
                  <span>Invoices & Documentation</span>
                  {sharedOrderDocs && sharedOrderDocs.invoices.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-blue-100 text-blue-800 font-mono">
                      {sharedOrderDocs.invoices.length}
                    </span>
                  )}
                </button>
              </div>

              {/* TAB 1: Live Production Tracking */}
              {activeSharedTab === "tracking" && (
                <div className="space-y-6">
                  {/* Order Overview Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="bg-[#F8FBF4] p-3 rounded-xl border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Total Order Units
                      </span>
                      <span className="text-base font-extrabold text-slate-900 mt-0.5 block font-mono">
                        {(
                          selectedSharedOrder.order?.lineItems?.reduce(
                            (s: number, li) => s + li.totalQty,
                            0
                          ) || 0
                        ).toLocaleString()}{" "}
                        pcs
                      </span>
                    </div>

                    <div className="bg-[#F8FBF4] p-3 rounded-xl border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Target Delivery
                      </span>
                      <span className="text-base font-extrabold text-slate-900 mt-0.5 block font-mono">
                        {selectedSharedOrder.order?.deadline
                          ? new Date(selectedSharedOrder.order.deadline).toLocaleDateString()
                          : "—"}
                      </span>
                    </div>

                    <div className="bg-[#F8FBF4] p-3 rounded-xl border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Pipeline Stages
                      </span>
                      <span className="text-base font-extrabold text-[#547F24] mt-0.5 block font-mono">
                        {selectedSharedOrder.order?.stages?.length || 0} Stages
                      </span>
                    </div>
                  </div>

                  {/* Production Stage Pipeline */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#8BC53D]" />
                      <span>Production Stage Progress</span>
                    </h4>

                    {selectedSharedOrder.order?.stages && selectedSharedOrder.order.stages.length > 0 ? (
                      <div className="space-y-3">
                        {selectedSharedOrder.order.stages.map((stage, idx: number) => {
                          const totalUnits =
                            selectedSharedOrder.order?.lineItems?.reduce(
                              (s: number, li) => s + li.totalQty,
                              0
                            ) || 0;

                          const completedUnits =
                            selectedSharedOrder.order?.lineItems?.reduce((sum: number, li) => {
                              const prog = li.stageProgress?.filter(
                                (sp) => sp.orderStageId === stage.id
                              );
                              const itemCompleted = prog?.reduce(
                                (pSum: number, p) => pSum + (p.quantity || 0),
                                0
                              ) || 0;
                              return sum + itemCompleted;
                            }, 0) || 0;

                          const pct = totalUnits > 0 ? Math.min(100, Math.round((completedUnits / totalUnits) * 100)) : 0;

                          return (
                            <div
                              key={stage.id}
                              className="p-3 rounded-xl border border-slate-200 bg-white space-y-2 shadow-xs"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-[10px] font-mono">
                                    {idx + 1}
                                  </span>
                                  <span className="font-bold text-slate-900">{stage.name}</span>
                                </div>
                                <span className="font-mono text-[11px] font-bold text-slate-700">
                                  {completedUnits.toLocaleString()} / {totalUnits.toLocaleString()} pcs ({pct}%)
                                </span>
                              </div>

                              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-[#8BC53D] rounded-full transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-4 bg-slate-50 rounded-xl text-center text-xs text-slate-500">
                        No production stages configured yet.
                      </div>
                    )}
                  </div>

                  {/* Line Items Breakdown */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-blue-600" />
                      <span>Order Line Items & Garment Styles</span>
                    </h4>

                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                          <tr>
                            <th className="px-3 py-2">Style / Code</th>
                            <th className="px-3 py-2 text-right">Quantity</th>
                            <th className="px-3 py-2 text-right">Unit Price</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium">
                          {selectedSharedOrder.order?.lineItems?.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-50/50">
                              <td className="px-3 py-2.5">
                                <div className="font-bold text-slate-900">{item.styleName || "Standard Style"}</div>
                                {item.itemCode && (
                                  <div className="text-[10px] font-mono text-slate-400">
                                    Code: {item.itemCode}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                                {item.totalQty.toLocaleString()} pcs
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                                {item.unitPrice ? `$${Number(item.unitPrice).toFixed(2)}` : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Invoices & Documentation */}
              {activeSharedTab === "documents" && (
                <div className="space-y-6">
                  {loadingDocs ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Loading order documentation & invoices...
                    </div>
                  ) : (
                    <>
                      {/* Invoices Section */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                            <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Supplier Commercial Invoices</span>
                          </h4>
                          <span className="text-[10px] font-mono text-slate-400">
                            {sharedOrderDocs?.invoices?.length || 0} Invoices Available
                          </span>
                        </div>

                        {!sharedOrderDocs?.invoices || sharedOrderDocs.invoices.length === 0 ? (
                          <div className="p-6 bg-slate-50 rounded-xl text-center text-xs text-slate-500 border border-dashed border-slate-200">
                            No invoices generated for this order yet.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {sharedOrderDocs.invoices.map((inv) => (
                              <div
                                key={inv.id}
                                className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between gap-4 shadow-xs"
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-bold text-sm text-slate-900">
                                      {inv.invoiceNumber}
                                    </span>
                                    <span
                                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                                        inv.status === "PAID"
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          : inv.status === "SENT"
                                          ? "bg-blue-50 text-blue-700 border-blue-200"
                                          : "bg-slate-100 text-slate-700 border-slate-200"
                                      }`}
                                    >
                                      {inv.status}
                                    </span>
                                  </div>

                                  <div className="text-xs text-slate-500 font-mono flex items-center gap-3">
                                    <span>
                                      Issued: {new Date(inv.createdAt).toLocaleDateString()}
                                    </span>
                                    {inv.dueDate && (
                                      <span>
                                        Due: {new Date(inv.dueDate).toLocaleDateString()}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="text-right space-y-1">
                                  <div className="font-mono font-bold text-sm text-slate-900">
                                    ${Number(inv.total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} {inv.currency || "USD"}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveInvoice(inv);
                                      setActiveInvoiceOrg(selectedSharedOrder.organization);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8BC53D] hover:bg-[#78ab33] text-white text-xs font-bold shadow-xs active:scale-95 cursor-pointer"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                    <span>View / Print</span>
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Shared Order Documents */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-blue-600" />
                          <span>Order Documents & Tech Packs</span>
                        </h4>

                        {!sharedOrderDocs?.documents || sharedOrderDocs.documents.length === 0 ? (
                          <div className="p-6 bg-slate-50 rounded-xl text-center text-xs text-slate-500 border border-dashed border-slate-200">
                            No shared files uploaded for this order.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {sharedOrderDocs.documents.map((doc) => {
                              const downloadUrl = doc.id
                                ? `/api/documents/${doc.id}`
                                : doc.r2Key?.startsWith("http")
                                ? doc.r2Key
                                : `/uploads/${doc.r2Key}`;

                              return (
                                <div
                                  key={doc.id}
                                  className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3 text-xs"
                                >
                                  <div className="flex items-center gap-2 truncate">
                                    <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                                    <div>
                                      <div className="font-semibold text-slate-800 truncate">
                                        {doc.fileName}
                                      </div>
                                      <div className="text-[10px] text-slate-400 font-mono">
                                        {new Date(doc.uploadedAt || doc.createdAt).toLocaleDateString()}
                                      </div>
                                    </div>
                                  </div>

                                  <a
                                    href={downloadUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-bold text-slate-700 transition-colors shrink-0 cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download</span>
                                  </a>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Packing Lists */}
                      {sharedOrderDocs?.packingLists && sharedOrderDocs.packingLists.length > 0 && (
                        <div className="space-y-3">
                          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                            <Package className="w-3.5 h-3.5 text-purple-600" />
                            <span>Packing Lists & Cartons</span>
                          </h4>

                          <div className="space-y-2">
                            {sharedOrderDocs.packingLists.map((pl) => (
                              <div
                                key={pl.id}
                                className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1"
                              >
                                <div className="flex justify-between font-bold text-slate-800">
                                  <span>Packing List #{pl.packingListNumber || pl.id.slice(-6)}</span>
                                  <span>{pl.cartons?.length || 0} Cartons</span>
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  Gross: {pl.totalGrossWeightKg || 0} kg | Net: {pl.totalNetWeightKg || 0} kg | CBM: {pl.totalCbm || 0}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedSharedOrder(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>

              <div className="text-xs font-mono text-slate-400">
                Managed via Threadline Portal
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── INVOICE VIEWER MODAL ─── */}
      {activeInvoice && (
        <InvoiceViewerModal
          invoice={activeInvoice}
          organization={activeInvoiceOrg}
          onClose={() => {
            setActiveInvoice(null);
            setActiveInvoiceOrg(null);
          }}
        />
      )}
    </div>
  );
}
