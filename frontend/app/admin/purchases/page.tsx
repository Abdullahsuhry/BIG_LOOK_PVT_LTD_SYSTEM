"use client";

import { useEffect, useState } from "react";
import { 
  ShoppingBag, 
  Plus, 
  Search, 
  Boxes, 
  DollarSign, 
  CheckCircle2, 
  PackageCheck, 
  CreditCard,
  Truck
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function PurchasesPage() {
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // New PO Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [poItems, setPoItems] = useState<{ product_id: number; quantity_ordered: number; unit_cost: number }[]>([]);
  const [notes, setNotes] = useState("");

  // Receive Modal
  const [receivePo, setReceivePo] = useState<any | null>(null);
  const [receiveMap, setReceiveMap] = useState<{ [productId: number]: number }>({});

  // Payment Modal
  const [payPo, setPayPo] = useState<any | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number | "">("");
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");

  const loadData = async () => {
    try {
      setLoading(true);
      const [pos, sups, prods, whs] = await Promise.all([
        apiRequest("/purchases?limit=100"),
        apiRequest("/suppliers?limit=100"),
        apiRequest("/products?limit=200"),
        apiRequest("/warehouses?limit=50")
      ]);
      setPurchaseOrders(pos);
      setSuppliers(sups);
      setProducts(prods);
      setWarehouses(whs);

      if (sups.length > 0 && !supplierId) setSupplierId(sups[0].id);
      if (whs.length > 0 && !warehouseId) setWarehouseId(whs[0].id);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddItemToPo = (prodId: number) => {
    const prod = products.find((p) => p.id === prodId);
    if (!prod) return;
    setPoItems((prev) => [
      ...prev,
      {
        product_id: prod.id,
        quantity_ordered: 50,
        unit_cost: parseFloat(prod.cost_price || 0)
      }
    ]);
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || poItems.length === 0) {
      alert("Please select a supplier and add at least one product item.");
      return;
    }

    try {
      const res = await apiRequest("/purchases", {
        method: "POST",
        body: JSON.stringify({
          supplier_id: supplierId,
          warehouse_id: warehouseId || undefined,
          notes: notes.trim() || undefined,
          items: poItems
        })
      });
      setToast(`Purchase Order ${res.po_number} created successfully.`);
      setShowCreateModal(false);
      setPoItems([]);
      setNotes("");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to create purchase order.");
    }
  };

  const handleReceiveStock = async () => {
    if (!receivePo) return;
    try {
      const itemsPayload = Object.entries(receiveMap).map(([prodId, qty]) => ({
        product_id: Number(prodId),
        quantity_received: Number(qty)
      }));

      const res = await apiRequest(`/purchases/${receivePo.id}/receive`, {
        method: "POST",
        body: JSON.stringify({ items: itemsPayload })
      });

      setToast("Items received and inventory stock successfully incremented!");
      setReceivePo(null);
      setReceiveMap({});
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to receive goods.");
    }
  };

  const handleSupplierPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentAmount || Number(paymentAmount) <= 0) {
      alert("Please enter a valid payment amount.");
      return;
    }

    try {
      const res = await apiRequest(`/purchases/${payPo.id}/payment`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(paymentAmount),
          payment_method: paymentMethod
        })
      });

      setToast(res.message);
      setPayPo(null);
      setPaymentAmount("");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to record payment.");
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Procurement & Supply Chain</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Supplier Purchase Orders</h1>
        </div>
        <button
          onClick={() => {
            setShowCreateModal(true);
            if (products.length > 0 && poItems.length === 0) {
              handleAddItemToPo(products[0].id);
            }
          }}
          className="bg-navy-950 hover:bg-navy-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-premium"
        >
          <Plus className="w-4 h-4" />
          <span>New Purchase Order</span>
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

      {/* Purchase Orders Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-navy-950">Purchase Orders Ledger</h3>
          <span className="text-xs text-slate-400">{purchaseOrders.length} orders recorded</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
              <tr>
                <th className="p-3.5">PO #</th>
                <th className="p-3.5">Order Date</th>
                <th className="p-3.5">Supplier</th>
                <th className="p-3.5">Warehouse</th>
                <th className="p-3.5 text-right">Total (LKR)</th>
                <th className="p-3.5 text-right">Paid</th>
                <th className="p-3.5 text-right">Balance Due</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">Loading purchase orders...</td>
                </tr>
              ) : purchaseOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">No purchase orders found.</td>
                </tr>
              ) : (
                purchaseOrders.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5 font-mono font-bold text-navy-950">{po.po_number}</td>
                    <td className="p-3.5 text-slate-600">{po.order_date}</td>
                    <td className="p-3.5 font-bold text-navy-950">{po.supplier_name}</td>
                    <td className="p-3.5 text-slate-600">{po.warehouse_name || "Central DC"}</td>
                    <td className="p-3.5 text-right font-bold text-navy-950">
                      Rs. {po.total_amount.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-right font-medium text-emerald-600">
                      Rs. {po.amount_paid.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-right font-black">
                      <span className={po.balance_due > 0 ? "text-rose-600" : "text-slate-400"}>
                        Rs. {po.balance_due.toLocaleString()}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        po.status === "RECEIVED" 
                          ? "bg-emerald-50 text-emerald-700" 
                          : po.status === "PARTIALLY_RECEIVED"
                          ? "bg-blue-50 text-blue-700"
                          : po.status === "ORDERED"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-600"
                      }`}>
                        {po.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-center space-x-1.5">
                      {po.status !== "RECEIVED" && (
                        <button
                          onClick={() => {
                            setReceivePo(po);
                            const initialMap: any = {};
                            po.items?.forEach((it: any) => {
                              initialMap[it.product_id] = it.quantity_ordered - it.quantity_received;
                            });
                            setReceiveMap(initialMap);
                          }}
                          className="px-2.5 py-1 bg-navy-950 hover:bg-navy-900 text-white rounded text-[10px] font-bold transition"
                        >
                          Receive Goods
                        </button>
                      )}
                      {po.balance_due > 0 && (
                        <button
                          onClick={() => {
                            setPayPo(po);
                            setPaymentAmount(po.balance_due);
                          }}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold transition"
                        >
                          Pay Supplier
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Purchase Order Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-base text-navy-950">Create Supplier Purchase Order</h3>

            <form onSubmit={handleCreatePo} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Supplier</label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                    required
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-600 block mb-1">Destination Warehouse</label>
                  <select
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Items in PO */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-950">Ordered Products:</span>
                  <select
                    onChange={(e) => {
                      if (e.target.value) handleAddItemToPo(Number(e.target.value));
                    }}
                    className="text-[11px] bg-white border border-slate-200 rounded px-2 py-1 font-semibold"
                  >
                    <option value="">+ Add Product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                {poItems.map((item, idx) => {
                  const prod = products.find((p) => p.id === item.product_id);
                  return (
                    <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex-1 truncate font-semibold">{prod?.name}</span>
                      <div className="flex items-center space-x-1">
                        <span className="text-[10px] text-slate-400">Qty:</span>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity_ordered}
                          onChange={(e) => {
                            const updated = [...poItems];
                            updated[idx].quantity_ordered = Number(e.target.value);
                            setPoItems(updated);
                          }}
                          className="w-16 px-2 py-1 bg-white border border-slate-200 rounded text-center"
                        />
                      </div>
                      <div className="flex items-center space-x-1">
                        <span className="text-[10px] text-slate-400">Cost:</span>
                        <input
                          type="number"
                          min="0"
                          value={item.unit_cost}
                          onChange={(e) => {
                            const updated = [...poItems];
                            updated[idx].unit_cost = Number(e.target.value);
                            setPoItems(updated);
                          }}
                          className="w-20 px-2 py-1 bg-white border border-slate-200 rounded text-right"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Notes / Instructions</label>
                <input
                  type="text"
                  placeholder="e.g. Deliver before next Monday morning..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-navy-950 text-white rounded-xl text-xs font-bold hover:bg-navy-900 transition"
                >
                  Issue Purchase Order
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="py-2 px-4 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receive Stock Modal */}
      {receivePo && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-base text-navy-950">Receive Goods: {receivePo.po_number}</h3>
            <p className="text-xs text-slate-500">
              Supplier: <strong>{receivePo.supplier_name}</strong> • Warehouse: <strong>{receivePo.warehouse_name || "Central DC"}</strong>
            </p>

            <div className="space-y-2 text-xs">
              <span className="font-bold text-navy-950 block">Quantity Received for Each Item:</span>
              {receivePo.items?.map((it: any) => (
                <div key={it.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-navy-950">{it.product_name}</p>
                    <p className="text-[10px] text-slate-400">Ordered: {it.quantity_ordered} (Already received: {it.quantity_received})</p>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={it.quantity_ordered - it.quantity_received}
                    value={receiveMap[it.product_id] ?? (it.quantity_ordered - it.quantity_received)}
                    onChange={(e) => {
                      setReceiveMap({
                        ...receiveMap,
                        [it.product_id]: Number(e.target.value)
                      });
                    }}
                    className="w-20 px-2 py-1 bg-white border border-slate-300 rounded font-bold text-center"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleReceiveStock}
                className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
              >
                Confirm Receipt & Update Stock
              </button>
              <button
                onClick={() => setReceivePo(null)}
                className="py-2 px-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pay Supplier Modal */}
      {payPo && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-base text-navy-950">Record Supplier Payment</h3>
            <p className="text-xs text-slate-500">
              PO: <strong>{payPo.po_number}</strong> • Supplier: <strong>{payPo.supplier_name}</strong><br />
              Balance Due: <strong className="text-rose-600">Rs. {payPo.balance_due.toLocaleString()}</strong>
            </p>

            <form onSubmit={handleSupplierPayment} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Payment Amount (LKR)</label>
                <input
                  type="number"
                  min="1"
                  max={payPo.balance_due}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                >
                  <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  <option value="CHEQUE">CHEQUE</option>
                  <option value="CASH">CASH</option>
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
                >
                  Record Payment
                </button>
                <button
                  type="button"
                  onClick={() => setPayPo(null)}
                  className="py-2 px-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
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
