"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import {
  LayoutDashboard,
  Activity,
  ShoppingCart,
  FileText,
  Boxes,
  Calculator,
  CreditCard,
  Settings,
  Bell,
  CalendarCheck, Shirt,
  Inbox, ChevronDown,
  Users,
} from "lucide-react";

interface SidebarNavProps {
  role: string;
  initialNewInquiryCount?: number;
}

export default function SidebarNav({ role, initialNewInquiryCount }: SidebarNavProps) {
  const pathname = usePathname();
  const samples = useSearchParams().get("tab")==="sample" && pathname==="/dashboard/merchandising";

  // The server already supplied the initial badge count.
  const { data: inquiryData } = useSWR<{ count: number }>(
    "/api/factory/inquiries/count",
    fetcher,
    {
      fallbackData: initialNewInquiryCount !== undefined ? { count: initialNewInquiryCount } : undefined,
      refreshInterval: 60000,
      revalidateOnMount: initialNewInquiryCount === undefined,
      revalidateOnFocus: true,
    }
  );

  const newInquiryCount = inquiryData?.count ?? initialNewInquiryCount ?? 0;

  const navItems = [
    { href: "/dashboard", label: "My work", icon: LayoutDashboard },
    { href: "/dashboard/shipments", label: "Quality & dispatch", icon: FileText, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/operations", label: "Purchasing & suppliers", icon: Boxes, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/teams", label: "Teams & work", icon: Users, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/inquiries", label: "Buyer inquiries", icon: Inbox, roles: ["OWNER", "MARKETING_DEPARTMENT", "PRODUCTION_DEPARTMENT"], badgeCount: newInquiryCount },
    { href: "/dashboard/progress", label: "Production tracking", icon: Activity, roles: ["OWNER", "PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/orders", label: "Orders", icon: ShoppingCart, roles: ["OWNER", "PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/merchandising?tab=sample", label: "Sample tracking", icon: Shirt, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/merchandising", label: "Merchandising", icon: CalendarCheck, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/costing", label: "Costing", icon: Calculator, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/invoices", label: "Invoices", icon: FileText, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/inventory", label: "Inventory", icon: Boxes, roles: ["OWNER", "PRODUCTION_DEPARTMENT"] },
    { href: "/dashboard/billing", label: "Billing", icon: CreditCard, roles: ["OWNER"] },
    { href: "/dashboard/settings", label: "Settings", icon: Settings, roles: ["OWNER"] },
    { href: "/dashboard/settings/notifications", label: "Notification Log", icon: Bell, roles: ["OWNER"] },
  ];

  const authorized = navItems.filter(item => !item.roles || item.roles.includes(role));
  const current = samples ? authorized.find(item=>item.icon===Shirt) : authorized.filter(item => pathname === item.href || pathname.startsWith(item.href + "/"))
    .sort((a,b) => b.href.length - a.href.length)[0];
  const group = (keys: string[]) => keys.flatMap(key => authorized.filter(item => item.href === "/dashboard" + key));
  const links = (items: typeof authorized) => items.map(item => {
    const Icon = item.icon;
    return <Link key={item.href} href={item.href} prefetch={false} aria-current={item===current ? "page" : undefined}
      className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-[#c6d9bf] hover:bg-white/10 hover:text-white aria-[current=page]:bg-[#123c29] aria-[current=page]:text-white">
      <Icon className="size-4 shrink-0 text-[#94bf8d]" aria-hidden />
      {item.label}
      {!!item.badgeCount && <span className="ml-auto rounded-full bg-lime-300 px-2 text-xs font-bold text-emerald-950" title="New inquiries">{item.badgeCount}</span>}
    </Link>;
  });
  const sections = [
    { label:"Operations", items:group(["/merchandising","/operations","/inventory"]) },
    { label:"Commercial", items:group(["/costing","/invoices"]) },
    { label:"Office", items:group(["/teams","/settings","/settings/notifications","/billing"]) },
  ];
  return <nav aria-label="Workspace" className="tl-nav space-y-1">
    {links(group(["","/inquiries","/merchandising?tab=sample","/orders","/progress","/shipments"]))}
    <div className="my-4 border-t border-white/15" />
    {sections.map(({label,items}) => items.length ? (
      <details key={label} open={!!current && items.includes(current)} className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-3 text-sm font-semibold text-[#c6d9bf] hover:bg-white/10">
          {label}<ChevronDown size={15} className="group-open:rotate-180" />
        </summary>
        <div className="ml-2 border-l border-white/15 pl-1">{links(items)}</div>
      </details>
    ) : null)}
  </nav>;
}
