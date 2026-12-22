"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  CheckCircle2,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/api";

interface ReturnFormItem {
  selected: boolean;
  product_id: number;
  product_name: string;
  sku: string;
  purchased_qty: number;
  already_returned_qty: number;
  remaining_qty: number;
  quantity: number;
  unit_price: number;
  condition: string;
}

export default function ReturnsPage() {
  const [returns, setReturns] = useState<any[]>([]);
  const [lookupOrders, setLookupOrders] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [billQuery, setBillQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Form State
  const [selectedOrderId, setSelectedOrderId] = useState<number | "">("");
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [returnItems, setReturnItems] = useState<ReturnFormItem[]>([]);
  const [refundMethod, setRefundMethod] = useState("CASH");
  const [reason, setReason] = useState("");
  const [restockInventory, setRestockInventory] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadReturns = async () => {
    try {
      setLoading(true);
      const rData = await apiRequest("/returns?limit=100");
      setReturns(Array.isArray(rData) ? rData : []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadLookupOrders = async (queryText = "") => {
    try {
      const qs = queryText.trim() ? `?query=${encodeURIComponent(queryText.trim())}&limit=50` : "?limit=50";
      const oData = await apiRequest(`/returns/lookup${qs}`);
      setLookupOrders(Array.isArray(oData) ? oData : []);
    } catch (err: any) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadReturns();
    loadLookupOrders();
  }, []);

  const handleOrderChange = (orderId: number) => {
    setSelectedOrderId(orderId || "");
    const ord = lookupOrders.find((o) => o.id === orderId);
    setSelectedOrder(ord || null);
    if (ord && Array.isArray(ord.items)) {
      setReturnItems(
        ord.items.map((it: any) => ({
          selected: it.remaining_qty > 0,
          product_id: it.product_id,
          product_name: it.product_name || `Product #${it.product_id}`,
          sku: it.sku || "",
          purchased_qty: it.purchased_qty ?? it.quantity ?? 1,
          already_returned_qty: it.already_returned_qty ?? 0,
          remaining_qty: it.remaining_qty ?? it.quantity ?? 1,
          quantity: Math.max(1, Math.min(1, it.remaining_qty ?? 1)),
          unit_price: parseFloat(it.unit_price || 0),
          condition: "NEW",
        }))
      );
    } else {
      setReturnItems([]);
    }
  };

  const selectedItemsForSubmit = useMemo(
    () => returnItems.filter((it) => it.selected && it.remaining_qty > 0 && it.quantity > 0),
    [returnItems]
  );

  const calculatedRefund = useMemo(
    () => selectedItemsForSubmit.reduce((acc, it) => acc + it.quantity * it.unit_price, 0),
    [selectedItemsForSubmit]
  );

  const filteredReturns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return returns;
    return returns.filter((r) => {
      const itemNames = Array.isArray(r.items) ? r.items.map((i: any) => i.product_name).join(" ") : "";
      const haystack = [
        r.return_number,
        r.order_number,
        r.invoice_number,
        r.customer_name,
        r.reason,
        itemNames,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [returns, searchTerm]);

  const handleCreateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId || !selectedOrder) {
      alert("Please select a Bill / Order to return items from.");
      return;
    }
    if (selectedItemsForSubmit.length === 0) {
      alert("Please check at least one returnable item.");
      return;
    }
    if (!reason.trim()) {
      alert("Please enter the reason for the return.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiRequest("/returns", {
        method: "POST",
        body: JSON.stringify({
          order_id: selectedOrderId,
          customer_id: selectedOrder.customer_id,
          reason: reason.trim(),
          refund_method: refundMethod,
          restock_inventory: restockInventory,
          items: selectedItemsForSubmit.map((it) => ({
            product_id: it.product_id,
            quantity: it.quantity,
            unit_price: it.unit_price,
            condition: it.condition,
          })),
        }),
      });

      setToast(
        `Return ${res.return_number} processed for ${res.order_number}. Refund: Rs. ${Number(
          res.refund_amount || 0
        ).toLocaleString()}`
      );
      setShowModal(false);
      setSelectedOrderId("");
      setSelectedOrder(null);
      setReturnItems([]);
      setReason("");
      await Promise.all([loadReturns(), loadLookupOrders(billQuery)]);
    } catch (err: any) {
      alert(err.message || "Failed to process return.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Inventory Restocking</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Product Returns &amp; Restocking</h1>
        </div>
        <button
          onClick={() => {
            setShowModal(true);
            loadLookupOrders(billQuery);
          }}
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
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm text-navy-950">Processed Returns Ledger</h3>
            <span className="text-xs text-slate-400">{filteredReturns.length} returned entries</span>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Bill #, Return #, Item, Customer, Reason..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-navy-950"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
              <tr>
                <th className="p-3.5">Return #</th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Bill / Order #</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Returned Items</th>
                <th className="p-3.5">Reason</th>
                <th className="p-3.5 text-right">Refund</th>
                <th className="p-3.5 text-center">Restocked</th>
                <th className="p-3.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">Loading returns history...</td>
                </tr>
              ) : filteredReturns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">No returns found.</td>
                </tr>
              ) : (
                filteredReturns.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition align-top">
                    <td className="p-3.5 font-mono font-bold text-navy-950 whitespace-nowrap">{r.return_number}</td>
                    <td className="p-3.5 text-slate-600 whitespace-nowrap">{r.return_date}</td>
                    <td className="p-3.5 whitespace-nowrap">
                      <div className="font-mono font-bold text-navy-950">{r.order_number || `#${r.order_id}`}</div>
                      {r.invoice_number && (
                        <div className="text-[10px] font-mono text-slate-500">{r.invoice_number}</div>
                      )}
                    </td>
                    <td className="p-3.5 text-slate-700">{r.customer_name || "Walk-in"}</td>
                    <td className="p-3.5">
                      {Array.isArray(r.items) && r.items.length > 0 ? (
                        <div className="space-y-1">
                          {r.items.map((it: any) => (
                            <div key={it.id} className="flex items-center gap-1.5 text-[11px]">
                              <span className="font-semibold text-navy-950">{it.product_name || `Product #${it.product_id}`}</span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                                &times;{it.quantity}
                              </span>
                              <span className="text-[10px] text-slate-400">({it.condition})</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="p-3.5 text-slate-600 max-w-xs whitespace-normal break-words">{r.reason}</td>
                    <td className="p-3.5 text-right whitespace-nowrap">
                      <div className="font-black text-rose-600">Rs. {Number(r.refund_amount || 0).toLocaleString()}</div>
                      <div className="text-[10px] text-slate-400">{r.refund_method}</div>
                    </td>
                    <td className="p-3.5 text-center whitespace-nowrap">
                      {r.restock_inventory ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          Restocked
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                          Not Restocked
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-center whitespace-nowrap">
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
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-navy-950">Process Customer Return &amp; Restock</h3>
                <p className="text-[11px] text-slate-500">Search by Bill / Order / Invoice # or select from recent sales</p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateReturn} className="space-y-3 text-xs">
              {/* Search Bill / Order / Invoice */}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={billQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBillQuery(val);
                      loadLookupOrders(val);
                    }}
                    placeholder="Type Bill / Order # (e.g. POS-..., ORD-...), Invoice #, or Customer..."
                    className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Select Bill / Order</label>
                <select
                  value={selectedOrderId}
                  onChange={(e) => handleOrderChange(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  required
                >
                  <option value="">-- Choose Bill / Order to Return --</option>
                  {lookupOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.order_number}
                      {o.invoice_number ? ` (${o.invoice_number})` : ""} — {o.customer_name} — Rs.{" "}
                      {Number(o.total_amount || 0).toLocaleString()} ({o.created_at ? new Date(o.created_at).toLocaleDateString() : ""})
                    </option>
                  ))}
                </select>
              </div>

              {selectedOrder && (
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-slate-200 pb-2">
                    <span className="font-bold text-navy-950">
                      Bill: <span className="font-mono">{selectedOrder.order_number}</span>
                      {selectedOrder.invoice_number && (
                        <span className="ml-2 text-slate-500">({selectedOrder.invoice_number})</span>
                      )}
                    </span>
                    <span className="text-slate-600">
                      Customer: <strong>{selectedOrder.customer_name}</strong>
                    </span>
                  </div>

                  <span className="font-bold text-navy-950 block">Select Items, Quantity &amp; Condition:</span>
                  {returnItems.length === 0 ? (
                    <p className="text-slate-500 text-xs">No line items found on this order.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {returnItems.map((item, idx) => (
                        <div
                          key={`${item.product_id}-${idx}`}
                          className={`flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg border ${
                            item.selected && item.remaining_qty > 0
                              ? "bg-white border-slate-200"
                              : "bg-slate-100/70 border-slate-200 opacity-60"
                          }`}
                        >
                          <label className="flex items-center gap-2 flex-1 min-w-[180px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.selected && item.remaining_qty > 0}
                              disabled={item.remaining_qty <= 0}
                              onChange={(e) => {
                                const updated = [...returnItems];
                                updated[idx].selected = e.target.checked;
                                setReturnItems(updated);
                              }}
                              className="rounded text-navy-950"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-navy-950 truncate">{item.product_name}</div>
                              <div className="text-[10px] text-slate-500">
                                Purchased: {item.purchased_qty}
                                {item.already_returned_qty > 0 && ` • Returned: ${item.already_returned_qty}`}
                                {` • Max returnable: ${item.remaining_qty} • Rs. ${item.unit_price.toLocaleString()}`}
                              </div>
                            </div>
                          </label>

                          <input
                            type="number"
                            min={1}
                            max={Math.max(1, item.remaining_qty)}
                            disabled={!item.selected || item.remaining_qty <= 0}
                            value={item.quantity}
                            onChange={(e) => {
                              const raw = Number(e.target.value);
                              const clamped = Math.max(1, Math.min(item.remaining_qty || 1, raw));
                              const updated = [...returnItems];
                              updated[idx].quantity = clamped;
                              setReturnItems(updated);
                            }}
                            className="w-16 px-2 py-1 bg-white border border-slate-200 rounded text-center font-bold"
                          />
                          <select
                            disabled={!item.selected || item.remaining_qty <= 0}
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
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-bold text-navy-950">
                    <span>Refund Total ({selectedItemsForSubmit.length} item(s)):</span>
                    <span className="text-sm text-rose-600">Rs. {calculatedRefund.toLocaleString()}</span>
                  </div>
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
                    <span>Restock Resellable Items</span>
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
                  disabled={submitting}
                  className="flex-1 py-2.5 bg-navy-950 text-white rounded-xl text-xs font-bold hover:bg-navy-900 transition disabled:opacity-50"
                >
                  {submitting ? "Processing..." : "Approve & Issue Refund"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="py-2.5 px-4 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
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
