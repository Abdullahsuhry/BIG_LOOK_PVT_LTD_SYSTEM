import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Sky Fashion | Enterprise Retail, POS & Inventory Platform",
  description:
    "Sky Fashion shop counter POS terminal, smart stock prediction, apparel analytics, and multi-monitor retail management platform.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
