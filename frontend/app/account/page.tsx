"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { 
  User, 
  Package, 
  MapPin, 
  ShieldCheck, 
  Building2, 
  CreditCard, 
  Truck, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  FileText, 
  Plus, 
  X, 
  Printer, 
  ExternalLink,
  Phone,
  Mail,
  DollarSign,
  Briefcase
} from "lucide-react";
import { apiRequest, getCurrentUser } from "@/lib/api";
import BrandLogo from "@/components/BrandLogo";

const SRI_LANKA_DISTRICTS = [
  "Colombo", "Gampaha", "Kalutara", "Kandy", "Matale", "Nuwara Eliya",
  "Galle", "Matara", "Hambantota", "Jaffna", "Kilinochchi", "Mannar",
  "Vavuniya", "Mullaitivu", "Batticaloa", "Ampara", "Trincomalee",
  "Kurunegala", "Puttalam", "Anuradhapura", "Polonnaruwa", "Badulla",
  "Monaragala", "Ratnapura", "Kegalle"
];

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; step: number }> = {
  PENDING: { label: "Pending Verification", bg: "bg-amber-50 border-amber-200", text: "text-amber-800", step: 1 },
  CONFIRMED: { label: "Confirmed & Invoiced", bg: "bg-blue-50 border-blue-200", text: "text-blue-800", step: 2 },
  PROCESSING: { label: "Allocated & Cutting", bg: "bg-indigo-50 border-indigo-200", text: "text-indigo-800", step: 2 },
  PACKED: { label: "Manufactured & Packed", bg: "bg-purple-50 border-purple-200", text: "text-purple-800", step: 3 },
  READY_FOR_DISPATCH: { label: "Ready for Dispatch", bg: "bg-teal-50 border-teal-200", text: "text-teal-800", step: 3 },
  DISPATCHED: { label: "Dispatched to Logistics", bg: "bg-cyan-50 border-cyan-200", text: "text-cyan-800", step: 4 },
  IN_TRANSIT: { label: "Island-wide In Transit", bg: "bg-sky-50 border-sky-200", text: "text-sky-800", step: 4 },
  DELIVERED: { label: "Successfully Delivered", bg: "bg-emerald-50 border-emerald-200", text: "text-emerald-800", step: 5 },
  CANCELLED: { label: "Cancelled", bg: "bg-rose-50 border-rose-200", text: "text-rose-800", step: 0 }
};

