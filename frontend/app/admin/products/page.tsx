"use client";

import { useEffect, useState } from "react";
import { 
  Shirt, 
  Package, 
  Plus, 
  Search, 
  Filter, 
  DollarSign, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle2, 
  AlertCircle, 
  X,
  Layers,
  Tag,
  Sparkles,
  Pencil,
  Trash2,
  Image as ImageIcon,
  UploadCloud,
  Download
} from "lucide-react";
import { apiRequest, downloadAuthenticatedFile } from "@/lib/api";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  // Modal State for New Product
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [categoryId, setCategoryId] = useState<number>(1);
  const [description, setDescription] = useState("");
  const [costPrice, setCostPrice] = useState<number>(1200);
  const [wholesalePrice, setWholesalePrice] = useState<number>(1850);
  const [retailPrice, setRetailPrice] = useState<number>(2650);
  const [minOrderQty, setMinOrderQty] = useState<number>(1);
  const [initialStock, setInitialStock] = useState<number>(0);
  const [imageUrl, setImageUrl] = useState("");
  const [savingProduct, setSavingProduct] = useState(false);

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editSku, setEditSku] = useState("");
  const [editBarcode, setEditBarcode] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<number>(1);
  const [editDescription, setEditDescription] = useState("");
  const [editCostPrice, setEditCostPrice] = useState<number>(0);
  const [editWholesalePrice, setEditWholesalePrice] = useState<number>(0);
  const [editRetailPrice, setEditRetailPrice] = useState<number>(0);
  const [editMinOrderQty, setEditMinOrderQty] = useState<number>(1);
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [updatingProduct, setUpdatingProduct] = useState(false);

  // Image File Upload State
  const [uploadingImage, setUploadingImage] = useState(false);
  const [editUploadingImage, setEditUploadingImage] = useState(false);

  // Category Creation Modal State
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  // Direct Image File Upload Handler
  const handleFileUpload = async (file: File, isEdit: boolean = false) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({ 
        message: "Invalid file type. Please select an image file (PNG, JPG, JPEG, WEBP, AVIF).", 
        type: "error" 
      });
      return;
    }

    if (isEdit) {
      setEditUploadingImage(true);
    } else {
      setUploadingImage(true);
    }
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await apiRequest("/products/upload-image", {
        method: "POST",
        body: formData,
      });

      if (isEdit) {
        setEditImageUrl(res.image_url);
      } else {
        setImageUrl(res.image_url);
      }
      setFeedback({ 
        message: `Product photo "${file.name}" uploaded successfully!`, 
        type: "success" 
      });
    } catch (err: any) {
      setFeedback({ 
        message: `Failed to upload image: ${err.message}`, 
        type: "error" 
      });
    } finally {
      if (isEdit) {
        setEditUploadingImage(false);
      } else {
        setUploadingImage(false);
      }
    }
  };

  // Sri Lanka GS1 13-digit EAN Barcode Generator (Prefix 479)
  const handleGenerateBarcode = (isEdit: boolean = false) => {
    let digits = "479";
    for (let i = 0; i < 9; i++) {
      digits += Math.floor(Math.random() * 10).toString();
    }
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const d = parseInt(digits[i], 10);
      sum += (i % 2 === 0) ? d : d * 3;
    }
    const check = (10 - (sum % 10)) % 10;
    const finalBarcode = digits + check.toString();
    if (isEdit) {
      setEditBarcode(finalBarcode);
    } else {
      setBarcode(finalBarcode);
    }
  };

  // Feedback Toast
  const [feedback, setFeedback] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodData, catData] = await Promise.all([
        apiRequest("/products"),
        apiRequest("/products/categories")
      ]);
      setProducts(prodData);
      setCategories(catData);
      if (catData.length > 0) {
        setCategoryId(catData[0].id);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setFeedback(null);

    try {
      await apiRequest("/products", {
        method: "POST",
        body: JSON.stringify({
          name,
          sku,
          barcode: barcode || undefined,
          category_id: Number(categoryId),
          description,
          cost_price: Number(costPrice),
          wholesale_price: Number(wholesalePrice),
          retail_price: Number(retailPrice),
          min_order_qty: Number(minOrderQty),
          initial_stock: Number(initialStock),
          image_urls: imageUrl ? [imageUrl] : []
        })
      });

      setFeedback({
        message: `Product "${name}" (${sku}) added to catalog successfully.`,
        type: "success"
      });

      setShowAddModal(false);
      // Reset form
      setName("");
      setSku("");
      setBarcode("");
      setDescription("");
      setCostPrice(1200);
      setWholesalePrice(1850);
      setRetailPrice(2650);
      setMinOrderQty(1);
      setInitialStock(0);
      setImageUrl("");

      loadData();
    } catch (err: any) {
      setFeedback({
        message: `Failed to create product: ${err.message}`,
        type: "error"
      });
    } finally {
      setSavingProduct(false);
    }
  };

  // Open Edit Product Modal
  const openEditModal = (p: any) => {
    setEditingProduct(p);
    setEditName(p.name || "");
    setEditSku(p.sku || "");
    setEditBarcode(p.barcode || "");
    setEditCategoryId(p.category_id || (categories[0]?.id || 1));
    setEditDescription(p.description || "");
    setEditCostPrice(parseFloat(p.cost_price || 0));
    setEditWholesalePrice(parseFloat(p.wholesale_price || 0));
    setEditRetailPrice(parseFloat(p.retail_price || 0));
    setEditMinOrderQty(p.min_order_quantity || 1);
    setEditImageUrl(p.images?.[0]?.image_url || "");
    setEditIsActive(p.is_active !== false);
  };

  // Submit Product Update
  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setUpdatingProduct(true);
    setFeedback(null);

    try {
      await apiRequest(`/products/${editingProduct.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: editName,
          sku: editSku,
          barcode: editBarcode || undefined,
          category_id: Number(editCategoryId),
          description: editDescription,
          cost_price: Number(editCostPrice),
          wholesale_price: Number(editWholesalePrice),
          retail_price: Number(editRetailPrice),
          min_order_quantity: Number(editMinOrderQty),
          is_active: editIsActive,
          image_urls: editImageUrl ? [editImageUrl] : []
        })
      });

      setFeedback({
        message: `Product "${editName}" (${editSku}) updated successfully.`,
        type: "success"
      });

      setEditingProduct(null);
      loadData();
    } catch (err: any) {
      setFeedback({
        message: `Failed to update product: ${err.message}`,
        type: "error"
      });
    } finally {
      setUpdatingProduct(false);
    }
  };

  // Delete Product
  const handleDeleteProduct = async (p: any) => {
    if (!window.confirm(`Are you sure you want to delete or archive product "${p.name}" (${p.sku})?`)) {
      return;
    }

    try {
      const res = await apiRequest(`/products/${p.id}`, { method: "DELETE" });
      setFeedback({
        message: res.message || `Product "${p.name}" removed from catalog.`,
        type: "success"
      });
      loadData();
    } catch (err: any) {
      setFeedback({
        message: `Failed to delete product: ${err.message}`,
        type: "error"
      });
    }
  };

  // Filtered Products
  const filteredProducts = products.filter((p) => {
    const matchesSearch = 
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.barcode && p.barcode.includes(searchTerm));

    if (!matchesSearch) return false;
    if (selectedCategory === "ALL") return true;

    return String(p.category_id) === String(selectedCategory);
  });

  // KPI calculations
  const totalProducts = products.length;
  const totalStock = products.reduce((acc, p) => acc + (p.available_stock || 0), 0);
  const avgRetailPrice = totalProducts > 0 
    ? Math.round(products.reduce((acc, p) => acc + parseFloat(p.retail_price || 0), 0) / totalProducts)
    : 0;
  const avgDealerMargin = totalProducts > 0
    ? Math.round(products.reduce((acc, p) => {
        const cost = parseFloat(p.cost_price || 1);
        const wholesale = parseFloat(p.wholesale_price || 1);
        return acc + (((wholesale - cost) / cost) * 100);
      }, 0) / totalProducts)
    : 0;

  return (
    <div className="space-y-8">
      {/* Header & New Product Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-navy-950 flex items-center space-x-2.5">
            <Shirt className="w-7 h-7 text-gold-500" />
            <span>Product Catalog & Multi-Tier Pricing</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manufacturing finished goods, multi-tier wholesale/retail pricing, and live inventory balance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => downloadAuthenticatedFile("/products/export", "biglook_products_catalog.csv")}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCategoryModal(true)}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-navy-950 font-bold text-xs transition-all"
          >
            <Tag className="w-3.5 h-3.5 text-gold-600" />
            <span>New Category</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-xs tracking-wider transition-all shadow-md"
          >
            <Plus className="w-4 h-4 text-gold-400" />
            <span>Add Catalog Product</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Catalog SKUs</p>
          <p className="text-2xl font-black text-navy-950 mt-1">{totalProducts}</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Commercial apparel lines</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Total Available Stock</p>
          <p className="text-2xl font-black text-emerald-950 mt-1">{totalStock.toLocaleString()} units</p>
          <p className="text-[10px] text-emerald-600 mt-0.5">Finished warehouse stock</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-gold-700 uppercase tracking-wider">Avg Retail Price</p>
          <p className="text-2xl font-black text-gold-950 mt-1">LKR {avgRetailPrice.toLocaleString()}</p>
          <p className="text-[10px] text-gold-600 mt-0.5">Direct consumer MSRP</p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">Avg Wholesale Markup</p>
          <p className="text-2xl font-black text-blue-950 mt-1">+{avgDealerMargin}%</p>
          <p className="text-[10px] text-blue-600 mt-0.5">Factory margin over material cost</p>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
          feedback.type === "success" 
            ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
            : "bg-rose-50 border-rose-200 text-rose-800"
        }`}>
          <div className="flex items-center space-x-2">
            {feedback.type === "success" ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by product name, SKU or barcode..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-navy-900"
          />
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="font-semibold text-slate-600">Category:</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold focus:outline-none focus:border-navy-900"
          >
            <option value="ALL">All Categories ({products.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-xs">Loading product catalog and stock levels...</div>
        ) : error ? (
          <div className="p-6 bg-rose-50 text-rose-800 text-xs">{error}</div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">No products match your search.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Product & Category</th>
                  <th className="py-3 px-4">SKU / Barcode</th>
                  <th className="py-3 px-4 text-right">Cost Price</th>
                  <th className="py-3 px-4 text-right">Wholesale Tier</th>
                  <th className="py-3 px-4 text-right">Retail MSRP</th>
                  <th className="py-3 px-4 text-center">Gross Margin</th>
                  <th className="py-3 px-4 text-center">Available Stock</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredProducts.map((p) => {
                  const cost = parseFloat(p.cost_price || 0);
                  const retail = parseFloat(p.retail_price || 0);
                  const wholesale = parseFloat(p.wholesale_price || 0);
                  const marginPct = retail > 0 ? Math.round(((retail - cost) / retail) * 100) : 0;
                  const stock = p.available_stock || 0;
                  const primaryImg = p.images?.[0]?.image_url;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Product & Category */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-3">
                          {primaryImg ? (
                            <img
                              src={primaryImg}
                              alt={p.name}
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 shadow-xs"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-navy-900 border border-gold-400/50 flex items-center justify-center text-gold-400 shrink-0">
                              <Shirt className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-navy-950 text-sm">{p.name}</p>
                            <span className="inline-block mt-0.5 text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-semibold">
                              {p.category?.name || "Apparel"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* SKU */}
                      <td className="py-3.5 px-4 text-slate-600 font-mono">
                        <p className="font-bold text-navy-900">{p.sku}</p>
                        {p.barcode && <p className="text-[10px] text-slate-400">{p.barcode}</p>}
                      </td>

                      {/* Cost */}
                      <td className="py-3.5 px-4 text-right text-slate-500 font-medium">
                        LKR {cost.toLocaleString()}
                      </td>

                      {/* Wholesale */}
                      <td className="py-3.5 px-4 text-right font-bold text-gold-600">
                        LKR {wholesale.toLocaleString()}
                      </td>

                      {/* Retail */}
                      <td className="py-3.5 px-4 text-right font-black text-navy-950">
                        LKR {retail.toLocaleString()}
                      </td>

                      {/* Margin */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {marginPct}% Margin
                        </span>
                      </td>

                      {/* Available Stock */}
                      <td className="py-3.5 px-4 text-center">
                        {stock > 50 ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {stock} in stock
                          </span>
                        ) : stock > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            {stock} low stock
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                            0 out of stock
                          </span>
                        )}
                      </td>

                      {/* Actions: Edit & Delete */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => openEditModal(p)}
                            className="p-1.5 text-navy-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                            title="Edit Product Details & Images"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p)}
                            className="p-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors"
                            title="Delete / Archive Product"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: ADD CATALOG PRODUCT */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-navy-950">Add Catalog Finished Product</h3>
                <p className="text-xs text-slate-500">Configure new product line, barcode, and wholesale/retail price tiers</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Classic Oxford Formal Long Sleeve Shirt"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Unique SKU Code
                  </label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="e.g. SHT-OXF-001"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-mono uppercase"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-700 uppercase tracking-wider">
                      Barcode (GS1 / EAN-13)
                    </label>
                    <button
                      type="button"
                      onClick={() => handleGenerateBarcode(false)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded transition-colors"
                      title="Generate official Sri Lanka GS1 13-digit EAN Barcode (Prefix 479)"
                    >
                      <Sparkles className="w-3 h-3" />
                      Auto-Gen (479...)
                    </button>
                  </div>
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="479XXXXXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-mono font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Apparel Category
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-semibold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Initial Warehouse Stock (Units)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={initialStock}
                    onChange={(e) => setInitialStock(Math.max(0, parseInt(e.target.value) || 0))}
                    placeholder="e.g. 150"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-bold text-navy-950"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Seeds starting inventory into Main Finished Goods Warehouse</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Cost Price (LKR)
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={costPrice}
                    onChange={(e) => setCostPrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Wholesale (LKR)
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={wholesalePrice}
                    onChange={(e) => setWholesalePrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-bold text-gold-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Retail MSRP (LKR)
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-black text-navy-950"
                  />
                </div>
              </div>

              {/* Real-time Margin & Markup Analysis Box */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 gap-2 text-center">
                <div className="p-2 bg-white rounded-lg border border-slate-100 shadow-xs">
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">B2B Wholesale Markup</p>
                  <p className="text-sm font-black text-amber-600">
                    {costPrice > 0 ? (((wholesalePrice - costPrice) / costPrice) * 100).toFixed(1) : 0}%
                  </p>
                  <p className="text-[10px] text-slate-400">Profit: LKR {(wholesalePrice - costPrice > 0 ? wholesalePrice - costPrice : 0).toLocaleString()}/unit</p>
                </div>
                <div className="p-2 bg-white rounded-lg border border-slate-100 shadow-xs">
                  <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Retail Gross Margin</p>
                  <p className="text-sm font-black text-emerald-600">
                    {retailPrice > 0 ? (((retailPrice - costPrice) / retailPrice) * 100).toFixed(1) : 0}%
                  </p>
                  <p className="text-[10px] text-slate-400">Profit: LKR {(retailPrice - costPrice > 0 ? retailPrice - costPrice : 0).toLocaleString()}/unit</p>
                </div>
              </div>

              {/* Product Image File Upload */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 uppercase tracking-wider">
                    Product Image (Direct Photo Upload)
                  </label>
                  <span className="text-[10px] text-slate-400">PNG, JPG, WEBP, AVIF (Max 10MB)</span>
                </div>

                {!imageUrl ? (
                  <label className="border-2 border-dashed border-slate-300 hover:border-gold-500 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-all bg-slate-50 hover:bg-gold-50/20 group">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp,image/avif"
                      className="hidden"
                      disabled={uploadingImage}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleFileUpload(e.target.files[0], false);
                        }
                      }}
                    />
                    <div className="w-12 h-12 rounded-full bg-navy-50 group-hover:bg-gold-100 flex items-center justify-center text-navy-900 group-hover:text-gold-600 transition-colors mb-2">
                      {uploadingImage ? (
                        <div className="w-6 h-6 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <UploadCloud className="w-6 h-6" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-navy-950 group-hover:text-gold-600">
                      {uploadingImage ? "Uploading Photo..." : "Click to select or drag & drop product photo"}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Direct device upload &bull; No URL required</p>
                  </label>
                ) : (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={imageUrl}
                        alt="Product Preview"
                        className="w-16 h-16 object-cover rounded-lg border border-slate-200 shadow-xs shrink-0"
                      />
                      <div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Photo Uploaded Successfully
                        </span>
                        <p className="text-xs font-mono text-slate-600 truncate max-w-xs mt-1">
                          {imageUrl}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 text-xs font-bold transition-colors">
                        Change
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleFileUpload(e.target.files[0], false);
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setImageUrl("")}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                        title="Remove Image"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Product Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Premium 100% Sri Lankan woven cotton, tailored modern fit..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                ></textarea>
              </div>

              <button
                type="submit"
                disabled={savingProduct}
                className="w-full py-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold transition-all shadow-md mt-4"
              >
                {savingProduct ? "Publishing Product..." : "Create Catalog Product"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT CATALOG PRODUCT */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-navy-950">Edit Catalog Product</h3>
                <p className="text-xs text-slate-500">Update specifications, prices, barcode, image and active status</p>
              </div>
              <button onClick={() => setEditingProduct(null)} className="text-slate-400 hover:text-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateProduct} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Unique SKU Code
                  </label>
                  <input
                    type="text"
                    required
                    value={editSku}
                    onChange={(e) => setEditSku(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-mono uppercase"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-700 uppercase tracking-wider">
                      Barcode (GS1 / EAN-13)
                    </label>
                    <button
                      type="button"
                      onClick={() => handleGenerateBarcode(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 hover:text-amber-700 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded transition-colors"
                      title="Generate official Sri Lanka GS1 13-digit EAN Barcode (Prefix 479)"
                    >
                      <Sparkles className="w-3 h-3" />
                      Auto-Gen (479...)
                    </button>
                  </div>
                  <input
                    type="text"
                    value={editBarcode}
                    onChange={(e) => setEditBarcode(e.target.value)}
                    placeholder="479XXXXXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-mono font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Apparel Category
                  </label>
                  <select
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-semibold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Catalog Status
                  </label>
                  <select
                    value={editIsActive ? "ACTIVE" : "INACTIVE"}
                    onChange={(e) => setEditIsActive(e.target.value === "ACTIVE")}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-semibold"
                  >
                    <option value="ACTIVE">Active (Visible in Storefront)</option>
                    <option value="INACTIVE">Inactive / Archived</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Cost Price (LKR)
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={editCostPrice}
                    onChange={(e) => setEditCostPrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Wholesale (LKR)
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={editWholesalePrice}
                    onChange={(e) => setEditWholesalePrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-bold text-gold-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Retail MSRP (LKR)
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={editRetailPrice}
                    onChange={(e) => setEditRetailPrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-black text-navy-950"
                  />
                </div>
              </div>

              {/* Edit Product Image File Upload */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 uppercase tracking-wider">
                    Product Image (Direct Photo Upload)
                  </label>
                  <span className="text-[10px] text-slate-400">PNG, JPG, WEBP, AVIF (Max 10MB)</span>
                </div>

                {!editImageUrl ? (
                  <label className="border-2 border-dashed border-slate-300 hover:border-gold-500 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-all bg-slate-50 hover:bg-gold-50/20 group">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp,image/avif"
                      className="hidden"
                      disabled={editUploadingImage}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleFileUpload(e.target.files[0], true);
                        }
                      }}
                    />
                    <div className="w-12 h-12 rounded-full bg-navy-50 group-hover:bg-gold-100 flex items-center justify-center text-navy-900 group-hover:text-gold-600 transition-colors mb-2">
                      {editUploadingImage ? (
                        <div className="w-6 h-6 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <UploadCloud className="w-6 h-6" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-navy-950 group-hover:text-gold-600">
                      {editUploadingImage ? "Uploading Photo..." : "Click to select or drag & drop replacement photo"}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Direct device upload &bull; No URL required</p>
                  </label>
                ) : (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={editImageUrl}
                        alt="Product Preview"
                        className="w-16 h-16 object-cover rounded-lg border border-slate-200 shadow-xs shrink-0"
                      />
                      <div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Photo Uploaded Successfully
                        </span>
                        <p className="text-xs font-mono text-slate-600 truncate max-w-xs mt-1">
                          {editImageUrl}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 text-xs font-bold transition-colors">
                        Change
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleFileUpload(e.target.files[0], true);
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setEditImageUrl("")}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                        title="Remove Image"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Product Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                ></textarea>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="flex-1 py-3 rounded-lg border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingProduct}
                  className="flex-1 py-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold transition-all shadow-md"
                >
                  {updatingProduct ? "Saving Changes..." : "Save Product Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW CATEGORY MODAL */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-base text-navy-950">Create Product Category</h3>
              <button
                type="button"
                onClick={() => setShowCategoryModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCatName.trim()) return;
                setSavingCategory(true);
                try {
                  const slug = newCatName
                    .trim()
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/(^-|-$)/g, "");
                  await apiRequest("/products/categories", {
                    method: "POST",
                    body: JSON.stringify({
                      name: newCatName.trim(),
                      slug,
                      description: newCatDesc.trim() || undefined,
                    }),
                  });
                  setShowCategoryModal(false);
                  setNewCatName("");
                  setNewCatDesc("");
                  loadData();
                } catch (err: any) {
                  alert(err.message || "Failed to create category.");
                } finally {
                  setSavingCategory(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 block mb-1">Category Name</label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. School Stationery & Books"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Optional description..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={savingCategory}
                  className="flex-1 py-2.5 bg-navy-950 text-gold-400 font-bold rounded-xl hover:bg-navy-900 transition"
                >
                  {savingCategory ? "Saving..." : "Create Category"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(false)}
                  className="px-4 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl"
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
