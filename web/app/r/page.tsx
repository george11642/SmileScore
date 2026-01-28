'use client';

import { useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { trackReferralClick } from '@/lib/utils/referral-tracking';

const APP_STORE_URL = 'https://apps.apple.com/us/app/smile-score/id6755642207';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.smilescore.smilescore';
const REDIRECT_DELAY_MS = 1500; // Wait for tracking to complete

function ReferralRedirect() {
  const searchParams = useSearchParams();
  const code = searchParams?.get('code');

  useEffect(() => {
    if (!code) {
      // No code provided, redirect to home
      window.location.href = '/';
      return;
    }

    // Track the referral click
    trackReferralClick(code).catch((error) => {
      console.error('Failed to track referral click:', error);
    });

    // Detect platform and redirect
    const userAgent = navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(userAgent);
    const isAndroid = /android/.test(userAgent);

    const redirectUrl = isIOS
      ? APP_STORE_URL
      : isAndroid
      ? PLAY_STORE_URL
      : APP_STORE_URL; // Default to App Store for desktop

    setTimeout(() => {
      window.location.href = redirectUrl;
    }, REDIRECT_DELAY_MS);
  }, [code]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Redirecting to SmileScore...</p>
      </div>
    </div>
  );
}

export default function ReferralPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    }>
      <ReferralRedirect />
    </Suspense>
  );
}
