"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  DollarSign,
  Factory,
  MonitorCheck,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "@/lib/api";

export default function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<any | null>(null);
  const [forecasts, setForecasts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = async () => {
    try {
      setRefreshing(true);
      const [data, forecastData] = await Promise.all([
        apiRequest("/dashboard/metrics"),
        apiRequest("/stock-prediction/forecasts?limit=6").catch(() => []),
      ]);
      setMetrics(data);
      setForecasts(Array.isArray(forecastData) ? forecastData : []);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500 text-sm font-medium">
        Calculating real-time database KPIs...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-sm">
        Failed to load executive metrics: {error}. Ensure you are signed in with an administrative account.
      </div>
    );
  }

  const kpis = [
    {
      title: "Today's Sales",
      value: `Rs. ${parseFloat(metrics.today_sales || 0).toLocaleString()}`,
      subtitle: "Real-time daily intake",
      icon: TrendingUp,
      color: "text-navy-900 bg-navy-50",
    },
    {
      title: "Today's Gross Profit",
      value: `Rs. ${parseFloat(metrics.today_gross_profit || 0).toLocaleString()}`,
      subtitle: "Sales minus COGS",
      icon: DollarSign,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      title: "Today's Net Profit",
      value: `Rs. ${parseFloat(metrics.today_net_profit || 0).toLocaleString()}`,
      subtitle: "After operating expenses",
      icon: Wallet,
      color: "text-gold-600 bg-gold-50",
    },
    {
      title: "Total Stock Value",
      value: `Rs. ${parseFloat(metrics.total_stock_value || 0).toLocaleString()}`,
      subtitle: `${metrics.available_finished_stock} units (${metrics.out_of_stock_count || 0} out of stock)`,
      icon: Package,
      color: "text-indigo-600 bg-indigo-50",
    },
    {
      title: "Monthly Sales",
      value: `Rs. ${parseFloat(metrics.monthly_sales || 0).toLocaleString()}`,
      subtitle: `All-time: Rs. ${parseFloat(metrics.total_revenue || 0).toLocaleString()}`,
      icon: ShoppingCart,
      color: "text-blue-600 bg-blue-50",
    },
    {
      title: "Outstanding Credit",
      value: `Rs. ${parseFloat(metrics.outstanding_payments || 0).toLocaleString()}`,
      subtitle: `${metrics.pending_orders} pending orders`,
      icon: Clock,
      color: "text-rose-600 bg-rose-50",
    },
    {
      title: "Stock Risk Alerts",
      value: `${metrics.critical_risk_predictions_count || 0} Critical`,
      subtitle: "Predicted < 7 days left",
      icon: AlertTriangle,
      color: "text-amber-600 bg-amber-50",
    },
    {
      title: "Customers & Dealers",
      value: `${metrics.total_customers} Accounts`,
      subtitle: `${metrics.active_dealers} approved dealers &bull; ${metrics.raw_material_stock_count} raw SKUs`,
      icon: Users,
      color: "text-cyan-600 bg-cyan-50",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Top Header & Shop Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">
            Enterprise Intelligence
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">
            Executive Operations Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/pos"
            className="px-3.5 py-2 bg-navy-950 hover:bg-navy-900 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-sm transition"
          >
            <ShoppingCart className="w-3.5 h-3.5 text-gold-400" />
            <span>Open POS Cashier</span>
          </Link>

          <Link
            href="/admin/shop-monitor"
            className="px-3.5 py-2 bg-gold-500 hover:bg-gold-600 text-navy-950 rounded-xl text-xs font-black flex items-center space-x-1.5 shadow-sm transition"
          >
            <MonitorCheck className="w-3.5 h-3.5" />
            <span>Shop Monitor Setup</span>
          </Link>

          <Link
            href="/admin/daily-summary"
            className="px-3.5 py-2 bg-white hover:bg-slate-100 text-navy-950 border border-slate-200 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition"
          >
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Daily Summary</span>
          </Link>

          <button
            type="button"
            onClick={loadMetrics}
            disabled={refreshing}
            className="flex items-center space-x-1.5 text-xs text-slate-600 hover:text-navy-950 bg-white px-3 py-2 rounded-xl border border-slate-200 font-semibold transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-gold-600" : "text-emerald-500"}`} />
            <span>{refreshing ? "Refreshing..." : "Sync Live DB"}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((k, idx) => {
          const Icon = k.icon;
          return (
            <div
              key={idx}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium flex flex-col justify-between space-y-3 hover:border-gold-300 transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase">{k.title}</span>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${k.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-xl font-black text-navy-950 tracking-tight">{k.value}</p>
                <p className="text-[11px] text-slate-400 font-medium mt-0.5">{k.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 30-Day Sales Trend Area Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-navy-950">30-Day Gross Revenue Trend</h3>
              <p className="text-xs text-slate-400">Daily sales velocity (LKR)</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.sales_trend_30_days || []}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0b1a30" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0b1a30" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any) => [`Rs. ${parseFloat(val).toLocaleString()}`, "Sales"]}
                  contentStyle={{
                    backgroundColor: "#0b1a30",
                    color: "#fff",
                    borderRadius: "8px",
                    border: "none",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#0b1a30"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#salesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Revenue Distribution */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div>
            <h3 className="font-bold text-base text-navy-950">Revenue by Category</h3>
            <p className="text-xs text-slate-400">Total volume contribution</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.category_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any) => [`Rs. ${parseFloat(val).toLocaleString()}`, "Revenue"]}
                  contentStyle={{
                    backgroundColor: "#0b1a30",
                    color: "#fff",
                    borderRadius: "8px",
                    border: "none",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="revenue" fill="#d4af37" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tables: Top-Selling Products, Smart Stock Prediction Alerts & Low-Stock Buffer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top-Selling Products */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-navy-950">Best-Selling Products</h3>
            <Link href="/admin/analytics" className="text-[11px] font-bold text-gold-600 hover:underline">
              Full Analytics &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {metrics.top_selling_products?.length === 0 ? (
              <p className="p-6 text-center text-slate-400">No recorded sales yet.</p>
            ) : (
              metrics.top_selling_products?.map((p: any, idx: number) => (
                <div key={idx} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-navy-950">{p.product_name}</p>
                    <p className="text-slate-400 font-mono text-[10px]">{p.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-navy-950">{p.units_sold} units</p>
                    <p className="text-gold-600 font-semibold text-[11px]">
                      Rs. {parseFloat(p.revenue).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Smart Stock Prediction Alerts */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-navy-950">Stock Prediction Alerts</h3>
            <Link
              href="/admin/stock-prediction"
              className="text-[11px] font-bold text-gold-600 hover:underline"
            >
              View Forecasts &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
            {forecasts.length === 0 ? (
              <p className="p-6 text-center text-slate-400">No forecast records yet.</p>
            ) : (
              forecasts.map((f: any) => (
                <div key={f.id} className="p-4 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-navy-950 truncate">{f.product_name}</p>
                    <p className="text-[10px] text-slate-400">
                      Stock: {f.current_stock} &bull; Reorder: {f.recommended_reorder_qty}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      f.risk_level === "CRITICAL"
                        ? "bg-rose-100 text-rose-800"
                        : f.risk_level === "HIGH"
                        ? "bg-amber-100 text-amber-800"
                        : f.risk_level === "MEDIUM"
                        ? "bg-blue-100 text-blue-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {f.risk_level}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Low-Stock Buffer Alerts */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h3 className="font-bold text-sm text-navy-950">Low-Stock Thresholds</h3>
            </div>
            <span className="text-xs font-semibold text-amber-600">Alerts</span>
          </div>
          <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
            {metrics.low_stock_alerts?.length === 0 ? (
              <div className="p-6 text-center text-emerald-600 font-medium flex items-center justify-center space-x-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>All stock meets minimum buffers.</span>
              </div>
            ) : (
              metrics.low_stock_alerts?.map((item: any, idx: number) => (
                <div key={idx} className="p-4 flex items-center justify-between">
                  <div>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                        item.item_type === "RAW_MATERIAL"
                          ? "bg-cyan-50 text-cyan-800"
                          : "bg-indigo-50 text-indigo-800"
                      }`}
                    >
                      {item.item_type}
                    </span>
                    <p className="font-bold text-navy-950 mt-1">{item.name}</p>
                    <p className="text-slate-400 font-mono text-[10px]">{item.sku}</p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="font-extrabold text-rose-600">
                      {parseFloat(item.current_stock).toLocaleString()} {item.unit}
                    </p>
                    <p className="text-slate-400 text-[10px]">
                      Min: {parseFloat(item.threshold).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
