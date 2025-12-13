/**
 * Utility for storing and retrieving referral codes from deep links
 * Uses SecureStore for persistent storage across app sessions
 */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFERRAL_CODE_KEY = 'smilescore_referral_code';
const REFERRAL_CODE_EXPIRY_DAYS = 30;

interface StoredReferralCode {
  code: string;
  timestamp: number;
}

/**
 * Store a referral code persistently
 */
export async function storeReferralCode(referralCode: string): Promise<void> {
  try {
    const data: StoredReferralCode = {
      code: referralCode,
      timestamp: Date.now(),
    };
    
    if (Platform.OS === 'web') {
      localStorage.setItem(REFERRAL_CODE_KEY, JSON.stringify(data));
    } else {
      await SecureStore.setItemAsync(REFERRAL_CODE_KEY, JSON.stringify(data));
    }
    
    console.log('✅ [ReferralStorage] Stored referral code:', referralCode);
  } catch (error) {
    console.error('❌ [ReferralStorage] Error storing referral code:', error);
  }
}

/**
 * Retrieve stored referral code if it's still valid (within expiry window)
 */
export async function getStoredReferralCode(): Promise<string | null> {
  try {
    let stored: string | null;
    
    if (Platform.OS === 'web') {
      stored = localStorage.getItem(REFERRAL_CODE_KEY);
    } else {
      stored = await SecureStore.getItemAsync(REFERRAL_CODE_KEY);
    }
    
    if (!stored) {
      return null;
    }
    
    const data: StoredReferralCode = JSON.parse(stored);
    const now = Date.now();
    const expiryTime = REFERRAL_CODE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
    
    // Check if code is still within expiry window
    if ((now - data.timestamp) < expiryTime) {
      console.log('✅ [ReferralStorage] Retrieved valid referral code:', data.code);
      return data.code;
    } else {
      // Code expired, remove it
      await clearReferralCode();
      console.log('⚠️ [ReferralStorage] Referral code expired, cleared');
      return null;
    }
  } catch (error) {
    console.error('❌ [ReferralStorage] Error retrieving referral code:', error);
    return null;
  }
}

/**
 * Clear stored referral code (e.g., after successful subscription)
 */
export async function clearReferralCode(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      localStorage.removeItem(REFERRAL_CODE_KEY);
    } else {
      await SecureStore.deleteItemAsync(REFERRAL_CODE_KEY);
    }
    console.log('✅ [ReferralStorage] Cleared referral code');
  } catch (error) {
    console.error('❌ [ReferralStorage] Error clearing referral code:', error);
  }
}
