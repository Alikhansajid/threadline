"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  CalendarCheck,
} from "lucide-react";

export default function SidebarNav({ role }: { role: string }) {
  const pathname = usePathname();
  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/dashboard/progress", label: "Garment Progress", icon: Activity, roles: ["OWNER", "PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/orders", label: "Orders", icon: ShoppingCart, roles: ["OWNER", "PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/merchandising", label: "Merchandising", icon: CalendarCheck, roles: ["OWNER", "PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/costing", label: "Costing", icon: Calculator, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/invoices", label: "Invoices", icon: FileText, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/inventory", label: "Inventory", icon: Boxes, roles: ["OWNER", "PRODUCTION_DEPARTMENT"] },
    { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
    { href: "/dashboard/settings", label: "Settings", icon: Settings, roles: ["OWNER"] },
    { href: "/dashboard/settings/notifications", label: "Notification Log", icon: Bell, roles: ["OWNER"] },
  ];

  return (
    <nav className="flex flex-col gap-1.5">
      {navItems
        .filter((item) => !item.roles || role === "OWNER" || item.roles.includes(role))
        .map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? "bg-zinc-900 text-white border border-zinc-800 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/60 border border-transparent"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive ? "text-emerald-400" : "text-zinc-500"
                }`}
              />
              <span className="truncate">{item.label}</span>
              {isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              )}
            </Link>
          );
        })}
    </nav>
  );
}
