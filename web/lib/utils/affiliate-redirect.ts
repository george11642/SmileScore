/**
 * Smart redirect utility for affiliate links
 * Detects device type and redirects to appropriate app experience
 */

const APP_STORE_URL = 'https://apps.apple.com/us/app/smile-score/id6755642207';
const DEEP_LINK_SCHEME = 'smilescore';
const REDIRECT_DELAY_MS = 1500; // 1.5 seconds to ensure tracking completes
const DEEP_LINK_TIMEOUT_MS = 500; // 500ms to detect if app opened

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

/**
 * Attempt to open mobile app via deep link, with fallback to App Store
 */
function redirectToMobileApp(referralCode: string): void {
  if (typeof window === 'undefined') return;

  const deepLinkUrl = `${DEEP_LINK_SCHEME}://auth/callback?ref=${encodeURIComponent(referralCode)}`;
  
  // Track if we should fallback to App Store
  let shouldFallback = true;
  let fallbackTimer: NodeJS.Timeout;

  // Set up fallback timer
  fallbackTimer = setTimeout(() => {
    if (shouldFallback) {
      // Deep link didn't work, redirect to App Store
      window.location.href = APP_STORE_URL;
    }
  }, DEEP_LINK_TIMEOUT_MS);

  // Try to open deep link
  // On iOS, we can use window.location for deep links
  // If the app is installed, it will open; otherwise, we'll fallback
  const attemptDeepLink = () => {
    if (isIOS()) {
      // For iOS, try the deep link directly
      window.location.href = deepLinkUrl;
      
      // On iOS, if app isn't installed, we'll get an error
      // The timeout will catch this and redirect to App Store
    } else {
      // For Android, try deep link
      window.location.href = deepLinkUrl;
    }
  };

  // Listen for page visibility change (indicates app may have opened)
  const handleVisibilityChange = () => {
    if (document.hidden) {
      // Page became hidden, likely app opened
      shouldFallback = false;
      clearTimeout(fallbackTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  
  // Attempt the deep link
  attemptDeepLink();
}

/**
 * Redirect to web app
 */
function redirectToWebApp(referralCode: string): void {
  if (typeof window === 'undefined') return;
  const redirectUrl = `/app?ref=${encodeURIComponent(referralCode)}`;
  window.location.href = redirectUrl;
}

/**
 * Smart redirect based on device type
 * Waits for tracking to complete before redirecting
 */
export function redirectAfterAffiliateClick(referralCode: string): void {
  if (typeof window === 'undefined') return;
  if (!referralCode) return;

  // Wait for tracking to complete, then redirect
  setTimeout(() => {
    if (isMobileDevice()) {
      redirectToMobileApp(referralCode);
    } else {
      redirectToWebApp(referralCode);
    }
  }, REDIRECT_DELAY_MS);
}
