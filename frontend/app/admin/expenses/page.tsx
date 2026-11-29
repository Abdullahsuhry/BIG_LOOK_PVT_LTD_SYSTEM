"use client";

import { useEffect, useState } from "react";
import { 
  Receipt, 
  Plus, 
  Trash2, 
  Filter, 
  DollarSign, 
  Calendar,
  Building,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { apiRequest } from "@/lib/api";

const EXPENSE_CATEGORIES = [
  "RENT", 
  "UTILITIES", 
  "SALARIES", 
  "TRANSPORT", 
  "MARKETING", 
  "MAINTENANCE", 
  "STATIONERY", 
  "OTHER"
];

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [summary, setSummary] = useState<any | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [showModal, setShowModal] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Form State
  const [category, setCategory] = useState("UTILITIES");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState<number | "">("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const url = categoryFilter ? `/expenses?category=${categoryFilter}` : "/expenses";
      const data = await apiRequest(url);
      setExpenses(data);

      const sum = await apiRequest("/expenses/summary");
      setSummary(sum);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [categoryFilter]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      alert("Please enter a valid expense amount.");
      return;
    }
    if (!description.trim()) {
      alert("Please enter an expense description.");
      return;
    }

    try {
      await apiRequest("/expenses", {
        method: "POST",
        body: JSON.stringify({
          category,
          description: description.trim(),
          amount: Number(amount),
          payment_method: paymentMethod,
          expense_date: expenseDate,
          notes: notes.trim() || undefined
        })
      });

      setToast("Expense successfully recorded!");
      setShowModal(false);
      setDescription("");
      setAmount("");
      setNotes("");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to record expense");
    }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!confirm("Are you sure you want to delete this expense record?")) return;
    try {
      await apiRequest(`/expenses/${id}`, { method: "DELETE" });
      setToast("Expense record removed.");
      await loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Financial Ledger</span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950">Operating Expense Management</h1>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-navy-950 hover:bg-navy-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition shadow-premium"
        >
          <Plus className="w-4 h-4" />
          <span>Record New Expense</span>
        </button>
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

      {/* Monthly Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm sm:col-span-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase">This Month's Total Expenses</span>
          <p className="text-2xl font-black text-rose-600 mt-1">
            Rs. {summary?.total_operating_expenses?.toLocaleString() || 0}
          </p>
          <span className="text-[11px] text-slate-400">Total operational outlays</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm sm:col-span-3 flex items-center space-x-4 overflow-x-auto">
          {summary?.categories?.map((cat: any) => (
            <div key={cat.category} className="shrink-0 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 text-xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase">{cat.category}</span>
              <p className="font-bold text-navy-950">Rs. {cat.total_amount.toLocaleString()}</p>
              <span className="text-[10px] text-slate-400 font-mono">{cat.percentage_share}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-premium flex items-center space-x-2 overflow-x-auto text-xs">
        <span className="font-bold text-slate-500 px-2">Filter:</span>
        <button
          onClick={() => setCategoryFilter("")}
          className={`px-3 py-1.5 rounded-lg font-bold transition ${
            !categoryFilter ? "bg-navy-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          All Expenses
        </button>
        {EXPENSE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-lg font-bold transition ${
              categoryFilter === cat ? "bg-navy-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Expenses Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-premium overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px]">
              <tr>
                <th className="p-3.5">Expense #</th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Description</th>
                <th className="p-3.5">Method</th>
                <th className="p-3.5 text-right">Amount (LKR)</th>
                <th className="p-3.5">Recorded By</th>
                <th className="p-3.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">Loading expense ledger...</td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">No expenses recorded for this category.</td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-3.5 font-mono font-bold text-navy-950">{exp.expense_number}</td>
                    <td className="p-3.5 text-slate-600">{exp.expense_date}</td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {exp.category}
                      </span>
                    </td>
                    <td className="p-3.5 text-slate-800">
                      <p className="font-semibold">{exp.description}</p>
                      {exp.notes && <p className="text-[10px] text-slate-400">{exp.notes}</p>}
                    </td>
                    <td className="p-3.5 text-slate-600 font-mono text-[10px]">{exp.payment_method}</td>
                    <td className="p-3.5 text-right font-black text-rose-600">
                      Rs. {exp.amount.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-slate-500">{exp.recorded_by_name || "Admin"}</td>
                    <td className="p-3.5 text-center">
                      <button
                        onClick={() => handleDeleteExpense(exp.id)}
                        className="text-slate-400 hover:text-rose-600 transition p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Expense Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-base text-navy-950">Record Operating Expense</h3>
            
            <form onSubmit={handleCreateExpense} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Expense Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Description</label>
                <input
                  type="text"
                  placeholder="e.g. CEB Electricity bill for factory"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-navy-950"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Amount (LKR)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                    required
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Expense Date</label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-navy-950"
                >
                  <option value="CASH">CASH</option>
                  <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  <option value="CARD">CARD</option>
                  <option value="PETTY_CASH">PETTY CASH</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Notes / Receipt Reference</label>
                <input
                  type="text"
                  placeholder="e.g. Receipt voucher #449"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-navy-950 text-white rounded-xl text-xs font-bold hover:bg-navy-900 transition"
                >
                  Save Expense
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="py-2 px-4 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition"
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
