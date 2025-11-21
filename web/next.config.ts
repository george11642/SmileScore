import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.in',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
  // Enable experimental features for better performance
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts', 'framer-motion'],
  },
  // Compress output
  compress: true,
  // Serve Expo web app from /app route
  // Static files will be in public/app directory after building Expo web
  async rewrites() {
    return [
      // In production: serve Expo web app index.html at /app
      {
        source: '/app',
        destination: '/app/index.html',
      },
    ];
  },
};

export default nextConfig;
