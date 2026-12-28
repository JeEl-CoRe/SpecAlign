import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Grounded Client Briefs & Prototype-to-Canvas Workspace",
  description:
    "Turn vague client project requests and reference images into grounded, hallucination-free briefs, automated client Q&A, trackable freelancer checklists, and an interactive Prototype-to-Canvas visual feedback loop.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900">
        {children}
      </body>
    </html>
  );
}
