import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DewGuard — Condensation-risk monitor",
  description: "Smart microclimate monitoring and condensation-risk prevention for outdoor venues",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-950">{children}</body>
    </html>
  );
}
