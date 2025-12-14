'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { trackReferralClick } from '@/lib/utils/referral-tracking';

const APP_STORE_URL = 'https://apps.apple.com/us/app/smile-score/id6755642207';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.smilescore.smilescore';
const REDIRECT_DELAY_MS = 1500; // Wait for tracking to complete

/**
 * Detect if user is on a mobile device
 */
function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

/**
 * Detect if user is on iOS
 */
function isIOS(): boolean {
  if (typeof window === 'undefined') return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export default function ReferralPage() {
  const params = useParams();
  const referralCode = params?.code as string;
  const [redirecting, setRedirecting] = useState(true);

  useEffect(() => {
    if (!referralCode || typeof window === 'undefined') {
      // Invalid referral code, redirect to pricing
      window.location.href = '/pricing';
      return;
    }

    // Store referral code in localStorage for app to read later
    try {
      localStorage.setItem('smilescore_referral_code', referralCode);
    } catch (error) {
      console.error('Error storing referral code:', error);
    }

    // Track referral click first
    trackReferralClick(referralCode, () => {
      // After tracking completes, redirect based on device
      setTimeout(() => {
        if (isMobileDevice()) {
          if (isIOS()) {
            // Redirect iOS users to App Store
            window.location.href = APP_STORE_URL;
          } else {
            // Redirect Android users to Play Store
            window.location.href = PLAY_STORE_URL;
          }
        } else {
          // Desktop users go to pricing page with referral code
          window.location.href = `/pricing?ref=${encodeURIComponent(referralCode)}`;
        }
      }, REDIRECT_DELAY_MS);
    }).catch((error) => {
      // If tracking fails, still redirect (don't block user)
      console.error('Referral tracking failed:', error);
      setTimeout(() => {
        if (isMobileDevice()) {
          if (isIOS()) {
            window.location.href = APP_STORE_URL;
          } else {
            window.location.href = PLAY_STORE_URL;
          }
        } else {
          window.location.href = `/pricing?ref=${encodeURIComponent(referralCode)}`;
        }
      }, REDIRECT_DELAY_MS);
    });
  }, [referralCode]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600 mx-auto mb-4"></div>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {redirecting ? 'Redirecting to app store...' : 'Loading...'}
        </p>
      </div>
    </div>
  );
}
