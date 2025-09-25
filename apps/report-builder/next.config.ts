import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensure proper compilation for React 19 + Next.js 15.5.3
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  
  // Configure webpack for better RSC compatibility
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Prevent client-side bundling issues with devtools
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },
};

export default nextConfig;
