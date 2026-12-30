/* eslint-disable @next/next/no-page-custom-font */
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { DpdpConsentBanner } from "@/components/compliance/DpdpConsentBanner";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { VisualModeProvider } from "@/components/motion/VisualModeProvider";
import "./globals.css";
import "./motion.css";
import "./sculpt3d.css";
import "./visual-mode.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://niwas-web.vercel.app"
  ),
  title: {
    default: "Nivas — Verified Homes & Compatible Flatmates in India",
    template: "%s | Nivas",
  },
  description:
    "Verified homes and compatible flatmates across India with zero brokerage, end-to-end encrypted chat, and privacy-first controls.",
  openGraph: {
    title: "Nivas — Verified Homes & Compatible Flatmates in India",
    description:
      "Find verified rentals and lifestyle-compatible flatmates without brokerage, spam, or invasive data brokers.",
    url: "/",
    type: "website",
    locale: "en_IN",
    siteName: "Nivas",
  },
  twitter: {
    card: "summary_large_image",
    title: "Nivas — Verified Homes & Compatible Flatmates in India",
    description:
      "Direct-owner verified rentals and compatible flatmates with zero brokerage and private chat.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

const fontVars = {
  "--font-display": "'Instrument Serif', Georgia, serif",
  "--font-body": "'Newsreader', Georgia, serif",
} as CSSProperties;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" data-visual-mode="classic" style={fontVars}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Newsreader:ital,opsz,wght@0,6..72,300..500;1,6..72,300..500&display=swap"
        />
      </head>
      <body>
        <VisualModeProvider>
          <div className="paper-wash" aria-hidden="true" />
          <div className="paper-grain" aria-hidden="true" />
          <SiteHeader />
          <main style={{ paddingTop: "var(--nav-h)" }}>{children}</main>
          <SiteFooter />
          <DpdpConsentBanner />
        </VisualModeProvider>
      </body>
    </html>
  );
}