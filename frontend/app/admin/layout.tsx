"use client";

import { useEffect, useState } from "react";
import Link from "next/navigation";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, 
  Package, 
  Factory, 
  ShoppingCart, 
  Users, 
  Truck, 
  Bot, 
  Building2, 
  LogOut,
  ShieldCheck,
  ChevronRight,
  Shirt
} from "lucide-react";
import { getCurrentUser, logout } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";

const NAV_ITEMS = [
  { label: "Executive Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Product Catalog & Pricing", href: "/admin/products", icon: Shirt },
  { label: "Raw Materials & Imports", href: "/admin/inventory", icon: Package },
  { label: "Factory & Manufacturing", href: "/admin/manufacturing", icon: Factory },
  { label: "Orders & Invoicing", href: "/admin/orders", icon: ShoppingCart },
  { label: "B2B Dealers & Accounts", href: "/admin/dealers", icon: Users },
  { label: "Island-wide Logistics", href: "/admin/distribution", icon: Truck },
  { label: "Staff & Role Management", href: "/admin/users", icon: ShieldCheck },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const curr = getCurrentUser();
    if (!curr) {
      router.push("/login");
    } else {
      setUser(curr);
    }
  }, []);

  const isChiefAdmin = user?.is_superuser || user?.roles?.some((r: any) => r.name === "Super Admin");

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    // Staff & Role Management is strictly exclusive to the Chief Executive Administrator (Super Admin)
    if (item.href === "/admin/users") {
      return isChiefAdmin;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      
      {/* Admin Sidebar */}
      <aside className="w-full md:w-64 bg-navy-950 text-slate-300 border-r border-navy-800 flex flex-col justify-between shrink-0">
        <div>
          {/* Brand Tag */}
          <div className="p-5 border-b border-navy-800">
            <BrandLogo size="sm" lightText={true} />
          </div>

          {/* Navigation Links */}
          <div className="p-4 space-y-1.5 text-xs font-semibold">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-lg transition-colors ${
                    isActive
                      ? "bg-navy-900 text-gold-400 border border-gold-400/30 font-bold shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-navy-900"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-gold-400" : "text-slate-400"}`} />
                  <span>{item.label}</span>
                  {item.href === "/admin/users" && (
                    <span className="ml-auto text-[9px] px-1.5 py-0.5 rounded bg-gold-400/20 text-gold-300 font-extrabold border border-gold-400/30">
                      CHIEF
                    </span>
                  )}
                </a>
              );
            })}
          </div>
        </div>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-navy-800 bg-navy-900/50 space-y-3">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full bg-gold-400 text-navy-950 font-bold flex items-center justify-center text-xs">
              {user?.full_name?.charAt(0) || "A"}
            </div>
            <div className="overflow-hidden">
              <div className="flex items-center space-x-1.5">
                <p className="text-xs font-bold text-white truncate">{user?.full_name || "Administrator"}</p>
                {isChiefAdmin && (
                  <span className="text-[8px] px-1 py-0.2 bg-gold-400 text-navy-950 font-extrabold rounded">
                    CHIEF
                  </span>
                )}
              </div>
              <p className="text-[10px] text-gold-400 truncate">
                {user?.roles?.map((r: any) => r.name).join(", ") || (user?.is_superuser ? "Super Admin" : "Staff Member")}
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center space-x-1.5 py-2 rounded-md bg-navy-900 text-slate-300 hover:text-rose-400 text-xs font-semibold border border-slate-700/50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Content Body */}
      <div className="flex-1 overflow-x-hidden p-6 md:p-10">
        {children}
      </div>

    </div>
  );
}
