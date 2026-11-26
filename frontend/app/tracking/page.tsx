"use client";

import { useState } from "react";
import { 
  Truck, 
  Search, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  Package, 
  ShieldCheck,
  AlertCircle
} from "lucide-react";
import { apiRequest } from "@/lib/api";

const STAGES = [
  { key: "PENDING", label: "Order Received" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "PROCESSING", label: "In Production / Packing" },
  { key: "DISPATCHED", label: "Dispatched from Warehouse" },
  { key: "IN_TRANSIT", label: "Regional Courier In Transit" },
  { key: "DELIVERED", label: "Delivered & Signed" },
];

export default function TrackingPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [order, setOrder] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim()) return;

    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      // Find orders matching this ref
      const list = await apiRequest(`/orders?limit=100`);
      const matched = list.find((o: any) => o.order_number.toLowerCase() === orderNumber.trim().toLowerCase());
      if (matched) {
        setOrder(matched);
      } else {
        setOrder(null);
        setError(`No order found matching reference "${orderNumber}". Please verify your order receipt.`);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getStageIndex = (status: string) => {
    const idx = STAGES.findIndex((s) => s.key === status);
    return idx === -1 ? 0 : idx;
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
      <div className="text-center space-y-2">
        <div className="inline-flex w-12 h-12 rounded-xl bg-navy-900 border border-gold-400 items-center justify-center shadow-md">
          <Truck className="w-6 h-6 text-gold-400" />
        </div>
        <h1 className="text-3xl font-extrabold text-navy-950">Sri Lanka Island-Wide Order Tracking</h1>
        <p className="text-sm text-slate-500">Real-time status tracking across regional distribution hubs</p>
      </div>

      {/* Search Input Box */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium">
        <form onSubmit={handleTrack} className="flex items-center space-x-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="Enter your order reference (e.g. ORD-2026-0001)..."
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-navy-900"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-sm rounded-xl shadow-md transition-colors"
          >
            {loading ? "Searching..." : "Track Order"}
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Tracking Result Card */}
      {order && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium p-8 space-y-8">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-5 gap-4">
            <div>
              <span className="text-[10px] font-bold text-gold-500 uppercase tracking-widest">Verified Consignment</span>
              <h2 className="text-2xl font-black text-navy-950">{order.order_number}</h2>
              <p className="text-xs text-slate-400">Placed on: {new Date(order.created_at).toLocaleString()}</p>
            </div>
            <div className="text-left sm:text-right">
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-navy-900 text-gold-400">
                Current Status: {order.order_status}
              </span>
              <p className="text-xs text-slate-600 font-semibold mt-1">Total: LKR {parseFloat(order.total_amount).toLocaleString()}</p>
            </div>
          </div>

          {/* Stepper Progress Bar */}
          <div className="py-4">
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              {STAGES.map((s, idx) => {
                const currentIdx = getStageIndex(order.order_status);
                const isCompleted = idx <= currentIdx;
                const isCurrent = idx === currentIdx;

                return (
                  <div
                    key={s.key}
                    className={`p-3 rounded-xl border text-center space-y-2 transition-all ${
                      isCurrent
                        ? "border-gold-400 bg-gold-50 shadow-sm"
                        : isCompleted
                        ? "border-navy-900/20 bg-slate-50"
                        : "border-slate-100 opacity-50"
                    }`}
                  >
                    <div
                      className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center text-xs font-bold ${
                        isCompleted ? "bg-navy-900 text-gold-400" : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <p className="font-bold text-[11px] text-navy-950 leading-tight">{s.label}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Line Items Snapshot */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-2">
            <h4 className="font-bold text-navy-950 uppercase tracking-wider text-[10px]">Package Contents</h4>
            <div className="divide-y divide-slate-200/60">
              {order.items?.map((item: any) => (
                <div key={item.id} className="py-2 flex justify-between">
                  <span className="font-semibold text-slate-800">{item.product_name} &times; {item.quantity}</span>
                  <span className="font-mono text-navy-950">LKR {parseFloat(item.total_price).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
