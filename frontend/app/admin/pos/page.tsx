"use client";

import { useEffect, useRef, useState } from "react";
import { 
  Barcode, 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  Printer, 
  CreditCard, 
  Banknote, 
  UserCheck, 
  AlertCircle, 
  CheckCircle2, 
  RefreshCw,
  ShoppingBag
} from "lucide-react";
import { apiRequest } from "@/lib/api";

interface CartItem {
  product_id: number;
  name: string;
  sku: string;
  barcode: string;
  unit_price: number;
  cost_price: number;
  quantity: number;
  available_stock: number;
}

export default function POSCashierPage() {
  const [barcodeInput, setBarcodeInput] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CARD" | "CREDIT">("CASH");
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);
  const [completedOrder, setCompletedOrder] = useState<any | null>(null);

  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // Load initial products and customers
  useEffect(() => {
    async function loadData() {
      try {
        const prods = await apiRequest("/products?limit=100");
        setProducts(prods);
        const custs = await apiRequest("/customers?limit=100");
        setCustomers(custs);
      } catch (err: any) {
        console.error("Failed to load POS catalog", err);
      }
    }
    loadData();

    // Focus barcode input by default for USB HID wedge scanners
    if (barcodeInputRef.current) {
      barcodeInputRef.current.focus();
    }
  }, []);

  // Handle Barcode Scan / Enter submission
  const handleBarcodeSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;

    try {
      // 1. Check if item is already in cart -> increment quantity
      const existingIdx = cart.findIndex(
        (c) => c.barcode === code || c.sku.toLowerCase() === code.toLowerCase()
      );

      if (existingIdx !== -1) {
        const item = cart[existingIdx];
        if (item.quantity + 1 > item.available_stock) {
          setMessage({
            text: `Cannot add more ${item.name}. Reached available stock limit (${item.available_stock} units).`,
            type: "error"
          });
          setBarcodeInput("");
          return;
        }
        const updated = [...cart];
        updated[existingIdx].quantity += 1;
        setCart(updated);
        setMessage({ text: `Incremented ${item.name} (Qty: ${updated[existingIdx].quantity})`, type: "success" });
        setBarcodeInput("");
        return;
      }

      // 2. Fetch product by barcode from backend API
      const product = await apiRequest(`/products/by-barcode/${encodeURIComponent(code)}`);
      if (!product) {
        setMessage({ text: `Unknown barcode: '${code}'. Product not found.`, type: "error" });
        setBarcodeInput("");
        return;
      }

      if (product.available_stock <= 0) {
        setMessage({ text: `Product '${product.name}' is out of stock!`, type: "error" });
        setBarcodeInput("");
        return;
      }

      // 3. Add to cart
      setCart((prev) => [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          barcode: product.barcode,
          unit_price: parseFloat(product.retail_price),
          cost_price: parseFloat(product.cost_price || 0),
          quantity: 1,
          available_stock: product.available_stock
        }
      ]);
      setMessage({ text: `Scanned: ${product.name} (Rs. ${product.retail_price})`, type: "success" });
    } catch (err: any) {
      setMessage({ text: err.message || `Barcode scan error for '${code}'`, type: "error" });
    } finally {
      setBarcodeInput("");
      if (barcodeInputRef.current) barcodeInputRef.current.focus();
    }
  };

  const updateQuantity = (index: number, newQty: number) => {
    const item = cart[index];
    if (newQty <= 0) {
      setCart(cart.filter((_, i) => i !== index));
      return;
    }
    if (newQty > item.available_stock) {
      setMessage({ text: `Stock limit reached: only ${item.available_stock} available.`, type: "error" });
      return;
    }
    const updated = [...cart];
    updated[index].quantity = newQty;
    setCart(updated);
  };

  const removeItem = (index: number) => {
    setCart(cart.filter((_, i) => i !== index));
  };

  // Quick manual add from search results
  const addProductToCart = (prod: any) => {
    const existingIdx = cart.findIndex((c) => c.product_id === prod.id);
    if (existingIdx !== -1) {
      updateQuantity(existingIdx, cart[existingIdx].quantity + 1);
    } else {
      if (prod.available_stock <= 0) {
        setMessage({ text: `${prod.name} is out of stock!`, type: "error" });
        return;
      }
      setCart((prev) => [
        ...prev,
        {
          product_id: prod.id,
          name: prod.name,
          sku: prod.sku,
          barcode: prod.barcode,
          unit_price: parseFloat(prod.retail_price),
          cost_price: parseFloat(prod.cost_price || 0),
          quantity: 1,
          available_stock: prod.available_stock
        }
      ]);
    }
  };

  // Calculations
  const subtotal = cart.reduce((acc, it) => acc + it.unit_price * it.quantity, 0);
  const netTotal = Math.max(0, subtotal - (discountAmount || 0));
  const changeDue = Math.max(0, (cashTendered || 0) - netTotal);

  // Complete POS Checkout
  const handleCheckout = async () => {
    if (cart.length === 0) {
      setMessage({ text: "Cart is empty. Scan barcodes or select items first.", type: "error" });
      return;
    }

    if (paymentMethod === "CASH" && cashTendered > 0 && cashTendered < netTotal) {
      setMessage({ text: "Cash tendered is less than net payable amount.", type: "error" });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const payload = {
        customer_id: selectedCustomerId,
        order_type: "RETAIL",
        order_status: "DELIVERED",
        payment_method: paymentMethod === "CREDIT" ? "CREDIT" : paymentMethod === "CARD" ? "CARD" : "CASH",
        payment_status: paymentMethod === "CREDIT" ? "UNPAID" : "PAID",
        discount: discountAmount,
        notes: `POS In-Store Checkout (${paymentMethod})`,
        items: cart.map((c) => ({
          product_id: c.product_id,
          quantity: c.quantity,
          unit_price: c.unit_price,
          unit_cost: c.cost_price
        }))
      };

      const result = await apiRequest("/orders", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      // Show receipt modal
      setCompletedOrder({
        order_number: result.order_number || `POS-${Date.now().toString().slice(-6)}`,
        created_at: new Date().toISOString(),
        items: [...cart],
        subtotal,
        discount: discountAmount,
        total: netTotal,
        payment_method: paymentMethod,
        cash_tendered: cashTendered,
        change_due: changeDue,
        customer_name: customers.find((c) => c.id === selectedCustomerId)?.user?.full_name || "Walk-in Retail Customer"
      });

      // Clear cart
      setCart([]);
      setDiscountAmount(0);
      setCashTendered(0);
      setMessage({ text: "Sale successfully completed and stock updated!", type: "success" });
    } catch (err: any) {
      setMessage({ text: err.message || "Checkout failed. Please review stock levels.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.barcode && p.barcode.includes(searchQuery))
  );

  return (
    <div className="space-y-6">
      
      {/* POS Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">In-Store Register</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Point of Sale (POS) Cashier</h1>
        </div>
        <div className="flex items-center space-x-3">
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3 py-1.5 rounded-lg font-medium flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>USB HID Scanner Active</span>
          </div>
        </div>
      </div>

      {/* Notifications Toast */}
      {message && (
        <div className={`p-4 rounded-xl text-xs font-semibold flex items-center space-x-2 ${
          message.type === "success" 
            ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
            : "bg-rose-50 text-rose-800 border border-rose-200"
        }`}>
          {message.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Main POS Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Barcode Scanner & Product Catalog Selection (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* USB HID Barcode Input Box */}
          <div className="bg-navy-950 p-4 rounded-2xl shadow-premium text-white space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Barcode className="w-5 h-5 text-gold-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-gold-400">Barcode Scanner Wedge</span>
              </div>
              <span className="text-[10px] text-slate-400">Scan barcode or press Enter</span>
            </div>

            <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
              <input
                ref={barcodeInputRef}
                type="text"
                placeholder="Scan or type barcode / SKU here..."
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                className="flex-1 bg-navy-900 border border-navy-700 rounded-xl px-4 py-3 text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-gold-400 font-mono"
              />
              <button
                type="submit"
                className="bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold px-5 py-3 rounded-xl text-xs transition"
              >
                Scan Item
              </button>
            </form>
          </div>

          {/* Fallback Manual Search & Quick Grid */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-navy-950">Quick Catalog Search</h3>
              <span className="text-xs text-slate-400">{filteredProducts.length} items</span>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                placeholder="Search by product name, category, or SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-navy-950 focus:outline-none focus:ring-2 focus:ring-navy-900"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto p-1">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  onClick={() => addProductToCart(p)}
                  className={`p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
                    p.available_stock > 0 
                      ? "bg-slate-50/80 hover:bg-gold-50/50 hover:border-gold-300 border-slate-200" 
                      : "bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed"
                  }`}
                >
                  <div>
                    <span className="text-[10px] font-mono font-semibold text-slate-500 block truncate">{p.sku}</span>
                    <p className="font-bold text-xs text-navy-950 line-clamp-2 mt-0.5">{p.name}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs font-black text-gold-600">Rs. {parseFloat(p.retail_price).toLocaleString()}</span>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      p.available_stock > 10 ? "bg-emerald-50 text-emerald-700" : p.available_stock > 0 ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"
                    }`}>
                      {p.available_stock} in stock
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: Active Cart & Checkout (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-premium space-y-4">
            
            {/* Customer Selector */}
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Customer Account
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-navy-950 focus:outline-none"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.user?.full_name || "Walk-in Retail Customer"} {c.customer_type === "DEALER" ? "(Dealer)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Cart Table Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center space-x-2">
                <ShoppingBag className="w-4 h-4 text-navy-950" />
                <h3 className="font-bold text-sm text-navy-950">Active Cart</h3>
              </div>
              <span className="text-xs font-semibold text-slate-400">{cart.length} unique items</span>
            </div>

            {/* Cart Items List */}
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {cart.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Cart is empty. Scan barcodes to start sale.
                </div>
              ) : (
                cart.map((item, idx) => (
                  <div key={idx} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-navy-950 truncate">{item.name}</p>
                      <p className="text-[10px] text-slate-400 font-mono">Rs. {item.unit_price.toLocaleString()} each</p>
                    </div>

                    {/* Quantity Selector */}
                    <div className="flex items-center space-x-1.5 bg-slate-50 border border-slate-200 rounded-lg p-1">
                      <button
                        onClick={() => updateQuantity(idx, item.quantity - 1)}
                        className="p-1 hover:bg-slate-200 rounded text-slate-600"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center font-bold text-navy-950">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(idx, item.quantity + 1)}
                        className="p-1 hover:bg-slate-200 rounded text-slate-600"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-right min-w-[70px]">
                      <span className="font-bold text-navy-950">
                        Rs. {(item.unit_price * item.quantity).toLocaleString()}
                      </span>
                    </div>

                    <button
                      onClick={() => removeItem(idx)}
                      className="text-slate-400 hover:text-rose-600 p-1 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Totals & Discounts Breakdown */}
            <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>Rs. {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between text-slate-500">
                <span>Discount (LKR)</span>
                <input
                  type="number"
                  min="0"
                  value={discountAmount || ""}
                  onChange={(e) => setDiscountAmount(Number(e.target.value))}
                  placeholder="0.00"
                  className="w-24 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-right text-xs focus:outline-none"
                />
              </div>
              <div className="flex justify-between text-base font-extrabold text-navy-950 pt-2 border-t border-slate-100">
                <span>Net Total Payable</span>
                <span className="text-gold-600">Rs. {netTotal.toLocaleString()}</span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-1.5 pt-2">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Payment Method
              </label>
              <div className="grid grid-cols-3 gap-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CASH")}
                  className={`py-2 px-3 rounded-xl border flex items-center justify-center space-x-1.5 transition ${
                    paymentMethod === "CASH"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Banknote className="w-3.5 h-3.5" />
                  <span>Cash</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CARD")}
                  className={`py-2 px-3 rounded-xl border flex items-center justify-center space-x-1.5 transition ${
                    paymentMethod === "CARD"
                      ? "bg-navy-950 text-white border-navy-950"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CREDIT")}
                  className={`py-2 px-3 rounded-xl border flex items-center justify-center space-x-1.5 transition ${
                    paymentMethod === "CREDIT"
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Credit</span>
                </button>
              </div>
            </div>

            {/* Cash Tendered & Change Due (If Cash) */}
            {paymentMethod === "CASH" && (
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block mb-1">Cash Tendered (LKR)</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="0.00"
                    value={cashTendered || ""}
                    onChange={(e) => setCashTendered(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded font-bold text-navy-950"
                  />
                </div>
                <div className="text-right flex flex-col justify-center">
                  <span className="text-[10px] text-slate-400">Change Due</span>
                  <span className="text-sm font-extrabold text-emerald-600">Rs. {changeDue.toLocaleString()}</span>
                </div>
              </div>
            )}

            {/* Complete Sale Button */}
            <button
              onClick={handleCheckout}
              disabled={loading || cart.length === 0}
              className="w-full py-3.5 bg-gold-500 hover:bg-gold-600 disabled:opacity-50 text-navy-950 font-black rounded-xl text-sm transition shadow-premium flex items-center justify-center space-x-2"
            >
              {loading ? (
                <span>Processing Sale...</span>
              ) : (
                <>
                  <Printer className="w-4 h-4" />
                  <span>Complete Sale & Print Receipt</span>
                </>
              )}
            </button>

          </div>

        </div>

      </div>

      {/* 80mm Thermal Receipt Print Modal */}
      {completedOrder && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-navy-950">
            <div className="text-center space-y-1 border-b border-dashed border-slate-300 pb-3">
              <h2 className="font-extrabold text-lg tracking-wider">BIG LOOK (PVT) LTD</h2>
              <p className="text-[10px] text-slate-500">Retail Stationery & Apparel POS</p>
              <p className="text-[10px] text-slate-400">Invoice: #{completedOrder.order_number}</p>
              <p className="text-[10px] text-slate-400">{new Date(completedOrder.created_at).toLocaleString()}</p>
            </div>

            <div className="divide-y divide-dashed divide-slate-200 text-xs py-2 space-y-2">
              {completedOrder.items.map((it: any, i: number) => (
                <div key={i} className="pt-2 flex justify-between">
                  <div>
                    <p className="font-bold">{it.name}</p>
                    <p className="text-[10px] text-slate-500">{it.quantity} x Rs. {it.unit_price.toLocaleString()}</p>
                  </div>
                  <span className="font-bold">Rs. {(it.quantity * it.unit_price).toLocaleString()}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-slate-300 pt-3 space-y-1 text-xs">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>Rs. {completedOrder.subtotal.toLocaleString()}</span>
              </div>
              {completedOrder.discount > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount:</span>
                  <span>-Rs. {completedOrder.discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-sm border-t border-slate-200 pt-1">
                <span>NET TOTAL:</span>
                <span>Rs. {completedOrder.total.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Payment Method:</span>
                <span>{completedOrder.payment_method}</span>
              </div>
              {completedOrder.payment_method === "CASH" && completedOrder.cash_tendered > 0 && (
                <>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Cash Tendered:</span>
                    <span>Rs. {completedOrder.cash_tendered.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 font-bold">
                    <span>Change Returned:</span>
                    <span>Rs. {completedOrder.change_due.toLocaleString()}</span>
                  </div>
                </>
              )}
            </div>

            <div className="text-center pt-3 border-t border-dashed border-slate-300 text-[10px] text-slate-400">
              <p>Thank you for shopping with BIG LOOK!</p>
              <p>Returns accepted within 7 days with valid receipt.</p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2 bg-navy-950 text-white rounded-xl text-xs font-bold hover:bg-navy-900 transition flex items-center justify-center space-x-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print 80mm Receipt</span>
              </button>
              <button
                onClick={() => setCompletedOrder(null)}
                className="px-4 py-2 bg-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-300 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
