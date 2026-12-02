"use client";

import { useEffect, useState } from "react";
import { 
  ShoppingCart, 
  Search, 
  Filter, 
  CheckCircle2, 
  Truck, 
  FileText, 
  DollarSign,
  ArrowRight,
  Clock,
  Mail,
  AlertCircle,
  X,
  CreditCard,
  Building2,
  Receipt,
  Users,
  Calendar,
  Eye,
  Plus,
  ShieldCheck,
  AlertTriangle,
  Coins,
  Printer,
  TrendingDown,
  ArrowDown,
  Download,
  MessageCircle
} from "lucide-react";
import { apiRequest, downloadAuthenticatedFile } from "@/lib/api";
import OrderBillModal from "@/components/OrderBillModal";

const STATUSES = [
  "PENDING", "CONFIRMED", "PROCESSING", "PACKED",
  "READY_FOR_DISPATCH", "DISPATCHED", "IN_TRANSIT",
  "DELIVERED", "CANCELLED"
];

export default function AdminOrdersPage() {
  const [activeTab, setActiveTab] = useState<"orders" | "invoices" | "balances">("orders");

  // Orders State
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);

  // Invoices & Payment Ledger State
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [selectedInvoiceForHistory, setSelectedInvoiceForHistory] = useState<any | null>(null);

  // Customer Balances State
  const [balances, setBalances] = useState<any[]>([]);
  const [balancesLoading, setBalancesLoading] = useState(false);

  // Status Change Modal State
  const [activeModalOrder, setActiveModalOrder] = useState<any | null>(null);
  const [newStatus, setNewStatus] = useState<string>("CONFIRMED");
  const [statusNotes, setStatusNotes] = useState<string>("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Confirm Payment Modal State (for COD, Bank Transfer, Card)
  const [confirmingPaymentOrder, setConfirmingPaymentOrder] = useState<any | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>("CASH_ON_DELIVERY");
  const [paymentRef, setPaymentRef] = useState<string>("");
  const [paymentNotes, setPaymentNotes] = useState<string>("");
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [viewingReceiptUrl, setViewingReceiptUrl] = useState<string | null>(null);

  // Record Payment against Invoice Modal State
  const [payingInvoice, setPayingInvoice] = useState<any | null>(null);
  const [invoicePayAmount, setInvoicePayAmount] = useState<number>(0);
  const [invoicePayMethod, setInvoicePayMethod] = useState<string>("BANK_TRANSFER");
  const [invoicePayRef, setInvoicePayRef] = useState<string>("");
  const [invoicePayNotes, setInvoicePayNotes] = useState<string>("");
  const [submittingInvoicePayment, setSubmittingInvoicePayment] = useState(false);

  // Day-by-Day Customer Ledger State
  const [selectedCustomerIdForLedger, setSelectedCustomerIdForLedger] = useState<number | null>(null);
  const [customerLedgerData, setCustomerLedgerData] = useState<any | null>(null);
  const [customerLedgerLoading, setCustomerLedgerLoading] = useState(false);

  // Day-by-Day Daily Collection Modal State
  const [dailyPayModalOpen, setDailyPayModalOpen] = useState(false);
  const [dailyPayCustomerId, setDailyPayCustomerId] = useState<number>(0);
  const [dailyPayAmount, setDailyPayAmount] = useState<number>(0);
  const [dailyPayDate, setDailyPayDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [dailyPayMethod, setDailyPayMethod] = useState<string>("CASH");
  const [dailyPayRef, setDailyPayRef] = useState<string>("");
  const [dailyPayNotes, setDailyPayNotes] = useState<string>("");
  const [submittingDailyPay, setSubmittingDailyPay] = useState(false);

  // Search Filter
  const [searchTerm, setSearchTerm] = useState("");
  const [billModalOrderId, setBillModalOrderId] = useState<number | null>(null);

  // Feedback Notification Banner
  const [feedback, setFeedback] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (activeTab === "orders") {
      loadOrders();
    } else if (activeTab === "invoices") {
      loadInvoices();
    } else if (activeTab === "balances") {
      loadBalances();
    }
  }, [activeTab, selectedStatus]);

  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      let query = "/orders?";
      if (selectedStatus) query += `status=${selectedStatus}`;
      const data = await apiRequest(query);
      setOrders(data);
    } catch (e: any) {
      console.error(e);
      setFeedback({ message: `Error loading orders: ${e.message}`, type: "error" });
    } finally {
      setOrdersLoading(false);
    }
  };

  const loadInvoices = async () => {
    setInvoicesLoading(true);
    try {
      const data = await apiRequest("/invoices");
      setInvoices(data);
    } catch (e: any) {
      console.error(e);
      setFeedback({ message: `Error loading commercial invoices: ${e.message}`, type: "error" });
    } finally {
      setInvoicesLoading(false);
    }
  };

  const loadBalances = async () => {
    setBalancesLoading(true);
    try {
      const data = await apiRequest("/invoices/outstanding-balances");
      setBalances(data);
    } catch (e: any) {
      console.error(e);
      setFeedback({ message: `Error loading outstanding balances: ${e.message}`, type: "error" });
    } finally {
      setBalancesLoading(false);
    }
  };

  // Quick 1-click Confirm Order
  const handleQuickConfirm = async (order: any) => {
    try {
      await apiRequest(`/orders/${order.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ 
          status: "CONFIRMED", 
          notes: "Order verified & confirmed by Operations Admin" 
        })
      });

      const customerEmail = order.customer?.user?.email || "customer email";
      setFeedback({
        message: `Order #${order.order_number} confirmed! Customer notification email dispatched to ${customerEmail}.`,
        type: "success"
      });
      loadOrders();
    } catch (err: any) {
      setFeedback({
        message: `Failed to confirm order: ${err.message}`,
        type: "error"
      });
    }
  };

  // Submit Modal Status Update
  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModalOrder) return;
    setUpdatingStatus(true);

    try {
      await apiRequest(`/orders/${activeModalOrder.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ 
          status: newStatus, 
          notes: statusNotes || `Order transitioned to ${newStatus}` 
        })
      });

      const customerEmail = activeModalOrder.customer?.user?.email || "customer email";
      setFeedback({
        message: `Order #${activeModalOrder.order_number} updated to ${newStatus}! Notification dispatched to ${customerEmail}.`,
        type: "success"
      });
      setActiveModalOrder(null);
      loadOrders();
    } catch (err: any) {
      setFeedback({
        message: `Status update failed: ${err.message}`,
        type: "error"
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Open Confirm Payment Modal
  const openConfirmPaymentModal = (order: any) => {
    setConfirmingPaymentOrder(order);
    setPaymentMethod(order.payment_method || "CASH_ON_DELIVERY");
    setPaymentRef(
      order.payment_reference || (
        order.payment_method === "CASH_ON_DELIVERY" 
          ? `COD-${order.order_number}`
          : order.payment_method === "BANK_TRANSFER"
          ? `SLIP-${order.order_number}`
          : `CARD-TXN-${Math.floor(100000 + Math.random() * 900000)}`
      )
    );
    setPaymentNotes(
      order.payment_method === "BANK_TRANSFER"
        ? `Bank deposit slip verified and approved by Operations Admin for #${order.order_number}`
        : `Verified payment received for order #${order.order_number}`
    );
  };

  // Submit Confirm Payment (COD / Bank Transfer / Card)
  const handleConfirmPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmingPaymentOrder) return;
    setSubmittingPayment(true);

    try {
      await apiRequest(`/orders/${confirmingPaymentOrder.id}/confirm-payment`, {
        method: "POST",
        body: JSON.stringify({
          payment_method: paymentMethod,
          reference_number: paymentRef || undefined,
          receipt_image_url: confirmingPaymentOrder.receipt_image_url || undefined,
          notes: paymentNotes || undefined
        })
      });

      const customerEmail = confirmingPaymentOrder.customer?.user?.email || "customer";
      setFeedback({
        message: `Payment for Order #${confirmingPaymentOrder.order_number} (${paymentMethod}) successfully recorded and order CONFIRMED! Commercial invoice settled, Chief Admin notified (abdullah10411abd@gmail.com), and official Payment Receipt sent to ${customerEmail}.`,
        type: "success"
      });

      setConfirmingPaymentOrder(null);
      loadOrders();
      if (activeTab === "invoices") loadInvoices();
      if (activeTab === "balances") loadBalances();
    } catch (err: any) {
      setFeedback({
        message: `Failed to confirm payment: ${err.message}`,
        type: "error"
      });
    } finally {
      setSubmittingPayment(false);
    }
  };

  // Open Record Payment on Invoice
  const openRecordInvoicePayment = (inv: any) => {
    setPayingInvoice(inv);
    setInvoicePayAmount(parseFloat(inv.balance_due) || parseFloat(inv.total_due) || 0);
    setInvoicePayMethod("BANK_TRANSFER");
    setInvoicePayRef(`SLIP-INV-${inv.invoice_number}`);
    setInvoicePayNotes(`Settlement for Invoice ${inv.invoice_number}`);
  };

  // Submit Invoice Payment
  const handleInvoicePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;
    setSubmittingInvoicePayment(true);

    try {
      await apiRequest("/invoices/payments", {
        method: "POST",
        body: JSON.stringify({
          invoice_id: payingInvoice.id,
          payment_method: invoicePayMethod,
          amount: Number(invoicePayAmount),
          reference_number: invoicePayRef || undefined,
          notes: invoicePayNotes || undefined
        })
      });

      setFeedback({
        message: `Payment of LKR ${Number(invoicePayAmount).toLocaleString()} recorded against Invoice ${payingInvoice.invoice_number}! Chief Admin and Customer alerted.`,
        type: "success"
      });

      setPayingInvoice(null);
      loadInvoices();
      if (activeTab === "balances") loadBalances();
    } catch (err: any) {
      setFeedback({
        message: `Payment record failed: ${err.message}`,
        type: "error"
      });
    } finally {
      setSubmittingInvoicePayment(false);
    }
  };

  // Open Day-by-Day Customer Ledger Statement
  const openCustomerDailyLedger = async (customerId: number) => {
    setSelectedCustomerIdForLedger(customerId);
    setCustomerLedgerLoading(true);
    try {
      const data = await apiRequest(`/invoices/customer-ledger/${customerId}`);
      setCustomerLedgerData(data);
    } catch (e: any) {
      console.error(e);
      setFeedback({ message: `Error loading customer day-by-day ledger: ${e.message}`, type: "error" });
    } finally {
      setCustomerLedgerLoading(false);
    }
  };

  // Open Daily Collection Payment Modal
  const openDailyPayModal = (customer?: any) => {
    const custId = customer ? (customer.customer_id || customer.id) : (balances[0]?.customer_id || 0);
    setDailyPayCustomerId(custId);
    const targetCust = customer || balances.find(b => b.customer_id === custId);
    const balance = targetCust ? parseFloat(targetCust.outstanding_balance || 0) : 0;
    setDailyPayAmount(balance > 0 ? balance : 5000);
    setDailyPayDate(new Date().toISOString().split("T")[0]);
    setDailyPayMethod("CASH");
    const dStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    setDailyPayRef(`COL-${dStr}-${Math.floor(100 + Math.random() * 900)}`);
    setDailyPayNotes("Daily installment collected from customer");
    setDailyPayModalOpen(true);
  };

  // Submit Day-by-Day Installment Payment
  const handleDailyPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dailyPayCustomerId || dailyPayAmount <= 0) return;
    setSubmittingDailyPay(true);

    try {
      const payloadDate = dailyPayDate ? new Date(dailyPayDate).toISOString() : new Date().toISOString();
      const updatedStatement = await apiRequest("/invoices/daily-collection", {
        method: "POST",
        body: JSON.stringify({
          customer_id: Number(dailyPayCustomerId),
          amount: Number(dailyPayAmount),
          payment_date: payloadDate,
          payment_method: dailyPayMethod,
          reference_number: dailyPayRef || undefined,
          notes: dailyPayNotes || undefined
        })
      });

      const custName = updatedStatement.business_name || updatedStatement.customer_name;
      setFeedback({
        message: `Daily installment of LKR ${Number(dailyPayAmount).toLocaleString()} recorded for ${custName} on ${dailyPayDate}! Total balance decreased to LKR ${parseFloat(updatedStatement.current_outstanding_balance).toLocaleString()}. Chief Admin and customer notified.`,
        type: "success"
      });

      setDailyPayModalOpen(false);
      loadBalances();
      if (activeTab === "invoices") loadInvoices();
      if (selectedCustomerIdForLedger === dailyPayCustomerId) {
        setCustomerLedgerData(updatedStatement);
      }
    } catch (err: any) {
      setFeedback({
        message: `Failed to record daily installment: ${err.message}`,
        type: "error"
      });
    } finally {
      setSubmittingDailyPay(false);
    }
  };

  // Filtered Orders
  const filteredOrders = orders.filter((o) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      o.order_number?.toLowerCase().includes(term) ||
      o.customer?.business_name?.toLowerCase().includes(term) ||
      o.customer?.user?.full_name?.toLowerCase().includes(term) ||
      o.customer?.user?.email?.toLowerCase().includes(term)
    );
  });

  // Filtered Invoices
  const filteredInvoices = invoices.filter((inv) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      inv.invoice_number?.toLowerCase().includes(term) ||
      inv.order_number?.toLowerCase().includes(term) ||
      inv.customer_name?.toLowerCase().includes(term) ||
      inv.customer_email?.toLowerCase().includes(term)
    );
  });

  // Filtered Balances
  const filteredBalances = balances.filter((b) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      b.business_name?.toLowerCase().includes(term) ||
      b.full_name?.toLowerCase().includes(term) ||
      b.email?.toLowerCase().includes(term)
    );
  });

  // Balances KPI
  const totalOutstandingBalance = balances.reduce((acc, b) => acc + parseFloat(b.outstanding_balance || 0), 0);
  const totalInvoicedSum = balances.reduce((acc, b) => acc + parseFloat(b.total_invoiced || 0), 0);
  const totalPaidSum = balances.reduce((acc, b) => acc + parseFloat(b.total_paid || 0), 0);
  const overdueAccountsCount = balances.filter(b => parseFloat(b.outstanding_balance) > 0).length;

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950">Orders, Invoicing & Financial Settlement</h1>
          <p className="text-sm text-slate-500">
            Fulfill orders, verify Cash on Delivery (COD), approve bank transfer slips, and track customer credit ledgers
          </p>
        </div>

        {/* Global Tab Switcher & Export */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadAuthenticatedFile("/orders/export", "biglook_orders_report.csv")}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Orders CSV</span>
          </button>

          <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            onClick={() => { setActiveTab("orders"); setSearchTerm(""); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === "orders" 
                ? "bg-navy-900 text-gold-400 shadow-sm" 
                : "text-slate-600 hover:text-navy-900"
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Orders Queue</span>
          </button>
          <button
            onClick={() => { setActiveTab("invoices"); setSearchTerm(""); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === "invoices" 
                ? "bg-navy-900 text-gold-400 shadow-sm" 
                : "text-slate-600 hover:text-navy-900"
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Invoices & Payments</span>
          </button>
          <button
            onClick={() => { setActiveTab("balances"); setSearchTerm(""); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === "balances" 
                ? "bg-navy-900 text-gold-400 shadow-sm" 
                : "text-slate-600 hover:text-navy-900"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Customer Credit &amp; Balances</span>
          </button>
          </div>
        </div>
      </div>

      {/* Real-time Notification Banner */}
      {feedback && (
        <div className={`p-4 rounded-xl flex items-center justify-between border transition-all ${
          feedback.type === "success" 
            ? "bg-emerald-50 border-emerald-200 text-emerald-900" 
            : "bg-rose-50 border-rose-200 text-rose-900"
        }`}>
          <div className="flex items-center space-x-3 text-xs font-semibold">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Bar & Sub-Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              activeTab === "orders" 
                ? "Search by order # or customer..." 
                : activeTab === "invoices" 
                ? "Search by invoice # or customer..." 
                : "Search by dealer or customer name..."
            }
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-navy-900"
          />
        </div>

        {activeTab === "orders" && (
          <div className="flex flex-wrap gap-1.5 text-xs w-full sm:w-auto">
            <button
              onClick={() => setSelectedStatus(null)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                selectedStatus === null ? "bg-navy-900 text-gold-400" : "bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              All ({orders.length})
            </button>
            {["PENDING", "CONFIRMED", "PROCESSING", "DISPATCHED", "DELIVERED"].map((st) => (
              <button
                key={st}
                onClick={() => setSelectedStatus(st)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  selectedStatus === st ? "bg-navy-900 text-gold-400" : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ORDERS QUEUE & PAYMENT CONFIRMATION                                */}
      {/* ========================================================================= */}
      {activeTab === "orders" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>Order Processing Queue ({filteredOrders.length})</span>
            <span className="text-xs text-slate-500 font-normal">
              Confirm COD collections, approve bank slips, or update delivery milestones.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="p-4">Order Ref / Date</th>
                  <th className="p-4">Customer Details</th>
                  <th className="p-4">Items Summary</th>
                  <th className="p-4 text-right">Order Total</th>
                  <th className="p-4 text-center">Fulfillment Status</th>
                  <th className="p-4 text-center">Payment Status</th>
                  <th className="p-4 text-center">Verification & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ordersLoading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      Loading orders processing queue...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      No orders found matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => {
                    const isPaid = o.payment_status === "PAID";
                    const isCOD = o.payment_method === "CASH_ON_DELIVERY";
                    const isBank = o.payment_method === "BANK_TRANSFER";

                    return (
                      <tr key={o.id} className="hover:bg-slate-50/50 transition-colors">
                        {/* Order Ref */}
                        <td className="p-4">
                          <p className="font-mono font-bold text-navy-950">{o.order_number}</p>
                          <p className="text-slate-400 text-[10px] mt-0.5">{new Date(o.created_at).toLocaleString()}</p>
                        </td>

                        {/* Customer */}
                        <td className="p-4">
                          <p className="font-bold text-navy-900">{o.customer?.business_name || o.customer?.user?.full_name || "Direct Customer"}</p>
                          <p className="text-slate-500 text-[11px] flex items-center gap-1 mt-0.5">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{o.customer?.user?.email || "N/A"}</span>
                          </p>
                          <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            o.order_type === "WHOLESALE" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-800"
                          }`}>
                            {o.order_type}
                          </span>
                        </td>

                        {/* Items */}
                        <td className="p-4">
                          {o.items?.map((i: any) => (
                            <p key={i.id} className="text-slate-700">
                              <strong>{i.product_name}</strong> &times; {i.quantity}
                            </p>
                          ))}
                        </td>

                        {/* Total */}
                        <td className="p-4 text-right font-black text-navy-950 text-sm">
                          LKR {parseFloat(o.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>

                        {/* Status */}
                        <td className="p-4 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-block ${
                            o.order_status === "DELIVERED" ? "bg-emerald-100 text-emerald-800" :
                            o.order_status === "DISPATCHED" ? "bg-indigo-100 text-indigo-800" :
                            o.order_status === "CONFIRMED" ? "bg-blue-100 text-blue-800 font-extrabold" : 
                            o.order_status === "PROCESSING" ? "bg-purple-100 text-purple-800" :
                            "bg-amber-100 text-amber-800"
                          }`}>
                            {o.order_status}
                          </span>
                        </td>

                        {/* Payment Status & Method */}
                        <td className="p-4 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-block ${
                            isPaid ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                          }`}>
                            {o.payment_status}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 mt-1 block">
                            {o.payment_method?.replace(/_/g, " ")}
                          </span>
                          {isBank && o.payment_reference && (
                            <span className="text-[9px] font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200 inline-block mt-1">
                              {o.payment_reference}
                            </span>
                          )}
                          {isBank && o.receipt_image_url && (
                            <button
                              onClick={() => setViewingReceiptUrl(o.receipt_image_url)}
                              className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold hover:bg-indigo-100 transition-colors"
                              title="Inspect uploaded bank deposit receipt"
                            >
                              <Receipt className="w-3 h-3 text-indigo-600" />
                              <span>View Slip</span>
                            </button>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="p-4 text-center">
                          <div className="flex flex-col gap-1.5 items-center justify-center">
                            
                            {/* Prominent Payment Confirmation Action if Unpaid */}
                            {!isPaid && (
                              <button
                                onClick={() => openConfirmPaymentModal(o)}
                                className={`w-full px-2.5 py-1.5 rounded-lg font-bold text-[11px] shadow-xs flex items-center justify-center gap-1 transition-all ${
                                  isCOD 
                                    ? "bg-emerald-600 hover:bg-emerald-700 text-white" 
                                    : isBank 
                                    ? "bg-indigo-600 hover:bg-indigo-700 text-white"
                                    : "bg-blue-600 hover:bg-blue-700 text-white"
                                }`}
                                title={
                                  isCOD 
                                    ? "Confirm Cash Collected by Courier/Driver, dispatch alert to Chief Admin & Send Receipt" 
                                    : isBank 
                                    ? "Approve Bank Slip & Notify" 
                                    : "Confirm Payment Settlement"
                                }
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isCOD ? "Confirm COD Received" : isBank ? "Approve Bank Slip" : "Confirm Payment"}</span>
                              </button>
                            )}

                            {/* Status Progression */}
                            <div className="flex items-center gap-1 w-full">
                              {o.order_status === "PENDING" && (
                                <button
                                  onClick={() => handleQuickConfirm(o)}
                                  className="flex-1 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-navy-900 font-bold rounded text-[10px] transition-colors"
                                  title="Quick confirm"
                                >
                                  Quick Confirm
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  setActiveModalOrder(o);
                                  setNewStatus(o.order_status === "PENDING" ? "CONFIRMED" : o.order_status);
                                  setStatusNotes("");
                                }}
                                className="flex-1 px-2 py-1 bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold rounded text-[10px] transition-colors"
                              >
                                Status
                              </button>
                            </div>

                            {/* Online & Offline Bill Generation (Print / Email / WhatsApp) */}
                            <button
                              type="button"
                              onClick={() => setBillModalOrderId(o.id)}
                              className="w-full px-2.5 py-1.5 bg-gold-500 hover:bg-gold-600 text-navy-950 font-extrabold rounded-lg text-[11px] flex items-center justify-center gap-1 transition-colors shadow-xs"
                              title="Generate digital & offline printable bill (A4, 80mm, Email & WhatsApp)"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Bill / Email / WhatsApp</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: INVOICES & DETAILED PAYMENT HISTORY LEDGER                          */}
      {/* ========================================================================= */}
      {activeTab === "invoices" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-navy-950 text-base">Commercial Invoices & Billing Ledger</h3>
                <p className="text-xs text-slate-500 font-normal">
                  Track full and installment payments, payment receipt history, dates paid, and remaining invoice balances.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="p-4">Invoice # & Date</th>
                    <th className="p-4">Order Ref</th>
                    <th className="p-4">Customer Details</th>
                    <th className="p-4 text-right">Total Invoiced</th>
                    <th className="p-4 text-right">Amount Paid</th>
                    <th className="p-4 text-right">Balance Due</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-center">Ledger & Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoicesLoading ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        Loading commercial invoices...
                      </td>
                    </tr>
                  ) : filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        No commercial invoices found.
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => {
                      const balanceDue = parseFloat(inv.balance_due || 0);
                      const amountPaid = parseFloat(inv.amount_paid || 0);
                      const isPaid = inv.status === "PAID" || balanceDue <= 0;

                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-4 font-mono">
                            <p className="font-bold text-navy-950">{inv.invoice_number}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {new Date(inv.created_at).toLocaleDateString()}
                            </p>
                          </td>

                          <td className="p-4 font-mono font-bold text-slate-700">
                            {inv.order_number || `ORD-${inv.order_id}`}
                          </td>

                          <td className="p-4">
                            <p className="font-bold text-navy-900">{inv.customer_name || "Direct Customer"}</p>
                            <p className="text-[10px] text-slate-400">{inv.customer_email || "N/A"}</p>
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[9px] font-bold">
                              {inv.customer_type || "RETAIL"}
                            </span>
                          </td>

                          <td className="p-4 text-right font-bold text-slate-800">
                            LKR {parseFloat(inv.total_due).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>

                          <td className="p-4 text-right font-bold text-emerald-600">
                            LKR {amountPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>

                          <td className="p-4 text-right font-black text-sm">
                            <span className={balanceDue > 0 ? "text-rose-600" : "text-slate-400"}>
                              LKR {balanceDue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                          </td>

                          <td className="p-4 text-center">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-block ${
                              isPaid ? "bg-emerald-100 text-emerald-800" : 
                              inv.status === "PARTIALLY_PAID" ? "bg-amber-100 text-amber-800" :
                              "bg-rose-100 text-rose-800"
                            }`}>
                              {inv.status}
                            </span>
                          </td>

                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => setSelectedInvoiceForHistory(inv)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-navy-900 font-bold rounded-lg text-[11px] flex items-center gap-1 transition-colors"
                                title="View detailed payment dates, receipts & history"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-600" />
                                <span>History ({inv.payments?.length || 0})</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setBillModalOrderId(inv.order_id)}
                                className="px-2.5 py-1 bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold rounded-lg text-[11px] flex items-center gap-1 transition-colors"
                                title="Open digital & printable customer bill"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Bill</span>
                              </button>

                              {!isPaid && (
                                <button
                                  onClick={() => openRecordInvoicePayment(inv)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] flex items-center gap-1 transition-colors shadow-xs"
                                  title="Add payment against this invoice"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Record Pay</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CUSTOMER BALANCES & CREDIT LEDGER                                   */}
      {/* ========================================================================= */}
      {activeTab === "balances" && (
        <div className="space-y-6">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Outstanding Due</p>
              <p className="text-2xl font-black text-rose-600 mt-1">
                LKR {totalOutstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">{overdueAccountsCount} Accounts with balance</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Invoiced Volume</p>
              <p className="text-2xl font-black text-navy-950 mt-1">
                LKR {totalInvoicedSum.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Gross commercial value</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Payments Collected</p>
              <p className="text-2xl font-black text-emerald-600 mt-1">
                LKR {totalPaidSum.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Settled & verified funds</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Collection Ratio</p>
              <p className="text-2xl font-black text-gold-600 mt-1">
                {totalInvoicedSum > 0 ? ((totalPaidSum / totalInvoicedSum) * 100).toFixed(1) : 0}%
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Recovery efficiency</p>
            </div>
          </div>

          {/* Balances Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 font-bold text-sm text-navy-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-navy-950 text-base">B2B Dealer & Customer Credit Accounts</h3>
                <p className="text-xs text-slate-500 font-normal">
                  Track day-by-day installment payments, credit limits, current balances, and step-down history.
                </p>
              </div>

              <button
                onClick={() => openDailyPayModal()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all shrink-0"
              >
                <Coins className="w-4 h-4" />
                <span>+ Record Daily Collection</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="p-4">Dealer / Customer Name</th>
                    <th className="p-4">Contact Info</th>
                    <th className="p-4">Account Type</th>
                    <th className="p-4 text-right">Credit Limit</th>
                    <th className="p-4 text-right">Total Invoiced</th>
                    <th className="p-4 text-right">Total Paid</th>
                    <th className="p-4 text-right">Current Balance Due</th>
                    <th className="p-4 text-center">Last Payment Date</th>
                    <th className="p-4 text-center">Day-by-Day Statement & Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {balancesLoading ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400">
                        Loading customer credit balances...
                      </td>
                    </tr>
                  ) : filteredBalances.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400">
                        No customer accounts found with balance history.
                      </td>
                    </tr>
                  ) : (
                    filteredBalances.map((b) => {
                      const balance = parseFloat(b.outstanding_balance || 0);
                      const creditLimit = parseFloat(b.credit_limit || 0);

                      return (
                        <tr key={b.customer_id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-4">
                            <p className="font-extrabold text-navy-950 text-sm">
                              {b.business_name || b.full_name}
                            </p>
                            {b.business_name && (
                              <p className="text-[10px] text-slate-500">{b.full_name}</p>
                            )}
                          </td>

                          <td className="p-4">
                            <p className="text-slate-700 font-semibold">{b.email || "N/A"}</p>
                            {b.phone && <p className="text-slate-400 text-[10px]">{b.phone}</p>}
                          </td>

                          <td className="p-4">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              b.customer_type === "WHOLESALE_DEALER" 
                                ? "bg-blue-100 text-blue-800" 
                                : "bg-slate-100 text-slate-800"
                            }`}>
                              {b.customer_type}
                            </span>
                          </td>

                          <td className="p-4 text-right font-medium text-slate-600">
                            LKR {creditLimit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>

                          <td className="p-4 text-right font-bold text-slate-800">
                            LKR {parseFloat(b.total_invoiced || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>

                          <td className="p-4 text-right font-bold text-emerald-600">
                            LKR {parseFloat(b.total_paid || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </td>

                          <td className="p-4 text-right">
                            <span className={`inline-block px-2.5 py-1 rounded-lg font-black text-xs ${
                              balance > 0 
                                ? "bg-rose-100 text-rose-700" 
                                : "bg-slate-100 text-slate-500"
                            }`}>
                              LKR {balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                            {b.unpaid_invoices_count > 0 && (
                              <p className="text-[10px] text-rose-500 font-bold mt-0.5">
                                {b.unpaid_invoices_count} unpaid bill{b.unpaid_invoices_count > 1 ? "s" : ""}
                              </p>
                            )}
                          </td>

                          <td className="p-4 text-center">
                            {b.last_payment_date ? (
                              <div className="flex items-center justify-center gap-1 text-[11px] text-slate-600 font-medium">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span>{new Date(b.last_payment_date).toLocaleDateString()}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[11px]">No payments yet</span>
                            )}
                          </td>

                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => openCustomerDailyLedger(b.customer_id)}
                                className="px-2.5 py-1 bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold rounded-lg text-[11px] flex items-center gap-1 transition-colors shadow-xs"
                                title="View chronological day-by-day payments and step-down balance statement"
                              >
                                <Calendar className="w-3.5 h-3.5" />
                                <span>Day Statement</span>
                              </button>

                              {balance > 0 && (
                                <button
                                  onClick={() => openDailyPayModal(b)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] flex items-center gap-1 transition-colors shadow-xs"
                                  title="Record daily payment installment to decrease total balance"
                                >
                                  <Coins className="w-3.5 h-3.5" />
                                  <span>+ Day Pay</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: CONFIRM ORDER PAYMENT (COD / BANK TRANSFER / CARD)               */}
      {/* ========================================================================= */}
      {confirmingPaymentOrder && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-navy-950 text-base">
                    {confirmingPaymentOrder.payment_method === "BANK_TRANSFER" 
                      ? "Approve Bank Slip & Confirm Order" 
                      : "Confirm Received Payment"}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">Order Ref: {confirmingPaymentOrder.order_number}</p>
                </div>
              </div>
              <button 
                onClick={() => setConfirmingPaymentOrder(null)} 
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notification alert banner */}
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 space-y-1">
              <p className="font-bold flex items-center gap-1 text-blue-950">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>Automated Dual Notification Trigger</span>
              </p>
              <p>
                1. <strong>Chief Executive Administrator</strong> (<code>abdullah10411abd@gmail.com</code>) receives real-time transaction notification.<br />
                2. <strong>Customer</strong> ({confirmingPaymentOrder.customer?.user?.email || "Customer"}) receives official Thank-You Payment Receipt.
              </p>
            </div>

            <form onSubmit={handleConfirmPaymentSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <p className="text-slate-400 uppercase font-bold text-[10px]">Customer / Dealer</p>
                  <p className="font-bold text-navy-950 text-sm mt-0.5">
                    {confirmingPaymentOrder.customer?.business_name || confirmingPaymentOrder.customer?.user?.full_name || "Customer"}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 uppercase font-bold text-[10px]">Total Order Amount</p>
                  <p className="font-black text-navy-950 text-sm mt-0.5">
                    LKR {parseFloat(confirmingPaymentOrder.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              {/* Uploaded Bank Slip Preview */}
              {confirmingPaymentOrder.receipt_image_url && (
                <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-indigo-600" />
                      Uploaded Customer Bank Deposit Slip
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewingReceiptUrl(confirmingPaymentOrder.receipt_image_url)}
                      className="text-[11px] font-bold text-indigo-700 hover:underline inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect Full Size</span>
                    </button>
                  </div>
                  <div 
                    onClick={() => setViewingReceiptUrl(confirmingPaymentOrder.receipt_image_url)}
                    className="h-36 rounded-lg overflow-hidden border border-indigo-200 bg-white flex items-center justify-center cursor-pointer hover:opacity-95 transition-opacity"
                    title="Click to view full image"
                  >
                    <img
                      src={confirmingPaymentOrder.receipt_image_url}
                      alt="Bank Deposit Slip"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <p className="text-[10px] text-indigo-900 leading-tight">
                    Please verify the bank branch stamp, reference number, and that the deposited sum equals <strong>LKR {parseFloat(confirmingPaymentOrder.total_amount).toLocaleString()}</strong>.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Payment Verification Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs font-bold text-navy-950 focus:border-navy-900 focus:outline-none"
                >
                  <option value="CASH_ON_DELIVERY">Cash on Delivery (Courier / Driver Collected)</option>
                  <option value="BANK_TRANSFER">Bank Transfer Slip Verified (BOC / Commercial / Sampath)</option>
                  <option value="CREDIT_CARD">Online Credit / Debit Card (MasterCard / Visa)</option>
                  <option value="CASH">Direct Cash at Factory Outlet</option>
                  <option value="CHEQUE">Corporate Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Payment Reference / Slip # / Courier Waybill ID
                </label>
                <input
                  type="text"
                  required
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="e.g. COD-REC-8921 or SLIP-782910"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs font-mono font-bold focus:border-navy-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Internal Verification Notes
                </label>
                <textarea
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="e.g. Cash handed over by Domex Courier; matched invoice total exactly."
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-navy-900 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmingPaymentOrder(null)}
                  className="flex-1 py-2.5 rounded-lg border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment}
                  className={`flex-1 py-2.5 rounded-lg text-white font-extrabold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5 ${
                    confirmingPaymentOrder.payment_method === "BANK_TRANSFER"
                      ? "bg-indigo-600 hover:bg-indigo-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {submittingPayment ? (
                    <span>Processing & Confirming...</span>
                  ) : confirmingPaymentOrder.payment_method === "BANK_TRANSFER" ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approve Bank Slip & Confirm Order</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Verify & Notify Chief + Customer</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ORDER LIFECYCLE STATUS UPDATE                                    */}
      {/* ========================================================================= */}
      {activeModalOrder && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-navy-950 text-base">Update Order Status</h3>
                <p className="text-xs text-slate-500 font-mono">Reference: {activeModalOrder.order_number}</p>
              </div>
              <button 
                onClick={() => setActiveModalOrder(null)} 
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">
              <p className="font-semibold mb-0.5">Automated Customer Notification</p>
              <p>Customer (<strong>{activeModalOrder.customer?.user?.email}</strong>) will automatically receive an email alert upon status change.</p>
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  New Order Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-navy-950 focus:border-navy-900 focus:outline-none"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Status Notes / Tracking Details
                </label>
                <textarea
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                  placeholder="e.g. Quality inspection passed, loaded on distribution truck #WP-4521"
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-navy-900 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModalOrder(null)}
                  className="flex-1 py-2.5 rounded-lg border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="flex-1 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5"
                >
                  {updatingStatus ? <span>Updating...</span> : <><span>Update & Notify</span><ArrowRight className="w-3.5 h-3.5" /></>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: INVOICE PAYMENT HISTORY LEDGER                                   */}
      {/* ========================================================================= */}
      {selectedInvoiceForHistory && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl p-6 sm:p-7 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-navy-950 text-base">Payment History & Settlement Ledger</h3>
                <p className="text-xs text-slate-500 font-mono">Invoice #{selectedInvoiceForHistory.invoice_number}</p>
              </div>
              <button 
                onClick={() => setSelectedInvoiceForHistory(null)} 
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Financial Overview Card */}
            <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold">Total Invoiced</p>
                <p className="text-sm font-black text-navy-950">
                  LKR {parseFloat(selectedInvoiceForHistory.total_due).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold">Total Paid</p>
                <p className="text-sm font-black text-emerald-600">
                  LKR {parseFloat(selectedInvoiceForHistory.amount_paid).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold">Balance Remaining</p>
                <p className="text-sm font-black text-rose-600">
                  LKR {parseFloat(selectedInvoiceForHistory.balance_due).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            {/* Chronological Payment Receipts List */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Recorded Payment Receipts</h4>
              {(!selectedInvoiceForHistory.payments || selectedInvoiceForHistory.payments.length === 0) ? (
                <div className="p-6 text-center text-slate-400 border border-dashed rounded-xl text-xs">
                  No payment receipts recorded yet for this invoice.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {selectedInvoiceForHistory.payments.map((p: any) => (
                    <div key={p.id} className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-navy-950">{p.payment_number}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                            {p.payment_method?.replace(/_/g, " ")}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {p.verification_status}
                          </span>
                        </div>
                        <p className="text-slate-500 text-[11px] mt-1">
                          Date: <strong>{new Date(p.payment_date).toLocaleString()}</strong> &bull; Ref: <code>{p.reference_number || "N/A"}</code>
                        </p>
                        {p.notes && <p className="text-slate-600 text-[11px] italic mt-0.5">Notes: {p.notes}</p>}
                      </div>

                      <div className="text-right">
                        <p className="font-black text-sm text-emerald-600">
                          + LKR {parseFloat(p.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedInvoiceForHistory(null)}
                className="px-4 py-2 bg-navy-900 text-gold-400 font-bold text-xs rounded-lg hover:bg-navy-800"
              >
                Close Ledger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: RECORD INVOICE PAYMENT                                           */}
      {/* ========================================================================= */}
      {payingInvoice && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-navy-950 text-base">Record Invoice Payment</h3>
                <p className="text-xs text-slate-500 font-mono">Invoice #{payingInvoice.invoice_number}</p>
              </div>
              <button 
                onClick={() => setPayingInvoice(null)} 
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInvoicePaymentSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Payment Amount (LKR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={invoicePayAmount}
                  onChange={(e) => setInvoicePayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold text-navy-950 focus:border-navy-900 focus:outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Remaining balance due: LKR {parseFloat(payingInvoice.balance_due).toLocaleString()}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Payment Method
                </label>
                <select
                  value={invoicePayMethod}
                  onChange={(e) => setInvoicePayMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold focus:border-navy-900 focus:outline-none"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash Collection</option>
                  <option value="CREDIT_CARD">Credit / Debit Card</option>
                  <option value="CHEQUE">Corporate Cheque</option>
                  <option value="CASH_ON_DELIVERY">Cash on Delivery</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Reference / Slip Number
                </label>
                <input
                  type="text"
                  required
                  value={invoicePayRef}
                  onChange={(e) => setInvoicePayRef(e.target.value)}
                  placeholder="e.g. SLIP-BOC-99214"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs focus:border-navy-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Notes
                </label>
                <textarea
                  value={invoicePayNotes}
                  onChange={(e) => setInvoicePayNotes(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-navy-900 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  className="flex-1 py-2.5 rounded-lg border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingInvoicePayment}
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow-md transition-colors flex items-center justify-center gap-1.5"
                >
                  {submittingInvoicePayment ? <span>Recording...</span> : <span>Confirm Payment</span>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: DAY-BY-DAY STATEMENT & STEP-DOWN BALANCE TIMELINE                */}
      {/* ========================================================================= */}
      {selectedCustomerIdForLedger !== null && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl p-6 sm:p-7 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gold-400/20 text-navy-900 border border-gold-400 flex items-center justify-center font-bold">
                  <Calendar className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="font-extrabold text-navy-950 text-base">
                    Day-by-Day Payment Statement & Balance Ledger
                  </h3>
                  <p className="text-xs text-slate-500">
                    Step-down progression showing every payment date, amount received, and remaining balance decrease
                  </p>
                </div>
              </div>
              <button 
                onClick={() => { setSelectedCustomerIdForLedger(null); setCustomerLedgerData(null); }} 
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {customerLedgerLoading || !customerLedgerData ? (
              <div className="p-12 text-center text-slate-400 text-xs">
                Loading customer chronological day-by-day statement...
              </div>
            ) : (
              <div className="space-y-4">
                {/* Customer Info Card & Balance Summary */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-slate-400 uppercase font-bold text-[10px]">Customer / Dealer</p>
                    <p className="font-extrabold text-navy-950 text-sm mt-0.5">
                      {customerLedgerData.business_name || customerLedgerData.customer_name}
                    </p>
                    {customerLedgerData.business_name && (
                      <p className="text-slate-500 text-[11px]">{customerLedgerData.customer_name}</p>
                    )}
                    <p className="text-slate-400 text-[10px] mt-0.5">{customerLedgerData.email || "No email"}</p>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-slate-400 uppercase font-bold text-[10px]">Total Invoiced</p>
                    <p className="font-black text-navy-950 text-base mt-0.5">
                      LKR {parseFloat(customerLedgerData.total_invoiced || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-[10px] text-slate-400">Total commercial volume</p>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-slate-400 uppercase font-bold text-[10px]">Total Paid To Date</p>
                    <p className="font-black text-emerald-600 text-base mt-0.5">
                      LKR {parseFloat(customerLedgerData.total_paid || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-[10px] text-emerald-700 font-semibold">
                      {customerLedgerData.total_invoiced > 0 ? ((customerLedgerData.total_paid / customerLedgerData.total_invoiced) * 100).toFixed(1) : 0}% settled
                    </p>
                  </div>

                  <div className="sm:text-right p-2.5 bg-white rounded-lg border border-slate-200 shadow-xs">
                    <p className="text-slate-400 uppercase font-bold text-[10px]">Current Balance Remaining</p>
                    <p className={`font-black text-base mt-0.5 ${parseFloat(customerLedgerData.current_outstanding_balance) > 0 ? "text-rose-600" : "text-slate-600"}`}>
                      LKR {parseFloat(customerLedgerData.current_outstanding_balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-[10px] text-slate-400">Net outstanding liability</p>
                  </div>
                </div>

                {/* Day-by-Day Progression Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                  <div className="p-3 bg-slate-100/70 border-b border-slate-200 font-bold text-xs text-navy-950 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <TrendingDown className="w-4 h-4 text-emerald-600" />
                      <span>Chronological Payment Dates & Decreasing Balance Curve</span>
                    </span>
                    <span className="text-[11px] text-slate-500 font-normal">
                      {customerLedgerData.daily_records?.length || 0} installment payment(s) recorded
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200 text-[10px]">
                        <tr>
                          <th className="p-3">Payment Date</th>
                          <th className="p-3">Receipt / Ref #</th>
                          <th className="p-3">Payment Method</th>
                          <th className="p-3 text-right">Amount Paid</th>
                          <th className="p-3 text-right">Remaining Balance</th>
                          <th className="p-3">Allocated Bill</th>
                          <th className="p-3">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(!customerLedgerData.daily_records || customerLedgerData.daily_records.length === 0) ? (
                          <tr>
                            <td colSpan={7} className="p-8 text-center text-slate-400">
                              No day-by-day payments recorded yet for this customer.
                            </td>
                          </tr>
                        ) : (
                          customerLedgerData.daily_records.map((r: any) => (
                            <tr key={r.payment_id} className="hover:bg-slate-50/60 transition-colors">
                              <td className="p-3 font-semibold text-navy-950 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>{new Date(r.payment_date).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
                                </div>
                              </td>

                              <td className="p-3 font-mono text-slate-700 font-bold">
                                {r.reference_number || r.payment_number}
                              </td>

                              <td className="p-3">
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                                  {r.payment_method?.replace(/_/g, " ")}
                                </span>
                              </td>

                              <td className="p-3 text-right font-black text-emerald-600 whitespace-nowrap text-sm">
                                + LKR {parseFloat(r.amount_paid).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </td>

                              <td className="p-3 text-right whitespace-nowrap">
                                <span className="font-extrabold text-navy-950 px-2 py-0.5 rounded bg-amber-50 border border-amber-200/60 text-xs">
                                  LKR {parseFloat(r.running_balance).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </span>
                              </td>

                              <td className="p-3 font-mono text-slate-600 text-[11px]">
                                {r.invoice_number ? (
                                  <span className="text-blue-700 font-semibold">{r.invoice_number}</span>
                                ) : (
                                  <span className="text-slate-400">Account Credit</span>
                                )}
                              </td>

                              <td className="p-3 text-slate-500 text-[11px] max-w-xs truncate" title={r.notes || ""}>
                                {r.notes || "—"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
                      title="Print or export customer statement"
                    >
                      <Printer className="w-4 h-4 text-slate-600" />
                      <span>Print Statement</span>
                    </button>
                    {parseFloat(customerLedgerData.current_outstanding_balance) > 0 && (
                      <button
                        type="button"
                        onClick={() => openDailyPayModal({ customer_id: customerLedgerData.customer_id, outstanding_balance: customerLedgerData.current_outstanding_balance })}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
                      >
                        <Coins className="w-4 h-4" />
                        <span>+ Record Today's Payment</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => { setSelectedCustomerIdForLedger(null); setCustomerLedgerData(null); }}
                    className="px-4 py-2 bg-navy-900 text-gold-400 font-bold text-xs rounded-lg hover:bg-navy-800 transition-colors"
                  >
                    Close Statement
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: RECORD DAY-BY-DAY INSTALLMENT COLLECTION                        */}
      {/* ========================================================================= */}
      {dailyPayModalOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-navy-950 text-base">Record Day-by-Day Payment</h3>
                  <p className="text-xs text-slate-500">
                    Add customer installment to decrease total outstanding balance on chosen date
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setDailyPayModalOpen(false)} 
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notification alert banner */}
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 space-y-1">
              <p className="font-bold flex items-center gap-1 text-blue-950">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>Dual Automated Notification on Settlement</span>
              </p>
              <p>
                Instant email notification dispatched to Chief Executive Administrator (<code>abdullah10411abd@gmail.com</code>) and Customer official receipt with updated remaining balance.
              </p>
            </div>

            <form onSubmit={handleDailyPaySubmit} className="space-y-4 text-xs">
              {/* Customer Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Select Customer / Dealer Account
                </label>
                <select
                  value={dailyPayCustomerId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setDailyPayCustomerId(id);
                    const cust = balances.find(b => b.customer_id === id);
                    if (cust) {
                      const bal = parseFloat(cust.outstanding_balance || 0);
                      setDailyPayAmount(bal > 0 ? bal : 5000);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs font-bold text-navy-950 focus:border-navy-900 focus:outline-none"
                >
                  {balances.map((b) => (
                    <option key={b.customer_id} value={b.customer_id}>
                      {b.business_name ? `${b.business_name} (${b.full_name})` : b.full_name} &bull; Outstanding: LKR {parseFloat(b.outstanding_balance || 0).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Current Balance & Live Estimated Balance Card */}
              {(() => {
                const currentCust = balances.find(b => b.customer_id === dailyPayCustomerId);
                const currentBal = currentCust ? parseFloat(currentCust.outstanding_balance || 0) : 0;
                const newBal = Math.max(0, currentBal - Number(dailyPayAmount || 0));

                return (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 gap-2 text-center">
                    <div className="p-2 bg-white rounded-lg border border-slate-100">
                      <p className="text-[10px] text-slate-500 uppercase font-bold">Current Total Balance</p>
                      <p className="text-sm font-black text-rose-600 mt-0.5">
                        LKR {currentBal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="p-2 bg-white rounded-lg border border-slate-100">
                      <p className="text-[10px] text-slate-500 uppercase font-bold flex items-center justify-center gap-1">
                        <TrendingDown className="w-3 h-3 text-emerald-600" />
                        <span>Balance After Payment</span>
                      </p>
                      <p className="text-sm font-black text-emerald-600 mt-0.5">
                        LKR {newBal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Payment Date & Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Payment Collection Date
                  </label>
                  <input
                    type="date"
                    required
                    value={dailyPayDate}
                    onChange={(e) => setDailyPayDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 font-semibold text-xs focus:border-navy-900 focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Date the money was handed over</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Amount Paid Today (LKR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={dailyPayAmount}
                    onChange={(e) => setDailyPayAmount(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-black text-navy-950 focus:border-navy-900 focus:outline-none"
                  />
                  {/* Quick percentage helper chips */}
                  {(() => {
                    const currentCust = balances.find(b => b.customer_id === dailyPayCustomerId);
                    const bal = currentCust ? parseFloat(currentCust.outstanding_balance || 0) : 0;
                    if (bal <= 0) return null;
                    return (
                      <div className="flex items-center gap-1 mt-1.5">
                        <span className="text-[10px] text-slate-400">Quick:</span>
                        <button
                          type="button"
                          onClick={() => setDailyPayAmount(Math.round(bal * 0.25))}
                          className="px-1.5 py-0.5 bg-slate-100 hover:bg-slate-200 rounded text-[10px] font-bold text-slate-700"
                        >
                          25%
                        </button>
                        <button
                          type="button"
                          onClick={() => setDailyPayAmount(Math.round(bal * 0.5))}
                          className="px-1.5 py-0.5 bg-slate-100 hover:bg-slate-200 rounded text-[10px] font-bold text-slate-700"
                        >
                          50%
                        </button>
                        <button
                          type="button"
                          onClick={() => setDailyPayAmount(bal)}
                          className="px-1.5 py-0.5 bg-emerald-100 hover:bg-emerald-200 rounded text-[10px] font-bold text-emerald-800"
                        >
                          100% Full
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Payment Method & Reference */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Payment Method
                  </label>
                  <select
                    value={dailyPayMethod}
                    onChange={(e) => setDailyPayMethod(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs font-bold focus:border-navy-900 focus:outline-none"
                  >
                    <option value="CASH">Cash Collection</option>
                    <option value="BANK_TRANSFER">Bank Transfer Slip</option>
                    <option value="CHEQUE">Corporate Cheque</option>
                    <option value="ONLINE_GATEWAY">Online Payment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Receipt / Reference Number
                  </label>
                  <input
                    type="text"
                    required
                    value={dailyPayRef}
                    onChange={(e) => setDailyPayRef(e.target.value)}
                    placeholder="e.g. DAILY-COL-20261122"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 font-mono text-xs font-bold focus:border-navy-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Collection Notes / Driver Details
                </label>
                <textarea
                  value={dailyPayNotes}
                  onChange={(e) => setDailyPayNotes(e.target.value)}
                  placeholder="e.g. Day 2 installment collected by delivery sales agent at customer outlet."
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-navy-900 focus:outline-none"
                />
              </div>

              {/* Buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDailyPayModalOpen(false)}
                  className="flex-1 py-2.5 rounded-lg border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingDailyPay}
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow-md transition-colors flex items-center justify-center gap-1.5"
                >
                  {submittingDailyPay ? (
                    <span>Recording & Decreasing Balance...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Record Payment & Decrease Balance</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: BANK DEPOSIT RECEIPT FULL SCREEN VIEWER                          */}
      {/* ========================================================================= */}
      {viewingReceiptUrl && (
        <div className="fixed inset-0 z-50 bg-navy-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-extrabold text-navy-950 text-sm flex items-center gap-2">
                <Receipt className="w-4 h-4 text-indigo-600" />
                Bank Deposit Payment Receipt Inspection
              </h3>
              <button
                onClick={() => setViewingReceiptUrl(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-auto flex items-center justify-center bg-slate-900 rounded-xl p-2">
              <img
                src={viewingReceiptUrl}
                alt="Payment Slip Full"
                className="max-w-full max-h-[60vh] object-contain rounded"
              />
            </div>
            <div className="flex items-center justify-between pt-1 text-xs">
              <a
                href={viewingReceiptUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-indigo-600 hover:underline"
              >
                Open Original Image in New Window &rarr;
              </a>
              <button
                onClick={() => setViewingReceiptUrl(null)}
                className="px-4 py-2 bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold rounded-lg transition-colors"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER BILL MODAL (OFFLINE PRINT + ONLINE EMAIL & WHATSAPP) */}
      {billModalOrderId !== null && (
        <OrderBillModal
          orderId={billModalOrderId}
          onClose={() => setBillModalOrderId(null)}
        />
      )}

    </div>
  );
}