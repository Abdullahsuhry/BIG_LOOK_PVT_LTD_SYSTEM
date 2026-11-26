"use client";

import { useEffect, useState } from "react";
import { 
  Factory, 
  Layers, 
  Play, 
  CheckCircle, 
  AlertOctagon, 
  ShieldCheck, 
  Plus,
  ArrowRight
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function AdminManufacturingPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New Work Order State
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [targetQty, setTargetQty] = useState("50");
  const [overheadCost, setOverheadCost] = useState("5000");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ord, prd, wh] = await Promise.all([
        apiRequest("/production"),
        apiRequest("/products"),
        apiRequest("/warehouses")
      ]);
      setOrders(ord);
      setProducts(prd);
      setWarehouses(wh);
      if (prd.length > 0 && !selectedProductId) {
        setSelectedProductId(prd[0].id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !warehouses[0]?.id) return;
    try {
      await apiRequest("/production", {
        method: "POST",
        body: JSON.stringify({
          product_id: selectedProductId,
          warehouse_id: warehouses[0].id,
          target_quantity: parseInt(targetQty),
          scheduled_start_date: new Date().toISOString().split("T")[0],
          labor_and_overhead_cost: parseFloat(overheadCost)
        })
      });
      loadData();
    } catch (err: any) {
      alert(`Error creating work order: ${err.message}`);
    }
  };

  const handleReserve = async (id: number) => {
    try {
      const res = await apiRequest(`/production/${id}/reserve`, { method: "POST" });
      alert(`Materials reserved via BOM! Reserved raw material cost: LKR ${res.reserved_cost.toLocaleString()}`);
      loadData();
    } catch (err: any) {
      alert(`Reservation failed: ${err.message}`);
    }
  };

  const handleStart = async (id: number) => {
    try {
      await apiRequest(`/production/${id}/start`, { method: "POST" });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleQA = async (id: number, target: number) => {
    const passedStr = prompt(`Enter units passed inspection (out of ${target}):`, String(target));
    if (!passedStr) return;
    const passed = parseInt(passedStr);
    const rejected = Math.max(0, target - passed);

    try {
      await apiRequest(`/production/${id}/qa`, {
        method: "POST",
        body: JSON.stringify({
          units_inspected: target,
          units_passed: passed,
          units_rejected: rejected,
          remarks: "Standard floor inspection"
        })
      });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleComplete = async (id: number) => {
    try {
      const res = await apiRequest(`/production/${id}/complete`, { method: "POST" });
      alert(`Manufacturing order ${res.order_number} completed! Yielded ${res.produced_quantity} finished units. Unit cost: LKR ${parseFloat(res.calculated_unit_cost).toLocaleString()}`);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading manufacturing orders & factory workflows...</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-950">Factory & Manufacturing Operations</h1>
        <p className="text-sm text-slate-500">Bill of Materials (BOM), automated material reservation, QA inspections, and costing</p>
      </div>

      {/* Schedule New Work Order */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-navy-950 flex items-center space-x-2">
          <Plus className="w-4 h-4 text-gold-500" />
          <span>Schedule Factory Work Order</span>
        </h3>
        <form onSubmit={handleCreateOrder} className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Target Product</label>
            <select
              value={selectedProductId || ""}
              onChange={(e) => setSelectedProductId(parseInt(e.target.value))}
              className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Target Quantity</label>
            <input
              type="number"
              required
              min="1"
              value={targetQty}
              onChange={(e) => setTargetQty(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Labor & Overhead (LKR)</label>
            <input
              type="number"
              required
              min="0"
              value={overheadCost}
              onChange={(e) => setOverheadCost(e.target.value)}
              className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-2.5 bg-navy-900 text-gold-400 font-bold text-xs rounded-lg shadow-sm hover:bg-navy-800"
            >
              Create Work Order
            </button>
          </div>
        </form>
      </div>

      {/* Work Orders Management Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950">
          Manufacturing Work Orders ({orders.length})
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {orders.map((o) => {
            const product = products.find((p) => p.id === o.product_id);
            return (
              <div key={o.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1 max-w-md">
                  <div className="flex items-center space-x-2">
                    <span className="font-mono font-bold text-navy-950 text-sm">{o.order_number}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      o.status === "COMPLETED" ? "bg-emerald-100 text-emerald-800" :
                      o.status === "IN_PROGRESS" ? "bg-blue-100 text-blue-800" :
                      o.status === "RESERVED" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"
                    }`}>
                      {o.status}
                    </span>
                  </div>
                  <p className="font-bold text-slate-800">{product?.name || "Product"}</p>
                  <p className="text-slate-500">
                    Target: <strong>{o.target_quantity} units</strong> &bull; Produced: <strong>{o.produced_quantity}</strong> &bull; Rejected: <strong>{o.rejected_quantity}</strong>
                  </p>
                  <p className="text-gold-600 font-semibold text-[11px]">
                    Total Production Cost: LKR {parseFloat(o.total_production_cost).toLocaleString()} (Unit: LKR {parseFloat(o.calculated_unit_cost).toLocaleString()})
                  </p>
                </div>

                {/* Workflow Actions Based on State Machine */}
                <div className="flex items-center space-x-2.5">
                  {o.status === "DRAFT" && (
                    <button
                      onClick={() => handleReserve(o.id)}
                      className="px-3.5 py-2 rounded-lg bg-navy-900 text-gold-400 font-bold text-xs shadow-sm hover:bg-navy-800 flex items-center space-x-1"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Check & Reserve BOM</span>
                    </button>
                  )}

                  {o.status === "RESERVED" && (
                    <button
                      onClick={() => handleStart(o.id)}
                      className="px-3.5 py-2 rounded-lg bg-blue-600 text-white font-bold text-xs shadow-sm hover:bg-blue-700 flex items-center space-x-1"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Manufacturing</span>
                    </button>
                  )}

                  {(o.status === "IN_PROGRESS" || o.status === "QA_PENDING") && (
                    <button
                      onClick={() => handleQA(o.id, o.target_quantity)}
                      className="px-3.5 py-2 rounded-lg bg-amber-600 text-white font-bold text-xs shadow-sm hover:bg-amber-700 flex items-center space-x-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Record QA Inspection</span>
                    </button>
                  )}

                  {o.status === "QA_COMPLETED" && (
                    <button
                      onClick={() => handleComplete(o.id)}
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs shadow-sm hover:bg-emerald-700 flex items-center space-x-1"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Complete & Deposit Stock</span>
                    </button>
                  )}

                  {o.status === "COMPLETED" && (
                    <span className="text-emerald-700 font-bold flex items-center space-x-1">
                      <CheckCircle className="w-4 h-4" />
                      <span>Finished Goods Deposited in WH</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
