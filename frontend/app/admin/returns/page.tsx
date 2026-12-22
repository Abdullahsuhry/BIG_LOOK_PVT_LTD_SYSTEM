"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  CheckCircle2,
  X,
  Barcode,
  FileText,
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

const QUICK_REASONS = [
  "Wrong Size / Color",
  "Customer Changed Mind",
  "Damaged / Defective Item",
  "Exchange / Replacement",
];

export default function ReturnsPage() {
  const [returns, setReturns] = useState<any[]>([]);
  const [lookupOrders, setLookupOrders] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [billNumberInput, setBillNumberInput] = useState("");
  const [itemCodeInput, setItemCodeInput] = useState("");
  const [itemLookupError, setItemLookupError] = useState<string | null>(null);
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

  const loadLookupOrders = async (queryText = "", autoSelectExact = false) => {
    try {
      const qs = queryText.trim()
        ? `?query=${encodeURIComponent(queryText.trim())}&limit=50`
        : "?limit=50";
      const oData = await apiRequest(`/returns/lookup${qs}`);
      const list = Array.isArray(oData) ? oData : [];
      setLookupOrders(list);

      if (autoSelectExact && queryText.trim()) {
        const clean = queryText.trim().toLowerCase();
        const exact =
          list.find(
            (o) =>
              (o.order_number || "").toLowerCase() === clean ||
              (o.invoice_number || "").toLowerCase() === clean
          ) || (list.length === 1 ? list[0] : null);
        if (exact) {
          applySelectedOrder(exact);
        }
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadReturns();
    loadLookupOrders();
  }, []);

  const applySelectedOrder = (ord: any | null) => {
    setSelectedOrderId(ord ? ord.id : "");
    setSelectedOrder(ord);
    setItemLookupError(null);
    if (ord && Array.isArray(ord.items)) {
      setBillNumberInput(ord.order_number || "");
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

  const handleOrderChange = (orderId: number) => {
    const ord = lookupOrders.find((o) => o.id === orderId) || null;
    applySelectedOrder(ord);
  };

  const handleFindBill = () => {
    loadLookupOrders(billNumberInput, true);
  };

  const handleAddOrSelectItemByCode = async () => {
    const code = itemCodeInput.trim();
    if (!code) return;
    setItemLookupError(null);

    const lower = code.toLowerCase();
    const existingIdx = returnItems.findIndex(
      (it) =>
        it.sku.toLowerCase() === lower ||
        String(it.product_id) === code ||
        it.product_name.toLowerCase().includes(lower)
    );

    if (existingIdx >= 0) {
      const updated = [...returnItems];
      const target = updated[existingIdx];
      if (target.remaining_qty <= 0) {
        setItemLookupError(`'${target.product_name}' has already been fully returned on this bill.`);
        return;
      }
      target.selected = true;
      target.quantity = Math.min(target.remaining_qty, (target.quantity || 0) + 1);
      setReturnItems(updated);
      setItemCodeInput("");
      return;
    }

    try {
      const prod = await apiRequest(`/returns/lookup-item?code=${encodeURIComponent(code)}`);
      const idxById = returnItems.findIndex((it) => it.product_id === prod.product_id);
      if (idxById >= 0) {
        const updated = [...returnItems];
        updated[idxById].selected = true;
        updated[idxById].quantity = Math.min(
          updated[idxById].remaining_qty || 1,
          (updated[idxById].quantity || 0) + 1
        );
        setReturnItems(updated);
      } else {
        setReturnItems((prev) => [
          ...prev,
          {
            selected: true,
            product_id: prod.product_id,
            product_name: prod.product_name,
            sku: prod.sku || "",
            purchased_qty: 1,
            already_returned_qty: 0,
            remaining_qty: 999,
            quantity: 1,
            unit_price: Number(prod.unit_price || 0),
            condition: "NEW",
          },
        ]);
      }
      setItemCodeInput("");
    } catch (err: any) {
      setItemLookupError(err?.message || `No item found for '${code}'.`);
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

  const restockPreviewUnits = useMemo(() => {
    if (!restockInventory) return 0;
    return selectedItemsForSubmit
      .filter((it) => it.condition === "NEW" || it.condition === "RESELLABLE")
      .reduce((acc, it) => acc + it.quantity, 0);
  }, [selectedItemsForSubmit, restockInventory]);

  const filteredReturns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return returns;
    return returns.filter((r) => {
      const itemNames = Array.isArray(r.items)
        ? r.items.map((i: any) => `${i.product_name} ${i.sku || ""}`).join(" ")
        : "";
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
    if (!selectedOrderId && !billNumberInput.trim()) {
      alert("Please enter or select a Bill / Order number.");
      return;
    }
    if (selectedItemsForSubmit.length === 0) {
      alert("Please select at least one item to return.");
      return;
    }
    if (!reason.trim()) {
      alert("Please enter why the item is being returned.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiRequest("/returns", {
        method: "POST",
        body: JSON.stringify({
          order_id: selectedOrderId || undefined,
          bill_number: billNumberInput.trim() || undefined,
          customer_id: selectedOrder?.customer_id || undefined,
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
        `${res.message || `Return ${res.return_number} processed.`} (Bill: ${res.order_number} • Refund: Rs. ${Number(
          res.refund_amount || 0
        ).toLocaleString()})`
      );
      setShowModal(false);
      setSelectedOrderId("");
      setSelectedOrder(null);
      setBillNumberInput("");
      setItemCodeInput("");
      setReturnItems([]);
      setReason("");
      await Promise.all([loadReturns(), loadLookupOrders("")]);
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
            loadLookupOrders(billNumberInput);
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
              placeholder="Search Bill #, Return #, Item, SKU, Reason..."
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
                <th className="p-3.5">Returned Items &amp; SKU</th>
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
                            <div key={it.id} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="font-semibold text-navy-950">
                                {it.product_name || `Product #${it.product_id}`}
                              </span>
                              {it.sku && (
                                <span className="text-[10px] font-mono text-slate-400">({it.sku})</span>
                              )}
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                                &times;{it.quantity}
                              </span>
                              <span className="text-[10px] text-slate-400">[{it.condition}]</span>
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
                <p className="text-[11px] text-slate-500">
                  Enter Bill Number, Item Number / SKU / Barcode, and Reason — stock updates automatically.
                </p>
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
              {/* 1. Bill Number Input + Find */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">1. Bill / Order / Invoice Number</label>
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={billNumberInput}
                        onChange={(e) => {
                          setBillNumberInput(e.target.value);
                          loadLookupOrders(e.target.value, false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleFindBill();
                          }
                        }}
                        placeholder="e.g. POS-261222-0001"
                        className="w-full pl-8 pr-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleFindBill}
                      className="px-3 py-2 bg-slate-800 hover:bg-navy-950 text-white rounded-lg font-bold text-xs shrink-0"
                    >
                      Find Bill
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Or Select Recent Bill</label>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => handleOrderChange(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  >
                    <option value="">-- Choose Bill / Order --</option>
                    {lookupOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.order_number}
                        {o.invoice_number ? ` (${o.invoice_number})` : ""} — {o.customer_name} — Rs.{" "}
                        {Number(o.total_amount || 0).toLocaleString()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 2. Item Number / SKU / Barcode Input */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">2. Item Number / SKU / Barcode (Optional Quick Select)</label>
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <Barcode className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={itemCodeInput}
                      onChange={(e) => setItemCodeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddOrSelectItemByCode();
                        }
                      }}
                      placeholder="Scan barcode or type SKU / item number..."
                      className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddOrSelectItemByCode}
                    className="px-3 py-2 bg-gold-500 hover:bg-gold-600 text-navy-950 rounded-lg font-extrabold text-xs shrink-0"
                  >
                    Add / Select Item
                  </button>
                </div>
                {itemLookupError && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">{itemLookupError}</p>
                )}
              </div>

              {/* Selected Bill & Items List */}
              {(selectedOrder || returnItems.length > 0) && (
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                  {selectedOrder && (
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
                  )}

                  <span className="font-bold text-navy-950 block">Items to Return &amp; Restock:</span>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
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
                            <div className="font-semibold text-navy-950 truncate">
                              {item.product_name}{" "}
                              {item.sku && <span className="font-mono text-[10px] text-slate-400">({item.sku})</span>}
                            </div>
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
                          <option value="NEW">New (Restock)</option>
                          <option value="RESELLABLE">Good (Restock)</option>
                          <option value="DAMAGED">Damaged (No Restock)</option>
                          <option value="DEFECTIVE">Defective (No Restock)</option>
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 font-bold text-navy-950">
                    <span className="text-[11px] text-emerald-700">
                      Auto-Restock: +{restockPreviewUnits} unit(s) to warehouse stock
                    </span>
                    <span>
                      Refund Total: <span className="text-sm text-rose-600">Rs. {calculatedRefund.toLocaleString()}</span>
                    </span>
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
                    <span>Restock Inventory Automatically</span>
                  </label>
                </div>
              </div>

              {/* 3. Why / Reason */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">3. Why / Reason for Return</label>
                <div className="flex flex-wrap gap-1.5 mb-1.5">
                  {QUICK_REASONS.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => setReason(qr)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition ${
                        reason === qr
                          ? "bg-navy-950 text-white border-navy-950"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {qr}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  placeholder="Enter why the customer returned this item..."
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
                  {submitting ? "Updating System..." : "Approve Return & Restock System"}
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
