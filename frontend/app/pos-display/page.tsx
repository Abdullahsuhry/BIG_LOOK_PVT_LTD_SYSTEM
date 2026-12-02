"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Maximize2,
  Minimize2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import {
  CustomerDisplayState,
  DEFAULT_DISPLAY_STATE,
  subscribeCustomerDisplay,
} from "@/lib/posDisplaySync";

export default function CustomerPOSDisplayPage() {
  const [state, setState] = useState<CustomerDisplayState>(DEFAULT_DISPLAY_STATE);
  const [nowTime, setNowTime] = useState<string>("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const unsub = subscribeCustomerDisplay((nextState) => {
      setState(nextState);
    });

    const updateClock = () => {
      setNowTime(
        new Date().toLocaleTimeString("en-LK", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);

    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);

    return () => {
      unsub();
      clearInterval(timer);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen denial
    }
  };

  return (
    <div className="min-h-screen bg-navy-950 text-white flex flex-col justify-between relative overflow-hidden select-none">
      {/* Ambient Background Glows */}
      <div className="absolute -top-24 -left-24 w-96 h-96 bg-gold-400/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[28rem] h-[28rem] bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header Strip */}
      <header className="relative z-10 px-8 py-5 border-b border-navy-800/80 bg-navy-900/60 backdrop-blur-md flex items-center justify-between">
        <BrandLogo size="md" lightText={true} />

        <div className="flex items-center space-x-6">
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-widest text-gold-400 font-bold">
              Customer Display Terminal
            </p>
            <p className="text-xl font-mono font-black text-white tracking-wider">
              {nowTime || "--:--:--"}
            </p>
          </div>
          <button
            onClick={toggleFullscreen}
            title="Toggle Fullscreen Monitor View (F11)"
            className="p-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-navy-700 text-slate-300 hover:text-gold-400 transition"
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Dynamic Body */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-6 md:p-10">
        {state.status === "IDLE" || (state.status === "ACTIVE" && state.items.length === 0) ? (
          <div className="max-w-3xl w-full text-center space-y-8 py-12">
            <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-navy-900 border border-gold-400/40 text-gold-400 text-xs font-bold uppercase tracking-widest">
              <Sparkles className="w-4 h-4" />
              <span>Counter Open &bull; Ready to Serve</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight">
              Welcome to{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-300 via-gold-400 to-amber-200">
                BIG LOOK
              </span>
            </h1>

            <p className="text-slate-300 text-lg max-w-xl mx-auto leading-relaxed">
              Premium Stationery, School Books, Office Supplies &amp; Factory-Direct Apparel. Your scanned items and live total will appear here automatically.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-left">
              <div className="bg-navy-900/70 border border-navy-800 p-5 rounded-2xl">
                <ShieldCheck className="w-6 h-6 text-gold-400 mb-2" />
                <h3 className="font-bold text-sm text-white">Factory Quality</h3>
                <p className="text-xs text-slate-400 mt-1">Genuine quality checked across every batch.</p>
              </div>
              <div className="bg-navy-900/70 border border-navy-800 p-5 rounded-2xl">
                <Tag className="w-6 h-6 text-emerald-400 mb-2" />
                <h3 className="font-bold text-sm text-white">Transparent Billing</h3>
                <p className="text-xs text-slate-400 mt-1">Instant barcode verification &amp; itemized receipts.</p>
              </div>
              <div className="bg-navy-900/70 border border-navy-800 p-5 rounded-2xl">
                <ShoppingBag className="w-6 h-6 text-blue-400 mb-2" />
                <h3 className="font-bold text-sm text-white">7-Day Returns</h3>
                <p className="text-xs text-slate-400 mt-1">Easy exchanges with your printed store receipt.</p>
              </div>
            </div>
          </div>
        ) : state.status === "COMPLETED" ? (
          <div className="max-w-xl w-full bg-navy-900/90 border-2 border-emerald-500/60 rounded-3xl p-8 md:p-10 text-center space-y-6 shadow-2xl">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-11 h-11 text-emerald-400" />
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                Transaction Completed
              </p>
              <h2 className="text-3xl sm:text-4xl font-black text-white mt-1">
                Thank You!
              </h2>
              <p className="text-xs text-slate-400 font-mono mt-2">
                Receipt #{state.orderNumber}
              </p>
            </div>

            <div className="bg-navy-950/80 rounded-2xl p-6 space-y-3 border border-navy-800">
              <div className="flex justify-between items-center text-sm text-slate-300">
                <span>Total Amount</span>
                <span className="font-black text-xl text-white">
                  Rs. {state.netTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              {state.paymentMethod === "CASH" && (state.cashTendered || 0) > 0 && (
                <>
                  <div className="flex justify-between items-center text-sm text-slate-400">
                    <span>Cash Received</span>
                    <span>Rs. {(state.cashTendered || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between items-center pt-3 border-t border-navy-800 text-lg font-black text-gold-400">
                    <span>Change Due</span>
                    <span className="text-2xl">
                      Rs. {(state.changeDue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </>
              )}
            </div>

            <p className="text-xs text-slate-400">
              We appreciate your business at BIG LOOK PVT LTD. Have a wonderful day!
            </p>
          </div>
        ) : (
          <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Scanned Basket Table */}
            <div className="lg:col-span-8 bg-navy-900/80 border border-navy-800 rounded-3xl overflow-hidden shadow-2xl">
              <div className="px-6 py-4 bg-navy-900 border-b border-navy-800 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <ShoppingBag className="w-5 h-5 text-gold-400" />
                  <h2 className="font-bold text-lg text-white">Your Basket</h2>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-gold-400/20 text-gold-300 border border-gold-400/30">
                  {state.items.reduce((acc, it) => acc + it.quantity, 0)} Items
                </span>
              </div>

              <div className="divide-y divide-navy-800 max-h-[60vh] overflow-y-auto">
                {state.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-navy-800/40 transition"
                  >
                    <div className="flex items-center space-x-4 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-navy-800 border border-navy-700 flex items-center justify-center font-black text-gold-400 text-sm shrink-0">
                        {item.quantity}x
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-base text-white truncate">{item.name}</p>
                        <p className="text-xs text-slate-400 font-mono">
                          Rs. {item.unit_price.toLocaleString()} each &bull; {item.sku}
                        </p>
                      </div>
                    </div>
                    <p className="font-black text-lg text-white shrink-0">
                      Rs. {(item.unit_price * item.quantity).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Grand Total Showcase */}
            <div className="lg:col-span-4 bg-gradient-to-b from-navy-900 to-navy-950 border-2 border-gold-400/50 rounded-3xl p-7 space-y-6 shadow-2xl">
              <div>
                <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">
                  Customer Account
                </p>
                <p className="text-base font-bold text-gold-300 mt-1 truncate">
                  {state.customerName || "Walk-in Retail Customer"}
                </p>
              </div>

              <div className="space-y-3 border-t border-b border-navy-800 py-5 text-sm">
                <div className="flex justify-between text-slate-300">
                  <span>Subtotal</span>
                  <span className="font-bold">Rs. {state.subtotal.toLocaleString()}</span>
                </div>
                {state.discount > 0 && (
                  <div className="flex justify-between text-emerald-400 font-bold">
                    <span>Discount Applied</span>
                    <span>- Rs. {state.discount.toLocaleString()}</span>
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gold-400">
                  Total Payable
                </p>
                <p className="text-4xl sm:text-5xl font-black text-white tracking-tight mt-2">
                  Rs. {state.netTotal.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Strip */}
      <footer className="relative z-10 px-8 py-3 border-t border-navy-900 text-xs text-slate-500 flex items-center justify-between">
        <span>BIG LOOK (PVT) LTD &bull; Sri Lanka</span>
        <span>Press F11 for True Kiosk Fullscreen</span>
      </footer>
    </div>
  );
}
