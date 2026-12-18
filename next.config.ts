import type { NextConfig } from "next";

// Cache Components is left off: all app data is live from Convex in the browser,
// so there is no server-rendered data for it to cache.
const nextConfig: NextConfig = {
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
