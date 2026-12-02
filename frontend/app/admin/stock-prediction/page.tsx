"use client";

import { useEffect, useState } from "react";
import { 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle2, 
  AlertOctagon, 
  RefreshCw, 
  ShoppingBag, 
  Check, 
  X, 
  Info,
  Calendar,
  Layers,
  Search
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function StockPredictionPage() {
  const [forecasts, setForecasts] = useState<any[]>([]);
  const [reorders, setReorders] = useState<any[]>([]);
  const [riskFilter, setRiskFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Review modal state
  const [selectedReorder, setSelectedReorder] = useState<any | null>(null);
  const [approvedQty, setApprovedQty] = useState<number>(0);
  const [rejectionReason, setRejectionReason] = useState<string>("");

  const loadData = async () => {
    try {
      setLoading(true);
      const url = riskFilter === "ALL" 
        ? "/stock-prediction/forecasts" 
        : `/stock-prediction/forecasts?risk_level=${riskFilter}`;
      const fData = await apiRequest(url);
      setForecasts(fData);

      const rData = await apiRequest("/stock-prediction/reorders");
      setReorders(rData);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [riskFilter]);

  const handleRecalculate = async () => {
    try {
      setCalculating(true);
      await apiRequest("/stock-prediction/calculate", { method: "POST" });
      setToast("Stock prediction models successfully updated from latest sales data.");
      await loadData();
    } catch (err: any) {
      setToast(err.message || "Failed to recalculate forecasts.");
    } finally {
      setCalculating(false);
    }
  };

  const handleApproveReorder = async (id: number) => {
    try {
      await apiRequest(`/stock-prediction/reorders/${id}/approve`, {
        method: "POST",
        body: JSON.stringify({ approved_qty: approvedQty > 0 ? approvedQty : undefined })
      });
      setToast("Reorder recommendation approved.");
      setSelectedReorder(null);
      await loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleRejectReorder = async (id: number) => {
    if (!rejectionReason.trim()) {
      alert("Please provide a reason for rejecting this recommendation.");
      return;
    }
    try {
      await apiRequest(`/stock-prediction/reorders/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({ rejection_reason: rejectionReason })
      });
      setToast("Reorder recommendation rejected.");
      setSelectedReorder(null);
      await loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleConvertToPO = async (id: number) => {
    try {
      const res = await apiRequest(`/stock-prediction/reorders/${id}/convert-to-po`, { method: "POST" });
      setToast(`Generated Purchase Order: ${res.po_number}`);
      await loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filteredForecasts = forecasts.filter((f) => 
    f.product_name.toLowerCase().includes(search.toLowerCase()) ||
    f.product_sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Inventory Intelligence</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Smart Stock Prediction & Forecasting</h1>
        </div>
        <button
          onClick={handleRecalculate}
          disabled={calculating}
          className="bg-navy-950 hover:bg-navy-900 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-premium"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${calculating ? "animate-spin" : ""}`} />
          <span>{calculating ? "Calculating Historical Sales..." : "Recalculate Forecasts"}</span>
        </button>
      </div>

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-emerald-600 font-bold">×</button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-rose-500 uppercase">Critical Depletion (&lt; 7 Days)</span>
          <p className="text-2xl font-black text-rose-600 mt-1">
            {forecasts.filter((f) => f.risk_level === "CRITICAL").length}
          </p>
          <span className="text-[11px] text-slate-400">Immediate action required</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-amber-500 uppercase">High Depletion (7-14 Days)</span>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {forecasts.filter((f) => f.risk_level === "HIGH").length}
          </p>
          <span className="text-[11px] text-slate-400">Reorder within this week</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-blue-500 uppercase">Medium Buffer (14-30 Days)</span>
          <p className="text-2xl font-black text-blue-600 mt-1">
            {forecasts.filter((f) => f.risk_level === "MEDIUM").length}
          </p>
          <span className="text-[11px] text-slate-400">Stable inventory level</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-emerald-500 uppercase">Healthy Inventory (&gt; 30 Days)</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {forecasts.filter((f) => f.risk_level === "NORMAL").length}
          </p>
          <span className="text-[11px] text-slate-400">Sufficient supply</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-premium flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center space-x-1.5 overflow-x-auto w-full sm:w-auto">
          {["ALL", "CRITICAL", "HIGH", "MEDIUM", "NORMAL"].map((lvl) => (
            <button
              key={lvl}
              onClick={() => setRiskFilter(lvl)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                riskFilter === lvl
                  ? "bg-navy-950 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none"
          />
        </div>
      </div>

      {/* Forecast Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
              <tr>
                <th className="p-3.5">Product</th>
                <th className="p-3.5 text-center">Current Stock</th>
                <th className="p-3.5 text-center">Avg Daily Sales</th>
                <th className="p-3.5 text-center">Estimated Days Left</th>
                <th className="p-3.5 text-center">Predicted Stockout</th>
                <th className="p-3.5 text-center">Incoming PO</th>
                <th className="p-3.5 text-center">Reorder Qty</th>
                <th className="p-3.5 text-center">Risk Level</th>
                <th className="p-3.5">Transparent Calculation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    Computing historical stock velocities...
                  </td>
                </tr>
              ) : filteredForecasts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    No products matching this risk filter.
                  </td>
                </tr>
              ) : (
                filteredForecasts.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5">
                      <p className="font-bold text-navy-950">{f.product_name}</p>
                      <span className="text-[10px] text-slate-400 font-mono">{f.product_sku}</span>
                    </td>
                    <td className="p-3.5 text-center font-bold">
                      <span className={f.current_stock === 0 ? "text-rose-600" : "text-navy-950"}>
                        {f.current_stock}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      {f.avg_daily_sales > 0 ? (
                        <div>
                          <span className="font-bold text-navy-950 block">{Number(f.avg_daily_sales).toFixed(2)} / day</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            7d:{f.sales_7d} &bull; 30d:{f.sales_30d} &bull; 90d:{f.sales_90d}
                          </span>
                          {f.trend_percent !== 0 && (
                            <span
                              className={`block text-[10px] font-bold ${
                                f.trend_percent > 0 ? "text-emerald-600" : "text-rose-500"
                              }`}
                            >
                              {f.trend_percent > 0 ? `+${f.trend_percent}%` : `${f.trend_percent}%`} vs 30d
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[10px]">No sales recorded</span>
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      {f.estimated_days_remaining !== null ? (
                        <span className={`font-bold ${
                          f.estimated_days_remaining <= 7 ? "text-rose-600" : f.estimated_days_remaining <= 14 ? "text-amber-600" : "text-navy-950"
                        }`}>
                          {f.estimated_days_remaining} Days
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[10px]">Indefinite</span>
                      )}
                    </td>
                    <td className="p-3.5 text-center text-slate-600">
                      {f.predicted_stockout_date || "—"}
                    </td>
                    <td className="p-3.5 text-center font-medium text-slate-600">
                      {f.incoming_po_stock > 0 ? (
                        <span className="text-blue-600 font-bold">+{f.incoming_po_stock}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      {f.recommended_reorder_qty > 0 ? (
                        <span className="px-2 py-0.5 rounded bg-gold-50 text-gold-700 font-bold border border-gold-200">
                          {f.recommended_reorder_qty} units
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        f.risk_level === "CRITICAL"
                          ? "bg-rose-100 text-rose-800"
                          : f.risk_level === "HIGH"
                          ? "bg-amber-100 text-amber-800"
                          : f.risk_level === "MEDIUM"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}>
                        {f.risk_level}
                      </span>
                    </td>
                    <td className="p-3.5 text-[11px] text-slate-500 max-w-xs">
                      {f.calculation_notes?.includes("Insufficient sales history") ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          <Info className="w-3 h-3" /> Insufficient sales history
                        </span>
                      ) : (
                        f.calculation_notes
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Owner Reorder Recommendations Review Section */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-sm text-navy-950">Pending Reorder Recommendations</h3>
            <p className="text-xs text-slate-400">Store owner approval workflow before issuing purchase orders</p>
          </div>
          <span className="text-xs font-bold text-gold-600 bg-gold-50 px-2 py-1 rounded-lg">
            {reorders.filter((r) => r.status === "PENDING").length} Pending Review
          </span>
        </div>

        <div className="divide-y divide-slate-100 text-xs">
          {reorders.length === 0 ? (
            <div className="p-6 text-center text-slate-400">No reorder recommendations generated yet.</div>
          ) : (
            reorders.map((r) => (
              <div key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-navy-950 text-sm">{r.product_name}</p>
                  <p className="text-slate-400 font-mono text-[11px]">{r.product_sku}</p>
                  <p className="text-slate-600 mt-1">
                    Recommended: <strong className="text-navy-950">{r.recommended_qty} units</strong> 
                    {" "}• Est. Cost: <strong>Rs. {r.estimated_cost?.toLocaleString()}</strong>
                  </p>
                  {r.rejection_reason && (
                    <p className="text-rose-600 text-[10px] mt-0.5">Rejected reason: {r.rejection_reason}</p>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                    r.status === "PENDING"
                      ? "bg-amber-100 text-amber-800"
                      : r.status === "APPROVED"
                      ? "bg-blue-100 text-blue-800"
                      : r.status === "ORDERED"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                  }`}>
                    {r.status}
                  </span>

                  {r.status === "PENDING" && (
                    <>
                      <button
                        onClick={() => {
                          setSelectedReorder(r);
                          setApprovedQty(r.recommended_qty);
                        }}
                        className="px-3 py-1.5 bg-navy-950 hover:bg-navy-900 text-white font-bold rounded-lg text-xs"
                      >
                        Review & Approve
                      </button>
                    </>
                  )}

                  {r.status === "APPROVED" && (
                    <button
                      onClick={() => handleConvertToPO(r.id)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs flex items-center space-x-1"
                    >
                      <ShoppingBag className="w-3 h-3" />
                      <span>Generate PO</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Review Modal */}
      {selectedReorder && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-base text-navy-950">Review Reorder Recommendation</h3>
            <p className="text-xs text-slate-500">
              Product: <strong>{selectedReorder.product_name}</strong> ({selectedReorder.product_sku})
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Approved Reorder Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={approvedQty}
                  onChange={(e) => setApprovedQty(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Rejection Reason (if rejecting)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Discontinued product or alternate vendor selected..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => handleApproveReorder(selectedReorder.id)}
                className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
              >
                Approve Reorder
              </button>
              <button
                onClick={() => handleRejectReorder(selectedReorder.id)}
                className="py-2 px-4 bg-rose-100 text-rose-700 rounded-xl text-xs font-bold hover:bg-rose-200 transition"
              >
                Reject
              </button>
              <button
                onClick={() => setSelectedReorder(null)}
                className="py-2 px-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
