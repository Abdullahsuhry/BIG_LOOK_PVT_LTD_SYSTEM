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
  const [devContact, setDevContact] = useState("+94 77 000 0000 / developer@biglook.lk");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchStatus = async () => {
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
      const res = await fetch(`${API_BASE}/system/license/verify-key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ developer_key: developerKey }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Invalid Developer Master Key");
      }
      setVerifiedKey(developerKey.trim());
      setDeveloperKey("");
      await fetchStatus();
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
            ? "System access has been LOCKED for the client. All database records remain safe."
            : "System access has been RESTORED to ACTIVE.",
      });
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Operation failed" });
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
              <p className="text-xs text-slate-400">Restricted access — BIG LOOK System Control</p>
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
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Developer License & Payment Hold Control</h1>
              <p className="text-xs text-slate-400">
                Disable or restore client POS & Admin access without deleting any database records.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchStatus}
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
                <span className="text-xs uppercase tracking-wider text-slate-400">Live Status</span>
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
                  Activate / Unlock
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => applyControl("SUSPENDED")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  Suspend / Lock Access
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

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-white uppercase tracking-wide">
            License Policy Settings
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Client Lock Screen Reason / Payment Notice
            </label>
            <textarea
              rows={3}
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
              <p className="text-[11px] text-slate-500 mt-1">
                System locks automatically after this date until cleared or extended.
              </p>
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
              Save Policy & Contact Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
