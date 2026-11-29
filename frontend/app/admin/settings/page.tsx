"use client";

import { useEffect, useState } from "react";
import { 
  Settings, 
  Database, 
  Download, 
  Upload, 
  Save, 
  CheckCircle2, 
  AlertTriangle,
  Building,
  Coins,
  ShieldCheck,
  RefreshCw
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function SettingsPage() {
  const [settingsData, setSettingsData] = useState<{ [key: string]: any }>({});
  const [companyName, setCompanyName] = useState("BIG LOOK (PVT) LTD");
  const [currency, setCurrency] = useState("LKR");
  const [currencySymbol, setCurrencySymbol] = useState("Rs.");
  const [vatRate, setVatRate] = useState("8.0");
  const [leadTimeDays, setLeadTimeDays] = useState("14");
  const [forecastHorizon, setForecastHorizon] = useState("30");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Restore State
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const data = await apiRequest("/settings");
      setSettingsData(data);
      if (data.company_name?.value) setCompanyName(data.company_name.value);
      if (data.currency?.value) setCurrency(data.currency.value);
      if (data.currency_symbol?.value) setCurrencySymbol(data.currency_symbol.value);
      if (data.default_vat_rate?.value) setVatRate(data.default_vat_rate.value);
      if (data.forecast_lead_time_days?.value) setLeadTimeDays(data.forecast_lead_time_days.value);
      if (data.stock_forecast_horizon_days?.value) setForecastHorizon(data.stock_forecast_horizon_days.value);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await apiRequest("/settings", {
        method: "POST",
        body: JSON.stringify({
          settings: [
            { key: "company_name", value: companyName },
            { key: "currency", value: currency },
            { key: "currency_symbol", value: currencySymbol },
            { key: "default_vat_rate", value: vatRate, data_type: "number" },
            { key: "forecast_lead_time_days", value: leadTimeDays, data_type: "number" },
            { key: "stock_forecast_horizon_days", value: forecastHorizon, data_type: "number" }
          ]
        })
      });
      setToast("System parameters updated successfully.");
      await loadSettings();
    } catch (err: any) {
      alert(err.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    const token = localStorage.getItem("access_token");
    const url = `http://127.0.0.1:8000/api/v1/settings/backup`;
    window.open(url, "_blank");
  };

  const handleRestoreBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreFile) {
      alert("Please select a valid SQLite .db backup file.");
      return;
    }

    if (!confirm("WARNING: Restoring will overwrite the current database with the backup data. A safety snapshot will be created. Proceed?")) {
      return;
    }

    try {
      setRestoring(true);
      const formData = new FormData();
      formData.append("file", restoreFile);

      const token = localStorage.getItem("access_token");
      const res = await fetch("http://127.0.0.1:8000/api/v1/settings/restore", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.detail || "Database restoration failed.");
      }

      const result = await res.json();
      setToast(result.message);
      setRestoreFile(null);
      await loadSettings();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">System Administration</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Application Settings & Database Backup</h1>
        </div>
      </div>

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between">
          <span className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{toast}</span>
          </span>
          <button onClick={() => setToast(null)} className="font-bold text-emerald-600">×</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Company & Operational Configuration */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Building className="w-5 h-5 text-navy-950" />
            <h3 className="font-bold text-base text-navy-950">Company Profile & Financial Defaults</h3>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-slate-600 block mb-1">Company Registered Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600 block mb-1">System Currency ISO</label>
                <input
                  type="text"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  required
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Currency Symbol Display</label>
                <input
                  type="text"
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Default VAT %</label>
                <input
                  type="number"
                  step="0.1"
                  value={vatRate}
                  onChange={(e) => setVatRate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  required
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Supplier Lead Time (Days)</label>
                <input
                  type="number"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  required
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Forecast Velocity (Days)</label>
                <input
                  type="number"
                  value={forecastHorizon}
                  onChange={(e) => setForecastHorizon(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-navy-950 hover:bg-navy-900 text-white rounded-xl font-bold flex items-center justify-center space-x-2 transition shadow-premium mt-4"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving Configuration..." : "Save Settings"}</span>
            </button>
          </form>
        </div>

        {/* Database Backup & Disaster Recovery */}
        <div className="space-y-6">
          
          {/* Download Snapshot */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-3">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Database className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-base text-navy-950">Database Backup Snapshot</h3>
            </div>
            <p className="text-xs text-slate-500">
              Generate and download an instantaneous point-in-time binary snapshot of the active SQLite database (`big_look.db`). Contains all products, transactions, customers, suppliers, and settings.
            </p>

            <button
              onClick={handleDownloadBackup}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-2 transition shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Download Point-in-Time SQLite Backup</span>
            </button>
          </div>

          {/* Restore Snapshot */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-premium space-y-3">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <Upload className="w-5 h-5 text-amber-600" />
              <h3 className="font-bold text-base text-navy-950">Database Restoration</h3>
            </div>
            <p className="text-xs text-slate-500">
              Restore the application from an authorized `.db` database backup. The system will create an automatic pre-restore safety copy before applying.
            </p>

            <form onSubmit={handleRestoreBackup} className="space-y-3 text-xs">
              <input
                type="file"
                accept=".db"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setRestoreFile(e.target.files[0]);
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              />

              <button
                type="submit"
                disabled={!restoreFile || restoring}
                className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl font-bold flex items-center justify-center space-x-2 transition"
              >
                <RefreshCw className={`w-4 h-4 ${restoring ? "animate-spin" : ""}`} />
                <span>{restoring ? "Restoring Database..." : "Restore Database from File"}</span>
              </button>
            </form>
          </div>

        </div>

      </div>

    </div>
  );
}
