import type { NextConfig } from "next";

/**
 * The public website is the landing page only. The studio and its API write to
 * this computer's disk and spend its owner's credits, so a hosted build never
 * serves them. Vercel sets VERCEL; elsewhere set BRAND_SITE=1.
 */
const SITE = !!(process.env.VERCEL || process.env.BRAND_SITE);

const nextConfig: NextConfig = {
  // The badge covers the studio's menu; errors still open their overlay.
  devIndicators: false,
  // The demo studio (`pnpm dev:demo`) builds into its own folder, so it can run
  // next to the real one: Next allows one dev server per build folder.
  distDir: process.env.BRAND_PROVIDER === "demo" ? ".next-demo" : ".next",
  // The landing pictures are small webp files already; hosted resizing runs into the plan's quota (402).
  images: { unoptimized: SITE },
  env: { NEXT_PUBLIC_SITE: SITE ? "1" : "" },
  redirects: async () =>
    SITE ? ["/studio", "/kits", "/api"].map((p) => ({ source: `${p}/:path*`, destination: "/#install", permanent: false })) : [],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
