import type { NextConfig } from "next";

// Conditionally import Sentry only if DSN is configured
// Use a generic function type to avoid requiring @sentry/nextjs at compile time
let withSentryConfig: ((config: NextConfig, options?: any) => NextConfig) | null = null;
if (process.env.SENTRY_DSN) {
  try {
    withSentryConfig = require('@sentry/nextjs').withSentryConfig;
  } catch (error) {
    console.warn('@sentry/nextjs not installed, skipping Sentry configuration');
  }
}

const nextConfig: NextConfig = {
  // Security headers for production
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=()',
          },
        ],
      },
      {
        // HSTS for all routes (only applies when served over HTTPS)
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
        ],
      },
    ];
  },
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

// Wrap with Sentry if DSN is configured and package is available
const sentryConfig = process.env.SENTRY_DSN && withSentryConfig
  ? withSentryConfig(nextConfig, {
      // For all available options, see:
      // https://github.com/getsentry/sentry-webpack-plugin#options

      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,

      // Only print logs for uploading source maps in CI
      silent: !process.env.CI,

      // For all available options, see:
      // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

      // Upload a larger set of source maps for prettier stack traces (increases build time)
      widenClientFileUpload: true,

      // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
      // This can increase your server load as well as your hosting bill.
      // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
      // side errors will fail.
      tunnelRoute: '/monitoring',

      // Hides source maps from generated client bundles
      hideSourceMaps: true,

      // Automatically tree-shake Sentry logger statements to reduce bundle size
      disableLogger: true,

      // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
      // See the following for more information:
      // https://docs.sentry.io/product/crons/
      // https://vercel.com/docs/cron-jobs
      automaticVercelMonitors: true,
    })
  : nextConfig;

export default sentryConfig;
