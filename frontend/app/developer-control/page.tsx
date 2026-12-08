"use client";

import { useEffect, useState } from "react";
import {
  ShieldAlert,
  Lock,
  Unlock,
  KeyRound,
  Calendar,
  Phone,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Monitor,
  MonitorOff,
  Trash2,
} from "lucide-react";
import { API_BASE } from "@/lib/api";

interface LicenseStatus {
  status: "ACTIVE" | "SUSPENDED";
  is_active: boolean;
  source?: string;
  reason?: string | null;
  expires_at?: string | null;
  developer_name?: string;
  developer_contact?: string;
}

interface ClientTerminal {
  id: number;
  terminal_id: string;
  name: string;
  ip_address?: string | null;
  last_user_email?: string | null;
  last_seen_at?: string | null;
  is_enabled: boolean;
  block_ip: boolean;
  disabled_by?: string | null;
  disabled_reason?: string | null;
}

export default function DeveloperControlPage() {
  const [developerKey, setDeveloperKey] = useState("");
  const [verifiedKey, setVerifiedKey] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [currentStatus, setCurrentStatus] = useState<LicenseStatus | null>(null);
  const [reason, setReason] = useState(
    "System access is temporarily suspended pending settlement of remaining project balance."
  );
  const [expiresAt, setExpiresAt] = useState("");
  const [devName, setDevName] = useState("System Developer Support");
  const [devContact, setDevContact] = useState("+94 77 000 0000 / developer@skyfashion.lk");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [terminals, setTerminals] = useState<ClientTerminal[]>([]);
  const [terminalReason, setTerminalReason] = useState(
    "This cashier monitor has been disabled by the developer. Please contact support."
  );
  const [blockIpOnDisable, setBlockIpOnDisable] = useState(true);

  const fetchStatus = async (devKeyOverride?: string | null) => {
    try {
      const res = await fetch(`${API_BASE}/system/license/status`, { cache: "no-store" });
      if (res.ok) {
        const data: LicenseStatus = await res.json();
        setCurrentStatus(data);
        if (data.reason) setReason(data.reason);
        if (data.expires_at) setExpiresAt(data.expires_at.slice(0, 10));
        if (data.developer_name) setDevName(data.developer_name);
        if (data.developer_contact) setDevContact(data.developer_contact);
      }
      const keyToUse = devKeyOverride !== undefined ? devKeyOverride : verifiedKey;
      if (keyToUse) {
        const tRes = await fetch(`${API_BASE}/system/terminals`, {
          headers: { "X-Developer-Key": keyToUse },
          cache: "no-store",
        });
        if (tRes.ok) {
          setTerminals(await tRes.json());
        }
      }
    } catch {
      // backend offline
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleVerifyKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      const cleanKey = developerKey.trim();
      const res = await fetch(`${API_BASE}/system/license/verify-key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ developer_key: cleanKey }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Invalid Developer Master Key");
      }
      setVerifiedKey(cleanKey);
      setDeveloperKey("");
      await fetchStatus(cleanKey);
    } catch (err: any) {
      setAuthError(err?.message || "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const applyControl = async (targetStatus: "ACTIVE" | "SUSPENDED") => {
    if (!verifiedKey) return;
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/system/license/control`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Developer-Key": verifiedKey,
        },
        body: JSON.stringify({
          status: targetStatus,
          reason: targetStatus === "SUSPENDED" ? reason : "",
          expires_at: expiresAt.trim() || null,
          developer_name: devName.trim() || undefined,
          developer_contact: devContact.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Failed to update license status");
      }
      setCurrentStatus(data);
      setFeedback({
        type: "success",
        text:
          targetStatus === "SUSPENDED"
            ? "Whole system access has been LOCKED for the client. All database records remain safe."
            : "Whole system access has been RESTORED to ACTIVE.",
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Operation failed" });
    } finally {
      setLoading(false);
    }
  };

  const toggleTerminal = async (term: ClientTerminal, enable: boolean) => {
    if (!verifiedKey) return;
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/system/terminals/${encodeURIComponent(term.terminal_id)}/toggle`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Developer-Key": verifiedKey,
          },
          body: JSON.stringify({
            is_enabled: enable,
            reason: enable ? null : terminalReason,
            block_ip: enable ? false : blockIpOnDisable,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Failed to update monitor status");
      }
      await fetchStatus();
      setFeedback({
        type: "success",
        text: enable
          ? `Monitor '${term.name}' (${term.terminal_id}) has been RE-ENABLED.`
          : `Monitor '${term.name}' (${term.terminal_id}) has been DISABLED. Other monitors continue working.`,
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Failed to toggle monitor" });
    } finally {
      setLoading(false);
    }
  };

  const deleteTerminal = async (term: ClientTerminal) => {
    if (!verifiedKey) return;
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/system/terminals/${encodeURIComponent(term.terminal_id)}`,
        {
          method: "DELETE",
          headers: { "X-Developer-Key": verifiedKey },
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Failed to remove monitor");
      }
      await fetchStatus();
      setFeedback({ type: "success", text: `Removed monitor '${term.name}'.` });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Delete failed" });
    } finally {
      setLoading(false);
    }
  };

  if (!verifiedKey) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Developer License Console</h1>
              <p className="text-xs text-slate-400">Restricted access — SKY FASHION System Control</p>
            </div>
          </div>

          {currentStatus && (
            <div className="mb-4 px-3 py-2 rounded-lg bg-slate-800/70 border border-slate-700 text-xs flex items-center justify-between">
              <span className="text-slate-400">Current System State:</span>
              <span
                className={`font-semibold px-2 py-0.5 rounded ${
                  currentStatus.is_active
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-red-500/20 text-red-300"
                }`}
              >
                {currentStatus.status}
              </span>
            </div>
          )}

          <form onSubmit={handleVerifyKey} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Developer Master Key
              </label>
              <input
                type="password"
                value={developerKey}
                onChange={(e) => setDeveloperKey(e.target.value)}
                placeholder="Enter DEVELOPER_MASTER_KEY"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            {authError && (
              <div className="p-2.5 rounded-lg bg-red-500/15 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !developerKey.trim()}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Authenticate Developer Access"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Developer License &amp; Monitor Control</h1>
              <p className="text-xs text-slate-400">
                Lock the whole shop or disable a single Cashier Monitor PC while keeping others active.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchStatus()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {currentStatus && (
          <div
            className={`rounded-2xl p-5 border ${
              currentStatus.is_active
                ? "bg-emerald-950/30 border-emerald-500/30"
                : "bg-red-950/30 border-red-500/40"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs uppercase tracking-wider text-slate-400">Global System Status</span>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`text-lg font-bold ${
                      currentStatus.is_active ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {currentStatus.status}
                  </span>
                  {currentStatus.source && (
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      source: {currentStatus.source}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => applyControl("ACTIVE")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold disabled:opacity-50"
                >
                  <Unlock className="w-4 h-4" />
                  Activate / Unlock All
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => applyControl("SUSPENDED")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  Suspend Whole System
                </button>
              </div>
            </div>
            {currentStatus.reason && (
              <p className="mt-3 text-sm text-slate-300 bg-slate-900/70 p-3 rounded-lg border border-slate-800">
                {currentStatus.reason}
              </p>
            )}
          </div>
        )}

        {feedback && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center gap-2 ${
              feedback.type === "success"
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                : "bg-red-500/15 border-red-500/30 text-red-300"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Per-Client Monitor Control */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white uppercase tracking-wide flex items-center gap-2">
                <Monitor className="w-4 h-4 text-amber-400" />
                Specific Client Monitors (Per-PC Control)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Disable only one specific Cashier / Client PC while keeping all other shop PCs running normally.
              </p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-300">
              {terminals.length} registered
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-950/70 p-3.5 rounded-xl border border-slate-800">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Reason shown when disabling a monitor
              </label>
              <input
                type="text"
                value={terminalReason}
                onChange={(e) => setTerminalReason(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-4 md:pt-5">
              <input
                type="checkbox"
                checked={blockIpOnDisable}
                onChange={(e) => setBlockIpOnDisable(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-amber-500"
              />
              <span>Also block that LAN PC&apos;s IP (prevents Incognito / browser switch bypass)</span>
            </label>
          </div>

          {terminals.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-800 rounded-xl">
              No client monitors registered yet. Open the POS or Client Monitor (.bat) on any PC to register it automatically.
            </div>
          ) : (
            <div className="space-y-2.5">
              {terminals.map((term) => (
                <div
                  key={term.terminal_id}
                  className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border ${
                    term.is_enabled
                      ? "bg-slate-950/60 border-slate-800"
                      : "bg-red-950/20 border-red-500/30"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {term.is_enabled ? (
                        <Monitor className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <MonitorOff className="w-4 h-4 text-red-400" />
                      )}
                      <span className="font-semibold text-sm text-white">{term.name}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          term.is_enabled
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-red-500/20 text-red-300"
                        }`}
                      >
                        {term.is_enabled ? "ACTIVE" : `DISABLED (${term.disabled_by || "locked"})`}
                      </span>
                      {term.block_ip && !term.is_enabled && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                          IP Blocked
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-4 gap-y-0.5">
                      <span>
                        ID: <code className="text-slate-300">{term.terminal_id}</code>
                      </span>
                      <span>IP: {term.ip_address || "Unknown"}</span>
                      {term.last_user_email && <span>User: {term.last_user_email}</span>}
                      {term.last_seen_at && (
                        <span>Last seen: {new Date(term.last_seen_at).toLocaleString()}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {term.is_enabled ? (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => toggleTerminal(term, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <MonitorOff className="w-3.5 h-3.5" />
                        Disable Monitor
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => toggleTerminal(term, true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Re-enable
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => deleteTerminal(term)}
                      title="Remove stale terminal entry"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-red-300 border border-slate-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-white uppercase tracking-wide">
            Global License Policy Settings
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Client Lock Screen Reason / Payment Notice
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                Auto-Lock Expiry Date (Optional)
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-500"
                />
                {expiresAt && (
                  <button
                    type="button"
                    onClick={() => setExpiresAt("")}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Developer Name
              </label>
              <input
                type="text"
                value={devName}
                onChange={(e) => setDevName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5">
              <Phone className="w-3.5 h-3.5 text-amber-400" />
              Developer Contact Shown on Lock Screen
            </label>
            <input
              type="text"
              value={devContact}
              onChange={(e) => setDevContact(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setVerifiedKey(null)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
            >
              Sign Out Key
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => applyControl(currentStatus?.is_active ? "ACTIVE" : "SUSPENDED")}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold disabled:opacity-50"
            >
              Save Policy &amp; Contact Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
