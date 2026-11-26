"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { 
  Building2, 
  User, 
  Mail, 
  Lock, 
  Phone, 
  MapPin, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,
  Briefcase
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { apiRequest, setAuthToken, setCurrentUser } from "@/lib/api";

const SRI_LANKA_DISTRICTS = [
  "Colombo", "Gampaha", "Kalutara", "Kandy", "Matale", "Nuwara Eliya",
  "Galle", "Matara", "Hambantota", "Jaffna", "Kilinochchi", "Mannar",
  "Vavuniya", "Mullaitivu", "Batticaloa", "Ampara", "Trincomalee",
  "Kurunegala", "Puttalam", "Anuradhapura", "Polonnaruwa", "Badulla",
  "Monaragala", "Ratnapura", "Kegalle"
];

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Account Type: RETAIL or DEALER
  const [customerType, setCustomerType] = useState<"RETAIL" | "DEALER">("RETAIL");

  useEffect(() => {
    const type = searchParams.get("type");
    if (type?.toUpperCase() === "DEALER") {
      setCustomerType("DEALER");
    }
  }, [searchParams]);

  // Form Fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+94 ");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  // Dealer Specific Fields
  const [businessName, setBusinessName] = useState("");
  const [businessRegNo, setBusinessRegNo] = useState("");
  const [taxNo, setTaxNo] = useState("");

  // Delivery Address Fields
  const [streetAddress, setStreetAddress] = useState("");
  const [city, setCity] = useState("Colombo 03");
  const [district, setDistrict] = useState("Colombo");

  // Status & Feedback
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      setLoading(false);
      return;
    }

    try {
      await apiRequest("/customers/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          full_name: fullName,
          phone,
          customer_type: customerType,
          business_name: customerType === "DEALER" ? businessName : null,
          business_reg_no: customerType === "DEALER" ? businessRegNo : null,
          tax_no: customerType === "DEALER" ? taxNo : null,
          address: {
            recipient_name: fullName,
            phone,
            street_address: streetAddress,
            city,
            district,
            label: customerType === "DEALER" ? "Commercial HQ" : "Primary Residence",
            is_default: true
          }
        })
      });

      // Route immediately to login for 2FA OTP verification
      router.push(`/login?registered=true&email=${encodeURIComponent(email)}`);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "Failed to register account.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-premium p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-600 shadow-sm">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold text-navy-950">Registration Complete!</h2>
            <p className="text-sm text-slate-600">
              {customerType === "DEALER" 
                ? "Your wholesale dealership application has been submitted for administrator verification. We will notify you once approved."
                : "Your customer account has been created successfully. You can now log in to start ordering."}
            </p>
          </div>
          <div className="pt-4">
            <Link
              href="/login"
              className="w-full py-3 px-6 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-sm tracking-wide transition-all shadow-md inline-flex items-center justify-center space-x-2"
            >
              <span>Proceed to Login</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-premium p-8 space-y-6">
        
        {/* Header Brand */}
        <div className="text-center flex flex-col items-center">
          <BrandLogo size="lg" orientation="vertical" lightText={false} />
          <h2 className="text-xl font-extrabold text-navy-950 mt-3">Create an Account</h2>
          <p className="text-xs text-slate-500">Join BIG LOOK PVT LTD for premium apparel and island-wide distribution</p>
        </div>

        {/* Account Type Selector */}
        <div className="flex rounded-lg bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setCustomerType("RETAIL")}
            className={`flex-1 py-2.5 rounded-md transition-all flex items-center justify-center space-x-2 ${
              customerType === "RETAIL" ? "bg-white text-navy-950 shadow-sm font-bold" : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <User className="w-4 h-4 text-gold-500" />
            <span>Retail Customer</span>
          </button>
          <button
            type="button"
            onClick={() => setCustomerType("DEALER")}
            className={`flex-1 py-2.5 rounded-md transition-all flex items-center justify-center space-x-2 ${
              customerType === "DEALER" ? "bg-navy-900 text-gold-400 shadow-sm font-bold" : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Briefcase className="w-4 h-4 text-gold-400" />
            <span>B2B Wholesale Dealer</span>
          </button>
        </div>

        {/* Notification Alerts */}
        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start space-x-2.5 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {customerType === "DEALER" && (
          <div className="p-3.5 bg-gold-50 border border-gold-200 rounded-lg text-xs text-navy-950 leading-relaxed">
            <strong>B2B Wholesale Policy:</strong> Dealership applications require business registration verification. Once approved by our sales management team, wholesale tier pricing and bulk ordering will be enabled.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Section 1: Contact Details */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider pb-1 border-b border-slate-100">
              1. Personal & Contact Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Kamal Perera"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="kamal@example.lk"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Phone Number (Sri Lanka) *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 77 123 4567"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Dealer Specifics */}
          {customerType === "DEALER" && (
            <div className="space-y-4 pt-2">
              <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider pb-1 border-b border-slate-100">
                2. Business Registration Details
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Registered Business Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Lanka Garments & Retail Pvt Ltd"
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Business Registration (BR) No *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessRegNo}
                    onChange={(e) => setBusinessRegNo(e.target.value)}
                    placeholder="PV-102938"
                    className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  TIN / Tax Identification No (Optional)
                </label>
                <input
                  type="text"
                  value={taxNo}
                  onChange={(e) => setTaxNo(e.target.value)}
                  placeholder="TIN-90823412"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Section 3: Delivery Address */}
          <div className="space-y-4 pt-2">
            <h3 className="text-xs font-bold text-navy-900 uppercase tracking-wider pb-1 border-b border-slate-100">
              {customerType === "DEALER" ? "3. Commercial HQ / Warehouse Address" : "2. Primary Delivery Address"}
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Street Address *
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="text"
                  required
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  placeholder="145 Main Street, Colombo 03"
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  City / Town *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Colombo 03"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  District (Sri Lanka) *
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-navy-900 focus:outline-none bg-white"
                >
                  {SRI_LANKA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-sm tracking-wide transition-all shadow-md flex items-center justify-center space-x-2"
          >
            {loading ? (
              <span>Creating Account...</span>
            ) : (
              <>
                <span>{customerType === "DEALER" ? "Submit Wholesale Dealership Application" : "Create Customer Account"}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-navy-900 hover:underline">
            Sign In Here
          </Link>
        </div>

      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-navy-900"></div>
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
