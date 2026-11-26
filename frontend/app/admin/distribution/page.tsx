"use client";

import { useEffect, useState } from "react";
import { 
  Truck, 
  MapPin, 
  Package, 
  Send, 
  CheckCircle2, 
  FileCheck,
  ShieldCheck,
  ArrowRight
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function AdminDistributionPage() {
  const [districts, setDistricts] = useState<any[]>([]);
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Dispatch Form State
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [driverName, setDriverName] = useState("Saman Kumara");
  const [driverPhone, setDriverPhone] = useState("+94771239876");
  const [vehicleNo, setVehicleNo] = useState("WP-CAD-4567");

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dist, dels, ords] = await Promise.all([
        apiRequest("/distribution/districts"),
        apiRequest("/distribution/deliveries"),
        apiRequest("/orders?status=CONFIRMED")
      ]);
      setDistricts(dist);
      setDeliveries(dels);
      setPendingOrders(ords);
      if (ords.length > 0) {
        setSelectedOrderId(ords[0].id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) {
      alert("No confirmed order selected for dispatch.");
      return;
    }

    try {
      const res = await apiRequest("/distribution/assign", {
        method: "POST",
        body: JSON.stringify({
          order_id: selectedOrderId,
          driver_name: driverName,
          driver_phone: driverPhone,
          vehicle_number: vehicleNo,
          delivery_notes: "Dispatched from Colombo Central Warehouse"
        })
      });
      alert(`Consignment dispatched! Delivery reference: ${res.delivery_number}`);
      loadAll();
    } catch (err: any) {
      alert(`Dispatch error: ${err.message}`);
    }
  };

  const handleRecordPOD = async (deliveryId: number) => {
    const recipient = prompt("Enter recipient name who received the goods:", "Recipient Name");
    if (!recipient) return;

    try {
      await apiRequest("/distribution/proof-of-delivery", {
        method: "POST",
        body: JSON.stringify({
          delivery_id: deliveryId,
          recipient_name: recipient,
          notes: "Goods delivered in full and verified."
        })
      });
      alert("Proof of delivery confirmed! Order marked DELIVERED.");
      loadAll();
    } catch (err: any) {
      alert(`POD error: ${err.message}`);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading island-wide distribution network...</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-950">Island-Wide Logistics & Dispatch</h1>
        <p className="text-sm text-slate-500">Regional delivery coverage across all 25 districts of Sri Lanka</p>
      </div>

      {/* Dispatch Outgoing Order */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-navy-950 flex items-center space-x-2">
          <Truck className="w-4 h-4 text-gold-500" />
          <span>Dispatch Confirmed Consignment</span>
        </h3>

        {pendingOrders.length === 0 ? (
          <p className="text-xs text-slate-500">No orders currently awaiting dispatch.</p>
        ) : (
          <form onSubmit={handleDispatch} className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Confirmed Order</label>
              <select
                value={selectedOrderId || ""}
                onChange={(e) => setSelectedOrderId(parseInt(e.target.value))}
                className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
              >
                {pendingOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.order_number} &bull; LKR {parseFloat(o.total_amount).toLocaleString()}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Assigned Driver</label>
              <input
                type="text"
                required
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Driver Phone / Vehicle</label>
              <input
                type="text"
                required
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2.5 bg-navy-900 text-gold-400 font-bold text-xs rounded-lg shadow-sm hover:bg-navy-800 flex items-center justify-center space-x-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Generate Dispatch Note</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Active Deliveries */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950">
          Consignment Dispatches & Courier Runs ({deliveries.length})
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {deliveries.map((del) => (
            <div key={del.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-bold text-navy-950 text-sm">{del.delivery_number}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    del.status === "DELIVERED" ? "bg-emerald-100 text-emerald-800" : "bg-indigo-100 text-indigo-800"
                  }`}>
                    {del.status}
                  </span>
                </div>
                <p className="text-slate-600">
                  Carrier: <strong>{del.driver_name}</strong> ({del.driver_phone}) &bull; Vehicle: {del.vehicle_number}
                </p>
                <p className="text-slate-400 text-[10px]">Dispatched: {new Date(del.created_at).toLocaleString()}</p>
              </div>

              <div>
                {del.status !== "DELIVERED" ? (
                  <button
                    onClick={() => handleRecordPOD(del.id)}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs shadow-sm hover:bg-emerald-700 flex items-center space-x-1"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>Record Proof of Delivery</span>
                  </button>
                ) : (
                  <span className="text-emerald-700 font-bold flex items-center space-x-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Proof of Delivery Verified</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 25 Districts Tariff Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950">
          All 25 Administrative Districts Tariff Schedule
        </div>
        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider sticky top-0">
              <tr>
                <th className="p-3">District</th>
                <th className="p-3">Province</th>
                <th className="p-3 text-right">Standard Tariff</th>
                <th className="p-3 text-right">Express Tariff</th>
                <th className="p-3 text-center">Estimated ETA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {districts.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/50">
                  <td className="p-3 font-bold text-navy-950">{d.name}</td>
                  <td className="p-3 text-slate-600">{d.province}</td>
                  <td className="p-3 text-right font-semibold text-navy-950">LKR {parseFloat(d.standard_delivery_fee).toLocaleString()}</td>
                  <td className="p-3 text-right text-slate-600">LKR {parseFloat(d.express_delivery_fee).toLocaleString()}</td>
                  <td className="p-3 text-center font-mono">{d.estimated_days} Business Days</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
