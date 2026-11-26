import Link from "next/link";
import { Phone, Mail, MapPin, Truck, ShieldCheck } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";

export default function Footer() {
  return (
    <footer className="bg-navy-950 text-slate-400 border-t border-navy-800 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          
          {/* Brand & Summary */}
          <div className="space-y-4">
            <BrandLogo size="md" lightText={true} />
            <p className="text-xs text-slate-400 leading-relaxed">
              Leading Sri Lankan manufacturing and distribution enterprise. Direct factory production, wholesale dealer networks, and logistics across all 25 districts.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-3">Enterprise Operations</h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/products" className="hover:text-gold-400 transition-colors">Product Catalog</Link></li>
              <li><Link href="/dealers" className="hover:text-gold-400 transition-colors">B2B Dealer Network</Link></li>
              <li><Link href="/tracking" className="hover:text-gold-400 transition-colors">Island Logistics Tracking</Link></li>
              <li><Link href="/admin" className="hover:text-gold-400 transition-colors">Admin Operations Portal</Link></li>
            </ul>
          </div>

          {/* Island-wide Delivery */}
          <div>
            <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-3">Sri Lanka Logistics</h4>
            <div className="flex items-start space-x-2 text-xs text-slate-400">
              <Truck className="w-4 h-4 text-gold-400 flex-shrink-0 mt-0.5" />
              <span>Full coverage across all 25 administrative districts: Western, Central, Southern, Northern, Eastern, North Western, North Central, Uva, and Sabaragamuwa.</span>
            </div>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-3">Executive Contact</h4>
            <ul className="space-y-2 text-xs">
              <li className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-gold-400" />
                <span>abdullah10411abd@gmail.com</span>
              </li>
              <li className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-gold-400" />
                <span>+94 11 211 1222 / +94 77 123 4567</span>
              </li>
              <li className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-gold-400" />
                <span>124 Industrial Zone, Biyagama, Sri Lanka</span>
              </li>
            </ul>
          </div>

        </div>

        <div className="mt-10 pt-6 border-t border-navy-900 flex flex-col md:flex-row items-center justify-between text-xs text-slate-500">
          <p>&copy; 2026 BIG LOOK PVT LTD. All rights reserved.</p>
          <div className="flex items-center space-x-4 mt-4 md:mt-0">
            <span className="flex items-center space-x-1 text-emerald-500 font-medium">
              <ShieldCheck className="w-4 h-4" />
              <span>Enterprise Grade Security</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
