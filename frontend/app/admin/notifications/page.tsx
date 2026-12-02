"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Mail,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function NotificationsCenterPage() {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/notifications");
      setData(res);
    } catch (err) {
      console.error("Failed to fetch notifications", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkRead = async (id: number) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: "POST" });
      await loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest("/notifications/read-all", { method: "POST" });
      await loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">
            Operational Monitor
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">
            Notifications &amp; Live System Alerts
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadNotifications}
            className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl text-xs font-bold text-navy-950 flex items-center space-x-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="px-4 py-2 bg-navy-950 hover:bg-navy-900 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition shadow-sm"
          >
            <CheckCheck className="w-3.5 h-3.5 text-gold-400" />
            <span>Mark All Read</span>
          </button>
        </div>
      </div>

      {/* Live Operational Risk Alerts */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h2 className="font-bold text-sm text-navy-950">
              Live Operational Risk Alerts ({data?.live_alerts_count || 0})
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">Stock, Credit &amp; Approvals</span>
        </div>

        <div className="divide-y divide-slate-100 text-xs">
          {loading ? (
            <p className="p-8 text-center text-slate-400">Scanning live operational alerts...</p>
          ) : !data?.live_alerts?.length ? (
            <p className="p-8 text-center text-emerald-600 font-semibold">
              No active critical operational alerts right now.
            </p>
          ) : (
            data.live_alerts.map((al: any) => (
              <div key={al.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        al.severity === "CRITICAL"
                          ? "bg-rose-100 text-rose-800"
                          : al.severity === "HIGH"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {al.severity}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{al.category}</span>
                  </div>
                  <p className="font-bold text-navy-950 text-sm">{al.title}</p>
                  <p className="text-slate-600">{al.message}</p>
                </div>

                <Link
                  href={al.href || "/admin"}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-navy-950 hover:text-white text-navy-950 rounded-lg font-bold flex items-center space-x-1 shrink-0 transition"
                >
                  <span>Inspect</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Dispatched Bills & System Notification Log */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="w-4 h-4 text-navy-950" />
            <h2 className="font-bold text-sm text-navy-950">
              System &amp; Bill Delivery Activity ({data?.notifications?.length || 0})
            </h2>
          </div>
          <span className="text-[11px] font-bold text-gold-600">
            {data?.unread_stored_count || 0} Unread
          </span>
        </div>

        <div className="divide-y divide-slate-100 text-xs">
          {loading ? (
            <p className="p-8 text-center text-slate-400">Loading notification log...</p>
          ) : !data?.notifications?.length ? (
            <p className="p-8 text-center text-slate-400">
              No bill dispatches or notification logs yet.
            </p>
          ) : (
            data.notifications.map((n: any) => (
              <div
                key={n.id}
                className={`p-4 flex items-center justify-between gap-4 ${
                  n.is_read ? "opacity-70 bg-white" : "bg-gold-50/30"
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    {n.channel === "WHATSAPP" ? (
                      <MessageCircle className="w-4 h-4 text-emerald-600" />
                    ) : n.channel === "EMAIL" ? (
                      <Mail className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Bell className="w-4 h-4 text-navy-900" />
                    )}
                  </div>
                  <div>
                    <p className="font-bold text-navy-950">{n.title}</p>
                    <p className="text-slate-600 mt-0.5">{n.message}</p>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">
                      {n.channel} &bull; {n.sent_at ? new Date(n.sent_at).toLocaleString() : ""}
                    </p>
                  </div>
                </div>

                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-emerald-50 hover:border-emerald-200 text-slate-700 hover:text-emerald-700 rounded-lg font-bold text-[11px] flex items-center space-x-1 shrink-0 transition"
                  >
                    <Check className="w-3 h-3" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
