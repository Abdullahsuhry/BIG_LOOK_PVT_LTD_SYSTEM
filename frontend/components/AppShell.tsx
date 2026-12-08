"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Lock, MonitorOff, Phone, RefreshCw, ShieldAlert, KeyRound, Unlock } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AIAssistantDrawer from "@/components/AIAssistantDrawer";
import {
  API_BASE,
  getCurrentUser,
  getOrCreateTerminalId,
  getTerminalDisplayName,
} from "@/lib/api";

interface LicenseState {
  status: "ACTIVE" | "SUSPENDED";
  is_active: boolean;
  source?: string;
  reason?: string | null;
  expires_at?: string | null;
  developer_name?: string;
  developer_contact?: string;
}

interface DisabledTerminalState {
  reason: string;
  terminal: {
    terminal_id: string;
    name?: string;
    ip_address?: string;
    disabled_by?: string | null;
  } | null;
}

/**
 * Conditionally renders the public storefront Navbar, Footer, and AI Drawer.
 * Admin workspace (/admin/*), Customer POS Display (/pos-display), and the hidden
 * Developer Control page (/developer-control) run without storefront chrome.
 * Enforces system-wide License suspension overlay AND per-terminal Monitor disable overlay.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const isDeveloperRoute = pathname.startsWith("/developer-control");
  const isAppWorkspace =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/pos-display") ||
    isDeveloperRoute;

  const [suspendedLicense, setSuspendedLicense] = useState<LicenseState | null>(null);
  const [disabledTerminal, setDisabledTerminal] = useState<DisabledTerminalState | null>(null);
  const [checking, setChecking] = useState(false);
  const [showUnlockForm, setShowUnlockForm] = useState(false);
  const [unlockKey, setUnlockKey] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const checkAccessStatus = useCallback(async () => {
    if (isDeveloperRoute) {
      setSuspendedLicense(null);
      setDisabledTerminal(null);
      return;
    }
    setChecking(true);
    try {
      const res = await fetch(`${API_BASE}/system/license/status`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data: LicenseState = await res.json();
        if (data && data.is_active === false) {
          setSuspendedLicense(data);
        } else {
          setSuspendedLicense(null);
        }
      }

      // Register / check this specific client monitor terminal
      const terminalId = getOrCreateTerminalId();
      if (terminalId) {
        const termName = getTerminalDisplayName();
        const user = getCurrentUser();
        const hbRes = await fetch(`${API_BASE}/system/terminals/heartbeat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Terminal-Id": terminalId,
          },
          cache: "no-store",
          body: JSON.stringify({
            terminal_id: terminalId,
            name: termName || undefined,
            last_user_email: user?.email || undefined,
          }),
        });
        if (hbRes.ok) {
          const hbData = await hbRes.json();
          if (hbData && hbData.is_enabled === false) {
            setDisabledTerminal({
              reason:
                hbData.disabled_reason ||
                "Access from this specific Client Monitor has been disabled.",
              terminal: hbData.terminal || { terminal_id: terminalId },
            });
          } else {
            setDisabledTerminal(null);
          }
        }
      }
    } catch {
      // Keep current view if backend is temporarily unreachable
    } finally {
      setChecking(false);
    }
  }, [isDeveloperRoute]);

  useEffect(() => {
    checkAccessStatus();
  }, [checkAccessStatus, pathname]);

  // Periodic background terminal check on POS / Admin monitors (every 45s)
  useEffect(() => {
    if (isDeveloperRoute) return;
    if (!pathname.startsWith("/admin") && !pathname.startsWith("/pos-display")) return;
    const timer = setInterval(checkAccessStatus, 45000);
    return () => clearInterval(timer);
  }, [checkAccessStatus, isDeveloperRoute, pathname]);

  useEffect(() => {
    if (isDeveloperRoute) return;
    const onSuspended = (evt: Event) => {
      const customEvt = evt as CustomEvent<LicenseState>;
      setSuspendedLicense(
        customEvt.detail || {
          status: "SUSPENDED",
          is_active: false,
          reason:
            "System access is suspended pending developer verification. Please contact support.",
        }
      );
    };
    const onTerminalDisabled = (evt: Event) => {
      const customEvt = evt as CustomEvent<DisabledTerminalState>;
      setDisabledTerminal(
        customEvt.detail || {
          reason: "Access from this specific Cashier / Client Monitor has been disabled.",
          terminal: { terminal_id: getOrCreateTerminalId() },
        }
      );
    };
    window.addEventListener("biglook:license-suspended", onSuspended);
    window.addEventListener("biglook:terminal-disabled", onTerminalDisabled);
    return () => {
      window.removeEventListener("biglook:license-suspended", onSuspended);
      window.removeEventListener("biglook:terminal-disabled", onTerminalDisabled);
    };
  }, [isDeveloperRoute]);

  const handleDeveloperUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    setUnlocking(true);
    try {
      if (suspendedLicense) {
        const res = await fetch(`${API_BASE}/system/license/control`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Developer-Key": unlockKey.trim(),
          },
          body: JSON.stringify({
            status: "ACTIVE",
            reason: "",
            expires_at: null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.detail || "Invalid developer master key.");
        }
        if (data.is_active === false) {
          throw new Error(
            data.reason || "License remains locked (check server environment settings)."
          );
        }
        setSuspendedLicense(null);
      }

      if (disabledTerminal) {
        const targetId =
          disabledTerminal.terminal?.terminal_id || getOrCreateTerminalId();
        const tRes = await fetch(
          `${API_BASE}/system/terminals/${encodeURIComponent(targetId)}/toggle`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Developer-Key": unlockKey.trim(),
            },
            body: JSON.stringify({ is_enabled: true }),
          }
        );
        const tData = await tRes.json().catch(() => ({}));
        if (!tRes.ok) {
          throw new Error(tData.detail || "Invalid developer master key.");
        }
        setDisabledTerminal(null);
      }

      setShowUnlockForm(false);
      setUnlockKey("");
      window.location.reload();
    } catch (err: any) {
      setUnlockError(err?.message || "Unlock failed.");
    } finally {
      setUnlocking(false);
    }
  };

  if (suspendedLicense && !isDeveloperRoute) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-slate-900 border border-red-500/40 rounded-2xl p-8 shadow-2xl space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 mb-2">
                <ShieldAlert className="w-3.5 h-3.5" />
                System Access Suspended
              </span>
              <h1 className="text-xl font-bold text-white">
                License / Payment Hold Active
              </h1>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                {suspendedLicense.reason ||
                  "Access to SKY FASHION POS & Management System is temporarily disabled due to an unresolved license or payment hold."}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 space-y-2 text-xs text-slate-300">
            <div className="font-semibold text-emerald-400">
              Your business database is 100% intact.
            </div>
            <p className="text-slate-400">
              All products, sales invoices, customer balances, and inventory records remain safely
              stored. Operations will resume immediately once cleared by the developer.
            </p>
          </div>

          <div className="rounded-xl bg-slate-800/60 border border-slate-700 p-4 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] uppercase tracking-wide text-slate-400">
                Developer Support Contact
              </div>
              <div className="text-sm font-semibold text-white">
                {suspendedLicense.developer_name || "System Developer Support"}
              </div>
              <div className="text-xs text-amber-300 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                <span>{suspendedLicense.developer_contact || "Contact your developer"}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={checkAccessStatus}
              disabled={checking}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-medium text-white shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
              Re-check Status
            </button>
          </div>

          {!showUnlockForm ? (
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => setShowUnlockForm(true)}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 transition"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Developer Unlock
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleDeveloperUnlock}
              className="pt-3 border-t border-slate-800 space-y-3"
            >
              <label className="block text-xs font-medium text-slate-300">
                Enter Developer Master Key to Restore Access
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={unlockKey}
                  onChange={(e) => setUnlockKey(e.target.value)}
                  placeholder="Developer Master Key"
                  required
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={unlocking || !unlockKey.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  {unlocking ? "Unlocking..." : "Unlock"}
                </button>
              </div>
              {unlockError && <p className="text-xs text-red-400">{unlockError}</p>}
            </form>
          )}
        </div>
      </div>
    );
  }

  if (disabledTerminal && !isDeveloperRoute) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-slate-900 border border-amber-500/40 rounded-2xl p-8 shadow-2xl space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <MonitorOff className="w-7 h-7" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-2">
                <Lock className="w-3.5 h-3.5" />
                Client Monitor Disabled
              </span>
              <h1 className="text-xl font-bold text-white">
                This Counter Monitor Has Been Disabled
              </h1>
              <p className="text-sm text-slate-300 mt-1 leading-relaxed">
                {disabledTerminal.reason}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4 text-xs space-y-1.5 text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">Monitor Name:</span>
              <span className="font-semibold text-white">
                {disabledTerminal.terminal?.name || "Cashier Terminal"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Terminal ID:</span>
              <span className="font-mono text-amber-300">
                {disabledTerminal.terminal?.terminal_id || getOrCreateTerminalId()}
              </span>
            </div>
            {disabledTerminal.terminal?.ip_address && (
              <div className="flex justify-between">
                <span className="text-slate-500">LAN IP Address:</span>
                <span className="font-mono text-slate-300">
                  {disabledTerminal.terminal.ip_address}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowUnlockForm((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 transition"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Developer Unlock
            </button>

            <button
              type="button"
              onClick={checkAccessStatus}
              disabled={checking}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white border border-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
              Re-check Status
            </button>
          </div>

          {showUnlockForm && (
            <form
              onSubmit={handleDeveloperUnlock}
              className="pt-3 border-t border-slate-800 space-y-3"
            >
              <label className="block text-xs font-medium text-slate-300">
                Enter Developer Master Key to Re-Enable This Monitor
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={unlockKey}
                  onChange={(e) => setUnlockKey(e.target.value)}
                  placeholder="Developer Master Key"
                  required
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={unlocking || !unlockKey.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  {unlocking ? "Unlocking..." : "Unlock"}
                </button>
              </div>
              {unlockError && <p className="text-xs text-red-400">{unlockError}</p>}
            </form>
          )}
        </div>
      </div>
    );
  }

  if (isAppWorkspace) {
    return <main className="min-h-screen flex-1">{children}</main>;
  }

  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <AIAssistantDrawer />
    </>
  );
}
