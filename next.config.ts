import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  turbopack: { root: __dirname },
  experimental: { proxyClientMaxBodySize: "12mb" },
};

export default nextConfig;
