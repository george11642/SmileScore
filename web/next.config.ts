import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export configuration - all pages pre-rendered to HTML/JS/CSS
  output: 'export',
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
