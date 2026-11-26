"use client";

import { useEffect, useState } from "react";
import { 
  Users, 
  ShieldCheck, 
  Check, 
  X, 
  DollarSign, 
  Building2,
  AlertCircle
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function AdminDealersPage() {
  const [dealers, setDealers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDealers();
  }, []);

  const loadDealers = async () => {
    setLoading(true);
    try {
      const data = await apiRequest("/customers?customer_type=DEALER");
      setDealers(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (dealerId: number, approve: boolean) => {
    const creditLimit = approve ? prompt("Enter authorized credit limit in LKR:", "250000") : "0";
    if (approve && !creditLimit) return;

    try {
      await apiRequest(`/customers/${dealerId}/dealer-approval`, {
        method: "POST",
        body: JSON.stringify({
          is_approved: approve,
          credit_limit: parseFloat(creditLimit || "0"),
          dealer_notes: approve ? "Approved commercial distributor" : "Application declined"
        })
      });
      loadDealers();
    } catch (err: any) {
      alert(`Decision error: ${err.message}`);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading B2B dealer network records...</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-950">Commercial Dealer Management</h1>
        <p className="text-sm text-slate-500">B2B wholesale partnerships, credit limits, and executive approval decisions</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950">
          Registered Wholesale Dealers ({dealers.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="p-4">Business / Contact</th>
                <th className="p-4">Registration & Tax</th>
                <th className="p-4 text-right">Credit Limit</th>
                <th className="p-4 text-right">Outstanding Balance</th>
                <th className="p-4 text-center">Authorization Status</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dealers.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/50">
                  <td className="p-4">
                    <p className="font-bold text-navy-950">{d.business_name || d.user?.full_name}</p>
                    <p className="text-slate-400 text-[10px]">{d.user?.email} &bull; {d.user?.phone}</p>
                  </td>
                  <td className="p-4 font-mono text-slate-600">
                    <p>BRN: {d.business_reg_no || "N/A"}</p>
                    <p>TIN: {d.tax_no || "N/A"}</p>
                  </td>
                  <td className="p-4 text-right font-semibold text-navy-950">
                    LKR {parseFloat(d.credit_limit).toLocaleString()}
                  </td>
                  <td className="p-4 text-right font-extrabold text-rose-600">
                    LKR {parseFloat(d.outstanding_balance).toLocaleString()}
                  </td>
                  <td className="p-4 text-center">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      d.is_dealer_approved ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}>
                      {d.is_dealer_approved ? "Authorized Wholesale" : "Pending Review"}
                    </span>
                  </td>
                  <td className="p-4 text-center">
                    {!d.is_dealer_approved ? (
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          onClick={() => handleDecision(d.id, true)}
                          className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 shadow-sm"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleDecision(d.id, false)}
                          className="px-3 py-1.5 bg-rose-600 text-white font-bold rounded-lg hover:bg-rose-700 shadow-sm"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleDecision(d.id, true)}
                        className="text-slate-500 hover:text-navy-900 underline font-semibold"
                      >
                        Adjust Credit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
