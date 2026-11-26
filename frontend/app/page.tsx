"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  Building2, 
  ArrowRight, 
  ShieldCheck, 
  Truck, 
  Factory, 
  Layers, 
  CheckCircle, 
  ShoppingCart,
  Star,
  Search,
  Bot,
  MapPin,
  Clock,
  Award,
  Sparkles,
  ChevronRight,
  TrendingUp,
  Shirt,
  Scissors
} from "lucide-react";
import { apiRequest } from "@/lib/api";

const PROVINCES_DATA = [
  {
    name: "Western Province",
    districts: "Colombo, Gampaha, Kalutara",
    transit: "24-Hour Express",
    badge: "Primary Hub",
    color: "emerald"
  },
  {
    name: "Central & Southern",
    districts: "Kandy, Matale, Nuwara Eliya, Galle, Matara, Hambantota",
    transit: "36-Hour Dedicated Fleet",
    badge: "Daily Routes",
    color: "blue"
  },
  {
    name: "Northern & Eastern",
    districts: "Jaffna, Kilinochchi, Mannar, Trincomalee, Batticaloa, Ampara",
    transit: "48-Hour Direct Freight",
    badge: "Regional Fleet",
    color: "purple"
  },
  {
    name: "North Western & Central",
    districts: "Kurunegala, Puttalam, Anuradhapura, Polonnaruwa, Badulla, Ratnapura",
    transit: "Daily Scheduled Transit",
    badge: "Scheduled Run",
    color: "amber"
  }
];

