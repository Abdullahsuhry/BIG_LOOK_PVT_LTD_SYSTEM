"use client";

import { useEffect, useState } from "react";
import { 
  Search, 
  Filter, 
  ShoppingCart, 
  Check, 
  Layers, 
  Package, 
  ChevronRight,
  Sparkles
} from "lucide-react";
import { apiRequest, getCurrentUser } from "@/lib/api";

export default function ProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [addedItem, setAddedItem] = useState<number | null>(null);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    setUser(getCurrentUser());
    loadCategories();
    loadProducts();
  }, [selectedCategory]);

  const loadCategories = async () => {
    try {
      const data = await apiRequest("/products/categories");
      setCategories(data);
    } catch (e) {
      console.error("Categories load error", e);
    }
  };

  const loadProducts = async () => {
    setLoading(true);
    try {
      let query = "/products?";
      if (selectedCategory) query += `category_id=${selectedCategory}&`;
      if (search) query += `search=${encodeURIComponent(search)}`;
      const data = await apiRequest(query);
      setProducts(data);
    } catch (e) {
      console.error("Products load error", e);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = async (product: any) => {
    try {
      await apiRequest("/orders/cart/items", {
        method: "POST",
        body: JSON.stringify({ product_id: product.id, quantity: 1 })
      });
      setAddedItem(product.id);
      setTimeout(() => setAddedItem(null), 2000);
    } catch (err: any) {
      alert(`Could not add to cart: ${err.message}. (Ensure you are signed in).`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-950">Product Catalog</h1>
          <p className="text-sm text-slate-500">Manufactured in Sri Lanka &bull; Enterprise Grade &bull; Retail & Wholesale</p>
        </div>

        {/* Search */}
        <div className="flex items-center space-x-3 w-full md:w-80">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadProducts()}
              placeholder="Search products or SKU..."
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
            />
          </div>
          <button
            onClick={loadProducts}
            className="px-4 py-2 bg-navy-900 text-gold-400 rounded-lg text-sm font-bold shadow-sm"
          >
            Find
          </button>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Left Category Filter */}
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center space-x-2">
              <Filter className="w-3.5 h-3.5 text-navy-900" />
              <span>Categories</span>
            </h3>
            <div className="space-y-1 text-sm">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`w-full text-left px-3 py-2 rounded-lg font-medium transition-colors ${
                  selectedCategory === null
                    ? "bg-navy-900 text-gold-400 font-bold"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                All Manufactured Products
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg font-medium transition-colors ${
                    selectedCategory === c.id
                      ? "bg-navy-900 text-gold-400 font-bold"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Products Grid */}
        <div className="lg:col-span-3">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 bg-slate-200 rounded-xl animate-pulse"></div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200 text-slate-500">
              No products found matching criteria.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-premium flex flex-col justify-between hover:shadow-lg transition-all"
                >
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono bg-slate-100 px-2 py-0.5 rounded">{p.sku}</span>
                      <span className="text-emerald-700 font-semibold">{p.available_stock} in stock</span>
                    </div>

                    <h3 className="font-bold text-base text-navy-950">{p.name}</h3>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">{p.description}</p>

                    {/* BOM badge indicator */}
                    {p.bom_items && p.bom_items.length > 0 && (
                      <div className="text-[10px] text-slate-500 flex items-center space-x-1 font-mono pt-1">
                        <Layers className="w-3 h-3 text-gold-600" />
                        <span>Factory BOM ({p.bom_items.length} raw materials)</span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">Retail Price</p>
                      <p className="text-base font-extrabold text-navy-950">LKR {parseFloat(p.retail_price).toLocaleString()}</p>
                      <p className="text-[10px] text-gold-600 font-semibold">Dealer: LKR {parseFloat(p.wholesale_price).toLocaleString()}</p>
                    </div>

                    <button
                      onClick={() => handleAddToCart(p)}
                      disabled={p.available_stock <= 0}
                      className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-colors shadow-sm ${
                        addedItem === p.id
                          ? "bg-emerald-600 text-white"
                          : p.available_stock <= 0
                          ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                          : "bg-navy-900 hover:bg-navy-800 text-gold-400"
                      }`}
                    >
                      {addedItem === p.id ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Added!</span>
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="w-4 h-4" />
                          <span>Add</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
