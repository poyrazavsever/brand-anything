import type { Metadata } from "next";
import { Caveat, Geist, Geist_Mono } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin", "latin-ext"],
});

// Small labels.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

// Signature logo preview (components/previews.tsx).
const caveat = Caveat({
  variable: "--font-script",
  subsets: ["latin", "latin-ext"],
  weight: ["700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: { type: "website", siteName: "Brand Anything", images: [{ url: "/social-preview.jpg", width: 1280, height: 640 }] },
  twitter: { card: "summary_large_image" },
  title: "Brand Anything: fikirden marka kitine",
  description: "Kodlama ajanın için marka skill'i: kısa bir özetten logo, palet, baskı dosyaları, ürün mockup'ları ve marka kılavuzu.",
  icons: { icon: "/brand/mark.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${geist.variable} ${geistMono.variable} ${caveat.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
