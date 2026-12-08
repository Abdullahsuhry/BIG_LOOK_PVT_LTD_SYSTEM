"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FileText,
  Mail,
  MessageCircle,
  Printer,
  Send,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";

interface OrderBillModalProps {
  orderId: number;
  onClose: () => void;
  allowOnlineDispatch?: boolean;
  defaultFormat?: "a4" | "thermal";
}

export default function OrderBillModal({
  orderId,
  onClose,
  allowOnlineDispatch = true,
  defaultFormat = "a4",
}: OrderBillModalProps) {
  const [bill, setBill] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [format, setFormat] = useState<"a4" | "thermal">(defaultFormat);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [copiedWa, setCopiedWa] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadBill() {
      setLoading(true);
      setError(null);
      try {
        const data = await apiRequest(`/orders/${orderId}/bill`);
        if (!active) return;
        setBill(data);
        setRecipientEmail(data.customer?.email || "");
        setRecipientPhone(data.customer?.phone || "");
      } catch (err: any) {
        if (!active) return;
        setError(err.message || "Failed to generate order bill.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadBill();
    return () => {
      active = false;
    };
  }, [orderId]);

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientEmail.trim()) {
      setStatusBanner({ text: "Please enter a recipient email address.", type: "error" });
      return;
    }
    setSendingEmail(true);
    setStatusBanner(null);
    try {
      const res = await apiRequest(`/orders/${orderId}/send-bill-email`, {
        method: "POST",
        body: JSON.stringify({ email: recipientEmail.trim() }),
      });
      setStatusBanner({
        text: res.message || `Digital bill emailed to ${recipientEmail.trim()}.`,
        type: "success",
      });
    } catch (err: any) {
      setStatusBanner({ text: err.message || "Email dispatch failed.", type: "error" });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingWhatsApp(true);
    setStatusBanner(null);
    try {
      const res = await apiRequest(`/orders/${orderId}/send-bill-whatsapp`, {
        method: "POST",
        body: JSON.stringify({ phone: recipientPhone.trim() || undefined }),
      });
      if (!res.cloud_dispatched && res.whatsapp_link) {
        window.open(res.whatsapp_link, "_blank", "noopener,noreferrer");
      }
      setStatusBanner({
        text: res.cloud_dispatched
          ? res.message
          : `WhatsApp bill opened for ${res.whatsapp_phone ? "+" + res.whatsapp_phone : "contact"}.`,
        type: "success",
      });
    } catch (err: any) {
      setStatusBanner({ text: err.message || "WhatsApp send failed.", type: "error" });
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const handleCopyWhatsAppText = async () => {
    if (!bill?.whatsapp_message) return;
    try {
      await navigator.clipboard.writeText(bill.whatsapp_message);
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      // ignore clipboard fallback
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-slate-50 rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[94vh] flex flex-col">
        {/* Top Modal Action Bar (Hidden on Print) */}
        <div className="no-print bg-navy-950 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-navy-800">
          <div className="flex items-center space-x-3">
            <FileText className="w-5 h-5 text-gold-400" />
            <div>
              <h3 className="font-extrabold text-sm sm:text-base">
                Customer Bill &amp; Digital Dispatch
              </h3>
              <p className="text-[11px] text-slate-400">
                {bill ? `${bill.invoice_number} • Order #${bill.order_number}` : "Loading invoice data..."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Format Switcher */}
            <div className="bg-navy-900 p-1 rounded-lg border border-navy-700 flex text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setFormat("a4")}
                className={`px-2.5 py-1 rounded transition ${
                  format === "a4" ? "bg-gold-500 text-navy-950" : "text-slate-300 hover:text-white"
                }`}
              >
                A4 Invoice
              </button>
              <button
                type="button"
                onClick={() => setFormat("thermal")}
                className={`px-2.5 py-1 rounded transition ${
                  format === "thermal" ? "bg-gold-500 text-navy-950" : "text-slate-300 hover:text-white"
                }`}
              >
                80mm Slip
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={!bill}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition"
            >
              <Printer className="w-4 h-4" />
              <span>Print Offline</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-slate-300 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {loading ? (
            <div className="py-16 text-center text-slate-500 text-xs font-medium">
              Generating itemized customer bill...
            </div>
          ) : error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : (
            <>
              {/* Online Send Panel: Email + WhatsApp */}
              {allowOnlineDispatch && (
                <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Email Dispatch Card */}
                  <form
                    onSubmit={handleSendEmail}
                    className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center space-x-2 text-xs font-bold text-navy-950">
                      <Mail className="w-4 h-4 text-blue-600" />
                      <span>Send Online via Email</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        placeholder="customer@example.com"
                        className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-navy-900"
                      />
                      <button
                        type="submit"
                        disabled={sendingEmail}
                        className="px-3.5 py-2 bg-navy-950 hover:bg-navy-900 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 transition shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{sendingEmail ? "Sending..." : "Email Bill"}</span>
                      </button>
                    </div>
                  </form>

                  {/* WhatsApp Dispatch Card */}
                  <form
                    onSubmit={handleSendWhatsApp}
                    className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-xs font-bold text-navy-950">
                        <MessageCircle className="w-4 h-4 text-emerald-600" />
                        <span>Send Online via WhatsApp (+94)</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyWhatsAppText}
                        className="text-[11px] font-bold text-slate-500 hover:text-navy-950 flex items-center space-x-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedWa ? "Copied!" : "Copy Text"}</span>
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        placeholder="e.g. 0771234567 or +94771234567"
                        className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <button
                        type="submit"
                        disabled={sendingWhatsApp}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 transition shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{sendingWhatsApp ? "Preparing..." : "WhatsApp"}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Dispatch Feedback Banner */}
              {statusBanner && (
                <div
                  className={`no-print p-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
                    statusBanner.type === "success"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-rose-50 text-rose-800 border border-rose-200"
                  }`}
                >
                  <span className="flex items-center space-x-2">
                    {statusBanner.type === "success" ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span>{statusBanner.text}</span>
                  </span>
                  <button type="button" onClick={() => setStatusBanner(null)} className="font-bold px-2">
                    ×
                  </button>
                </div>
              )}

              {/* PRINTABLE DOCUMENT SURFACE */}
              {format === "a4" ? (
                <div className="print-only-a4 bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6 text-navy-950">
                  {/* Invoice Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
                    <div>
                      <BrandLogo size="sm" lightText={false} />
                      <p className="text-[11px] text-slate-500 mt-2">{bill.company.address}</p>
                      <p className="text-[11px] text-slate-500">
                        Tel: {bill.company.phone} &bull; VAT Reg: {bill.company.vat_reg}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-gold-600">
                        Commercial Tax Invoice / Official Bill
                      </span>
                      <h2 className="text-xl font-black text-navy-950 mt-0.5">{bill.invoice_number}</h2>
                      <p className="text-xs text-slate-500">Order Ref: #{bill.order_number}</p>
                      <p className="text-xs text-slate-500">
                        Date: {bill.created_at ? new Date(bill.created_at).toLocaleString() : "N/A"}
                      </p>
                      <span
                        className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          bill.payment_status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {bill.payment_status} ({bill.payment_method?.replace(/_/g, " ")})
                      </span>
                    </div>
                  </div>

                  {/* Customer Block */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Billed To</p>
                      <p className="font-extrabold text-navy-950 text-sm mt-0.5">{bill.customer.name}</p>
                      <p className="text-slate-600 mt-0.5">{bill.customer.address}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Customer Contact
                      </p>
                      <p className="text-slate-700 font-semibold mt-0.5">{bill.customer.email || "No email"}</p>
                      <p className="text-slate-600 font-mono">{bill.customer.phone || "No phone"}</p>
                    </div>
                  </div>

                  {/* Items Table */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                        <tr>
                          <th className="p-3 w-10">#</th>
                          <th className="p-3">Product Description</th>
                          <th className="p-3 text-center">Qty</th>
                          <th className="p-3 text-right">Unit Price (LKR)</th>
                          <th className="p-3 text-right">Line Total (LKR)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bill.items.map((it: any) => (
                          <tr key={it.line_no}>
                            <td className="p-3 text-slate-400 font-mono">{it.line_no}</td>
                            <td className="p-3">
                              <p className="font-bold text-navy-950">{it.product_name}</p>
                              <span className="text-[10px] text-slate-400 font-mono">{it.sku}</span>
                            </td>
                            <td className="p-3 text-center font-bold">{it.quantity}</td>
                            <td className="p-3 text-right">Rs. {it.unit_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                            <td className="p-3 text-right font-bold text-navy-950">
                              Rs. {it.total_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Financials Footer */}
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-2">
                    <div className="text-[11px] text-slate-500 max-w-sm space-y-1">
                      <p className="font-bold text-navy-950">Terms &amp; Return Policy</p>
                      <p>
                        Goods sold in undamaged factory condition may be exchanged within 7 days upon presenting this invoice.
                      </p>
                      {bill.notes && (
                        <p className="text-slate-600 pt-1">
                          <strong>Notes:</strong> {bill.notes}
                        </p>
                      )}
                    </div>

                    <div className="w-full sm:w-72 bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal:</span>
                        <span>Rs. {bill.financials.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                      </div>
                      {bill.financials.discount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Discount:</span>
                          <span>- Rs. {bill.financials.discount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      {bill.financials.tax_amount > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>VAT / Tax:</span>
                          <span>Rs. {bill.financials.tax_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      {bill.financials.delivery_fee > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>Delivery Fee:</span>
                          <span>Rs. {bill.financials.delivery_fee.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-black text-base text-navy-950 border-t border-slate-200 pt-2">
                        <span>Total Bill:</span>
                        <span>Rs. {bill.financials.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>Amount Paid:</span>
                        <span>Rs. {bill.financials.amount_paid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-rose-700 font-bold">
                        <span>Balance Due:</span>
                        <span>Rs. {bill.financials.balance_due.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* 80mm Thermal Slip Mode */
                <div className="print-only-receipt max-w-xs mx-auto bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 text-navy-950 text-xs">
                  <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-0.5">
                    <h2 className="font-black text-base tracking-wider">{bill.company.name}</h2>
                    <p className="text-[10px] text-slate-500">{bill.company.address}</p>
                    <p className="text-[10px] text-slate-500">{bill.company.phone}</p>
                    <p className="text-[10px] font-mono font-bold pt-1">{bill.invoice_number}</p>
                    <p className="text-[10px] text-slate-500">Order: #{bill.order_number}</p>
                    <p className="text-[10px] text-slate-500">
                      {bill.created_at ? new Date(bill.created_at).toLocaleString() : ""}
                    </p>
                  </div>

                  <div className="text-[11px] border-b border-dashed border-slate-300 pb-2">
                    <p className="font-bold">Customer: {bill.customer.name}</p>
                    {bill.customer.phone && <p className="font-mono text-[10px]">{bill.customer.phone}</p>}
                  </div>

                  <div className="divide-y divide-dashed divide-slate-200 space-y-1.5">
                    {bill.items.map((it: any) => (
                      <div key={it.line_no} className="pt-1.5 flex justify-between gap-2">
                        <div>
                          <p className="font-bold">{it.product_name}</p>
                          <p className="text-[10px] text-slate-500">
                            {it.quantity} × Rs. {it.unit_price.toLocaleString()}
                          </p>
                        </div>
                        <span className="font-bold shrink-0">Rs. {it.total_price.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-2.5 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span>Rs. {bill.financials.subtotal.toLocaleString()}</span>
                    </div>
                    {bill.financials.discount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Discount:</span>
                        <span>- Rs. {bill.financials.discount.toLocaleString()}</span>
                      </div>
                    )}
                    {bill.financials.delivery_fee > 0 && (
                      <div className="flex justify-between">
                        <span>Delivery:</span>
                        <span>Rs. {bill.financials.delivery_fee.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-black text-sm border-t border-slate-300 pt-1">
                      <span>NET TOTAL:</span>
                      <span>Rs. {bill.financials.total_amount.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span>Paid ({bill.payment_status}):</span>
                      <span>Rs. {bill.financials.amount_paid.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="text-center border-t border-dashed border-slate-300 pt-2 text-[10px] text-slate-500">
                    <p>Thank you for choosing SKY FASHION!</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
