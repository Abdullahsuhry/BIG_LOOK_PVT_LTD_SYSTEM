"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Barcode,
  CheckCircle2,
  ExternalLink,
  Laptop,
  Monitor,
  MonitorCheck,
  Printer,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Wifi,
  AlertCircle,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { playErrorBeep, playScanBeep } from "@/lib/posAudio";

export default function ShopMonitorSetupPage() {
  const [testBarcode, setTestBarcode] = useState("");
  const [scanResult, setScanResult] = useState<{ ok: boolean; text: string; product?: any } | null>(null);
  const [hostOrigin, setHostOrigin] = useState("http://localhost:3000");
  const [printingTest, setPrintingTest] = useState(false);
  const scannerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setHostOrigin(window.location.origin);
    }
  }, []);

  const handleTestScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = testBarcode.trim();
    if (!code) return;
    try {
      const prod = await apiRequest(`/products/by-barcode/${encodeURIComponent(code)}`);
      playScanBeep();
      setScanResult({
        ok: true,
        text: `Scanner Verified! Matched '${prod.name}' (${prod.sku}) — Stock: ${prod.available_stock}`,
        product: prod,
      });
    } catch (err: any) {
      playErrorBeep();
      setScanResult({
        ok: false,
        text: `Barcode '${code}' detected cleanly with Enter suffix, but no catalog product matched it yet.`,
      });
    } finally {
      setTestBarcode("");
      scannerInputRef.current?.focus();
    }
  };

  const handlePrintTestSlip = () => {
    setPrintingTest(true);
    setTimeout(() => {
      window.print();
      setPrintingTest(false);
    }, 150);
  };

  const openCustomerMonitor = () => {
    window.open("/pos-display", "BIGLOOK_CUSTOMER_DISPLAY", "width=1280,height=800");
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">
            Counter Hardware &amp; Kiosk Deployment
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">
            Shop Monitor &amp; Terminal Setup
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/pos"
            className="px-4 py-2.5 bg-navy-950 hover:bg-navy-900 text-white rounded-xl text-xs font-bold flex items-center space-x-2 shadow-premium transition"
          >
            <ShoppingCart className="w-4 h-4 text-gold-400" />
            <span>Launch Cashier POS</span>
          </Link>
          <button
            type="button"
            onClick={openCustomerMonitor}
            className="px-4 py-2.5 bg-gold-500 hover:bg-gold-600 text-navy-950 rounded-xl text-xs font-black flex items-center space-x-2 shadow-premium transition"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open Customer Display</span>
          </button>
        </div>
      </div>

      {/* Deployment Topologies */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Option A: Single Monitor Setup */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-950 flex items-center justify-center">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-navy-950">Option 1: Single Shop Monitor</h2>
              <p className="text-xs text-slate-500">1 PC / Laptop + 1 Counter Monitor + Barcode Scanner</p>
            </div>
          </div>

          <ol className="space-y-2.5 text-xs text-slate-600 list-decimal list-inside">
            <li>Connect your shop counter monitor via HDMI/VGA to the shop PC/laptop.</li>
            <li>
              Double-click <code className="px-1.5 py-0.5 bg-slate-100 rounded font-mono text-navy-950">start_shop_pos.bat</code> in the project root folder.
            </li>
            <li>It starts the local FastAPI backend &amp; Next.js server and opens <strong>{hostOrigin}/admin/pos</strong> in clean App Mode.</li>
            <li>
              Click <strong>Fullscreen</strong> (top-right of POS) or press <kbd className="px-1.5 py-0.5 bg-slate-100 border rounded">F11</kbd> to lock it like dedicated POS software.
            </li>
            <li>
              To auto-launch every morning when Windows boots, run <code className="px-1.5 py-0.5 bg-slate-100 rounded font-mono text-navy-950">setup_windows_autostart.bat</code> once.
            </li>
          </ol>
        </div>

        {/* Option B: Dual-Monitor Counter Setup */}
        <div className="bg-gradient-to-br from-navy-950 to-navy-900 text-white p-6 rounded-2xl border border-gold-400/30 shadow-premium space-y-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gold-400/20 text-gold-400 flex items-center justify-center border border-gold-400/40">
              <MonitorCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-gold-400">
                Recommended for Retail Counters
              </span>
              <h2 className="font-extrabold text-base text-white">Option 2: Dual-Monitor Customer Display</h2>
            </div>
          </div>

          <ol className="space-y-2.5 text-xs text-slate-300 list-decimal list-inside">
            <li>
              Press <kbd className="px-1.5 py-0.5 bg-navy-800 border border-navy-700 rounded text-gold-300">Win + P</kbd> on Windows and select <strong>Extend</strong>.
            </li>
            <li>Keep <strong>Monitor 1 (Cashier Side)</strong> on <strong>/admin/pos</strong> for scanning &amp; billing.</li>
            <li>
              Click <strong>Open Customer Display</strong> above to launch <strong>/pos-display</strong>, drag that window onto <strong>Monitor 2 (Customer Side)</strong>, and press <kbd className="px-1.5 py-0.5 bg-navy-800 border border-navy-700 rounded text-gold-300">F11</kbd>.
            </li>
            <li>Every scanned product, discount, LKR total, and change due syncs instantaneously across both screens!</li>
          </ol>
        </div>
      </div>

      {/* Live Hardware Testing Bench */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* USB Barcode Scanner Diagnostic */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Barcode className="w-5 h-5 text-navy-950" />
            <h3 className="font-bold text-sm text-navy-950">1. USB HID Barcode Scanner Diagnostic</h3>
          </div>
          <p className="text-xs text-slate-500">
            Click inside the box below and pull the trigger on your USB barcode scanner. Standard scanners automatically append an <strong>Enter</strong> keystroke.
          </p>

          <form onSubmit={handleTestScan} className="flex gap-2">
            <input
              ref={scannerInputRef}
              type="text"
              value={testBarcode}
              onChange={(e) => setTestBarcode(e.target.value)}
              placeholder="Focus here and scan any product barcode..."
              className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-navy-950"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-navy-950 text-white rounded-xl text-xs font-bold hover:bg-navy-900 transition"
            >
              Verify Scan
            </button>
          </form>

          {scanResult && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold flex items-start space-x-2 ${
                scanResult.ok
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              {scanResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{scanResult.text}</span>
            </div>
          )}
        </div>

        {/* Thermal Printer & LAN Mobile Diagnostics */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Printer className="w-5 h-5 text-navy-950" />
            <h3 className="font-bold text-sm text-navy-950">2. 80mm Thermal Printer &amp; Network Access</h3>
          </div>

          <div className="space-y-3 text-xs">
            <p className="text-slate-500">
              Set your 80mm thermal receipt printer (e.g., Xprinter / Epson TM-T82) as the Windows default printer, disable headers/footers in print dialog, and test alignment below:
            </p>
            <button
              type="button"
              onClick={handlePrintTestSlip}
              className="w-full py-2.5 bg-slate-900 hover:bg-navy-950 text-white rounded-xl font-bold flex items-center justify-center space-x-2 transition"
            >
              <Printer className="w-4 h-4" />
              <span>Print 80mm Alignment Test Receipt</span>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-start space-x-3 text-xs">
            <Wifi className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-navy-950">Shop Wi-Fi Supervisor Access</p>
              <p className="text-slate-500 mt-0.5">
                Any mobile phone or tablet on the same shop Wi-Fi can open <code className="px-1 bg-slate-100 rounded font-mono">http://&lt;PC-LOCAL-IP&gt;:3000/admin</code> to monitor live sales &amp; stock offline.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Hidden Printable 80mm Alignment Slip */}
      {printingTest && (
        <div className="print-only-receipt bg-white p-4 text-navy-950 text-xs">
          <div className="text-center border-b border-dashed border-black pb-2">
            <h3 className="font-black text-base">BIG LOOK (PVT) LTD</h3>
            <p className="text-[10px]">80mm Thermal Printer Alignment Test</p>
            <p className="text-[10px]">{new Date().toLocaleString()}</p>
          </div>
          <div className="py-2 space-y-1 border-b border-dashed border-black">
            <div className="flex justify-between">
              <span>Test Item 1 (Stationery)</span>
              <span>Rs. 250.00</span>
            </div>
            <div className="flex justify-between">
              <span>Test Item 2 (Apparel)</span>
              <span>Rs. 1,500.00</span>
            </div>
          </div>
          <div className="pt-2 flex justify-between font-black">
            <span>TEST TOTAL:</span>
            <span>Rs. 1,750.00</span>
          </div>
          <p className="text-center text-[10px] mt-3">*** PRINTER READY ***</p>
        </div>
      )}
    </div>
  );
}
