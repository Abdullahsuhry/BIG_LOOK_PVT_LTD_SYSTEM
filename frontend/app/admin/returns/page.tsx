"use client";

import { useEffect, useState } from "react";
import { 
  RotateCcw, 
  Plus, 
  Search, 
  Boxes, 
  DollarSign, 
  CheckCircle2, 
  AlertCircle,
  PackageCheck
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function ReturnsPage() {
  const [returns, setReturns] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Form State
  const [selectedOrderId, setSelectedOrderId] = useState<number | "">("");
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [returnItems, setReturnItems] = useState<{ product_id: number; quantity: number; unit_price: number; condition: string }[]>([]);
  const [refundMethod, setRefundMethod] = useState("CASH");
  const [reason, setReason] = useState("");
  const [restockInventory, setRestockInventory] = useState(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const rData = await apiRequest("/returns?limit=100");
      setReturns(rData);

      const oData = await apiRequest("/orders?limit=100");
      setOrders(oData);

      const pData = await apiRequest("/products?limit=100");
      setProducts(pData);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOrderChange = (orderId: number) => {
    setSelectedOrderId(orderId);
    const ord = orders.find((o) => o.id === orderId);
    setSelectedOrder(ord || null);
    if (ord && ord.items) {
      setReturnItems(
        ord.items.map((it: any) => ({
          product_id: it.product_id,
          quantity: 1,
          unit_price: parseFloat(it.unit_price),
          condition: "NEW"
        }))
      );
    } else {
      setReturnItems([]);
    }
  };

  const handleCreateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId || !selectedOrder) {
      alert("Please select an order to return items from.");
      return;
    }
    if (returnItems.length === 0) {
      alert("No items selected for return.");
      return;
    }
    if (!reason.trim()) {
      alert("Please enter the reason for the return.");
      return;
    }

    try {
      const res = await apiRequest("/returns", {
        method: "POST",
        body: JSON.stringify({
          order_id: selectedOrderId,
          customer_id: selectedOrder.customer_id,
          reason: reason.trim(),
          refund_method: refundMethod,
          restock_inventory: restockInventory,
          items: returnItems
        })
      });

      setToast(`Return ${res.return_number} processed. Refund: Rs. ${res.refund_amount.toLocaleString()}`);
      setShowModal(false);
      setSelectedOrderId("");
      setSelectedOrder(null);
      setReturnItems([]);
      setReason("");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to process return.");
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Inventory Restocking</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Product Returns & Restocking</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-navy-950 hover:bg-navy-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-premium"
        >
          <Plus className="w-4 h-4" />
          <span>Process Customer Return</span>
        </button>
      </div>

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between">
          <span className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{toast}</span>
          </span>
          <button onClick={() => setToast(null)} className="font-bold text-emerald-600">×</button>
        </div>
      )}

      {/* Returns Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-navy-950">Processed Returns Ledger</h3>
          <span className="text-xs text-slate-400">{returns.length} returned entries</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
              <tr>
                <th className="p-3.5">Return #</th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Order Ref</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Reason</th>
                <th className="p-3.5 text-right">Refund Amount</th>
                <th className="p-3.5 text-center">Restocked</th>
                <th className="p-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">Loading returns history...</td>
                </tr>
              ) : returns.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">No returns recorded yet.</td>
                </tr>
              ) : (
                returns.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5 font-mono font-bold text-navy-950">{r.return_number}</td>
                    <td className="p-3.5 text-slate-600">{r.return_date}</td>
                    <td className="p-3.5 text-navy-950 font-bold">{r.order_number}</td>
                    <td className="p-3.5 text-slate-700">{r.customer_name}</td>
                    <td className="p-3.5 text-slate-600 max-w-xs truncate">{r.reason}</td>
                    <td className="p-3.5 text-right font-black text-rose-600">
                      Rs. {r.refund_amount.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-center">
                      {r.restock_inventory ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          Restocked
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                          Scrapped / Defective
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Process Return Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-base text-navy-950">Process Customer Return</h3>

            <form onSubmit={handleCreateReturn} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Select Order</label>
                <select
                  value={selectedOrderId}
                  onChange={(e) => handleOrderChange(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  required
                >
                  <option value="">-- Choose Order to Return --</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.order_number} - Rs. {parseFloat(o.total_amount).toLocaleString()} ({new Date(o.created_at).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              </div>

              {selectedOrder && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                  <span className="font-bold text-navy-950 block">Return Items & Condition:</span>
                  {returnItems.map((item, idx) => {
                    const prod = products.find((p) => p.id === item.product_id);
                    return (
                      <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex-1 truncate font-semibold">{prod?.name || "Item"}</span>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => {
                            const updated = [...returnItems];
                            updated[idx].quantity = Number(e.target.value);
                            setReturnItems(updated);
                          }}
                          className="w-16 px-2 py-1 bg-white border border-slate-200 rounded text-center"
                        />
                        <select
                          value={item.condition}
                          onChange={(e) => {
                            const updated = [...returnItems];
                            updated[idx].condition = e.target.value;
                            setReturnItems(updated);
                          }}
                          className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px]"
                        >
                          <option value="NEW">New (Resellable)</option>
                          <option value="RESELLABLE">Good Condition</option>
                          <option value="DAMAGED">Damaged</option>
                          <option value="DEFECTIVE">Defective</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Refund Method</label>
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  >
                    <option value="CASH">CASH</option>
                    <option value="STORE_CREDIT">STORE CREDIT</option>
                    <option value="ORIGINAL_METHOD">ORIGINAL PAYMENT</option>
                  </select>
                </div>
                <div className="flex items-center pt-5">
                  <label className="flex items-center space-x-2 cursor-pointer font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={restockInventory}
                      onChange={(e) => setRestockInventory(e.target.checked)}
                      className="rounded text-navy-950 focus:ring-navy-900 w-4 h-4"
                    />
                    <span>Restock Inventory</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Reason for Return</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Incorrect size requested or factory defect reported..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  required
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-navy-950 text-white rounded-xl text-xs font-bold hover:bg-navy-900 transition"
                >
                  Approve & Issue Refund
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="py-2 px-4 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
