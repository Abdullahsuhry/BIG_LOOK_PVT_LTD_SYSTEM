"use client";

import { useEffect, useState } from "react";
import { 
  Users, 
  Search, 
  CreditCard, 
  DollarSign, 
  CheckCircle2, 
  AlertCircle, 
  Building, 
  Phone, 
  Mail,
  ShieldAlert
} from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Repayment Modal
  const [repayModalCustomer, setRepayModalCustomer] = useState<any | null>(null);
  const [repayAmount, setRepayAmount] = useState<number | "">("");
  const [repayMethod, setRepayMethod] = useState("CASH");

  // Credit Limit Modal
  const [creditLimitModalCustomer, setCreditLimitModalCustomer] = useState<any | null>(null);
  const [newCreditLimit, setNewCreditLimit] = useState<number | "">("");

  const loadCustomers = async () => {
    try {
      setLoading(true);
      const data = await apiRequest("/customers?limit=200");
      setCustomers(data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayAmount || Number(repayAmount) <= 0) {
      alert("Please enter a valid repayment amount.");
      return;
    }

    try {
      await apiRequest(`/customers/${repayModalCustomer.id}/record-payment?amount=${repayAmount}&payment_method=${repayMethod}`, {
        method: "POST"
      });
      setToast(`Repayment of Rs. ${Number(repayAmount).toLocaleString()} recorded successfully.`);
      setRepayModalCustomer(null);
      setRepayAmount("");
      await loadCustomers();
    } catch (err: any) {
      alert(err.message || "Failed to record payment.");
    }
  };

  const handleUpdateCreditLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newCreditLimit === "" || Number(newCreditLimit) < 0) {
      alert("Please enter a valid credit limit.");
      return;
    }

    try {
      await apiRequest(`/customers/${creditLimitModalCustomer.id}/credit-limit?credit_limit=${newCreditLimit}`, {
        method: "POST"
      });
      setToast("Credit limit updated successfully.");
      setCreditLimitModalCustomer(null);
      setNewCreditLimit("");
      await loadCustomers();
    } catch (err: any) {
      alert(err.message || "Failed to update credit limit.");
    }
  };

  const filtered = customers.filter((c) => {
    const nameMatch = (c.user?.full_name || "").toLowerCase().includes(search.toLowerCase()) ||
                      (c.business_name || "").toLowerCase().includes(search.toLowerCase()) ||
                      (c.user?.email || "").toLowerCase().includes(search.toLowerCase()) ||
                      (c.user?.phone || "").includes(search);
    const typeMatch = typeFilter === "ALL" ? true : c.customer_type === typeFilter;
    return nameMatch && typeMatch;
  });

  const totalOutstanding = customers.reduce((acc, c) => acc + parseFloat(c.outstanding_balance || 0), 0);
  const totalCreditLimit = customers.reduce((acc, c) => acc + parseFloat(c.credit_limit || 0), 0);

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Accounts & Receivables</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Customer Directory & Credit Management</h1>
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

      {/* Aggregate Credit Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-slate-400 uppercase">Total Accounts</span>
          <p className="text-2xl font-black text-navy-950 mt-1">{customers.length}</p>
          <span className="text-[11px] text-slate-400">
            {customers.filter((c) => c.customer_type === "DEALER").length} Commercial Dealers • {customers.filter((c) => c.customer_type !== "DEALER").length} Retail Customers
          </span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-rose-500 uppercase">Total Outstanding Debt Receivables</span>
          <p className="text-2xl font-black text-rose-600 mt-1">
            Rs. {totalOutstanding.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400">Total customer credit balance due</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-emerald-600 uppercase">Approved Total Credit Limit</span>
          <p className="text-2xl font-black text-navy-950 mt-1">
            Rs. {totalCreditLimit.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400">Total credit authorized</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-premium flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-1.5 w-full sm:w-auto">
          {["ALL", "RETAIL", "DEALER"].map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${
                typeFilter === t ? "bg-navy-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {t === "ALL" ? "All Customers" : t}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by name, phone, or company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
          />
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
              <tr>
                <th className="p-3.5">Customer / Contact</th>
                <th className="p-3.5">Type</th>
                <th className="p-3.5">Business / Tax Reg</th>
                <th className="p-3.5 text-right">Credit Limit</th>
                <th className="p-3.5 text-right">Outstanding Debt</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">Loading customer directory...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">No customers found.</td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const outBal = parseFloat(c.outstanding_balance || 0);
                  const credLim = parseFloat(c.credit_limit || 0);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition">
                      <td className="p-3.5">
                        <p className="font-bold text-navy-950">{c.user?.full_name}</p>
                        <p className="text-slate-400 text-[10px]">{c.user?.phone || c.user?.email}</p>
                      </td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          c.customer_type === "DEALER" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-700"
                        }`}>
                          {c.customer_type}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-600">
                        {c.business_name ? (
                          <>
                            <p className="font-bold text-navy-950">{c.business_name}</p>
                            <p className="text-[10px] text-slate-400 font-mono">Reg: {c.business_reg_no || "N/A"}</p>
                          </>
                        ) : (
                          <span className="text-slate-400 text-[10px]">Individual</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right font-bold text-navy-950">
                        Rs. {credLim.toLocaleString()}
                      </td>
                      <td className="p-3.5 text-right font-black">
                        <span className={outBal > 0 ? "text-rose-600" : "text-emerald-600"}>
                          Rs. {outBal.toLocaleString()}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        {c.customer_type === "DEALER" ? (
                          c.is_dealer_approved ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                              Approved Dealer
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700">
                              Pending Review
                            </span>
                          )
                        ) : (
                          <span className="text-slate-400 text-[10px]">Active</span>
                        )}
                      </td>
                      <td className="p-3.5 text-center space-x-1.5">
                        {outBal > 0 && (
                          <button
                            onClick={() => {
                              setRepayModalCustomer(c);
                              setRepayAmount(outBal);
                            }}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold transition"
                          >
                            Record Repayment
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setCreditLimitModalCustomer(c);
                            setNewCreditLimit(credLim);
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-navy-950 rounded text-[10px] font-bold transition"
                        >
                          Credit Limit
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Repayment Modal */}
      {repayModalCustomer && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-base text-navy-950">Record Debt Repayment</h3>
            <p className="text-xs text-slate-500">
              Customer: <strong>{repayModalCustomer.user?.full_name}</strong><br />
              Outstanding Debt: <strong className="text-rose-600">Rs. {parseFloat(repayModalCustomer.outstanding_balance).toLocaleString()}</strong>
            </p>

            <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Repayment Amount (LKR)</label>
                <input
                  type="number"
                  min="1"
                  max={repayModalCustomer.outstanding_balance}
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Payment Method</label>
                <select
                  value={repayMethod}
                  onChange={(e) => setRepayMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                >
                  <option value="CASH">CASH</option>
                  <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  <option value="CHEQUE">CHEQUE</option>
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
                >
                  Confirm Payment
                </button>
                <button
                  type="button"
                  onClick={() => setRepayModalCustomer(null)}
                  className="py-2 px-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Credit Limit Modal */}
      {creditLimitModalCustomer && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-base text-navy-950">Update Credit Limit</h3>
            <p className="text-xs text-slate-500">
              Customer: <strong>{creditLimitModalCustomer.user?.full_name}</strong>
            </p>

            <form onSubmit={handleUpdateCreditLimit} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Maximum Authorized Credit Limit (LKR)</label>
                <input
                  type="number"
                  min="0"
                  value={newCreditLimit}
                  onChange={(e) => setNewCreditLimit(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950 focus:outline-none"
                  required
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-navy-950 text-white rounded-xl text-xs font-bold hover:bg-navy-900 transition"
                >
                  Save Limit
                </button>
                <button
                  type="button"
                  onClick={() => setCreditLimitModalCustomer(null)}
                  className="py-2 px-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
