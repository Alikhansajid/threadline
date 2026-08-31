"use client";

import { useState, useEffect, useTransition, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { saveBuyerProfileAction, acceptSharedOrder, declineSharedOrder } from "@/app/actions/buyer";
import { signOut } from "next-auth/react";
import { toast } from "react-hot-toast";
import {
  Building2,
  MapPin,
  ChevronDown,
  ChevronUp,
  Clock,
  RefreshCw,
  ShoppingBag,
  LogOut,
  Edit3,
  X,
  CheckCircle2,
  Loader2,
  Phone,
  Globe,
  User as UserIcon,
  Package,
  Hexagon,
  Sparkles,
  Search,
  Filter,
  ArrowRight,
  ExternalLink,
  SlidersHorizontal,
  Check,
  ShieldCheck,
} from "lucide-react";
import { relativeTime } from "@/lib/relativeTime";
import { recordBuyerView } from "@/app/actions/recordBuyerView";
import { PortalToggle } from "@/components/PortalToggle";

const FILTER_OPTIONS = [
  { id: "all", label: "All Statuses & Deadlines", icon: Filter, color: "text-zinc-500" },
  { id: "due-7", label: "Due in 7 Days", icon: Clock, color: "text-amber-500", badge: "Urgent" },
  { id: "due-14", label: "Due in 14 Days", icon: Clock, color: "text-amber-400" },
  { id: "due-1month", label: "Due in 1 Month (30 Days)", icon: Clock, color: "text-emerald-500" },
  { id: "due-2month", label: "Due in 2 Months (60 Days)", icon: Clock, color: "text-emerald-600" },
  { id: "completed", label: "Completed (100%)", icon: CheckCircle2, color: "text-emerald-500" },
  { id: "overdue", label: "Overdue", icon: Clock, color: "text-red-500", badge: "Overdue" },
];

interface Props {
  groupedByOrg: any;
  buyerProfile: {
    id: string;
    userId: string;
    email: string;
    companyName: string;
    firstName: string;
    lastName: string;
    phone: string;
    country: string;
    location: string;
    businessType: string;
  };
  totalOrders: number;
  totalSuppliers: number;
  pendingOrders?: any[];
  hasFactoryOrg?: boolean;
  userRole?: string | null;
  orgName?: string;
}

export default function BuyerPortalClient({
  groupedByOrg,
  buyerProfile,
  totalOrders,
  totalSuppliers,
  pendingOrders = [],
  hasFactoryOrg,
  userRole,
  orgName,
}: Props) {
  const router = useRouter();
  const [pendingShares, setPendingShares] = useState<any[]>(pendingOrders);
  const [respondingAccessId, setRespondingAccessId] = useState<string | null>(null);

  const handleAcceptSharedOrder = async (accessId: string) => {
    setRespondingAccessId(accessId);
    try {
      const res = await acceptSharedOrder(accessId);
      if (res.error) throw new Error(res.error);
      toast.success("Order accepted! Refreshing pipeline...");
      setPendingShares((prev) => prev.filter((p) => p.id !== accessId));
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to accept order");
    } finally {
      setRespondingAccessId(null);
    }
  };

  const handleDeclineSharedOrder = async (accessId: string) => {
    if (!confirm("Are you sure you want to decline this shared order?")) return;
    setRespondingAccessId(accessId);
    try {
      const res = await declineSharedOrder(accessId);
      if (res.error) throw new Error(res.error);
      toast.success("Shared order declined.");
      setPendingShares((prev) => prev.filter((p) => p.id !== accessId));
    } catch (err: any) {
      toast.error(err.message || "Failed to decline order");
    } finally {
      setRespondingAccessId(null);
    }
  };

  const [expandedOrders, setExpandedOrders] = useState<{ [orderId: string]: boolean }>({});
  const [, setTick] = useState(0);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterTimeframe, setFilterTimeframe] = useState<
    "all" | "completed" | "due-7" | "due-14" | "due-1month" | "due-2month" | "overdue"
  >("all");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterDropdownRef = useRef<HTMLDivElement>(null);

  // User Profile Dropdown state
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Edit Profile Modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [companyName, setCompanyName] = useState(buyerProfile.companyName);
  const [firstName, setFirstName] = useState(buyerProfile.firstName);
  const [lastName, setLastName] = useState(buyerProfile.lastName);
  const [phone, setPhone] = useState(buyerProfile.phone);
  const [country, setCountry] = useState(buyerProfile.country);
  const [location, setLocation] = useState(buyerProfile.location);
  const [businessType, setBusinessType] = useState(buyerProfile.businessType || "Brand / Retailer");
  const [isPending, startTransition] = useTransition();
  const [modalMessage, setModalMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 300ms Debounce for Search Query
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim().toLowerCase());
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const toggleExpand = (orderId: string) => {
    setExpandedOrders((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  // Record buyer views on mount
  useEffect(() => {
    const allOrderIds: string[] = [];
    for (const { items } of Object.values(groupedByOrg) as any[]) {
      for (const { order } of items) {
        allOrderIds.push(order.id);
      }
    }
    allOrderIds.forEach((id) => recordBuyerView(id));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Refresh relative time display every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(interval);
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setModalMessage({ type: "error", text: "Company / Brand Name is required." });
      return;
    }
    setModalMessage(null);

    startTransition(async () => {
      const res = await saveBuyerProfileAction({
        companyName,
        firstName,
        lastName,
        phone,
        country,
        location,
        businessType,
      });

      if (res?.error) {
        setModalMessage({ type: "error", text: res.error });
      } else {
        setModalMessage({ type: "success", text: "Buyer profile updated successfully!" });
        setTimeout(() => {
          setShowEditModal(false);
          setModalMessage(null);
          router.refresh();
        }, 1200);
      }
    });
  };

  // Filter & Search computation
  const filteredGroupedByOrg = useMemo(() => {
    const now = new Date();
    const result: { [orgId: string]: { org: any; items: any[] } } = {};

    for (const [orgId, { org, items }] of Object.entries(groupedByOrg) as any[]) {
      const matchingItems = items.filter(({ order }: any) => {
        const poText = (order.poNumber || "").toLowerCase();
        const orgNameText = (org.name || "").toLowerCase();
        const buyerNameText = (order.buyerName || "").toLowerCase();
        const stylesText = order.lineItems
          ? order.lineItems.map((li: any) => (li.styleName || "").toLowerCase()).join(" ")
          : "";

        // Search Match
        const matchesSearch =
          !debouncedSearch ||
          poText.includes(debouncedSearch) ||
          orgNameText.includes(debouncedSearch) ||
          buyerNameText.includes(debouncedSearch) ||
          stylesText.includes(debouncedSearch);

        if (!matchesSearch) return false;

        // Progress Calculation
        const totalUnits = order.lineItems.reduce((acc: number, item: any) => acc + item.totalQty, 0);
        let completedUnits = 0;
        order.lineItems.forEach((item: any) => {
          const finalStage = order.stages[order.stages.length - 1];
          if (finalStage) {
            const finalLogs = item.stageProgress.filter((p: any) => p.orderStageId === finalStage.id);
            const itemDone = finalLogs.reduce((sum: number, l: any) => sum + l.quantity, 0);
            completedUnits += Math.min(itemDone, item.totalQty);
          }
        });
        const percentComplete = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;
        const deadlineDate = new Date(order.deadline);
        const daysLeft = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 3600 * 24));

        // Filter Timeframe Match
        if (filterTimeframe === "completed") return percentComplete === 100;
        if (filterTimeframe === "overdue") return percentComplete < 100 && daysLeft < 0;
        if (filterTimeframe === "due-7") return percentComplete < 100 && daysLeft >= 0 && daysLeft <= 7;
        if (filterTimeframe === "due-14") return percentComplete < 100 && daysLeft >= 0 && daysLeft <= 14;
        if (filterTimeframe === "due-1month") return percentComplete < 100 && daysLeft >= 0 && daysLeft <= 30;
        if (filterTimeframe === "due-2month") return percentComplete < 100 && daysLeft >= 0 && daysLeft <= 60;

        return true;
      });

      if (matchingItems.length > 0) {
        result[orgId] = { org, items: matchingItems };
      }
    }

    return result;
  }, [groupedByOrg, debouncedSearch, filterTimeframe]);

  const displayedOrdersCount = useMemo(() => {
    return Object.values(filteredGroupedByOrg).reduce((acc, { items }) => acc + items.length, 0);
  }, [filteredGroupedByOrg]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 font-sans relative selection:bg-emerald-500/20 selection:text-emerald-900">
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e5e7eb0a_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb0a_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />

      {/* Header Bar */}
      <header className="w-full border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4 flex-wrap">
          
          {/* Logo & Portal Badge */}
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-[1px] shadow-sm">
                <div className="w-full h-full bg-white rounded-[11px] flex items-center justify-center">
                  <img src="/favicon.jpeg" alt="Threadline" className="w-5 h-5 rounded-md object-contain" />
                </div>
              </div>
              <span className="text-xl font-extrabold tracking-tight text-zinc-950 group-hover:text-emerald-600 transition-colors">
                Threadline
              </span>
            </Link>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
              Buyer Portal
            </span>

            {/* Navigation Tabs */}
            <nav className="flex items-center gap-1 bg-zinc-100/90 p-1 rounded-xl border border-zinc-200/80 ml-6 hidden md:flex">
              <Link
                href="/buyer-portal"
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-zinc-900 shadow-xs border border-zinc-200/70"
              >
                Orders & Production
              </Link>
              <Link
                href="/buyer-portal/inquiries"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 hover:text-zinc-950 transition-colors"
              >
                My Inquiries / RFQs
              </Link>
            </nav>
          </div>

          {/* Portal Mode Toggle & User Profile Dropdown */}
          <div className="flex items-center gap-3 ml-auto relative" ref={profileDropdownRef}>
            {hasFactoryOrg && (
              <div className="hidden sm:block">
                <PortalToggle role={userRole} />
              </div>
            )}

            <button
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className={`flex items-center gap-3 pl-2 pr-4 py-1.5 rounded-full border transition-all shadow-sm cursor-pointer ${
                isProfileOpen
                  ? "bg-emerald-50 border-emerald-200 ring-2 ring-emerald-500/20"
                  : "bg-white border-zinc-200/90 hover:bg-zinc-50 hover:border-emerald-300"
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-xs shadow-inner">
                {buyerProfile.firstName ? buyerProfile.firstName.charAt(0).toUpperCase() : buyerProfile.email.charAt(0).toUpperCase()}
              </div>
              <div className="text-left hidden sm:block max-w-[120px]">
                <p className="text-xs font-bold text-zinc-950 truncate">
                  {buyerProfile.firstName || buyerProfile.lastName ? `${buyerProfile.firstName} ${buyerProfile.lastName}`.trim() : buyerProfile.email}
                </p>
                <p className="text-[10px] text-emerald-700 font-semibold truncate uppercase tracking-wider">
                  {orgName || buyerProfile.companyName}
                </p>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${isProfileOpen ? "rotate-180 text-emerald-600" : ""}`} />
            </button>

            {/* Profile Dropdown Menu */}
            {isProfileOpen && (
              <div className="absolute top-full right-0 mt-2 w-64 bg-white border border-zinc-200/90 rounded-2xl shadow-xl z-50 overflow-hidden transform origin-top-right transition-all animate-in fade-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-zinc-100 bg-zinc-50/50">
                  <p className="text-sm font-bold text-zinc-950 truncate">
                    {buyerProfile.firstName || buyerProfile.lastName ? `${buyerProfile.firstName} ${buyerProfile.lastName}`.trim() : buyerProfile.email}
                  </p>
                  <p className="text-xs text-zinc-500 truncate mt-0.5">{buyerProfile.email}</p>
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-100/50 border border-emerald-200/50 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                    {buyerProfile.companyName}
                  </div>
                </div>
                
                <div className="p-1.5 space-y-0.5">
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      setShowEditModal(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                    <span>Edit Profile Settings</span>
                  </button>
                  
                  <div className="h-px bg-zinc-100 my-1 mx-2" />
                  
                  <button
                    onClick={() => signOut({ callbackUrl: "/sign-in" })}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-10 space-y-8 relative z-10">
        
        {/* Title & Toolbar Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 mb-2">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              <span>Live Production Telemetry</span>
            </div>
            <h1 className="text-3xl font-extrabold text-zinc-950 tracking-tight">Active Production Orders</h1>
            <p className="text-zinc-500 text-sm mt-1 font-mono">
              Showing {displayedOrdersCount} of {totalOrders} order{totalOrders !== 1 ? "s" : ""} across {totalSuppliers}{" "}
              supplier{totalSuppliers !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {/* ─── INCOMING SHARED ORDERS (PENDING ACCEPTANCE) ─── */}
        {pendingShares.length > 0 && (
          <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-2 border-amber-400/80 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500" />
                </span>
                <h2 className="font-extrabold text-zinc-950 text-base tracking-tight flex items-center gap-2">
                  <span>Incoming Order Invitations</span>
                  <span className="bg-amber-100 text-amber-900 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border border-amber-200">
                    {pendingShares.length} Awaiting Acceptance
                  </span>
                </h2>
              </div>
              <p className="text-xs text-amber-900/80 font-medium">
                Review and accept orders to activate live tracking and unlock invoices & documentation
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {pendingShares.map((share) => {
                const totalPcs = share.order?.lineItems?.reduce((sum: number, li: any) => sum + li.totalQty, 0) || 0;
                const styles = share.order?.lineItems?.map((li: any) => li.styleName).filter(Boolean).join(", ") || "Garment Order";

                return (
                  <div
                    key={share.id}
                    className="bg-white rounded-2xl p-4 border border-amber-200/90 shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-zinc-950 truncate">
                          {share.order?.poNumber ? `PO #${share.order.poNumber}` : share.order?.buyerName || "Order"}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                          Threadline Verified
                        </span>
                      </div>

                      <div className="text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-zinc-950">
                          <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{share.organization?.name}</span>
                          {share.organization?.location && (
                            <span className="text-zinc-400 font-normal">({share.organization.location})</span>
                          )}
                        </div>
                        <div className="text-zinc-600 truncate">
                          Style: <span className="font-semibold text-zinc-800">{styles}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs font-mono pt-1 text-zinc-500">
                          <span>Quantity: <strong className="text-zinc-950">{totalPcs.toLocaleString()} pcs</strong></span>
                          {share.order?.deadline && (
                            <span>Due: {new Date(share.order.deadline).toLocaleDateString()}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={respondingAccessId === share.id}
                        onClick={() => handleDeclineSharedOrder(share.id)}
                        className="px-3 py-1.5 rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-50 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        Decline
                      </button>

                      <button
                        type="button"
                        disabled={respondingAccessId === share.id}
                        onClick={() => handleAcceptSharedOrder(share.id)}
                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50 active:scale-95 cursor-pointer"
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

        {/* Search Bar & Filter Controls */}
        <div className="bg-white border border-zinc-200/90 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            
            {/* Debounced Search Bar */}
            <div className="md:col-span-7 relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by PO #, Factory name, Order name, or Style code..."
                className="w-full pl-11 pr-10 py-3 bg-[#FAFAFA] border border-zinc-300 rounded-2xl text-sm text-zinc-900 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all font-medium placeholder-zinc-400"
              />
              <Search className="absolute left-4 top-3.5 h-4.5 w-4.5 text-zinc-400 pointer-events-none" />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3.5 top-3 text-zinc-400 hover:text-zinc-700 p-1 rounded-lg"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Custom Timeframe & Status Filter Selector */}
            <div className="md:col-span-5 flex items-center gap-2">
              <div className="relative w-full" ref={filterDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 bg-[#FAFAFA] hover:bg-zinc-50 border rounded-2xl text-sm font-semibold transition-all shadow-2xs cursor-pointer ${
                    isFilterOpen
                      ? "border-emerald-600 ring-2 ring-emerald-600/20 shadow-md bg-white"
                      : "border-zinc-300 hover:border-zinc-400 text-zinc-900"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <SlidersHorizontal className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="truncate text-zinc-900 font-bold">
                      {FILTER_OPTIONS.find((o) => o.id === filterTimeframe)?.label || "Select Filter"}
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 text-zinc-400 shrink-0 transition-transform duration-200 ${
                      isFilterOpen ? "rotate-180 text-emerald-600" : ""
                    }`}
                  />
                </button>

                {isFilterOpen && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-zinc-200/90 rounded-2xl shadow-xl z-50 p-1.5 space-y-1 overflow-hidden transform origin-top transition-all animate-in fade-in zoom-in-95 duration-200">
                    <div className="px-3 py-2.5 text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50 rounded-t-xl mb-1">
                      <span>Filter Orders</span>
                      <span className="text-emerald-700 bg-emerald-100/50 px-2 py-0.5 rounded border border-emerald-200/50 font-mono font-bold">
                        {filterTimeframe === 'all' ? 'All Shown' : 'Active Filter'}
                      </span>
                    </div>
                    <div className="max-h-[300px] overflow-y-auto space-y-0.5 p-1 custom-scrollbar">
                      {FILTER_OPTIONS.map((opt) => {
                        const isSelected = filterTimeframe === opt.id;
                        const Icon = opt.icon;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setFilterTimeframe(opt.id as any);
                              setIsFilterOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all cursor-pointer group ${
                              isSelected
                                ? "bg-emerald-50 text-emerald-900 font-bold shadow-2xs ring-1 ring-inset ring-emerald-200/80"
                                : "hover:bg-zinc-50 text-zinc-600 hover:text-zinc-950 font-medium"
                            }`}
                          >
                            <div className="flex items-center gap-3 truncate">
                              <div className={`p-1.5 rounded-lg transition-colors ${isSelected ? "bg-emerald-100" : "bg-white border border-zinc-200 group-hover:border-zinc-300"}`}>
                                <Icon className={`h-4 w-4 shrink-0 ${isSelected ? "text-emerald-700" : opt.color}`} />
                              </div>
                              <span className="truncate">{opt.label}</span>
                            </div>
                            {isSelected ? (
                              <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                            ) : opt.badge ? (
                              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md ${
                                opt.id === 'overdue' ? 'bg-red-50 text-red-600 ring-1 ring-inset ring-red-200' : 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200'
                              }`}>
                                {opt.badge}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>

        {/* Display Filtered Orders */}
        {Object.keys(filteredGroupedByOrg).length === 0 ? (
          <div className="bg-white rounded-3xl border border-zinc-200/90 p-12 text-center max-w-lg mx-auto shadow-xl shadow-zinc-200/40 relative overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-100 shadow-sm">
              <Package className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-zinc-950">No matching orders found</h3>
            <p className="text-sm text-zinc-500 mt-2 leading-relaxed">
              {searchQuery || filterTimeframe !== "all"
                ? "Try resetting your search query or selecting a different status filter."
                : "Your manufacturing partners will share order tracking with you directly. You will receive an email notification as soon as access is granted."}
            </p>
            {(searchQuery || filterTimeframe !== "all") && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setFilterTimeframe("all");
                }}
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition-all shadow-sm cursor-pointer"
              >
                Clear Search &amp; Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-10">
            {Object.values(filteredGroupedByOrg).map(({ org, items }: any) => (
              <div key={org.id} className="space-y-4">
                {/* Supplier Section Header */}
                <div className="flex items-center gap-3 pb-3 border-b border-zinc-200">
                  <div className="p-2 rounded-xl bg-zinc-950 text-emerald-400 border border-zinc-800 shadow-2xs">
                    <Building2 className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-bold text-zinc-950 text-lg flex items-center gap-2 truncate">
                      <span className="truncate">{org.name}</span>
                    </h2>
                    {org.location && (
                      <p className="text-xs text-zinc-500 font-mono flex items-center gap-1 truncate mt-0.5">
                        <MapPin className="h-3 w-3 shrink-0 text-emerald-600" />
                        <span className="truncate">{org.location}</span>
                      </p>
                    )}
                  </div>
                  <span className="ml-auto text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {items.length} ORDER{items.length !== 1 ? "S" : ""} MATCHED
                  </span>
                </div>

                {/* Orders Cards Grid */}
                <div className="space-y-5">
                  {items.map(({ order }: any) => {
                    const totalUnits = order.lineItems.reduce((acc: number, item: any) => acc + item.totalQty, 0);

                    let completedUnits = 0;
                    order.lineItems.forEach((item: any) => {
                      const finalStage = order.stages[order.stages.length - 1];
                      if (finalStage) {
                        const finalLogs = item.stageProgress.filter((p: any) => p.orderStageId === finalStage.id);
                        const itemDone = finalLogs.reduce((sum: number, l: any) => sum + l.quantity, 0);
                        completedUnits += Math.min(itemDone, item.totalQty);
                      }
                    });

                    const percentComplete = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;
                    const deadlineDate = new Date(order.deadline);
                    const daysLeft = Math.ceil((deadlineDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24));
                    const isOverdue = daysLeft < 0;

                    const isExpanded = !!expandedOrders[order.id];

                    return (
                      <div
                        key={order.id}
                        className="bg-white rounded-3xl border border-zinc-200/90 shadow-lg shadow-zinc-200/40 overflow-hidden transition-all hover:border-zinc-300 relative group"
                      >
                        <div className="p-6 sm:p-8 space-y-5">
                          {/* Top Row */}
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-mono text-xs text-zinc-500 font-bold">
                                  PO #{order.poNumber || "N/A"}
                                </span>
                                <span className="relative flex h-2 w-2">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                </span>
                                <span className="font-mono text-xs text-emerald-600 font-extrabold uppercase tracking-wider">LIVE TELEMETRY</span>
                              </div>
                              
                              <Link
                                href={`/buyer-portal/orders/${order.id}`}
                                className="font-extrabold text-zinc-900 text-xl tracking-tight hover:text-emerald-600 transition-colors inline-flex items-center gap-2 group-hover:text-emerald-600"
                              >
                                <span>{order.buyerName}</span>
                                <ArrowRight className="h-4 w-4 text-zinc-400 group-hover:text-emerald-600 transition-colors shrink-0" />
                              </Link>
                            </div>

                            <div className="flex items-center gap-3">
                              <span
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-xs font-bold uppercase border ${
                                  isOverdue
                                    ? "bg-red-50 text-red-600 border-red-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                }`}
                              >
                                <Clock className="h-3.5 w-3.5" />
                                {isOverdue ? "OVERDUE" : `DUE IN ${daysLeft} DAYS`}
                              </span>

                              <Link
                                href={`/buyer-portal/orders/${order.id}`}
                                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition-all shadow-xs"
                              >
                                <span>View Order</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          </div>

                          {/* Progress Bar */}
                          <div className="space-y-2">
                            <div className="flex justify-between text-xs font-semibold">
                              <span className="text-zinc-600">Overall Production Progress</span>
                              <span className={`font-mono font-bold ${percentComplete > 0 ? 'text-emerald-600' : 'text-zinc-500'}`}>
                                {percentComplete}% — {completedUnits.toLocaleString()} / {totalUnits.toLocaleString()} units complete
                              </span>
                            </div>
                            <div className="w-full bg-zinc-100 rounded-full h-3 overflow-hidden border border-zinc-200/80 p-0.5">
                              <div
                                className="bg-gradient-to-r from-emerald-600 to-teal-500 h-full rounded-full transition-all duration-500 shadow-xs"
                                style={{ width: `${percentComplete}%` }}
                              />
                            </div>
                          </div>

                          {/* Last Updated & Actions Bar */}
                          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-zinc-400 pt-1">
                            <div className="flex items-center gap-1.5">
                              <RefreshCw className="h-3.5 w-3.5 text-emerald-500" />
                              <span>
                                Last updated: <span className="text-zinc-700 font-semibold">{relativeTime(order.updatedAt)}</span>
                              </span>
                            </div>

                            <Link
                              href={`/buyer-portal/orders/${order.id}`}
                              className="sm:hidden inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700"
                            >
                              <span>Open Full Details</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>

                          {/* Expand Toggle Button */}
                          <div className="pt-3 border-t border-zinc-100 flex justify-center">
                            <button
                              onClick={() => toggleExpand(order.id)}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-mono font-bold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            >
                              {isExpanded ? "Hide quick breakdown" : "Quick stage breakdown by style"}
                              {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        {/* Expandable Stage Breakdown */}
                        {isExpanded && (
                          <div className="bg-zinc-100 p-6 sm:p-8 border-t border-zinc-200 text-zinc-900 space-y-6">
                            <div className="flex items-center justify-between">
                              <h3 className="font-bold text-zinc-900 text-sm">Stage Progress Breakdown</h3>
                              <Link
                                href={`/buyer-portal/orders/${order.id}`}
                                className="text-xs font-mono text-emerald-600 font-bold hover:underline flex items-center gap-1"
                              >
                                Open Full Telemetry View &rarr;
                              </Link>
                            </div>
                            <div className="space-y-4">
                              {order.lineItems.map((item: any) => (
                                <div key={item.id} className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-sm space-y-4">
                                  <div className="flex justify-between items-center flex-wrap gap-2">
                                    <div>
                                      <span className="font-extrabold text-zinc-900 text-base">{item.styleName}</span>
                                      <span className="text-xs font-mono text-zinc-500 ml-2">Code: {item.itemCode}</span>
                                    </div>
                                    <span className="text-xs font-mono font-bold px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200">
                                      Total: {item.totalQty.toLocaleString()} pcs
                                    </span>
                                  </div>

                                  {/* Stages breakdown */}
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {order.stages.map((stage: any) => {
                                      const logs = item.stageProgress.filter((p: any) => p.orderStageId === stage.id);
                                      const stageDone = logs.reduce((sum: number, l: any) => sum + l.quantity, 0);
                                      const stagePercent = Math.min(100, Math.round((stageDone / item.totalQty) * 100));

                                      const barColor = stagePercent === 100 ? "#10B981" : stagePercent > 0 ? (stage.color || "#10B981") : "#d4d4d8";

                                      return (
                                        <div
                                          key={stage.id}
                                          className="p-3.5 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2"
                                        >
                                          <div className="flex justify-between text-xs font-mono font-bold">
                                            <span className="text-zinc-700">{stage.name}</span>
                                            <span className={stagePercent > 0 ? 'text-emerald-600' : 'text-zinc-400'}>{stagePercent}%</span>
                                          </div>
                                          <p className="text-xs font-mono text-zinc-500">
                                            {stageDone.toLocaleString()} / {item.totalQty.toLocaleString()} pcs
                                          </p>
                                          <div className="w-full bg-zinc-200 rounded-full h-2 overflow-hidden">
                                            <div
                                              className="h-2 rounded-full transition-all duration-300"
                                              style={{
                                                width: `${stagePercent}%`,
                                                backgroundColor: barColor,
                                              }}
                                            />
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Edit Buyer Profile Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white border border-zinc-200 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden my-8 relative">
            {/* Top Emerald Accent Line */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

            <div className="p-6 sm:p-8 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                  <Edit3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-zinc-950 text-lg">Edit Buyer Profile</h3>
                  <p className="text-xs text-zinc-500 font-mono">Update your company and contact information.</p>
                </div>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-zinc-400 hover:text-zinc-700 p-1.5 rounded-xl hover:bg-zinc-200/50 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-6 sm:p-8 space-y-4">
              {modalMessage && (
                <div
                  className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                    modalMessage.type === "error"
                      ? "bg-red-50 border border-red-200 text-red-700"
                      : "bg-emerald-50 border border-emerald-200 text-emerald-700"
                  }`}
                >
                  {modalMessage.type === "error" ? (
                    <X className="h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  {modalMessage.text}
                </div>
              )}

              {/* Company Name */}
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">Company / Brand Name *</label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-[#FAFAFA] border border-zinc-300 rounded-xl text-zinc-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-xs font-medium"
                  />
                  <Building2 className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                </div>
              </div>

              {/* First & Last Name */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">First Name</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 bg-[#FAFAFA] border border-zinc-300 rounded-xl text-zinc-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-xs font-medium"
                    />
                    <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">Last Name</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 bg-[#FAFAFA] border border-zinc-300 rounded-xl text-zinc-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-xs font-medium"
                    />
                    <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                  </div>
                </div>
              </div>

              {/* Phone & Country */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">Phone Number</label>
                  <div className="relative">
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 bg-[#FAFAFA] border border-zinc-300 rounded-xl text-zinc-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-xs font-medium"
                    />
                    <Phone className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">Country</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 bg-[#FAFAFA] border border-zinc-300 rounded-xl text-zinc-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-xs font-medium"
                    />
                    <Globe className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                  </div>
                </div>
              </div>

              {/* City / Location */}
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">City / Location</label>
                <div className="relative">
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-[#FAFAFA] border border-zinc-300 rounded-xl text-zinc-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-xs font-medium"
                  />
                  <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
                </div>
              </div>

              {/* Business Type */}
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">Business Type</label>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#FAFAFA] border border-zinc-300 rounded-xl text-zinc-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-xs font-medium"
                >
                  <option value="Brand / Retailer">Apparel Brand / Retailer</option>
                  <option value="Buying House">Buying House / Agency</option>
                  <option value="Importer / Wholesaler">Importer / Wholesaler</option>
                  <option value="Independent Designer">Independent Designer</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 flex justify-end gap-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl text-zinc-600 hover:bg-zinc-100 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50 text-xs shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving Profile...</span>
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
