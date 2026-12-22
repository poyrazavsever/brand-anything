import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The badge covers the studio's menu; errors still open their overlay.
  devIndicators: false,
  // The demo studio (`pnpm dev:demo`) builds into its own folder, so it can run
  // next to the real one: Next allows one dev server per build folder.
  distDir: process.env.BRAND_PROVIDER === "demo" ? ".next-demo" : ".next",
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
