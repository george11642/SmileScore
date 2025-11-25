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
      // Serve Expo static assets - rewrite /_expo/* to /app/_expo/*
      // This handles the script tag in index.html that references /_expo/static/...
      {
        source: '/_expo/:path*',
        destination: '/app/_expo/:path*',
      },
      // Serve Expo assets folder (if referenced from root)
      {
        source: '/assets/:path*',
        destination: '/app/assets/:path*',
      },
      // Serve index.html for /app route
      {
        source: '/app',
        destination: '/app/index.html',
      },
      // Handle all other /app/* routes (for client-side routing) - serve index.html
      // This must come last to allow static files to be served first
      {
        source: '/app/:path((?!_expo|assets|index\\.html).*)',
        destination: '/app/index.html',
      },
    ];
  },
};

export default nextConfig;
