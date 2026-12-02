import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "BIG LOOK PVT LTD | Enterprise Manufacturing, POS & Distribution",
  description:
    "Centralized supply chain, shop counter POS terminal, smart stock prediction, and island-wide Sri Lanka distribution platform.",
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
