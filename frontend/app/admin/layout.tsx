"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Barcode,
  BarChart3,
  Bell,
  Boxes,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorCheck,
  Package,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  X,
} from "lucide-react";
import { apiRequest, getAuthToken, getCurrentUser, logout, setCurrentUser } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Sales / POS Cashier", href: "/admin/pos", icon: ShoppingCart },
  { label: "Orders & Billing", href: "/admin/orders", icon: FileText },
  { label: "Shop Monitor Setup", href: "/admin/shop-monitor", icon: MonitorCheck },
  { label: "Products Catalog", href: "/admin/products", icon: Package },
  { label: "Inventory Stock", href: "/admin/inventory", icon: Boxes },
  { label: "Stock Prediction", href: "/admin/stock-prediction", icon: TrendingUp },
  { label: "Product Analytics", href: "/admin/analytics", icon: BarChart3 },
  { label: "Purchase Orders", href: "/admin/purchases", icon: ShoppingBag },
  { label: "Customers & Credit", href: "/admin/customers", icon: Users },
  { label: "Dealers & Suppliers", href: "/admin/dealers", icon: Truck },
  { label: "Expenses", href: "/admin/expenses", icon: Receipt },
  { label: "Daily Summary", href: "/admin/daily-summary", icon: CalendarCheck },
  { label: "Returns & Restock", href: "/admin/returns", icon: RotateCcw },
  { label: "Reports & Exports", href: "/admin/reports", icon: FileSpreadsheet },
  { label: "Notifications", href: "/admin/notifications", icon: Bell },
  { label: "Barcode Labels", href: "/admin/products/labels", icon: Barcode },
  { label: "Settings & Backup", href: "/admin/settings", icon: Settings },
  { label: "Staff & RBAC", href: "/admin/users", icon: ShieldCheck, chiefOnly: true },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState<number>(0);

  useEffect(() => {
    const curr = getCurrentUser();
    const tok = getAuthToken();
    if (!curr || !tok) {
      router.push(`/login?next=${encodeURIComponent(pathname || "/admin")}&expired=1`);
      return;
    }
    setUser(curr);

    // Validate token with /auth/me (silently refreshes if expired, redirects cleanly if dead)
    apiRequest("/auth/me")
      .then((verifiedUser) => {
        if (verifiedUser) {
          setUser(verifiedUser);
          setCurrentUser(verifiedUser);
        }
        return apiRequest("/notifications?limit=15");
      })
      .then((res) => setUnreadAlerts(res?.unread_count || 0))
      .catch(() => {});
  }, [pathname]);

  const isChiefAdmin = user?.is_superuser || user?.roles?.some((r: any) => r.name === "Super Admin");

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.chiefOnly) {
      return isChiefAdmin;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Mobile Top Bar */}
      <div className="no-print md:hidden bg-navy-950 text-white px-4 py-3 flex items-center justify-between border-b border-navy-800 sticky top-0 z-40">
        <BrandLogo size="xs" lightText={true} />
        <div className="flex items-center space-x-2">
          <Link
            href="/admin/pos"
            className="px-2.5 py-1.5 bg-gold-500 text-navy-950 rounded-lg text-[11px] font-black"
          >
            POS
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg bg-navy-900 border border-navy-800 text-slate-300"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Admin Sidebar */}
      <aside
        className={`no-print ${
          mobileOpen ? "fixed inset-0 z-50 flex" : "hidden md:flex"
        } ${
          collapsed ? "md:w-20" : "md:w-64"
        } bg-navy-950 text-slate-300 border-r border-navy-800 flex-col justify-between shrink-0 transition-all duration-200`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Tag & Collapse Button */}
          <div className="p-4 border-b border-navy-800 flex items-center justify-between">
            {!collapsed ? (
              <div>
                <BrandLogo size="sm" lightText={true} />
                <div className="mt-2 text-[10px] text-gold-400 font-semibold tracking-wider uppercase">
                  Smart Retail &amp; Factory POS
                </div>
              </div>
            ) : (
              <div className="mx-auto">
                <BrandLogo size="xs" showText={false} lightText={true} />
              </div>
            )}

            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? "Expand Sidebar" : "Collapse Sidebar (Wide POS Mode)"}
              className="hidden md:flex p-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-slate-400 hover:text-gold-400 border border-navy-800 transition"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="md:hidden p-1.5 rounded-lg bg-navy-900 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Links */}
          <div className="p-3 space-y-1 text-xs font-medium flex-1 overflow-y-auto">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center ${
                    collapsed ? "justify-center px-2" : "space-x-2.5 px-3"
                  } py-2 rounded-lg transition-colors ${
                    isActive
                      ? "bg-navy-900 text-gold-400 border border-gold-400/30 font-bold shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-navy-900/60"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-gold-400" : "text-slate-400"}`} />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {!collapsed && item.href === "/admin/notifications" && unreadAlerts > 0 && (
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-extrabold">
                      {unreadAlerts > 99 ? "99+" : unreadAlerts}
                    </span>
                  )}
                  {!collapsed && item.chiefOnly && (
                    <span className="ml-auto text-[9px] px-1 py-0.2 rounded bg-gold-400/20 text-gold-300 font-extrabold border border-gold-400/30">
                      CHIEF
                    </span>
                  )}
                </Link>
              );
            })}

            {!collapsed && (
              <div className="pt-3 mt-3 border-t border-navy-800/80">
                <a
                  href="/pos-display"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-navy-900/60 hover:bg-navy-800 text-gold-300 border border-gold-400/20 transition"
                >
                  <span className="text-[11px] font-bold">Customer Monitor</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>

        {/* User Card & Logout */}
        <div className="p-3.5 border-t border-navy-800 bg-navy-900/50 space-y-3">
          <div className={`flex items-center ${collapsed ? "justify-center" : "space-x-3"}`}>
            <div className="w-8 h-8 rounded-full bg-gold-400 text-navy-950 font-bold flex items-center justify-center text-xs shrink-0">
              {user?.full_name?.charAt(0) || "A"}
            </div>
            {!collapsed && (
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-white truncate">{user?.full_name || "Admin"}</p>
                <p className="text-[10px] text-slate-400 truncate">{user?.email || "admin@skyfashion.lk"}</p>
              </div>
            )}
          </div>
          <button
            onClick={() => {
              logout();
              router.push("/login");
            }}
            title="Sign Out"
            className="w-full flex items-center justify-center space-x-2 py-1.5 px-3 bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white rounded text-xs transition"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-y-auto min-w-0">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
