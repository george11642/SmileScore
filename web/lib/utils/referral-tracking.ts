/**
 * Tracks referral clicks once per visitor using localStorage
 * Prevents duplicate tracking when navigating between pages
 */

import { createClient } from '@/lib/supabase/client';

const REFERRAL_TRACKED_KEY = 'smilescore_referral_tracked';
const REFERRAL_TRACKED_EXPIRY_DAYS = 30;

interface TrackedReferral {
  code: string;
  timestamp: number;
}

/**
 * Check if a referral code has already been tracked for this visitor
 */
export function hasReferralBeenTracked(referralCode: string): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const stored = localStorage.getItem(REFERRAL_TRACKED_KEY);
    if (!stored) return false;

    const tracked: TrackedReferral = JSON.parse(stored);
    const now = Date.now();
    const expiryTime = REFERRAL_TRACKED_EXPIRY_DAYS * 24 * 60 * 60 * 1000;

    // Check if it's the same code and still within expiry window
    if (tracked.code === referralCode && (now - tracked.timestamp) < expiryTime) {
      return true;
    }

    return false;
  } catch (error) {
    console.error('Error checking referral tracking:', error);
    return false;
  }
}

/**
 * Mark a referral code as tracked
 */
export function markReferralAsTracked(referralCode: string): void {
  if (typeof window === 'undefined') return;

  try {
    const tracked: TrackedReferral = {
      code: referralCode,
      timestamp: Date.now(),
    };
    localStorage.setItem(REFERRAL_TRACKED_KEY, JSON.stringify(tracked));
  } catch (error) {
    console.error('Error marking referral as tracked:', error);
  }
}

/**
 * Track a referral click (only if not already tracked)
 * @param referralCode - The referral code to track
 * @param onSuccess - Optional callback to execute after successful tracking
 */
export async function trackReferralClick(
  referralCode: string,
  onSuccess?: () => void
): Promise<boolean> {
  if (hasReferralBeenTracked(referralCode)) {
    return false; // Already tracked, skip
  }

  try {
    const supabase = createClient();

    // Find affiliate by referral code
    const { data: affiliate, error: affiliateError } = await supabase
      .from('affiliates')
      .select('id')
      .eq('referral_code', referralCode)
      .eq('is_active', true)
      .single();

    if (affiliateError || !affiliate) {
      console.error('Invalid referral code:', referralCode);
      return false;
    }

    // Create referral click record
    const { error: insertError } = await supabase
      .from('referrals')
      .insert({
        affiliate_id: affiliate.id,
        click_timestamp: new Date().toISOString(),
      });

    if (insertError) {
      console.error('Failed to insert referral click:', insertError);
      return false;
    }

    markReferralAsTracked(referralCode);

    // Set cookie for attribution (30 days) - using document.cookie since we're client-side
    if (typeof document !== 'undefined') {
      const maxAge = 30 * 24 * 60 * 60; // 30 days in seconds
      document.cookie = `referral_code=${referralCode}; max-age=${maxAge}; path=/; samesite=lax${process.env.NODE_ENV === 'production' ? '; secure' : ''}`;
    }

    // Execute success callback if provided
    if (onSuccess) {
      onSuccess();
    }

    return true;
  } catch (error) {
    console.error('Failed to track referral click:', error);
    return false;
  }
}

