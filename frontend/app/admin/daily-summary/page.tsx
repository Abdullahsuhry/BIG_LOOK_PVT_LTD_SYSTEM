"use client";

import { useEffect, useState } from "react";
import { 
  CalendarCheck, 
  Calendar, 
  DollarSign, 
  Download, 
  Printer, 
  RefreshCw, 
  TrendingUp, 
  CreditCard, 
  Banknote, 
  Users, 
  ShoppingBag, 
  Boxes, 
  CheckCircle2,
  FileSpreadsheet
} from "lucide-react";
import { apiRequest, downloadAuthenticatedFile } from "@/lib/api";

export default function DailySummaryPage() {
  const [summary, setSummary] = useState<any | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [activeTab, setActiveTab] = useState<"daily" | "weekly" | "monthly">("daily");
  const [rangeData, setRangeData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [reconciling, setReconciling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadSummary = async (dateStr?: string) => {
    try {
      setLoading(true);
      const target = dateStr || selectedDate;
      const data = await apiRequest(`/daily-summary/latest?date=${target}`);
      setSummary(data);

      const hist = await apiRequest("/daily-summary/history?limit=15");
      setHistory(hist);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadRange = async (tab: "weekly" | "monthly") => {
    try {
      setLoading(true);
      const today = new Date();
      const endStr = today.toISOString().split("T")[0];
      const start = new Date(today);
      if (tab === "weekly") {
        start.setDate(today.getDate() - 7);
      } else {
        start.setDate(today.getDate() - 30);
      }
      const startStr = start.toISOString().split("T")[0];

      const res = await apiRequest(`/daily-summary/range?start_date=${startStr}&end_date=${endStr}`);
      setRangeData(res);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "daily") {
      loadSummary(selectedDate);
    } else {
      loadRange(activeTab);
    }
  }, [selectedDate, activeTab]);

  const handleForceReconcile = async () => {
    try {
      setReconciling(true);
      const res = await apiRequest(`/daily-summary/generate?date=${selectedDate}`, { method: "POST" });
      setSummary(res);
      setToast(`Reconciliation complete for ${selectedDate} from live database tables.`);
    } catch (err: any) {
      setToast(err.message || "Reconciliation failed.");
    } finally {
      setReconciling(false);
    }
  };

  const handleDownloadCSV = async () => {
    try {
      await downloadAuthenticatedFile(
        `/daily-summary/export?date=${selectedDate}`,
        `daily_summary_${selectedDate}.csv`
      );
      setToast(`Exported CSV summary for ${selectedDate}.`);
    } catch (err: any) {
      alert(err.message || "Failed to download CSV export.");
    }
  };

  const metrics = activeTab === "daily" ? summary : rangeData?.aggregated;

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Audit & Balancing</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Daily Business Summary</h1>
        </div>

        {/* View Tabs & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm text-xs font-bold">
            <button
              onClick={() => setActiveTab("daily")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "daily" ? "bg-navy-950 text-white" : "text-slate-600 hover:text-navy-950"
              }`}
            >
              Daily Report
            </button>
            <button
              onClick={() => setActiveTab("weekly")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "weekly" ? "bg-navy-950 text-white" : "text-slate-600 hover:text-navy-950"
              }`}
            >
              Weekly Rollup
            </button>
            <button
              onClick={() => setActiveTab("monthly")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "monthly" ? "bg-navy-950 text-white" : "text-slate-600 hover:text-navy-950"
              }`}
            >
              Monthly Rollup
            </button>
          </div>

          <button
            onClick={handleDownloadCSV}
            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel / CSV</span>
          </button>

          <button
            onClick={() => window.print()}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print View</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between">
          <span className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toast}</span>
          </span>
          <button onClick={() => setToast(null)} className="font-bold text-emerald-600">×</button>
        </div>
      )}

      {/* Date Picker Bar for Daily View */}
      {activeTab === "daily" && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-premium flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-3">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span className="font-bold text-slate-600">Reconciled Report Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-navy-950"
            />
          </div>

          <button
            onClick={handleForceReconcile}
            disabled={reconciling}
            className="px-4 py-2 bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold rounded-xl text-xs transition flex items-center justify-center space-x-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reconciling ? "animate-spin" : ""}`} />
            <span>{reconciling ? "Reconciling Live DB..." : "Reconcile Today Now"}</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-slate-400 text-xs">
          Calculating complete business reconciliation...
        </div>
      ) : (
        <div className="space-y-6">
          
          {/* 1. SALES BREAKDOWN SECTION */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Banknote className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-base text-navy-950">1. Sales & Revenue Breakdown</h3>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                {metrics?.transactions_count || 0} Transactions
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Total Sales</span>
                <span className="text-base font-black text-navy-950">
                  Rs. {metrics?.total_sales?.toLocaleString() || 0}
                </span>
              </div>
              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-100">
                <span className="text-[10px] text-emerald-700 block uppercase font-bold">Cash Received</span>
                <span className="text-base font-black text-emerald-800">
                  Rs. {metrics?.cash_sales?.toLocaleString() || 0}
                </span>
              </div>
              <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-100">
                <span className="text-[10px] text-blue-700 block uppercase font-bold">Card / Digital</span>
                <span className="text-base font-black text-blue-800">
                  Rs. {metrics?.card_sales?.toLocaleString() || 0}
                </span>
              </div>
              <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-100">
                <span className="text-[10px] text-amber-700 block uppercase font-bold">Credit Sales</span>
                <span className="text-base font-black text-amber-800">
                  Rs. {metrics?.credit_sales?.toLocaleString() || 0}
                </span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Discounts</span>
                <span className="text-base font-black text-slate-700">
                  Rs. {metrics?.discounts_total?.toLocaleString() || 0}
                </span>
              </div>
              <div className="bg-rose-50/60 p-3 rounded-xl border border-rose-100">
                <span className="text-[10px] text-rose-700 block uppercase font-bold">Returns & Refunds</span>
                <span className="text-base font-black text-rose-800">
                  Rs. {metrics?.returns_total?.toLocaleString() || 0}
                </span>
              </div>
            </div>
          </div>

          {/* 2. FINANCIAL PERFORMANCE & PROFITABILITY */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <TrendingUp className="w-5 h-5 text-gold-600" />
              <h3 className="font-bold text-base text-navy-950">2. Financial Performance (COGS & Profit)</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Cost of Goods Sold (COGS)</span>
                <span className="text-xl font-black text-slate-900 mt-1 block">
                  Rs. {metrics?.cogs?.toLocaleString() || 0}
                </span>
                <span className="text-[10px] text-slate-400">Sum of (Quantity × Historical Unit Cost)</span>
              </div>

              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50">
                <span className="text-[10px] text-emerald-700 uppercase font-bold block">Gross Operating Profit</span>
                <span className="text-xl font-black text-emerald-700 mt-1 block">
                  Rs. {metrics?.gross_profit?.toLocaleString() || 0}
                </span>
                <span className="text-[10px] text-emerald-600">Total Sales - Returns - COGS</span>
              </div>

              <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/50">
                <span className="text-[10px] text-rose-700 uppercase font-bold block">Operating Expenses</span>
                <span className="text-xl font-black text-rose-700 mt-1 block">
                  Rs. {metrics?.operating_expenses?.toLocaleString() || 0}
                </span>
                <span className="text-[10px] text-rose-600">Rent, Utilities, Wages, Transport</span>
              </div>

              <div className="p-4 rounded-xl border border-navy-950 bg-navy-950 text-white">
                <span className="text-[10px] text-gold-400 uppercase font-bold block">Net Operating Profit</span>
                <span className="text-xl font-black text-white mt-1 block">
                  Rs. {metrics?.net_profit?.toLocaleString() || 0}
                </span>
                <span className="text-[10px] text-slate-400">Gross Profit - Operating Expenses</span>
              </div>
            </div>
          </div>

          {/* 3. INVENTORY & CUSTOMER RECONCILIATION (2 columns) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Inventory Status */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium space-y-4">
              <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
                <Boxes className="w-4 h-4 text-navy-950" />
                <h3 className="font-bold text-sm text-navy-950">3. Inventory Stock Alerts</h3>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                  <span className="text-2xl font-black text-amber-700 block">
                    {summary?.low_stock_products_count || 0}
                  </span>
                  <span className="text-[10px] font-bold text-amber-800">Low-Stock Buffer</span>
                </div>
                <div className="p-3 bg-rose-50 rounded-xl border border-rose-200">
                  <span className="text-2xl font-black text-rose-700 block">
                    {summary?.out_of_stock_products_count || 0}
                  </span>
                  <span className="text-[10px] font-bold text-rose-800">Out of Stock</span>
                </div>
                <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                  <span className="text-2xl font-black text-blue-700 block">
                    {summary?.reorder_required_count || 0}
                  </span>
                  <span className="text-[10px] font-bold text-blue-800">Reorders Pending</span>
                </div>
              </div>
            </div>

            {/* Customers & Credit Balances */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium space-y-4">
              <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
                <Users className="w-4 h-4 text-navy-950" />
                <h3 className="font-bold text-sm text-navy-950">4. Customers & Credit Outstanding</h3>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-2xl font-black text-navy-950 block">
                    {summary?.new_customers_count || 0}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500">New Customers</span>
                </div>
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <span className="text-sm font-black text-emerald-700 block mt-1">
                    Rs. {summary?.customer_payments_received?.toLocaleString() || 0}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-800">Debt Repayments</span>
                </div>
                <div className="p-3 bg-rose-50 rounded-xl border border-rose-200">
                  <span className="text-sm font-black text-rose-700 block mt-1">
                    Rs. {summary?.outstanding_customer_balance?.toLocaleString() || 0}
                  </span>
                  <span className="text-[10px] font-bold text-rose-800">Total Customer Debt</span>
                </div>
              </div>
            </div>

          </div>

          {/* 4. PURCHASES & SUPPLIERS */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium space-y-3">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <ShoppingBag className="w-4 h-4 text-navy-950" />
              <h3 className="font-bold text-sm text-navy-950">5. Supplier Purchases & Accounts Payable</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Total Purchases Ordered</span>
                <span className="text-lg font-black text-navy-950 mt-0.5 block">
                  Rs. {metrics?.total_purchases?.toLocaleString() || 0}
                </span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Payments Made to Suppliers</span>
                <span className="text-lg font-black text-emerald-600 mt-0.5 block">
                  Rs. {summary?.supplier_payments_made?.toLocaleString() || 0}
                </span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Balance Due to Suppliers</span>
                <span className="text-lg font-black text-rose-600 mt-0.5 block">
                  Rs. {summary?.outstanding_supplier_balance?.toLocaleString() || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Historical Summaries Table */}
          {activeTab === "daily" && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
              <div className="p-4 border-b border-slate-100">
                <h3 className="font-bold text-sm text-navy-950">Recent Daily Closings History</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3 text-center">Transactions</th>
                      <th className="p-3 text-right">Total Sales</th>
                      <th className="p-3 text-right">COGS</th>
                      <th className="p-3 text-right">Gross Profit</th>
                      <th className="p-3 text-right">Expenses</th>
                      <th className="p-3 text-right">Net Profit</th>
                      <th className="p-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-navy-950">{h.summary_date}</td>
                        <td className="p-3 text-center">{h.transactions_count}</td>
                        <td className="p-3 text-right font-bold">Rs. {h.total_sales.toLocaleString()}</td>
                        <td className="p-3 text-right text-slate-500">Rs. {h.cogs.toLocaleString()}</td>
                        <td className="p-3 text-right font-bold text-emerald-600">Rs. {h.gross_profit.toLocaleString()}</td>
                        <td className="p-3 text-right text-rose-600">Rs. {h.operating_expenses.toLocaleString()}</td>
                        <td className="p-3 text-right font-black text-navy-950">Rs. {h.net_profit.toLocaleString()}</td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => setSelectedDate(h.summary_date)}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-navy-950 rounded font-bold text-[10px]"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
