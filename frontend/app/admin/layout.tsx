"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, 
  Package, 
  ShoppingCart, 
  Boxes, 
  TrendingUp, 
  BarChart3, 
  ShoppingBag, 
  Users, 
  Truck, 
  Receipt, 
  CalendarCheck, 
  RotateCcw, 
  Barcode, 
  Settings, 
  ShieldCheck, 
  LogOut,
  ChevronRight
} from "lucide-react";
import { getCurrentUser, logout } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Products Catalog", href: "/admin/products", icon: Package },
  { label: "Sales / POS Cashier", href: "/admin/pos", icon: ShoppingCart },
  { label: "Inventory Stock", href: "/admin/inventory", icon: Boxes },
  { label: "Stock Prediction", href: "/admin/stock-prediction", icon: TrendingUp },
  { label: "Product Analytics", href: "/admin/analytics", icon: BarChart3 },
  { label: "Purchase Orders", href: "/admin/purchases", icon: ShoppingBag },
  { label: "Customers & Credit", href: "/admin/customers", icon: Users },
  { label: "Dealers & Suppliers", href: "/admin/dealers", icon: Truck },
  { label: "Expenses", href: "/admin/expenses", icon: Receipt },
  { label: "Daily Summary", href: "/admin/daily-summary", icon: CalendarCheck },
  { label: "Returns & Restock", href: "/admin/returns", icon: RotateCcw },
  { label: "Barcode Labels", href: "/admin/products/labels", icon: Barcode },
  { label: "Settings & Backup", href: "/admin/settings", icon: Settings },
  { label: "Staff & RBAC", href: "/admin/users", icon: ShieldCheck, chiefOnly: true },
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
    if (item.chiefOnly) {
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
            <div className="mt-2 text-[10px] text-gold-400 font-semibold tracking-wider uppercase">
              Smart Retail & Factory POS
            </div>
          </div>

          {/* Navigation Links */}
          <div className="p-3 space-y-1 text-xs font-medium max-h-[calc(100vh-170px)] overflow-y-auto">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center space-x-2.5 px-3 py-2 rounded-lg transition-colors ${
                    isActive
                      ? "bg-navy-900 text-gold-400 border border-gold-400/30 font-bold shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-navy-900/60"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-gold-400" : "text-slate-400"}`} />
                  <span className="truncate">{item.label}</span>
                  {item.chiefOnly && (
                    <span className="ml-auto text-[9px] px-1 py-0.2 rounded bg-gold-400/20 text-gold-300 font-extrabold border border-gold-400/30">
                      CHIEF
                    </span>
                  )}
                </Link>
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
              <p className="text-xs font-bold text-white truncate">{user?.full_name || "Admin"}</p>
              <p className="text-[10px] text-slate-400 truncate">{user?.email || "admin@biglook.lk"}</p>
            </div>
          </div>
          <button
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="w-full flex items-center justify-center space-x-2 py-1.5 px-3 bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white rounded text-xs transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          {children}
        </div>
      </main>

    </div>
  );
}
