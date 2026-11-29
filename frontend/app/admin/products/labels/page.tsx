"use client";

import { useEffect, useState } from "react";
import { Barcode, Printer, Search, Check, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function BarcodeLabelsPage() {
  const [labels, setLabels] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLabels() {
      try {
        setLoading(true);
        const data = await apiRequest("/products/labels/printable");
        setLabels(data);
        setSelectedIds(data.map((d: any) => d.id));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadLabels();
  }, []);

  const toggleSelect = (id: number) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((i) => i !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const selectAll = () => {
    setSelectedIds(labels.map((l) => l.id));
  };

  const deselectAll = () => {
    setSelectedIds([]);
  };

  const filtered = labels.filter((l) =>
    l.name.toLowerCase().includes(search.toLowerCase()) ||
    l.sku.toLowerCase().includes(search.toLowerCase()) ||
    l.barcode.includes(search)
  );

  return (
    <div className="space-y-6">
      
      {/* Screen Header - Hidden on Print */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Retail POS Hardware</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Barcode Label Sticker Sheets</h1>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={selectAll}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition"
          >
            Select All
          </button>
          <button
            onClick={deselectAll}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition"
          >
            Clear
          </button>
          <button
            onClick={() => window.print()}
            disabled={selectedIds.length === 0}
            className="px-4 py-2 bg-navy-950 hover:bg-navy-900 text-white text-xs font-bold rounded-xl flex items-center space-x-2 transition shadow-premium disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>Print {selectedIds.length} Labels</span>
          </button>
        </div>
      </div>

      {/* Filter Bar - Hidden on Print */}
      <div className="print:hidden bg-white p-4 rounded-2xl border border-slate-200 shadow-premium flex items-center justify-between text-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search products for label printing..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
          />
        </div>
        <span className="text-slate-400 font-bold">{selectedIds.length} of {labels.length} selected</span>
      </div>

      {/* Printable Barcode Label Stickers Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 print:grid-cols-3 print:gap-2">
        {filtered.map((item) => {
          const isSelected = selectedIds.includes(item.id);
          return (
            <div
              key={item.id}
              onClick={() => toggleSelect(item.id)}
              className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between items-center text-center bg-white ${
                isSelected 
                  ? "border-navy-950 ring-2 ring-navy-950 shadow-sm print:ring-0 print:border-slate-300" 
                  : "border-slate-200 opacity-40 print:hidden"
              }`}
            >
              <div className="w-full">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">BIG LOOK PVT LTD</p>
                <h4 className="font-extrabold text-xs text-navy-950 truncate mt-0.5">{item.name}</h4>
                <p className="text-[10px] font-mono text-slate-500 font-bold">{item.sku}</p>
              </div>

              {/* Barcode Visual Representation */}
              <div className="my-2.5 flex flex-col items-center">
                <div className="h-10 w-44 flex items-center justify-center space-x-0.5 bg-slate-50 px-2 py-1 rounded">
                  {/* Generated CSS Barcode Strip pattern from actual barcode numbers */}
                  {item.barcode.split("").map((digit: string, i: number) => {
                    const width = (parseInt(digit, 10) % 3) + 1;
                    return (
                      <div
                        key={i}
                        className={`h-full bg-navy-950 ${
                          width === 1 ? "w-0.5" : width === 2 ? "w-1" : "w-1.5"
                        } ${parseInt(digit, 10) % 2 === 0 ? "mr-1" : "mr-0.5"}`}
                      />
                    );
                  })}
                </div>
                <span className="font-mono text-xs font-black tracking-widest text-navy-950 mt-1">
                  {item.barcode}
                </span>
              </div>

              <div className="w-full border-t border-slate-100 pt-1 flex items-center justify-between text-xs">
                <span className="text-[10px] text-slate-400">Retail Price</span>
                <span className="font-black text-navy-950 text-sm">
                  Rs. {item.retail_price.toLocaleString()}
                </span>
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
