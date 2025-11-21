'use client';

import { useEffect } from 'react';

/**
 * /app route handler
 * - In development: redirects to Expo web dev server (localhost:8081)
 * - In production: redirects to /app/index.html which serves static files from public/app/
 */
export default function AppPage() {
  useEffect(() => {
    // Check if we're in development
    const isDevelopment = typeof window !== 'undefined' && 
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    
    if (isDevelopment) {
      // In development, redirect to Expo web dev server
      const expoDevUrl = process.env.NEXT_PUBLIC_EXPO_WEB_URL || 'http://localhost:8081';
      window.location.href = expoDevUrl;
    } else {
      // In production, redirect to index.html (served from public/app/index.html via rewrite)
      window.location.href = '/app/index.html';
    }
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading SmileScore...</p>
      </div>
    </div>
  );
}

