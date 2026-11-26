"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  ShoppingCart, 
  Trash2, 
  ArrowRight, 
  ShieldCheck, 
  Package,
  Plus,
  Minus
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function CartPage() {
  const router = useRouter();
  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCart();
  }, []);

  const loadCart = async () => {
    setLoading(true);
    try {
      const data = await apiRequest("/orders/cart");
      setCart(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const removeItem = async (itemId: number) => {
    try {
      await apiRequest(`/orders/cart/items/${itemId}`, { method: "DELETE" });
      loadCart();
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return <div className="p-16 text-center text-slate-500">Loading shopping cart...</div>;
  }

  const items = cart?.items || [];
  const subtotal = cart?.subtotal || 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-extrabold text-navy-950 flex items-center space-x-3">
          <ShoppingCart className="w-8 h-8 text-gold-500" />
          <span>Shopping Cart</span>
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 space-y-4">
          <Package className="w-12 h-12 text-slate-400 mx-auto" />
          <h2 className="text-xl font-bold text-navy-950">Your Cart is Currently Empty</h2>
          <p className="text-sm text-slate-500">Explore our catalog of high-grade manufactured goods.</p>
          <Link
            href="/products"
            className="inline-block px-6 py-2.5 rounded-lg bg-navy-900 text-gold-400 font-bold text-sm"
          >
            Go to Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Cart Items Table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 font-bold text-sm text-navy-950">
              Order Items ({items.length})
            </div>
            <div className="divide-y divide-slate-100">
              {items.map((item: any) => (
                <div key={item.id} className="p-6 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-bold text-base text-navy-950">{item.product_name}</h3>
                    <p className="text-xs text-slate-400 font-mono">SKU: {item.sku}</p>
                    <p className="text-xs text-gold-600 font-semibold">
                      LKR {parseFloat(item.unit_price).toLocaleString()} &times; {item.quantity}
                    </p>
                  </div>
                  
                  <div className="flex items-center space-x-6">
                    <div className="text-right">
                      <p className="text-xs text-slate-400 uppercase font-semibold">Total</p>
                      <p className="text-base font-extrabold text-navy-950">
                        LKR {(parseFloat(item.unit_price) * item.quantity).toLocaleString()}
                      </p>
                    </div>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 transition-colors"
                      title="Remove from Cart"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cart Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-premium p-6 space-y-6 h-fit">
            <h2 className="font-bold text-base text-navy-950 border-b border-slate-100 pb-3">Order Summary</h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-semibold text-navy-950">LKR {parseFloat(subtotal).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery (Estimated)</span>
                <span className="font-semibold text-navy-950">Calculated at Checkout</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Taxes (VAT)</span>
                <span className="font-semibold text-navy-950">8%</span>
              </div>
              <div className="border-t border-slate-200 pt-3 flex justify-between font-extrabold text-lg text-navy-950">
                <span>Total Due</span>
                <span>LKR {(parseFloat(subtotal) * 1.08).toLocaleString()}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              className="w-full py-3.5 rounded-xl bg-gold-400 hover:bg-gold-500 text-navy-950 font-extrabold text-sm flex items-center justify-center space-x-2 transition-all shadow-md"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <div className="flex items-center space-x-2 text-xs text-slate-400 justify-center">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Direct factory inventory reservation</span>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
