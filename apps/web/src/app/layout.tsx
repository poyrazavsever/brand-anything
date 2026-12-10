import type { Metadata } from "next";
import { Bricolage_Grotesque, Caveat, Inter, Outfit } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "latin-ext"],
  weight: ["800"],
});

// Wordmark only (components/logo.tsx).
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["800"],
});

// Signature logo preview (components/previews.tsx).
const caveat = Caveat({
  variable: "--font-script",
  subsets: ["latin", "latin-ext"],
  weight: ["700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "Brand Anything — idea in, brand kit out",
  description:
    "Describe your idea, choose from hundreds of references, and get a print-ready brand kit: logo, palette, type, mascot, app icon, mockups and a landing page.",
  icons: { icon: "/brand/mark.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${bricolage.variable} ${inter.variable} ${outfit.variable} ${caveat.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
