"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AIAssistantDrawer from "@/components/AIAssistantDrawer";

/**
 * Conditionally renders the public storefront Navbar, Footer, and AI Drawer.
 * Admin workspace (/admin/*) and Customer POS Display (/pos-display) run in
 * clean full-viewport application mode without storefront chrome.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const isAppWorkspace =
    pathname.startsWith("/admin") || pathname.startsWith("/pos-display");

  if (isAppWorkspace) {
    return <main className="min-h-screen flex-1">{children}</main>;
  }

  return (
    <>
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <AIAssistantDrawer />
    </>
  );
}
