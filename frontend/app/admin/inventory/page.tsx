"use client";

import { useEffect, useState } from "react";
import { 
  Package, 
  Plus, 
  ArrowDownLeft, 
  Check, 
  AlertCircle,
  Truck,
  Layers,
  ChevronRight
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function AdminInventoryPage() {
  const [materials, setMaterials] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [imports, setImports] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New Material Form
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("Fabric");
  const [uom, setUom] = useState("kg");
  const [minStock, setMinStock] = useState("100");

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [m, b, s, imp, wh] = await Promise.all([
        apiRequest("/raw-materials"),
        apiRequest("/raw-materials/batches"),
        apiRequest("/suppliers"),
        apiRequest("/suppliers/imports"),
        apiRequest("/warehouses")
      ]);
      setMaterials(m);
      setBatches(b);
      setSuppliers(s);
      setImports(imp);
      setWarehouses(wh);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/raw-materials", {
        method: "POST",
        body: JSON.stringify({
          name,
          sku,
          category,
          uom,
          min_stock_level: parseFloat(minStock),
          initial_stock: 0,
          avg_landed_cost: 0
        })
      });
      setName("");
      setSku("");
      loadAll();
    } catch (err: any) {
      alert(`Error creating raw material: ${err.message}`);
    }
  };

  const handleReceiveShipment = async (importId: number) => {
    const defaultWh = warehouses[0]?.id;
    if (!defaultWh) {
      alert("No active warehouse found.");
      return;
    }
    try {
      const res = await apiRequest(`/suppliers/imports/${importId}/receive?warehouse_id=${defaultWh}`, {
        method: "POST"
      });
      alert(res.message);
      loadAll();
    } catch (err: any) {
      alert(`Receive failed: ${err.message}`);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading raw materials & import inventory...</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-950">Raw Material & Import Inventory</h1>
        <p className="text-sm text-slate-500">Landed cost calculations, batch tracking, and warehouse allocations</p>
      </div>

      {/* Top: Register New Raw Material SKU */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-navy-950 flex items-center space-x-2">
          <Plus className="w-4 h-4 text-gold-500" />
          <span>Register New Raw Material SKU</span>
        </h3>
        <form onSubmit={handleCreateMaterial} className="grid grid-cols-1 sm:grid-cols-5 gap-4">
          <input
            type="text"
            required
            placeholder="Material Name (e.g. Organic Cotton Yarn)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="text-xs px-3.5 py-2.5 rounded-lg border border-slate-200"
          />
          <input
            type="text"
            required
            placeholder="SKU (e.g. RM-COT-002)"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 font-mono"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="text-xs px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
          >
            <option value="Fabric">Fabric & Textile</option>
            <option value="Yarn">Yarn & Thread</option>
            <option value="Dyes">Dyes & Chemicals</option>
            <option value="Packaging">Packaging</option>
          </select>
          <select
            value={uom}
            onChange={(e) => setUom(e.target.value)}
            className="text-xs px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
          >
            <option value="kg">Kilograms (kg)</option>
            <option value="meters">Meters (m)</option>
            <option value="liters">Liters (L)</option>
            <option value="rolls">Rolls</option>
            <option value="pcs">Pieces</option>
          </select>
          <button
            type="submit"
            className="py-2.5 bg-navy-900 text-gold-400 font-bold text-xs rounded-lg shadow-sm hover:bg-navy-800"
          >
            Add Material
          </button>
        </form>
      </div>

      {/* Materials Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between font-bold text-sm text-navy-950">
          <span>Active Raw Materials Inventory ({materials.length})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="p-4">SKU / Material</th>
                <th className="p-4">Category</th>
                <th className="p-4 text-center">Unit</th>
                <th className="p-4 text-right">Current Stock</th>
                <th className="p-4 text-right">Avg Landed Cost</th>
                <th className="p-4 text-center">Stock Buffer Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {materials.map((m) => {
                const isLow = parseFloat(m.current_stock) <= parseFloat(m.min_stock_level);
                return (
                  <tr key={m.id} className="hover:bg-slate-50/50">
                    <td className="p-4">
                      <p className="font-bold text-navy-950">{m.name}</p>
                      <p className="text-slate-400 font-mono text-[10px]">{m.sku}</p>
                    </td>
                    <td className="p-4 text-slate-600">{m.category}</td>
                    <td className="p-4 text-center font-mono">{m.uom}</td>
                    <td className="p-4 text-right font-extrabold text-navy-950">
                      {parseFloat(m.current_stock).toLocaleString()}
                    </td>
                    <td className="p-4 text-right font-semibold text-gold-600">
                      LKR {parseFloat(m.avg_landed_cost).toLocaleString()}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        isLow ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"
                      }`}>
                        {isLow ? "Low Buffer" : "Optimal"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Material Batches & Import Shipments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Batches Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950">
            Received Material Batches (FIFO Traceability)
          </div>
          <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
            {batches.map((b) => (
              <div key={b.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-mono font-bold text-navy-950">{b.batch_number}</p>
                  <p className="text-slate-400 text-[10px]">Arrived: {b.arrival_date}</p>
                </div>
                <div className="text-right">
                  <p className="font-extrabold text-navy-950">{parseFloat(b.current_quantity).toLocaleString()} remaining</p>
                  <p className="text-slate-500 text-[10px]">Landed Cost: LKR {parseFloat(b.landed_unit_cost).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Import Orders Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950">
            Import Shipments & Landed Costs
          </div>
          <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
            {imports.map((imp) => (
              <div key={imp.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-mono font-bold text-navy-950">{imp.order_number}</p>
                  <p className="text-slate-400 text-[10px]">Exchange Rate: {imp.exchange_rate} LKR</p>
                  <p className="text-gold-600 font-semibold text-[11px]">Total Landed: LKR {parseFloat(imp.total_landed_cost_lkr).toLocaleString()}</p>
                </div>
                <div>
                  {imp.status === "RECEIVED" ? (
                    <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      Received in WH
                    </span>
                  ) : (
                    <button
                      onClick={() => handleReceiveShipment(imp.id)}
                      className="px-3 py-1.5 rounded-lg bg-navy-900 text-gold-400 font-bold text-xs shadow-sm hover:bg-navy-800"
                    >
                      Receive Shipment
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
