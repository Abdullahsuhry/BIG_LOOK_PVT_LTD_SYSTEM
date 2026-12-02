"use client";

import { useEffect, useState } from "react";
import { 
  BarChart3, 
  TrendingUp, 
  DollarSign, 
  Package, 
  PieChart as PieIcon, 
  Calendar, 
  ArrowUpRight,
  ArrowDownRight,
  Filter,
  CheckCircle2
} from "lucide-react";
import { 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from "recharts";
import { apiRequest } from "@/lib/api";

const COLORS = ["#0b1a30", "#d4af37", "#059669", "#2563eb", "#dc2626", "#7c3aed", "#d97706", "#0891b2"];

export default function ProductAnalyticsPage() {
  const [period, setPeriod] = useState<string>("30d");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [categoriesList, setCategoriesList] = useState<any[]>([]);
  const [overview, setOverview] = useState<any | null>(null);
  const [rankings, setRankings] = useState<any | null>(null);
  const [categoryData, setCategoryData] = useState<any[]>([]);
  const [trends, setTrends] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"top" | "profitable" | "lowest">("top");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest("/products/categories")
      .then((cats) => setCategoriesList(Array.isArray(cats) ? cats : []))
      .catch(() => {});
  }, []);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      let queryStr = `period=${period}`;
      if (period === "custom" && startDate && endDate) {
        queryStr += `&start_date=${startDate}&end_date=${endDate}`;
      }
      const catQuery = selectedCategoryId ? `${queryStr}&category_id=${selectedCategoryId}` : queryStr;

      const [ovData, rkData, catData, trData] = await Promise.all([
        apiRequest(`/analytics/overview?${catQuery}`),
        apiRequest(`/analytics/products-ranking?${catQuery}`),
        apiRequest(`/analytics/category-performance?${queryStr}`),
        apiRequest(`/analytics/trends?${queryStr}`)
      ]);

      setOverview(ovData);
      setRankings(rkData);
      setCategoryData(catData);
      setTrends(trData);
    } catch (err: any) {
      console.error("Failed to load analytics data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [period, selectedCategoryId]);

  const handleCustomFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (startDate && endDate) {
      setPeriod("custom");
      loadAnalytics();
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Financial Intelligence</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Product Sales & Profit Analytics</h1>
        </div>

        {/* Period Selector Tabs & Category Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-navy-950 shadow-sm focus:outline-none"
          >
            <option value="">All Categories</option>
            {categoriesList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="flex items-center space-x-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-sm text-xs font-bold">
            {[
              { id: "today", label: "Today" },
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "90d", label: "90 Days" },
              { id: "custom", label: "Custom" }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setPeriod(t.id)}
                className={`px-3 py-1.5 rounded-lg transition ${
                  period === t.id
                    ? "bg-navy-950 text-white shadow-sm"
                    : "text-slate-600 hover:text-navy-950 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Custom Date Range Picker */}
      {period === "custom" && (
        <form onSubmit={handleCustomFilterSubmit} className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3 text-xs">
          <div>
            <label className="font-bold text-slate-500 block mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="font-bold text-slate-500 block mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
            />
          </div>
          <button
            type="submit"
            className="self-end px-4 py-2 bg-navy-950 text-white rounded-lg font-bold hover:bg-navy-900 transition"
          >
            Apply Range
          </button>
        </form>
      )}

      {/* Executive Financial KPIs Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Net Revenue */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-premium space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Net Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-navy-50 text-navy-900 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-navy-950">
            Rs. {overview ? overview.metrics.net_revenue.toLocaleString() : "0"}
          </p>
          <p className="text-[11px] text-slate-400">
            Gross: Rs. {overview?.metrics.gross_revenue.toLocaleString()} (Refunds: Rs. {overview?.metrics.refunds_returns.toLocaleString()})
          </p>
        </div>

        {/* Cost of Goods Sold (COGS) */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-premium space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Cost of Goods Sold (COGS)</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-800">
            Rs. {overview ? overview.metrics.cost_of_goods_sold.toLocaleString() : "0"}
          </p>
          <p className="text-[11px] text-slate-400">Historical manufacturing & acquisition costs</p>
        </div>

        {/* Gross Profit */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-premium space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Gross Operating Profit</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-600">
            Rs. {overview ? overview.metrics.gross_profit.toLocaleString() : "0"}
          </p>
          <p className="text-[11px] text-emerald-700 font-bold">
            {overview ? `${overview.metrics.gross_margin_percent}% Gross Margin` : "0% Margin"}
          </p>
        </div>

        {/* Units Sold & Orders */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-premium space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Volume Sold</span>
            <div className="w-8 h-8 rounded-lg bg-gold-50 text-gold-600 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-navy-950">
            {overview ? `${overview.metrics.total_units_sold} units` : "0"}
          </p>
          <p className="text-[11px] text-slate-400">
            Across {overview?.metrics.transaction_count} confirmed transactions (Avg: Rs. {overview?.metrics.average_order_value})
          </p>
        </div>

      </div>

      {/* Revenue & Profit Trends Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-navy-950">Revenue vs. Gross Profit Timeline</h3>
            <p className="text-xs text-slate-400">Daily financial trajectory excluding cancelled transactions</p>
          </div>
          <div className="flex items-center space-x-4 text-xs font-bold">
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-navy-950"></span>
              <span className="text-navy-950">Revenue</span>
            </span>
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <span className="text-emerald-700">Gross Profit</span>
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} />
              <Tooltip
                formatter={(val: any, name: any) => [`Rs. ${parseFloat(val).toLocaleString()}`, name === "revenue" ? "Revenue" : "Gross Profit"]}
                contentStyle={{ backgroundColor: "#0b1a30", color: "#fff", borderRadius: "8px", border: "none", fontSize: "12px" }}
              />
              <Area type="monotone" dataKey="revenue" stroke="#0b1a30" strokeWidth={2} fill="#0b1a30" fillOpacity={0.1} />
              <Area type="monotone" dataKey="gross_profit" stroke="#10b981" strokeWidth={2} fill="#10b981" fillOpacity={0.2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Products Ranking Tables */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
        
        {/* Table Tabs */}
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2 text-xs font-bold">
            <button
              onClick={() => setActiveTab("top")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "top" ? "bg-navy-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Top 10 Best-Selling
            </button>
            <button
              onClick={() => setActiveTab("profitable")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "profitable" ? "bg-navy-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Most Profitable Products
            </button>
            <button
              onClick={() => setActiveTab("lowest")}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === "lowest" ? "bg-navy-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Lowest-Selling / Slow-Moving
            </button>
          </div>
          <span className="text-[11px] text-slate-400">Strictly calculated from recorded orders</span>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
              <tr>
                <th className="p-3.5">Product</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5 text-center">In Stock</th>
                <th className="p-3.5 text-center">Units Sold</th>
                <th className="p-3.5 text-right">Total Revenue</th>
                <th className="p-3.5 text-right">Historical COGS</th>
                <th className="p-3.5 text-right">Gross Profit</th>
                <th className="p-3.5 text-center">Margin %</th>
                <th className="p-3.5 text-center">Sales Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    Calculating sales rankings...
                  </td>
                </tr>
              ) : (
                (activeTab === "top" 
                  ? rankings?.top_selling 
                  : activeTab === "profitable" 
                  ? rankings?.most_profitable 
                  : rankings?.lowest_selling
                )?.map((p: any) => (
                  <tr key={p.product_id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5">
                      <p className="font-bold text-navy-950">{p.product_name}</p>
                      <span className="text-[10px] text-slate-400 font-mono">{p.sku}</span>
                    </td>
                    <td className="p-3.5 text-slate-600">{p.category}</td>
                    <td className="p-3.5 text-center font-bold text-slate-700">{p.current_stock}</td>
                    <td className="p-3.5 text-center font-black text-navy-950">{p.units_sold}</td>
                    <td className="p-3.5 text-right font-bold text-navy-950">Rs. {p.revenue.toLocaleString()}</td>
                    <td className="p-3.5 text-right text-slate-500">Rs. {p.cogs.toLocaleString()}</td>
                    <td className="p-3.5 text-right font-black text-emerald-600">Rs. {p.gross_profit.toLocaleString()}</td>
                    <td className="p-3.5 text-center font-bold text-slate-700">{p.gross_margin_percent}%</td>
                    <td className="p-3.5 text-center">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">
                        {p.sales_contribution_percent}%
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* Category Performance Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Category Contribution Table */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium space-y-3">
          <h3 className="font-bold text-sm text-navy-950">Sales by Product Category</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {categoryData.map((cat, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-navy-950">{cat.category_name}</p>
                  <p className="text-slate-400 text-[10px]">{cat.units_sold} units sold</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-navy-950">Rs. {cat.revenue.toLocaleString()}</p>
                  <p className="text-emerald-600 font-semibold text-[10px]">
                    Profit: Rs. {cat.gross_profit.toLocaleString()} ({cat.percentage_share}%)
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Category Share Bar Chart */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium space-y-3">
          <h3 className="font-bold text-sm text-navy-950">Category Revenue Comparison</h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="category_name" tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any) => [`Rs. ${parseFloat(val).toLocaleString()}`, "Revenue"]}
                  contentStyle={{ backgroundColor: "#0b1a30", color: "#fff", borderRadius: "8px", border: "none", fontSize: "12px" }}
                />
                <Bar dataKey="revenue" fill="#d4af37" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
}
