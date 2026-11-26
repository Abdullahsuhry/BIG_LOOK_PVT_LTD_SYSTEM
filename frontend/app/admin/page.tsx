"use client";

import { useEffect, useState } from "react";
import { 
  TrendingUp, 
  DollarSign, 
  ShoppingCart, 
  Users, 
  Package, 
  Factory, 
  AlertTriangle, 
  CheckCircle2, 
  Clock,
  ArrowUpRight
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
  ResponsiveContainer 
} from "recharts";
import { apiRequest } from "@/lib/api";

export default function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadMetrics() {
      try {
        const data = await apiRequest("/dashboard/metrics");
        setMetrics(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadMetrics();
  }, []);

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Calculating real-time database KPIs...</div>;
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
      title: "Total Gross Revenue",
      value: `LKR ${parseFloat(metrics.total_revenue).toLocaleString()}`,
      subtitle: "All-time confirmed sales",
      icon: DollarSign,
      color: "text-emerald-600 bg-emerald-50",
    },
    {
      title: "Today's Sales",
      value: `LKR ${parseFloat(metrics.today_sales).toLocaleString()}`,
      subtitle: "Real-time daily intake",
      icon: TrendingUp,
      color: "text-navy-900 bg-navy-50",
    },
    {
      title: "Monthly Sales",
      value: `LKR ${parseFloat(metrics.monthly_sales).toLocaleString()}`,
      subtitle: "Current month to date",
      icon: TrendingUp,
      color: "text-gold-600 bg-gold-50",
    },
    {
      title: "Total Orders",
      value: metrics.total_orders,
      subtitle: `${metrics.pending_orders} pending fulfillment`,
      icon: ShoppingCart,
      color: "text-amber-600 bg-amber-50",
    },
    {
      title: "Commercial Dealers",
      value: metrics.active_dealers,
      subtitle: `${metrics.total_customers} total accounts`,
      icon: Users,
      color: "text-blue-600 bg-blue-50",
    },
    {
      title: "Available Finished Stock",
      value: `${metrics.available_finished_stock} units`,
      subtitle: "Across warehouses",
      icon: Package,
      color: "text-indigo-600 bg-indigo-50",
    },
    {
      title: "Raw Material Items",
      value: `${metrics.raw_material_stock_count} SKUs`,
      subtitle: "Monitored inventory",
      icon: Factory,
      color: "text-cyan-600 bg-cyan-50",
    },
    {
      title: "Outstanding Payments",
      value: `LKR ${parseFloat(metrics.outstanding_payments).toLocaleString()}`,
      subtitle: "Unpaid & partial invoices",
      icon: Clock,
      color: "text-rose-600 bg-rose-50",
    },
  ];

  return (
    <div className="space-y-8">
      
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Enterprise Intelligence</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Executive Operations Dashboard</h1>
        </div>
        <div className="flex items-center space-x-2 text-xs text-slate-500 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Live Database Synchronized</span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((k, idx) => {
          const Icon = k.icon;
          return (
            <div
              key={idx}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-premium flex flex-col justify-between space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">{k.title}</span>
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
                  formatter={(val: any) => [`LKR ${parseFloat(val).toLocaleString()}`, "Sales"]}
                  contentStyle={{ backgroundColor: "#0b1a30", color: "#fff", borderRadius: "8px", border: "none", fontSize: "12px" }}
                />
                <Area type="monotone" dataKey="sales" stroke="#0b1a30" strokeWidth={2.5} fillOpacity={1} fill="url(#salesGrad)" />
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
                  formatter={(val: any) => [`LKR ${parseFloat(val).toLocaleString()}`, "Revenue"]}
                  contentStyle={{ backgroundColor: "#0b1a30", color: "#fff", borderRadius: "8px", border: "none", fontSize: "12px" }}
                />
                <Bar dataKey="revenue" fill="#d4af37" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Tables: Top-Selling Products & Low-Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Top-Selling Products */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-sm text-navy-950">Top-Selling Products</h3>
            <span className="text-xs font-semibold text-slate-400">Units Sold</span>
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
                    <p className="text-gold-600 font-semibold text-[11px]">LKR {parseFloat(p.revenue).toLocaleString()}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Low-Stock Alerts */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h3 className="font-bold text-sm text-navy-950">Low-Stock Buffer Alerts</h3>
            </div>
            <span className="text-xs font-semibold text-amber-600">Threshold Breaches</span>
          </div>
          <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
            {metrics.low_stock_alerts?.length === 0 ? (
              <div className="p-6 text-center text-emerald-600 font-medium flex items-center justify-center space-x-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>All raw materials and products meet minimum buffer thresholds.</span>
              </div>
            ) : (
              metrics.low_stock_alerts?.map((item: any, idx: number) => (
                <div key={idx} className="p-4 flex items-center justify-between">
                  <div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                      item.item_type === "RAW_MATERIAL" ? "bg-cyan-50 text-cyan-800" : "bg-indigo-50 text-indigo-800"
                    }`}>
                      {item.item_type}
                    </span>
                    <p className="font-bold text-navy-950 mt-1">{item.name}</p>
                    <p className="text-slate-400 font-mono text-[10px]">{item.sku}</p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="font-extrabold text-rose-600">
                      {parseFloat(item.current_stock).toLocaleString()} {item.unit}
                    </p>
                    <p className="text-slate-400 text-[10px]">Min: {parseFloat(item.threshold).toLocaleString()}</p>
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
