"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Activity,
  ShoppingCart,
  FileText,
  Layers,
  Calculator,
  CreditCard,
  Settings,
  Bell,
} from "lucide-react";

export default function SidebarNav({ role }: { role: string }) {
  console.log("SidebarNav role prop:", role);
  const pathname = usePathname();
  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/dashboard/progress", label: "Garment Progress", icon: Activity, roles: ["OWNER", "PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/orders", label: "Orders", icon: ShoppingCart, roles: ["OWNER", "PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/costing", label: "Costing", icon: Calculator, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/invoices", label: "Invoices", icon: FileText, roles: ["OWNER", "MARKETING_DEPARTMENT"] },
    { href: "/dashboard/fabric", label: "Fabric Inventory", icon: Layers, roles: ["OWNER", "PRODUCTION_DEPARTMENT"] },
    { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
    { href: "/dashboard/settings", label: "Settings", icon: Settings, roles: ["OWNER"] },
    { href: "/dashboard/settings/notifications", label: "Notification Log", icon: Bell, roles: ["OWNER"] },
  ];

  return (
    <nav className="flex flex-col gap-2">
      {navItems.filter(item => !item.roles || role === "OWNER" || item.roles.includes(role)).map((item) => {
        const isActive =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);

        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center px-6 py-3 gap-4 transition-all duration-200 border-l-4 ${
              isActive
                ? "bg-blue-50 text-blue-600 font-semibold border-blue-600"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-100 border-transparent"
            }`}
          >
            <Icon
              className="h-5 w-5 shrink-0"
              style={{ strokeWidth: isActive ? 2.5 : 2 }}
            />
            <span className="text-base">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
