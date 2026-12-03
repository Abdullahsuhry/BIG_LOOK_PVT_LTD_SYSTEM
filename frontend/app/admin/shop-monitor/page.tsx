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
  Lock,
  MonitorOff,
  RefreshCw,
  Unlock,
} from "lucide-react";
import { apiRequest, getOrCreateTerminalId } from "@/lib/api";
import { playErrorBeep, playScanBeep } from "@/lib/posAudio";

interface TerminalDevice {
  id: number;
  terminal_id: string;
  name: string;
  ip_address?: string | null;
  last_user_email?: string | null;
  last_seen_at?: string | null;
  is_enabled: boolean;
  block_ip: boolean;
  disabled_by?: string | null;
}

export default function ShopMonitorSetupPage() {
  const [testBarcode, setTestBarcode] = useState("");
  const [scanResult, setScanResult] = useState<{ ok: boolean; text: string; product?: any } | null>(null);
  const [hostOrigin, setHostOrigin] = useState("http://localhost:3000");
  const [printingTest, setPrintingTest] = useState(false);
  const [terminals, setTerminals] = useState<TerminalDevice[]>([]);
  const [terminalMsg, setTerminalMsg] = useState<string | null>(null);
  const [currentTerminalId, setCurrentTerminalId] = useState("");
  const scannerInputRef = useRef<HTMLInputElement>(null);

  const loadTerminals = async () => {
    try {
      const list = await apiRequest<TerminalDevice[]>("/system/terminals/admin/list");
      setTerminals(list);
    } catch {
      // ignore if user is non-superuser cashier
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      setHostOrigin(window.location.origin);
      setCurrentTerminalId(getOrCreateTerminalId());
    }
    loadTerminals();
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

  const handleToggleTerminal = async (term: TerminalDevice, enable: boolean) => {
    setTerminalMsg(null);
    try {
      await apiRequest(`/system/terminals/admin/${encodeURIComponent(term.terminal_id)}/toggle`, {
        method: "POST",
        body: JSON.stringify({
          is_enabled: enable,
          block_ip: !enable,
          reason: enable
            ? null
            : "This counter terminal was disabled by Shop Admin. Other counters remain active.",
        }),
      });
      await loadTerminals();
      setTerminalMsg(
        enable
          ? `Monitor '${term.name}' re-enabled.`
          : `Monitor '${term.name}' disabled. Only that PC is locked.`
      );
    } catch (err: any) {
      setTerminalMsg(err?.message || "Failed to update terminal.");
    }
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

      {/* Connected Counter Monitors Control */}
      <div className="no-print bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <MonitorCheck className="w-5 h-5 text-navy-950" />
            <div>
              <h3 className="font-bold text-sm text-navy-950">3. Connected Shop Counter Monitors</h3>
              <p className="text-[11px] text-slate-500">
                Disable or re-enable an individual Cashier Monitor PC without affecting other counters.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadTerminals}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-navy-950 flex items-center space-x-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Monitors</span>
          </button>
        </div>

        {terminalMsg && (
          <div className="px-3 py-2 rounded-xl bg-navy-50 text-navy-950 text-xs font-medium border border-navy-100">
            {terminalMsg}
          </div>
        )}

        {terminals.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            No counter monitors registered yet (Super Admin access required to manage terminals).
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {terminals.map((term) => {
              const isThisDevice = term.terminal_id === currentTerminalId;
              const lockedByDev = !term.is_enabled && term.disabled_by === "developer";
              return (
                <div
                  key={term.terminal_id}
                  className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                    term.is_enabled
                      ? "bg-slate-50 border-slate-200"
                      : "bg-red-50 border-red-200"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-navy-950">{term.name}</span>
                      {isThisDevice && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-navy-950 text-gold-400 font-bold">
                          THIS PC
                        </span>
                      )}
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          term.is_enabled
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {term.is_enabled ? "ACTIVE" : "DISABLED"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ID: <code className="font-mono">{term.terminal_id}</code> &bull; IP:{" "}
                      {term.ip_address || "Local"}
                    </div>
                    {term.last_user_email && (
                      <div className="text-[11px] text-slate-500">
                        Last cashier: {term.last_user_email}
                      </div>
                    )}
                  </div>

                  <div>
                    {term.is_enabled ? (
                      <button
                        type="button"
                        disabled={isThisDevice}
                        title={
                          isThisDevice
                            ? "Cannot disable the terminal you are currently using"
                            : "Disable only this client monitor"
                        }
                        onClick={() => handleToggleTerminal(term, false)}
                        className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center space-x-1 disabled:opacity-40"
                      >
                        <MonitorOff className="w-3.5 h-3.5" />
                        <span>Disable</span>
                      </button>
                    ) : lockedByDev ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-100 px-2.5 py-1.5 rounded-lg">
                        <Lock className="w-3 h-3" />
                        Developer Lock
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleTerminal(term, true)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center space-x-1"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Enable</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
