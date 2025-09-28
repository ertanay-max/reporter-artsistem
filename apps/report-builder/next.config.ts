import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensure proper compilation for React 19 + Next.js 15.5.3
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  
  // Turbopack configuration (replaces webpack when using --turbopack)
  turbopack: {
    // Turbopack specific configuration if needed
  },
};

export default nextConfig;
