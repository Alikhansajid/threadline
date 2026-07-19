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
            className={`flex items-center px-6 py-3 gap-4 rounded-full transition-transform duration-200 scale-95 active:scale-90 ${
              isActive
                ? "bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white shadow-lg font-semibold"
                : "text-[#d5c0d6] hover:text-[#dbe1ff] hover:bg-[#2c344c]/50"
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
