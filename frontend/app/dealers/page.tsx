"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  Building2, 
  ShieldCheck, 
  FileText, 
  CheckCircle2, 
  ArrowRight,
  AlertCircle
} from "lucide-react";
import { apiRequest } from "@/lib/api";

const SRI_LANKA_DISTRICTS = [
  "Colombo", "Gampaha", "Kalutara", "Kandy", "Matale", "Nuwara Eliya",
  "Galle", "Matara", "Hambantota", "Jaffna", "Kilinochchi", "Mannar",
  "Vavuniya", "Mullaitivu", "Batticaloa", "Ampara", "Trincomalee",
  "Kurunegala", "Puttalam", "Anuradhapura", "Polonnaruwa", "Badulla",
  "Monaragala", "Ratnapura", "Kegalle"
];

export default function DealersApplicationPage() {
  const router = useRouter();

  const [businessName, setBusinessName] = useState("");
  const [businessRegNo, setBusinessRegNo] = useState("");
  const [taxNo, setTaxNo] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [city, setCity] = useState("Colombo");
  const [district, setDistrict] = useState("Colombo");

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await apiRequest("/customers/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          full_name: fullName,
          phone,
          customer_type: "DEALER",
          business_name: businessName,
          business_reg_no: businessRegNo,
          tax_no: taxNo,
          address: {
            recipient_name: fullName,
            phone,
            street_address: streetAddress,
            city,
            district,
            label: "HQ / Warehouse"
          }
        })
      });

      setSubmitted(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-premium p-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-extrabold text-navy-950">Application Submitted for Review</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Thank you for applying to join the BIG LOOK PVT LTD wholesale distribution network. Your business registration details will be reviewed by our commercial executive committee within 24 hours.
          </p>
          <div className="p-4 bg-slate-50 rounded-xl text-xs text-slate-500 text-left border">
            <p><strong>Registered Business:</strong> {businessName}</p>
            <p><strong>Primary Contact:</strong> {fullName} ({email})</p>
            <p><strong>District Base:</strong> {district}</p>
          </div>
          <button
            onClick={() => router.push("/login")}
            className="px-6 py-2.5 rounded-lg bg-navy-900 text-gold-400 font-bold text-sm shadow-md"
          >
            Go to Portal Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
      <div className="text-center space-y-2">
        <div className="inline-flex w-12 h-12 rounded-xl bg-navy-900 border border-gold-400 items-center justify-center shadow-md">
          <Building2 className="w-6 h-6 text-gold-400" />
        </div>
        <h1 className="text-3xl font-extrabold text-navy-950">B2B Commercial Dealership Application</h1>
        <p className="text-sm text-slate-500">Access factory wholesale pricing, volume discount tiers, and credit facilities</p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-premium p-8 space-y-6">
        
        {/* Business Credentials */}
        <div className="space-y-4">
          <h3 className="font-bold text-sm text-navy-950 border-b pb-2">1. Registered Enterprise Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Company / Trading Name</label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Lanka Wholesale Trading PLC"
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Business Registration No (BRN)</label>
              <input
                type="text"
                required
                value={businessRegNo}
                onChange={(e) => setBusinessRegNo(e.target.value)}
                placeholder="PV-XXXXX-LK"
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tax Identification No (TIN/VAT)</label>
              <input
                type="text"
                value={taxNo}
                onChange={(e) => setTaxNo(e.target.value)}
                placeholder="TIN-XXXXXX"
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Contact Representative */}
        <div className="space-y-4">
          <h3 className="font-bold text-sm text-navy-950 border-b pb-2">2. Authorized Representative</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Director / Officer Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Official Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Direct Phone</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+94 77 XXXXXXX"
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Portal Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
          </div>
        </div>

        {/* Physical Address */}
        <div className="space-y-4">
          <h3 className="font-bold text-sm text-navy-950 border-b pb-2">3. Operating Address</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Street Address</label>
              <input
                type="text"
                required
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">City</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">District</label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white"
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
          className="w-full py-4 rounded-xl bg-gold-400 hover:bg-gold-500 text-navy-950 font-extrabold text-sm uppercase tracking-wider transition-all shadow-md flex items-center justify-center space-x-2"
        >
          {loading ? <span>Submitting Application...</span> : <><span>Submit Dealership Application</span><ArrowRight className="w-4 h-4" /></>}
        </button>

      </form>
    </div>
  );
}
