import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: process.env.BROTLI_EDGE !== "1",
  serverExternalPackages: ["@prisma/client", ".prisma/client", "@node-rs/argon2", "bullmq", "ioredis"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.r2.cloudflarestorage.com" },
      { protocol: "https", hostname: "img.clerk.com" },
    ],
  },
  // Security headers
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};
// Reload trigger: prisma schema reload
export default nextConfig;