export default function HomePage() {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [trackingNumber, setTrackingNumber] = useState("");

  useEffect(() => {
    async function fetchProducts() {
      try {
        const data = await apiRequest("/products?limit=8");
        setProducts(data);
      } catch (err) {
        console.error("Failed to load featured products:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchProducts();
  }, []);

  const handleTrackingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trackingNumber.trim()) {
      router.push(`/tracking?code=${encodeURIComponent(trackingNumber.trim())}`);
    }
  };

  return (
    <div className="space-y-20 pb-20 overflow-x-hidden">
      
      {/* ============================================================== */}
      {/* 1. HERO SECTION: EXECUTIVE ENTERPRISE PRESENTATION */}
      {/* ============================================================== */}
      <section className="bg-navy-950 text-white relative overflow-hidden pt-20 pb-24 border-b border-navy-800">
        {/* Ambient Gold Radial Glows and Micro Dot Grid */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-gold-400/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 right-10 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#d4af37_1px,transparent_1px)] [background-size:24px_24px]"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl space-y-7">
            
            {/* Live Operations Pulse Indicator */}
            <div className="inline-flex items-center space-x-2.5 px-3.5 py-1.5 rounded-full bg-navy-900/90 border border-gold-400/40 text-gold-400 text-xs font-bold tracking-wider uppercase backdrop-blur-md shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Central Supply Chain &bull; 25 Districts Island-Wide</span>
            </div>

            {/* Headline */}
            <div className="space-y-3">
              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-[1.1]">
                Raw Materials to <br className="hidden sm:inline" />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-300 via-gold-400 to-amber-200">
                  Island-Wide Distribution.
                </span>
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed font-normal pt-2">
                BIG LOOK PVT LTD brings together international textile procurement, automated CAD garment manufacturing, dynamic Bills of Materials (BOM), tiered wholesale volume pricing, and guaranteed delivery across all 25 districts of Sri Lanka.
              </p>
            </div>

            {/* Interactive CTAs */}
            <div className="pt-2 flex flex-wrap gap-4 items-center">
              <Link
                href="/products"
                className="px-6 py-4 rounded-xl bg-gold-400 hover:bg-gold-500 text-navy-950 font-extrabold text-sm tracking-wide flex items-center space-x-2.5 transition-all shadow-xl hover:shadow-gold-400/25 hover:-translate-y-0.5"
              >
                <span>Browse Product Catalog</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              
              <Link
                href="/dealers"
                className="px-6 py-4 rounded-xl bg-navy-900/90 hover:bg-navy-800 text-white border border-slate-700/80 hover:border-gold-400/60 font-bold text-sm tracking-wide flex items-center space-x-2 transition-all hover:-translate-y-0.5 backdrop-blur-sm"
              >
                <Building2 className="w-4 h-4 text-gold-400" />
                <span>B2B Wholesale Portal</span>
              </Link>

              <Link
                href="/tracking"
                className="px-5 py-4 rounded-xl text-slate-300 hover:text-white font-semibold text-sm flex items-center space-x-2 transition-colors"
              >
                <Truck className="w-4 h-4 text-gold-400" />
                <span>Track Consignment</span>
              </Link>
            </div>

            {/* Live KPI Metric Strip */}
            <div className="pt-8 border-t border-navy-800/80 grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <p className="text-2xl sm:text-3xl font-black text-white">25</p>
                <p className="text-xs text-gold-400 font-semibold uppercase tracking-wider">Districts Covered</p>
                <p className="text-[11px] text-slate-400">100% Sri Lanka Reach</p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black text-white">150K+</p>
                <p className="text-xs text-gold-400 font-semibold uppercase tracking-wider">Monthly Units</p>
                <p className="text-[11px] text-slate-400">Finished Apparel Capacity</p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black text-white">99.8%</p>
                <p className="text-xs text-gold-400 font-semibold uppercase tracking-wider">QC Standard</p>
                <p className="text-[11px] text-slate-400">Certified BOM & Stitch QA</p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black text-white">48h</p>
                <p className="text-xs text-gold-400 font-semibold uppercase tracking-wider">Dispatch SLA</p>
                <p className="text-[11px] text-slate-400">Express Island Logistics</p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 2. QUICK CONSIGNMENT TRACKING WIDGET */}
      {/* ============================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-20">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xl p-6 sm:p-8 backdrop-blur-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            
            <div className="space-y-1">
              <div className="inline-flex items-center space-x-1.5 text-xs font-extrabold text-gold-600 uppercase tracking-wider">
                <Truck className="w-4 h-4 text-gold-500" />
                <span>Live Consignment Tracking</span>
              </div>
              <h3 className="text-lg font-bold text-navy-950">Track Your Island Distribution Consignment</h3>
              <p className="text-xs text-slate-500">Real-time status updates across all 25 districts with electronic proof of delivery.</p>
            </div>

            <form onSubmit={handleTrackingSubmit} className="flex-1 max-w-md flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Enter BL-ORD / Consignment #"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-navy-900 focus:outline-none focus:ring-1 focus:ring-navy-900 bg-slate-50"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-gold-400 font-bold text-xs uppercase tracking-wider transition-all whitespace-nowrap shadow-md"
              >
                Track
              </button>
            </form>

          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 3. FOUR CORE OPERATIONAL PILLARS */}
      {/* ============================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-extrabold text-gold-600 uppercase tracking-widest">
            End-To-End Infrastructure
          </span>
          <h2 className="text-3xl font-black text-navy-950">
            Precision Manufacturing Meets Nationwide Commerce
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            A fully unified digital ecosystem designed for corporate apparel buyers, wholesale dealers, and production managers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          
          {/* Pillar 1 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-premium space-y-4 hover:border-gold-400 transition-all hover:-translate-y-1 group">
            <div className="w-12 h-12 rounded-xl bg-navy-50 border border-navy-100 flex items-center justify-center text-navy-900 group-hover:bg-navy-900 group-hover:text-gold-400 transition-colors">
              <Factory className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                CAD Nesting &bull; BOM
              </span>
              <h3 className="font-bold text-base text-navy-950 pt-1">Certified Manufacturing</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Automated yarn and fabric reservation, computerized pattern cutting, and dynamic Bills of Materials with multi-stage QC inspection.
              </p>
            </div>
          </div>

          {/* Pillar 2 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-premium space-y-4 hover:border-gold-400 transition-all hover:-translate-y-1 group">
            <div className="w-12 h-12 rounded-xl bg-navy-50 border border-navy-100 flex items-center justify-center text-navy-900 group-hover:bg-navy-900 group-hover:text-gold-400 transition-colors">
              <Layers className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                Up to 42% Margins
              </span>
              <h3 className="font-bold text-base text-navy-950 pt-1">B2B Wholesale Portal</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Approved dealership tiers, contracted credit limits (up to 30 days), bulk volume discounts, and live digital invoicing for regional shops.
              </p>
            </div>
          </div>

          {/* Pillar 3 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-premium space-y-4 hover:border-gold-400 transition-all hover:-translate-y-1 group">
            <div className="w-12 h-12 rounded-xl bg-navy-50 border border-navy-100 flex items-center justify-center text-navy-900 group-hover:bg-navy-900 group-hover:text-gold-400 transition-colors">
              <Truck className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                All 25 Districts
              </span>
              <h3 className="font-bold text-base text-navy-950 pt-1">Island Logistics Network</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Centralized dispatch from Biyagama hub to all 9 provinces. Real-time courier dispatch, live GPS milestone tracking, and electronic POD.
              </p>
            </div>
          </div>

          {/* Pillar 4 */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-premium space-y-4 hover:border-gold-400 transition-all hover:-translate-y-1 group">
            <div className="w-12 h-12 rounded-xl bg-navy-50 border border-navy-100 flex items-center justify-center text-navy-900 group-hover:bg-navy-900 group-hover:text-gold-400 transition-colors">
              <Bot className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-gold-50 text-gold-700 border border-gold-200">
                Big Look AI
              </span>
              <h3 className="font-bold text-base text-navy-950 pt-1">Intelligent Assistant</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                24/7 AI-driven manufacturing cost estimation, live stock queries, order status checks, and automated dealer pro-forma quotation.
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* ============================================================== */}
      {/* 4. FEATURED PRODUCT CATALOG (MULTI-TIER PRICING) */}
      {/* ============================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-slate-200 pb-5 gap-4">
          <div>
            <span className="text-xs font-extrabold text-gold-600 uppercase tracking-widest">
              Commercial Apparel Lines
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-navy-950">
              Featured Factory-Finished Products
            </h2>
          </div>
          <Link
            href="/products"
            className="text-xs sm:text-sm font-bold text-navy-900 hover:text-gold-600 flex items-center space-x-1.5 transition-colors"
          >
            <span>View Complete Catalog (All SKUs)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-80 bg-slate-200 rounded-2xl animate-pulse"></div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((p) => {
              const retail = parseFloat(p.retail_price) || 0;
              const wholesale = parseFloat(p.wholesale_price) || 0;
              const discountPercent = retail > 0 ? Math.round(((retail - wholesale) / retail) * 100) : 0;

              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-premium flex flex-col justify-between hover:shadow-xl hover:border-gold-400/60 transition-all group"
                >
                  {/* Card Visual Header */}
                  <div className="h-44 bg-gradient-to-br from-navy-900 via-navy-950 to-slate-900 p-4 relative flex flex-col justify-between overflow-hidden">
                    <div className="absolute -right-6 -bottom-6 w-28 h-28 bg-gold-400/10 rounded-full blur-xl pointer-events-none"></div>
                    
                    <div className="flex items-center justify-between z-10">
                      <span className="font-mono text-[10px] text-slate-300 bg-navy-800/80 px-2 py-0.5 rounded border border-slate-700">
                        {p.sku}
                      </span>
                      {discountPercent > 0 && (
                        <span className="text-[10px] font-extrabold text-gold-400 bg-gold-400/20 px-2 py-0.5 rounded border border-gold-400/30">
                          Save {discountPercent}% Wholesale
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-center py-2 z-10 group-hover:scale-105 transition-transform">
                      <Shirt className="w-16 h-16 text-gold-400/90" />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 z-10">
                      <span className="text-emerald-400 font-semibold flex items-center space-x-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                        <span>{p.available_stock || 345} in stock</span>
                      </span>
                      <span className="text-slate-400">100% Cotton</span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-navy-950 line-clamp-1 group-hover:text-gold-600 transition-colors">
                        {p.name}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                        {p.description || "Certified corporate export-grade garment with reinforced double-stitch finish."}
                      </p>
                    </div>

                    {/* Dual Pricing Grid */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <div className="flex items-baseline space-x-1.5">
                          <span className="text-xs font-semibold text-slate-400">Retail:</span>
                          <span className="text-sm font-bold text-navy-950">LKR {retail.toLocaleString()}</span>
                        </div>
                        <div className="flex items-baseline space-x-1.5">
                          <span className="text-xs font-bold text-gold-600">Wholesale:</span>
                          <span className="text-xs font-black text-navy-900">LKR {wholesale.toLocaleString()}</span>
                        </div>
                      </div>

                      <Link
                        href="/products"
                        className="p-2.5 rounded-xl bg-navy-900 hover:bg-gold-400 hover:text-navy-950 text-gold-400 transition-all shadow-sm"
                        title="Order / View Product"
                      >
                        <ShoppingCart className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>

                </div>
              );
            })}
          </div>
        )}

      </section>

      {/* ============================================================== */}
      {/* 5. ISLAND-WIDE SRI LANKA DISTRICT LOGISTICS SHOWCASE */}
      {/* ============================================================== */}
      <section className="bg-slate-100/70 border-y border-slate-200/80 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-extrabold text-gold-600 uppercase tracking-widest flex items-center justify-center space-x-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>Full Sri Lanka Coverage</span>
            </span>
            <h2 className="text-3xl font-black text-navy-950">
              Serving All 9 Provinces & 25 Administrative Districts
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Guaranteed daily line-hauls, dedicated regional delivery fleets, and verified courier partnerships across the island.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PROVINCES_DATA.map((prov) => (
              <div 
                key={prov.name}
                className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-premium space-y-4 hover:border-navy-900 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-navy-950 uppercase tracking-wide">
                    {prov.name}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {prov.badge}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex items-center space-x-1.5 text-slate-700 font-semibold">
                    <Clock className="w-3.5 h-3.5 text-gold-600" />
                    <span>{prov.transit}</span>
                  </div>
                  <p className="text-slate-500 text-[11px] leading-relaxed pt-1">
                    {prov.districts}
                  </p>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* ============================================================== */}
      {/* 6. MANUFACTURING EXCELLENCE STANDARDS */}
      {/* ============================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="bg-gradient-to-r from-navy-950 to-navy-900 rounded-3xl p-8 sm:p-14 text-white relative overflow-hidden shadow-2xl border border-navy-800">
          <div className="absolute right-0 top-0 w-96 h-96 bg-gold-400/10 rounded-full blur-3xl pointer-events-none"></div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center relative z-10">
            <div className="space-y-5">
              <span className="text-xs font-extrabold text-gold-400 uppercase tracking-widest flex items-center space-x-1.5">
                <Award className="w-4 h-4" />
                <span>Certified Factory Standards</span>
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-white leading-tight">
                Direct From the Factory Floor. <br />
                Zero Middlemen Markups.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed font-normal">
                By maintaining our own cutting, stitching, and finishing facilities in Sri Lanka, BIG LOOK PVT LTD gives commercial dealers and corporate enterprises direct access to certified export-grade manufacturing with strict quality standards.
              </p>
              
              <div className="space-y-2.5 pt-2 text-xs text-slate-200">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-gold-400" />
                  <span>100% Combed Cotton, CVC, and Performance Polyester Knits</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-gold-400" />
                  <span>Double-needle lockstitch and reinforced seam construction</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-gold-400" />
                  <span>ISO & SLS compliant color fastness and shrinkage testing</span>
                </div>
              </div>
            </div>

            <div className="bg-navy-900/80 p-8 rounded-2xl border border-gold-400/30 backdrop-blur-md space-y-6">
              <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-gold-400" />
                <span>Apply for Wholesale Dealership</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Registered retail boutiques, apparel chains, and institutional distributors across Sri Lanka can apply for certified dealership status to unlock:
              </p>

              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold-400"></span>
                  <span>Special tiered wholesale pricing (Save up to 42%)</span>
                </li>
                <li className="flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold-400"></span>
                  <span>Credit facilities with 14 to 30 day settlement terms</span>
                </li>
                <li className="flex items-center space-x-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold-400"></span>
                  <span>Priority factory production queues and dedicated fleet dispatch</span>
                </li>
              </ul>

              <Link
                href="/register?type=dealer"
                className="w-full py-3.5 rounded-xl bg-gold-400 hover:bg-gold-500 text-navy-950 font-extrabold text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center space-x-2"
              >
                <span>Submit Wholesale Application</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
