import { Platform } from 'react-native';

/**
 * Get the API URL for making requests
 * On web, checks EXPO_PUBLIC_APP_URL first (for development when API is on different port),
 * then falls back to window.location.origin (for production same-domain setup)
 * On mobile, uses EXPO_PUBLIC_APP_URL from environment
 */
export function getApiUrl(): string {
  // If EXPO_PUBLIC_APP_URL is set, use it (works for both web and mobile)
  // This is especially important for web development when API is on different port
  if (process.env.EXPO_PUBLIC_APP_URL) {
    return process.env.EXPO_PUBLIC_APP_URL;
  }
  
  // On web, fall back to window.location.origin (for production same-domain setup)
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    return window.location.origin;
  }
  
  // On mobile, fallback to localhost
  return 'http://localhost:3000';
}

