import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LLM Cost Calculator",
  description: "Quantify and optimize LLM production costs — real token counts, real 2026 pricing, five optimization levers.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
