import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AIAssistantDrawer from "@/components/AIAssistantDrawer";

export const metadata: Metadata = {
  title: "BIG LOOK PVT LTD | Enterprise Manufacturing & Distribution",
  description: "Centralized supply chain, factory manufacturing, B2B wholesale ordering, and island-wide Sri Lanka distribution platform.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
        <AIAssistantDrawer />
      </body>
    </html>
  );
}
