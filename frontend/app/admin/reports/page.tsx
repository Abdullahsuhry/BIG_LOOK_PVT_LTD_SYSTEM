"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarCheck,
  Database,
  Download,
  FileSpreadsheet,
  Package,
  Printer,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { downloadAuthenticatedFile } from "@/lib/api";

export default function AdminReportsPage() {
  const [summaryDate, setSummaryDate] = useState(new Date().toISOString().split("T")[0]);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const handleDownload = async (key: string, endpoint: string, filename: string) => {
    try {
      setDownloading(key);
      await downloadAuthenticatedFile(endpoint, filename);
      setToast(`Downloaded ${filename} cleanly.`);
    } catch (err: any) {
      alert(err.message || "Export failed.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">
            Business Exports &amp; Compliance
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">
            Reports &amp; Spreadsheets Center
          </h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 bg-navy-950 hover:bg-navy-900 text-white rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-sm"
        >
          <Printer className="w-3.5 h-3.5 text-gold-400" />
          <span>Print Overview</span>
        </button>
      </div>

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="font-bold">×</button>
        </div>
      )}

      {/* Exportable Reports Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Daily Business Summary Export */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-navy-950">Daily Financial &amp; Profit Summary</h2>
              <p className="text-xs text-slate-500">Sales, COGS, Gross Profit, Expenses &amp; Net Profit CSV</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <input
              type="date"
              value={summaryDate}
              onChange={(e) => setSummaryDate(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-navy-950"
            />
            <button
              type="button"
              onClick={() =>
                handleDownload(
                  "daily",
                  `/daily-summary/export?date=${summaryDate}`,
                  `daily_summary_${summaryDate}.csv`
                )
              }
              disabled={downloading === "daily"}
              className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center space-x-1.5 transition"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{downloading === "daily" ? "Exporting..." : "Export Daily CSV"}</span>
            </button>
          </div>
        </div>

        {/* Customer Orders & POS Ledger */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-950 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-navy-950">Orders &amp; Counter POS Transactions</h2>
              <p className="text-xs text-slate-500">All online, dealer, and in-store POS invoices in Excel/CSV</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleDownload("orders", "/orders/export", "biglook_orders_report.csv")}
            disabled={downloading === "orders"}
            className="w-full py-2.5 bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold rounded-xl flex items-center justify-center space-x-1.5 transition"
          >
            <Download className="w-4 h-4 text-gold-400" />
            <span>{downloading === "orders" ? "Exporting..." : "Download Orders Ledger CSV"}</span>
          </button>
        </div>

        {/* Catalog & Stock Valuation */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gold-50 text-gold-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-navy-950">Catalog, Barcodes &amp; Inventory Sheet</h2>
              <p className="text-xs text-slate-500">SKU cost prices, wholesale/retail LKR pricing &amp; stock levels</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleDownload("products", "/products/export", "biglook_products_catalog.csv")}
            disabled={downloading === "products"}
            className="w-full py-2.5 bg-gold-500 hover:bg-gold-600 text-navy-950 text-xs font-black rounded-xl flex items-center justify-center space-x-1.5 transition"
          >
            <Download className="w-4 h-4" />
            <span>{downloading === "products" ? "Exporting..." : "Download Catalog & Stock CSV"}</span>
          </button>
        </div>

        {/* Full Database Snapshot */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-navy-950">Complete Database Offline Backup</h2>
              <p className="text-xs text-slate-500">Point-in-time SQLite database archive (.db)</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              handleDownload(
                "backup",
                "/settings/backup",
                `big_look_backup_${new Date().toISOString().slice(0, 10)}.db`
              )
            }
            disabled={downloading === "backup"}
            className="w-full py-2.5 bg-slate-900 hover:bg-navy-950 text-white text-xs font-bold rounded-xl flex items-center justify-center space-x-1.5 transition"
          >
            <Download className="w-4 h-4" />
            <span>{downloading === "backup" ? "Preparing Snapshot..." : "Download Database Backup (.db)"}</span>
          </button>
        </div>
      </div>

      {/* Interactive Drill-down Shortcuts */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium flex flex-wrap items-center justify-between gap-4 text-xs">
        <span className="font-bold text-navy-950">Interactive Dashboards:</span>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/stock-prediction" className="px-3 py-1.5 bg-slate-100 hover:bg-navy-950 hover:text-white rounded-lg font-bold flex items-center gap-1 transition">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Stock Prediction</span>
          </Link>
          <Link href="/admin/analytics" className="px-3 py-1.5 bg-slate-100 hover:bg-navy-950 hover:text-white rounded-lg font-bold flex items-center gap-1 transition">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Product Analytics</span>
          </Link>
          <Link href="/admin/orders" className="px-3 py-1.5 bg-slate-100 hover:bg-navy-950 hover:text-white rounded-lg font-bold flex items-center gap-1 transition">
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>Customer Bills &amp; Credit</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
