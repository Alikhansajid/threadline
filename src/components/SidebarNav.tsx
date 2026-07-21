"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SidebarNav() {
  const pathname = usePathname();

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
    { href: "/dashboard/progress", label: "Garment Progress", icon: "precision_manufacturing" },
    { href: "/dashboard/orders", label: "Orders", icon: "shopping_cart" },
    { href: "/dashboard/fabric", label: "Fabric Inventory", icon: "inventory_2" },
    { href: "/dashboard/billing", label: "Billing", icon: "credit_card" },
    { href: "/dashboard/settings", label: "Settings", icon: "settings" },
    { href: "/dashboard/settings/notifications", label: "Notification Log", icon: "notifications" },
  ];

  return (
    <nav className="flex flex-col gap-2">
      {navItems.map((item) => {
        const isActive =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);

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
            <span
              className="material-symbols-outlined text-[24px]"
              style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
            >
              {item.icon}
            </span>
            <span className="text-base">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
