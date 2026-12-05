import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    !process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
      ? {
          NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL:
            process.env.VERCEL_PROJECT_PRODUCTION_URL,
        }
      : {}),
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
