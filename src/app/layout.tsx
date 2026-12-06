import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Curry Crafted — Admin Dashboard", template: "%s · Curry Crafted Admin" },
  description: "Curry Crafted staff admin console.",
  // Internal tool: keep it out of search engines.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0F2418", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="antialiased">{children}</body>
    </html>
  );
}