export default function CustomerAccountPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [customerProfile, setCustomerProfile] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"orders" | "dealership" | "addresses" | "security">("orders");

  // Invoice & Receipt Modal
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<any | null>(null);

  // Add Address Modal
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState("Home Delivery");
  const [newAddrRecipient, setNewAddrRecipient] = useState("");
  const [newAddrPhone, setNewAddrPhone] = useState("+94 ");
  const [newAddrStreet, setNewAddrStreet] = useState("");
  const [newAddrCity, setNewAddrCity] = useState("Colombo 03");
  const [newAddrDistrict, setNewAddrDistrict] = useState("Colombo");
  const [newAddrPostal, setNewAddrPostal] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressFeedback, setAddressFeedback] = useState<string | null>(null);

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) {
      router.push("/login");
      return;
    }
    setCurrentUser(user);
    setNewAddrRecipient(user.full_name || "");
    setNewAddrPhone(user.phone || "+94 ");

    loadAccountData();
  }, []);

  const loadAccountData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Customer Profile
      try {
        const prof = await apiRequest("/customers/me");
        setCustomerProfile(prof);
      } catch (e) {
        console.warn("Could not fetch customer profile:", e);
      }

      // 2. Fetch Customer Orders
      try {
        const orderList = await apiRequest("/orders");
        setOrders(orderList);
      } catch (e) {
        console.warn("Could not fetch customer orders:", e);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddress(true);
    setAddressFeedback(null);
    try {
      await apiRequest("/customers/addresses", {
        method: "POST",
        body: JSON.stringify({
          label: newAddrLabel,
          recipient_name: newAddrRecipient,
          phone: newAddrPhone,
          street_address: newAddrStreet,
          city: newAddrCity,
          district: newAddrDistrict,
          postal_code: newAddrPostal || undefined,
          is_default: false
        })
      });
      setShowAddressModal(false);
      setAddressFeedback("New delivery address added successfully.");
      // Refresh customer profile
      const prof = await apiRequest("/customers/me");
      setCustomerProfile(prof);
    } catch (err: any) {
      setAddressFeedback(`Failed to save address: ${err.message}`);
    } finally {
      setSavingAddress(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-gold-400 border-t-transparent mb-4"></div>
        <p className="text-sm font-semibold">Synchronizing account and order history...</p>
      </div>
    );
  }

  const isDealer = customerProfile?.customer_type === "DEALER";
  const creditLimit = customerProfile?.credit_limit || 0;
  const balance = customerProfile?.outstanding_balance || 0;
  const availableCredit = Math.max(0, creditLimit - balance);
  const creditPercent = creditLimit > 0 ? Math.min(100, Math.round((balance / creditLimit) * 100)) : 0;

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Account Header Hero Card */}
        <div className="bg-navy-950 rounded-2xl p-6 sm:p-8 text-white border border-navy-800 shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-gold-500/10 to-transparent pointer-events-none"></div>
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="flex items-center space-x-5">
              <div className="w-16 h-16 rounded-2xl bg-navy-900 border-2 border-gold-400/80 p-0.5 flex items-center justify-center shadow-lg shrink-0">
                <img src="/logo.png" alt="Big Look" className="w-full h-full object-contain rounded-xl" />
              </div>
              <div>
                <div className="flex items-center space-x-3">
                  <h1 className="text-2xl font-black text-white">{currentUser?.full_name}</h1>
                  {isDealer ? (
                    customerProfile?.is_dealer_approved ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                        VERIFIED B2B DEALER
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40">
                        DEALER PENDING APPROVAL
                      </span>
                    )
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gold-400/20 text-gold-400 border border-gold-400/40">
                      RETAIL CUSTOMER
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-1.5">
                  <span className="flex items-center space-x-1.5">
                    <Mail className="w-3.5 h-3.5 text-gold-400" />
                    <span>{currentUser?.email}</span>
                  </span>
                  {currentUser?.phone && (
                    <span className="flex items-center space-x-1.5">
                      <Phone className="w-3.5 h-3.5 text-gold-400" />
                      <span>{currentUser?.phone}</span>
                    </span>
                  )}
                  {customerProfile?.business_name && (
                    <span className="flex items-center space-x-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-gold-400" />
                      <span>{customerProfile?.business_name}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Action Button */}
            <div className="flex items-center space-x-3">
              <Link
                href="/products"
                className="px-4 py-2.5 rounded-lg bg-gold-400 hover:bg-gold-500 text-navy-950 font-bold text-xs tracking-wider transition-all shadow-md flex items-center space-x-2"
              >
                <span>Browse Products</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Dealer Wholesale Financial Status Bar */}
          {isDealer && (
            <div className="mt-6 pt-6 border-t border-navy-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-navy-900/60 rounded-xl p-4 border border-navy-800">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Allocated Credit Limit</p>
                <p className="text-xl font-black text-white mt-1">LKR {creditLimit.toLocaleString()}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Wholesale 30-day payment term</p>
              </div>
              <div className="bg-navy-900/60 rounded-xl p-4 border border-navy-800">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Available Credit</p>
                <p className="text-xl font-black text-emerald-400 mt-1">LKR {availableCredit.toLocaleString()}</p>
                <div className="w-full bg-navy-800 rounded-full h-1.5 mt-2">
                  <div 
                    className="bg-emerald-400 h-1.5 rounded-full" 
                    style={{ width: `${100 - creditPercent}%` }}
                  ></div>
                </div>
              </div>
              <div className="bg-navy-900/60 rounded-xl p-4 border border-navy-800">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Outstanding Invoiced</p>
                <p className="text-xl font-black text-gold-400 mt-1">LKR {balance.toLocaleString()}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{creditPercent}% of credit line utilized</p>
              </div>
            </div>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 space-x-8 text-sm font-bold">
          <button
            onClick={() => setActiveTab("orders")}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors ${
              activeTab === "orders" 
                ? "border-navy-900 text-navy-950" 
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Package className="w-4 h-4 text-gold-500" />
            <span>My Orders ({orders.length})</span>
          </button>

          {isDealer && (
            <button
              onClick={() => setActiveTab("dealership")}
              className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors ${
                activeTab === "dealership" 
                  ? "border-navy-900 text-navy-950" 
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Briefcase className="w-4 h-4 text-gold-500" />
              <span>B2B Dealership Terms</span>
            </button>
          )}

          <button
            onClick={() => setActiveTab("addresses")}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors ${
              activeTab === "addresses" 
                ? "border-navy-900 text-navy-950" 
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <MapPin className="w-4 h-4 text-gold-500" />
            <span>Delivery Addresses ({customerProfile?.addresses?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab("security")}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition-colors ${
              activeTab === "security" 
                ? "border-navy-900 text-navy-950" 
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-gold-500" />
            <span>Account Security</span>
          </button>
        </div>

        {/* TAB 1: MY ORDERS */}
        {activeTab === "orders" && (
          <div className="space-y-6">
            {orders.length === 0 ? (
              <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 shadow-sm space-y-4">
                <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                  <Package className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-navy-950">No orders placed yet</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Explore our premium apparel catalog and place your first direct wholesale or retail order today.
                </p>
                <div>
                  <Link
                    href="/products"
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 text-xs font-bold transition-all"
                  >
                    <span>Browse Catalog</span>
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ) : (
              orders.map((ord) => {
                const cfg = STATUS_CONFIG[ord.order_status] || {
                  label: ord.order_status,
                  bg: "bg-slate-100 border-slate-200",
                  text: "text-slate-800",
                  step: 1
                };

                const trackingNum = ord.shipments?.[0]?.tracking_number;

                return (
                  <div key={ord.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
                    {/* Order Top Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                      <div>
                        <div className="flex items-center space-x-3">
                          <span className="font-extrabold text-base text-navy-950">
                            Order #{ord.order_number}
                          </span>
                          <span className={`text-xs px-3 py-1 rounded-full font-bold border ${cfg.bg} ${cfg.text}`}>
                            {cfg.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Placed on {new Date(ord.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} &bull; Payment Method: <strong className="uppercase">{ord.payment_method}</strong>
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Total Amount</p>
                        <p className="text-xl font-black text-navy-950">
                          LKR {parseFloat(ord.total_amount).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    {/* Order Progress Stepper */}
                    {ord.order_status !== "CANCELLED" && (
                      <div className="py-2">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                          <div className={`flex items-center space-x-1.5 ${cfg.step >= 1 ? "text-navy-950 font-bold" : ""}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] ${cfg.step >= 1 ? "bg-navy-900 text-gold-400" : "bg-slate-200"}`}>1</div>
                            <span>Received</span>
                          </div>
                          <div className="flex-1 h-0.5 bg-slate-200 mx-2">
                            <div className={`h-full ${cfg.step >= 2 ? "bg-navy-900" : "bg-transparent"}`}></div>
                          </div>
                          <div className={`flex items-center space-x-1.5 ${cfg.step >= 2 ? "text-navy-950 font-bold" : ""}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] ${cfg.step >= 2 ? "bg-navy-900 text-gold-400" : "bg-slate-200"}`}>2</div>
                            <span>Confirmed</span>
                          </div>
                          <div className="flex-1 h-0.5 bg-slate-200 mx-2">
                            <div className={`h-full ${cfg.step >= 3 ? "bg-navy-900" : "bg-transparent"}`}></div>
                          </div>
                          <div className={`flex items-center space-x-1.5 ${cfg.step >= 3 ? "text-navy-950 font-bold" : ""}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] ${cfg.step >= 3 ? "bg-navy-900 text-gold-400" : "bg-slate-200"}`}>3</div>
                            <span>Packed</span>
                          </div>
                          <div className="flex-1 h-0.5 bg-slate-200 mx-2">
                            <div className={`h-full ${cfg.step >= 4 ? "bg-navy-900" : "bg-transparent"}`}></div>
                          </div>
                          <div className={`flex items-center space-x-1.5 ${cfg.step >= 4 ? "text-navy-950 font-bold" : ""}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] ${cfg.step >= 4 ? "bg-navy-900 text-gold-400" : "bg-slate-200"}`}>4</div>
                            <span>Dispatched</span>
                          </div>
                          <div className="flex-1 h-0.5 bg-slate-200 mx-2">
                            <div className={`h-full ${cfg.step >= 5 ? "bg-emerald-600" : "bg-transparent"}`}></div>
                          </div>
                          <div className={`flex items-center space-x-1.5 ${cfg.step >= 5 ? "text-emerald-700 font-bold" : ""}`}>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] ${cfg.step >= 5 ? "bg-emerald-600 text-white" : "bg-slate-200"}`}>5</div>
                            <span>Delivered</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Items List */}
                    <div className="border border-slate-100 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                          <tr>
                            <th className="py-2.5 px-4">Item Details</th>
                            <th className="py-2.5 px-4 text-center">Quantity</th>
                            <th className="py-2.5 px-4 text-right">Unit Price</th>
                            <th className="py-2.5 px-4 text-right">Line Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {ord.items?.map((item: any) => (
                            <tr key={item.id} className="hover:bg-slate-50/50">
                              <td className="py-3 px-4">
                                <p className="font-bold text-navy-950">{item.product?.name || `Product #${item.product_id}`}</p>
                                <p className="text-[11px] text-slate-400">SKU: {item.product?.sku || "SKU-PROD"}</p>
                              </td>
                              <td className="py-3 px-4 text-center font-bold text-slate-700">
                                {item.quantity} units
                              </td>
                              <td className="py-3 px-4 text-right font-medium text-slate-600">
                                LKR {parseFloat(item.unit_price).toLocaleString()}
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-navy-950">
                                LKR {(parseFloat(item.unit_price) * item.quantity).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Bottom Action Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                      <div className="text-xs text-slate-500">
                        {trackingNum ? (
                          <span className="flex items-center space-x-1.5 text-blue-700 font-semibold">
                            <Truck className="w-4 h-4 text-blue-600" />
                            <span>Waybill #{trackingNum}</span>
                          </span>
                        ) : (
                          <span>Standard Island-wide Road Freight (All 25 Districts)</span>
                        )}
                      </div>

                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => setSelectedInvoiceOrder(ord)}
                          className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all flex items-center space-x-1.5"
                        >
                          <FileText className="w-3.5 h-3.5 text-slate-600" />
                          <span>View Invoice</span>
                        </button>

                        <Link
                          href={`/tracking?tracking_number=${trackingNum || ord.order_number}`}
                          className="px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 text-xs font-bold transition-all flex items-center space-x-1.5"
                        >
                          <Truck className="w-3.5 h-3.5 text-gold-400" />
                          <span>Track Delivery</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: B2B DEALERSHIP TERMS */}
        {activeTab === "dealership" && isDealer && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
              <div>
                <h3 className="text-lg font-extrabold text-navy-950">Commercial Dealership Profile</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Registered wholesale partner terms and verified Sri Lankan commercial credentials.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Business / Trade Name</p>
                  <p className="text-sm font-black text-navy-950 mt-1">{customerProfile?.business_name || "N/A"}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Business Registration No</p>
                  <p className="text-sm font-black text-navy-950 mt-1">{customerProfile?.business_reg_no || "PV/102938"}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Inland Revenue / Tax VAT No</p>
                  <p className="text-sm font-black text-navy-950 mt-1">{customerProfile?.tax_no || "VAT-9201948"}</p>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-gold-50 border border-gold-200 space-y-2">
                <h4 className="text-xs font-bold text-navy-950 uppercase tracking-wider flex items-center space-x-1.5">
                  <CheckCircle2 className="w-4 h-4 text-gold-600" />
                  <span>Wholesale Tier Privileges Activated</span>
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed">
                  As an authenticated dealer, wholesale volume tier discounts (up to 30% below retail MSRP) are applied automatically to your cart at checkout. Delivery priority is assigned directly from our Biyagama central manufacturing warehouse.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SAVED DELIVERY ADDRESSES */}
        {activeTab === "addresses" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-navy-950">Saved Delivery Addresses</h3>
                <p className="text-xs text-slate-500">Destination addresses for island-wide road freight logistics</p>
              </div>
              <button
                onClick={() => setShowAddressModal(true)}
                className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-xs tracking-wider transition-all shadow-sm flex items-center space-x-1.5"
              >
                <Plus className="w-4 h-4 text-gold-400" />
                <span>Add New Address</span>
              </button>
            </div>

            {addressFeedback && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{addressFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {customerProfile?.addresses?.map((addr: any) => (
                <div key={addr.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 relative">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
                        <MapPin className="w-4 h-4 text-gold-600" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-navy-950">{addr.label || "Delivery Destination"}</h4>
                        <p className="text-[11px] text-slate-400">District: {addr.district}</p>
                      </div>
                    </div>
                    {addr.is_default && (
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-gold-400/20 text-gold-700 rounded border border-gold-400/40">
                        DEFAULT
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-navy-950">{addr.recipient_name}</p>
                    <p>{addr.street_address}</p>
                    <p>{addr.city}, {addr.district} {addr.postal_code ? `(${addr.postal_code})` : ""}</p>
                    <p className="text-slate-400 pt-1">Phone: {addr.phone}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: ACCOUNT SECURITY */}
        {activeTab === "security" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <h3 className="text-lg font-extrabold text-navy-950">Security & Authentication</h3>
            
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-3 text-xs text-slate-700">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-navy-950">Enterprise Cryptographic Authentication</p>
                <p className="mt-0.5 text-slate-600">
                  Your account is protected by argon2-grade salted password hashing, JWT authorization tokens, and authenticated Google SMTP OTP dispatch.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-navy-950">First-Login Verification Status</p>
                <p className="text-slate-500">Account successfully authenticated & activated</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                Active & Verified
              </span>
            </div>
          </div>
        )}

      </div>

      {/* MODAL: VIEW PRINTABLE INVOICE / RECEIPT */}
      {selectedInvoiceOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <BrandLogo size="sm" lightText={false} />
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-navy-950 font-bold text-xs flex items-center space-x-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>
                <button
                  onClick={() => setSelectedInvoiceOrder(null)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Invoice Meta */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">Tax Invoice / Commercial Receipt</p>
                <p className="text-base font-black text-navy-950">INV-{selectedInvoiceOrder.order_number}</p>
                <p className="text-slate-500">Date: {new Date(selectedInvoiceOrder.created_at).toLocaleDateString()}</p>
                <p className="text-slate-500">Status: <strong className="text-navy-950">{selectedInvoiceOrder.order_status}</strong></p>
              </div>
              <div className="text-right">
                <p className="text-slate-400 uppercase tracking-wider font-semibold text-[10px]">Issued By</p>
                <p className="font-extrabold text-navy-950">BIG LOOK PVT LTD</p>
                <p className="text-slate-500">124 Industrial Zone, Biyagama</p>
                <p className="text-slate-500">VAT Reg: LK-928172630</p>
              </div>
            </div>

            {/* Bill To */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-600">
              <p className="font-bold text-navy-950 mb-0.5">Billed & Shipped To:</p>
              <p className="font-semibold">{currentUser?.full_name}</p>
              <p>{currentUser?.email} &bull; {currentUser?.phone}</p>
            </div>

            {/* Items Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-center">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedInvoiceOrder.items?.map((it: any) => (
                    <tr key={it.id}>
                      <td className="py-2.5 px-3 font-semibold text-navy-950">
                        {it.product?.name || `Product #${it.product_id}`}
                      </td>
                      <td className="py-2.5 px-3 text-center">{it.quantity}</td>
                      <td className="py-2.5 px-3 text-right">LKR {parseFloat(it.unit_price).toLocaleString()}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-navy-950">
                        LKR {(parseFloat(it.unit_price) * it.quantity).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Grand Total */}
            <div className="border-t border-slate-200 pt-4 flex justify-between items-center text-sm">
              <span className="font-bold text-slate-600">Invoice Total Due (LKR):</span>
              <span className="text-xl font-black text-navy-950">
                LKR {parseFloat(selectedInvoiceOrder.total_amount).toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD DELIVERY ADDRESS */}
      {showAddressModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-navy-950">Add Island Delivery Destination</h3>
              <button onClick={() => setShowAddressModal(false)} className="text-slate-400 hover:text-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAddress} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Destination Label</label>
                <input
                  type="text"
                  required
                  value={newAddrLabel}
                  onChange={(e) => setNewAddrLabel(e.target.value)}
                  placeholder="e.g. Primary Residence / Branch Store / Commercial HQ"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Recipient Name</label>
                  <input
                    type="text"
                    required
                    value={newAddrRecipient}
                    onChange={(e) => setNewAddrRecipient(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    required
                    value={newAddrPhone}
                    onChange={(e) => setNewAddrPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Street Address</label>
                <input
                  type="text"
                  required
                  value={newAddrStreet}
                  onChange={(e) => setNewAddrStreet(e.target.value)}
                  placeholder="Street and building number"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">City / Town</label>
                  <input
                    type="text"
                    required
                    value={newAddrCity}
                    onChange={(e) => setNewAddrCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sri Lanka District</label>
                  <select
                    value={newAddrDistrict}
                    onChange={(e) => setNewAddrDistrict(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-navy-900 font-semibold"
                  >
                    {SRI_LANKA_DISTRICTS.map((dist) => (
                      <option key={dist} value={dist}>{dist}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingAddress}
                className="w-full py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold transition-all shadow-md mt-2"
              >
                {savingAddress ? "Saving Address..." : "Save Delivery Address"}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
