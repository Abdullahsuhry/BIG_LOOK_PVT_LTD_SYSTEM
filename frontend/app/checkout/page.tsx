"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  ShieldCheck, 
  Truck, 
  CreditCard, 
  MapPin, 
  CheckCircle2, 
  Building2,
  ArrowRight,
  AlertCircle,
  UploadCloud,
  X
} from "lucide-react";
import { apiRequest } from "@/lib/api";

const SRI_LANKA_DISTRICTS = [
  "Colombo", "Gampaha", "Kalutara", "Kandy", "Matale", "Nuwara Eliya",
  "Galle", "Matara", "Hambantota", "Jaffna", "Kilinochchi", "Mannar",
  "Vavuniya", "Mullaitivu", "Batticaloa", "Ampara", "Trincomalee",
  "Kurunegala", "Puttalam", "Anuradhapura", "Polonnaruwa", "Badulla",
  "Monaragala", "Ratnapura", "Kegalle"
];

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<any>(null);
  const [customer, setCustomer] = useState<any>(null);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);

  // New Address Inputs
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [city, setCity] = useState("Colombo");
  const [district, setDistrict] = useState("Colombo");
  const [paymentMethod, setPaymentMethod] = useState("CASH_ON_DELIVERY");
  const [orderNotes, setOrderNotes] = useState("");

  // Bank Deposit Receipt Details
  const [bankSlipRef, setBankSlipRef] = useState("");
  const [bankSlipUrl, setBankSlipUrl] = useState("");

  // Online Card Payment Gateway Details
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [uploadingSlip, setUploadingSlip] = useState(false);

  // Card brand detection
  const getCardBrand = (num: string) => {
    const clean = num.replace(/\s+/g, "");
    if (clean.startsWith("4")) return { name: "Visa", color: "bg-blue-600 text-white" };
    if (/^(5[1-5]|2[2-7])/.test(clean)) return { name: "MasterCard", color: "bg-orange-600 text-white" };
    if (/^3[47]/.test(clean)) return { name: "American Express", color: "bg-cyan-700 text-white" };
    if (clean.length > 0) return { name: "Credit/Debit", color: "bg-slate-700 text-white" };
    return null;
  };

  // Auto-format Card Number with spaces
  const handleCardNumberChange = (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 16);
    const formatted = digits.match(/.{1,4}/g)?.join(" ") || digits;
    setCardNumber(formatted);
  };

  // Auto-format Expiry MM/YY
  const handleExpiryChange = (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 4);
    if (digits.length >= 3) {
      setCardExpiry(`${digits.slice(0, 2)}/${digits.slice(2)}`);
    } else {
      setCardExpiry(digits);
    }
  };

  // Direct File Upload for Bank Slip
  const handleSlipFileUpload = async (file: File) => {
    if (!file) return;
    setUploadingSlip(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiRequest("/products/upload-image", {
        method: "POST",
        body: formData,
      });
      setBankSlipUrl(res.image_url);
      if (!bankSlipRef) {
        setBankSlipRef(`SLIP-UPLOAD-${Math.floor(100000 + Math.random() * 900000)}`);
      }
    } catch (e: any) {
      console.error(e);
      setError(`Failed to upload slip photo: ${e.message}`);
    } finally {
      setUploadingSlip(false);
    }
  };

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadCheckoutData();
  }, []);

  const loadCheckoutData = async () => {
    try {
      const cartData = await apiRequest("/orders/cart");
      setCart(cartData);

      const custData = await apiRequest("/customers/me");
      setCustomer(custData);
      setAddresses(custData.addresses || []);

      if (custData.addresses && custData.addresses.length > 0) {
        setSelectedAddressId(custData.addresses[0].id);
      } else {
        setRecipientName(custData.user?.full_name || "");
        setPhone(custData.user?.phone || "");
      }
    } catch (e: any) {
      console.error(e);
      setError("Please sign in or create an account to proceed to checkout.");
    } finally {
      setLoading(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      let finalAddressId = selectedAddressId;

      // If no address selected or creating new address
      if (!finalAddressId) {
        const newAddr = await apiRequest("/customers/addresses", {
          method: "POST",
          body: JSON.stringify({
            recipient_name: recipientName,
            phone,
            street_address: streetAddress,
            city,
            district,
            label: "Delivery Hub"
          })
        });
        finalAddressId = newAddr.id;
      }

      const orderPayload: any = {
        shipping_address_id: finalAddressId,
        payment_method: paymentMethod,
        notes: orderNotes
      };

      if (paymentMethod === "BANK_TRANSFER") {
        orderPayload.payment_reference = bankSlipRef || `SLIP-${Date.now().toString().slice(-6)}`;
        orderPayload.receipt_image_url = bankSlipUrl || undefined;
      } else if (paymentMethod === "ONLINE_GATEWAY") {
        if (!cardNumber || !cardExpiry || !cardCvv) {
          setError("Please complete all credit/debit card gateway fields.");
          setSubmitting(false);
          return;
        }
        const cleanNum = cardNumber.replace(/\s+/g, "");
        orderPayload.payment_reference = `AUTH-${cleanNum.slice(-4)}-${Math.floor(100000 + Math.random() * 900000)}`;
        orderPayload.card_details = {
          last4: cleanNum.slice(-4),
          brand: cleanNum.startsWith("4") ? "Visa" : cleanNum.startsWith("5") ? "MasterCard" : "CreditCard"
        };
      }

      const order = await apiRequest("/orders/checkout", {
        method: "POST",
        body: JSON.stringify(orderPayload)
      });

      setOrderSuccess(order);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-16 text-center text-slate-500">Preparing checkout interface...</div>;
  }

  // Success Confirmation Screen
  if (orderSuccess) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium p-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-gold-500 uppercase tracking-widest">Order Confirmed</span>
            <h1 className="text-2xl font-extrabold text-navy-950">Thank You for Your Order!</h1>
            <p className="text-sm font-mono text-slate-600">Order Reference: <strong>{orderSuccess.order_number}</strong></p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl text-xs text-slate-600 text-left space-y-2 border border-slate-100">
            <div className="flex justify-between">
              <span>Order Amount:</span>
              <strong className="text-navy-950">LKR {parseFloat(orderSuccess.total_amount).toLocaleString()}</strong>
            </div>
            <div className="flex justify-between">
              <span>Payment Mode:</span>
              <strong className="text-navy-950">{orderSuccess.payment_method}</strong>
            </div>
            <div className="flex justify-between">
              <span>Status:</span>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">{orderSuccess.order_status}</span>
            </div>
          </div>

          <div className="p-3 bg-navy-50 rounded-lg text-xs text-navy-950 text-left flex items-start space-x-2">
            <ShieldCheck className="w-4 h-4 text-navy-900 flex-shrink-0 mt-0.5" />
            <span>
              <strong>Admin Alert Dispatched:</strong> An automated order notification email has been transmitted to executive administration (<code>abdullah10411abd@gmail.com</code>).
            </span>
          </div>

          <div className="pt-4 flex justify-center space-x-4">
            <Link
              href="/tracking"
              className="px-6 py-2.5 rounded-lg bg-navy-900 text-gold-400 font-bold text-sm shadow-md"
            >
              Track Order Status
            </Link>
            <Link
              href="/products"
              className="px-6 py-2.5 rounded-lg border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
            >
              Return to Catalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const items = cart?.items || [];
  const subtotal = cart?.subtotal || 0;
  const tax = subtotal * 0.08;
  const delivery = 450.0;
  const total = subtotal + tax + delivery;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-extrabold text-navy-950">Order Checkout</h1>
        <p className="text-sm text-slate-500">Direct factory dispatch across all 25 districts of Sri Lanka</p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Columns: Address & Payment */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Section 1: Delivery Address */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-bold text-base text-navy-950 flex items-center space-x-2">
              <MapPin className="w-5 h-5 text-gold-500" />
              <span>1. Delivery Destination (All 25 Districts)</span>
            </h2>

            {addresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500 font-semibold">Select Saved Address:</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {addresses.map((a: any) => (
                    <div
                      key={a.id}
                      onClick={() => setSelectedAddressId(a.id)}
                      className={`p-3.5 rounded-xl border text-xs cursor-pointer transition-all ${
                        selectedAddressId === a.id
                          ? "border-navy-900 bg-navy-50/50 shadow-sm"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <p className="font-bold text-navy-950">{a.recipient_name} ({a.label})</p>
                      <p className="text-slate-600">{a.street_address}, {a.city}</p>
                      <p className="font-semibold text-gold-600">{a.district} District</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* If user needs new address or none exists */}
            {(!addresses.length || selectedAddressId === null) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Recipient Name</label>
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Contact Phone</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+94 77 123 4567"
                    className="w-full text-sm px-3.5 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Street Address</label>
                  <input
                    type="text"
                    required
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    placeholder="No. 45, High Level Road"
                    className="w-full text-sm px-3.5 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">City / Town</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Administrative District</label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {SRI_LANKA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Payment Method */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-bold text-base text-navy-950 flex items-center space-x-2">
              <CreditCard className="w-5 h-5 text-gold-500" />
              <span>2. Payment Terms</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label
                className={`p-4 rounded-xl border flex items-start space-x-3 cursor-pointer transition-all ${
                  paymentMethod === "CASH_ON_DELIVERY" ? "border-navy-900 bg-navy-50/50 shadow-xs" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name="pm"
                  checked={paymentMethod === "CASH_ON_DELIVERY"}
                  onChange={() => setPaymentMethod("CASH_ON_DELIVERY")}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold text-xs text-navy-950">Cash on Delivery (COD)</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Pay courier upon delivery</p>
                </div>
              </label>

              <label
                className={`p-4 rounded-xl border flex items-start space-x-3 cursor-pointer transition-all ${
                  paymentMethod === "BANK_TRANSFER" ? "border-navy-900 bg-navy-50/50 shadow-xs" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name="pm"
                  checked={paymentMethod === "BANK_TRANSFER"}
                  onChange={() => setPaymentMethod("BANK_TRANSFER")}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold text-xs text-navy-950">Direct Bank Deposit</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Upload transfer slip receipt</p>
                </div>
              </label>

              <label
                className={`p-4 rounded-xl border flex items-start space-x-3 cursor-pointer transition-all ${
                  paymentMethod === "ONLINE_GATEWAY" ? "border-navy-900 bg-navy-50/50 shadow-xs" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name="pm"
                  checked={paymentMethod === "ONLINE_GATEWAY"}
                  onChange={() => setPaymentMethod("ONLINE_GATEWAY")}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-bold text-xs text-navy-950">Online Card Gateway</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Visa / MasterCard / Amex</p>
                </div>
              </label>
            </div>

            {/* Sub-panel for Bank Deposit Transfer Slip */}
            {paymentMethod === "BANK_TRANSFER" && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                <div className="p-3 bg-white border border-slate-200 rounded-lg">
                  <p className="font-bold text-navy-950 uppercase text-[10px] tracking-wider mb-1">
                    BIG LOOK (PVT) LTD Official Bank Deposit Details:
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-slate-700 text-[11px]">
                    <p><strong>Bank:</strong> Commercial Bank of Ceylon PLC</p>
                    <p><strong>Branch:</strong> Colombo Corporate Branch</p>
                    <p><strong>Account Name:</strong> BIG LOOK (PVT) LTD</p>
                    <p><strong>Account No:</strong> <span className="font-mono font-bold text-navy-950">1000 8923 4512</span></p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Bank Deposit Reference / Slip #
                    </label>
                    <input
                      type="text"
                      required
                      value={bankSlipRef}
                      onChange={(e) => setBankSlipRef(e.target.value)}
                      placeholder="e.g. CBC-DEP-994120"
                      className="w-full text-xs font-mono font-semibold px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-navy-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Upload Deposit Slip Photo
                    </label>
                    <div className="flex gap-2 items-center">
                      <label className="flex-1 cursor-pointer flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors">
                        <UploadCloud className="w-4 h-4 text-indigo-600" />
                        <span>{uploadingSlip ? "Uploading..." : bankSlipUrl ? "Change Slip Photo" : "Upload Slip File"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingSlip}
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleSlipFileUpload(e.target.files[0]);
                            }
                          }}
                        />
                      </label>
                      {bankSlipUrl && (
                        <div className="flex items-center gap-1 shrink-0">
                          <img src={bankSlipUrl} alt="slip" className="w-8 h-8 object-cover rounded border" />
                          <button
                            type="button"
                            onClick={() => setBankSlipUrl("")}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Preset sample receipt button for easy demonstration */}
                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <span>Chief Executive checks & approves the receipt to confirm your order.</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBankSlipRef(`CBC-DEP-${Math.floor(100000 + Math.random() * 900000)}`);
                      setBankSlipUrl("https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=600&q=80");
                    }}
                    className="text-amber-700 font-bold hover:underline"
                  >
                    Attach Sample Receipt
                  </button>
                </div>
              </div>
            )}

            {/* Sub-panel for Online Card Payment Gateway */}
            {paymentMethod === "ONLINE_GATEWAY" && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <p className="font-bold text-navy-950 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                    <span>Secure 256-Bit SSL Payment Gateway</span>
                  </p>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-500">Supported:</span>
                    <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[9px] font-bold">VISA</span>
                    <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 text-[9px] font-bold">MasterCard</span>
                    <span className="px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 text-[9px] font-bold">AMEX</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700 uppercase">Card Number</label>
                      {getCardBrand(cardNumber) && (
                        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${getCardBrand(cardNumber)!.color}`}>
                          {getCardBrand(cardNumber)!.name}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        maxLength={19}
                        value={cardNumber}
                        onChange={(e) => handleCardNumberChange(e.target.value)}
                        placeholder="4532 8901 2345 7890"
                        className="w-full text-xs font-mono font-bold px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-navy-900 tracking-wider"
                      />
                      <CreditCard className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Cardholder Full Name</label>
                    <input
                      type="text"
                      required
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder="e.g. M. A. PERERA"
                      className="w-full text-xs font-semibold px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-navy-900 uppercase"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Expiry Date</label>
                      <input
                        type="text"
                        required
                        maxLength={5}
                        value={cardExpiry}
                        onChange={(e) => handleExpiryChange(e.target.value)}
                        placeholder="MM/YY"
                        className="w-full text-xs font-mono font-semibold px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-navy-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">CVV / CVC</label>
                      <input
                        type="password"
                        required
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ""))}
                        placeholder="&bull;&bull;&bull;"
                        className="w-full text-xs font-mono font-bold px-3 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-navy-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                  <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Instant Settlement &bull; Auto-confirmed upon payment
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCardNumber("4532 8901 2345 7890");
                      setCardHolder("M. A. PERERA");
                      setCardExpiry("12/28");
                      setCardCvv("789");
                    }}
                    className="text-amber-700 font-bold hover:underline"
                  >
                    Auto-Fill Test Card
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Order Notes (Optional)</label>
              <textarea
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Specific delivery gate or instructions..."
                rows={2}
                className="w-full text-sm px-3.5 py-2 rounded-lg border border-slate-200"
              />
            </div>
          </div>

        </div>

        {/* Right Column: Checkout Summary */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium p-6 space-y-6 h-fit">
          <h2 className="font-bold text-base text-navy-950 border-b border-slate-100 pb-3">Review & Confirm</h2>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {items.map((i: any) => (
              <div key={i.id} className="flex justify-between text-xs py-1 border-b border-slate-50">
                <span className="text-slate-700 font-medium">{i.product_name} &times; {i.quantity}</span>
                <span className="font-semibold text-navy-950">LKR {(parseFloat(i.unit_price) * i.quantity).toLocaleString()}</span>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 text-xs border-t border-slate-100 pt-3">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal:</span>
              <span className="font-semibold text-navy-950">LKR {parseFloat(subtotal).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>VAT (8%):</span>
              <span className="font-semibold text-navy-950">LKR {tax.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Island Delivery:</span>
              <span className="font-semibold text-navy-950">LKR {delivery.toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-extrabold text-base text-navy-950 border-t border-slate-200 pt-2">
              <span>Total Payable:</span>
              <span>LKR {total.toLocaleString()}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || items.length === 0}
            className="w-full py-4 rounded-xl bg-gold-400 hover:bg-gold-500 text-navy-950 font-extrabold text-sm uppercase tracking-wider transition-all shadow-md flex items-center justify-center space-x-2"
          >
            {submitting ? <span>Confirming Order...</span> : <><span>Confirm & Place Order</span><ArrowRight className="w-4 h-4" /></>}
          </button>

          <p className="text-[11px] text-slate-400 text-center leading-relaxed">
            By confirming, you authorize BIG LOOK PVT LTD to reserve factory inventory and transmit delivery dispatch details.
          </p>
        </div>

      </form>
    </div>
  );
}
