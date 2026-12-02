"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Building2,
  ShoppingCart,
  User,
  ShieldCheck,
  MonitorCheck,
  Menu,
  X,
  LogOut
} from "lucide-react";
import { getCurrentUser, logout } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";

export default function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setUser(getCurrentUser());
  }, [pathname]);

  const isStaff = user?.is_superuser || user?.roles?.some((r: any) =>
    ["Super Admin", "Admin", "Production Manager", "Product Manager", "Inventory Manager", "Sales Manager", "Warehouse Manager", "Finance Manager", "Delivery Manager"].includes(r.name)
  );

  return (
    <nav className="sticky top-0 z-40 bg-navy-900 border-b border-navy-800 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">

          {/* Brand Logo */}
          <Link href="/" className="group">
            <BrandLogo size="md" lightText={true} />
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center space-x-8 text-sm font-medium">
            <Link href="/" className="text-slate-300 hover:text-gold-400 transition-colors">
              Home
            </Link>
            <Link href="/products" className="text-slate-300 hover:text-gold-400 transition-colors">
              Catalog
            </Link>
            <Link href="/dealers" className="text-slate-300 hover:text-gold-400 transition-colors">
              B2B Wholesale
            </Link>
            <Link href="/tracking" className="text-slate-300 hover:text-gold-400 transition-colors">
              Tracking
            </Link>

            {isStaff && (
              <div className="flex items-center space-x-2">
                <Link
                  href="/admin"
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-navy-800 text-gold-400 border border-gold-400/30 hover:bg-navy-700 transition-colors font-semibold"
                >
                  <ShieldCheck className="w-4 h-4 text-gold-400" />
                  <span>Admin Hub</span>
                </Link>
                <Link
                  href="/admin/pos"
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-gold-500 text-navy-950 hover:bg-gold-400 transition-colors font-extrabold"
                >
                  <MonitorCheck className="w-4 h-4" />
                  <span>POS Counter</span>
                </Link>
              </div>
            )}
            {user && !isStaff && user?.roles?.some((r: any) => r.name === "Dealer") && (
              <Link
                href="/dealers"
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-navy-800 text-gold-400 border border-gold-400/30 hover:bg-navy-700 transition-colors font-semibold"
              >
                <Building2 className="w-4 h-4 text-gold-400" />
                <span>Dealer Hub</span>
              </Link>
            )}
          </div>

          {/* Right Header Actions */}
          <div className="hidden md:flex items-center space-x-5">
            <Link
              href="/cart"
              className="relative p-2 text-slate-300 hover:text-white transition-colors"
              title="Shopping Cart"
            >
              <ShoppingCart className="w-6 h-6" />
            </Link>

            {user ? (
              <div className="flex items-center space-x-4">
                <Link
                  href="/account"
                  className="flex items-center space-x-2 text-right hover:opacity-90 transition-opacity"
                  title="My Account"
                >
                  <div className="w-8 h-8 rounded-full bg-navy-800 border border-gold-400 flex items-center justify-center text-gold-400">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="text-left hidden sm:block">
                    <p className="text-xs font-semibold text-white leading-tight">{user.full_name}</p>
                    <p className="text-[10px] text-gold-400">My Account</p>
                  </div>
                </Link>
                <button
                  onClick={logout}
                  className="p-2 text-slate-400 hover:text-rose-400 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  href="/login"
                  className="text-sm font-semibold text-slate-300 hover:text-gold-400 transition-colors px-3 py-1.5"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg bg-gold-400 hover:bg-gold-500 text-navy-950 transition-all shadow-md hover:shadow-gold-400/20"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center space-x-3">
            <Link href="/cart" className="p-2 text-slate-300">
              <ShoppingCart className="w-6 h-6" />
            </Link>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-slate-400 hover:text-white"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-navy-950 border-b border-navy-800 px-4 pt-3 pb-6 space-y-3">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-base font-medium text-slate-300 hover:bg-navy-900"
          >
            Home
          </Link>
          <Link
            href="/products"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-base font-medium text-slate-300 hover:bg-navy-900"
          >
            Catalog
          </Link>
          <Link
            href="/dealers"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-base font-medium text-slate-300 hover:bg-navy-900"
          >
            B2B Wholesale Portal
          </Link>
          <Link
            href="/tracking"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-md text-base font-medium text-slate-300 hover:bg-navy-900"
          >
            Track Order
          </Link>

          {isStaff && (
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-md text-base font-semibold text-gold-400 bg-navy-900"
            >
              Admin Operations Dashboard
            </Link>
          )}

          {user ? (
            <button
              onClick={logout}
              className="w-full text-left px-3 py-2 text-sm text-rose-400 hover:bg-navy-900 rounded-md"
            >
              Sign Out ({user.email})
            </button>
          ) : (
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-center mt-2 px-4 py-2.5 rounded-md bg-gold-400 text-navy-950 font-bold text-sm"
            >
              Portal Login &bull; First Login OTP
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
