import { Platform } from 'react-native';

/**
 * Get the API URL for making requests
 * On web, uses window.location.origin to ensure same domain (avoids CORS issues with www redirect)
 * On mobile, uses EXPO_PUBLIC_APP_URL from environment
 */
export function getApiUrl(): string {
  // On web, use window.location.origin to ensure same domain
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    return window.location.origin;
  }
  
  // On mobile, use environment variable or fallback to localhost
  return process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:3000';
}

