import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Google_Sans_Code } from "next/font/google";
import localFont from "next/font/local";
import { Providers } from "@/components/Providers";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import "./globals.css";

const sans = localFont({
  src: [
    { path: "./fonts/GoogleSans-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/GoogleSans-500.woff2", weight: "500", style: "normal" },
  ],
  display: "swap",
  variable: "--font-sans-face",
});
const mono = Google_Sans_Code({ weight: ["400", "500"], subsets: ["latin"], display: "swap", variable: "--font-mono-face", adjustFontFallback: false });

const title = "LineFi: draw the next 60 seconds of SOL";
const description =
  "Draw the next minute of SOL/USD, stake devnet SOL, and get scored second by second on-chain inside a MagicBlock Ephemeral Rollup. A VRF-picked Wild Second counts 5x, and every round mints a Line Card.";

export const metadata: Metadata = {
  title: { default: title, template: "%s | LineFi" },
  description,
  openGraph: { title, description, type: "website", siteName: "LineFi" },
  twitter: { card: "summary", title, description },
};

export const viewport: Viewport = { themeColor: "#f7f4ec", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <Providers>
          <SiteHeader />
          <div id="content" className="site-content">
            {children}
          </div>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
