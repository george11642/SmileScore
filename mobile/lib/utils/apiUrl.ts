import { Platform } from 'react-native';

/**
 * Get the API URL for making requests
 * On web, checks EXPO_PUBLIC_APP_URL first (for development when API is on different port),
 * then falls back to window.location.origin (for production same-domain setup)
 * On mobile, uses EXPO_PUBLIC_APP_URL from environment or appropriate localhost alternative
 */
export function getApiUrl(): string {
  let apiUrl = process.env.EXPO_PUBLIC_APP_URL;
  
  // Normalize smile-score.com URLs to use www to avoid redirect issues
  const normalizeUrl = (url: string): string => {
    if (url && url.includes('smile-score.com') && !url.includes('www.smile-score.com')) {
      return url.replace('smile-score.com', 'www.smile-score.com');
    }
    return url;
  };
  
  // On web, use EXPO_PUBLIC_APP_URL or fall back to window.location.origin
  if (Platform.OS === 'web') {
    if (apiUrl) {
      return normalizeUrl(apiUrl);
    }
    if (typeof window !== 'undefined' && window.location) {
      return normalizeUrl(window.location.origin);
    }
  }
  
  // On mobile, replace localhost with appropriate network address ONLY if it contains localhost
  if (Platform.OS !== 'web') {
    if (apiUrl) {
      // Normalize URL first
      apiUrl = normalizeUrl(apiUrl);
      
      // Only replace localhost if the URL actually contains it (development mode)
      if (apiUrl.includes('localhost')) {
        // Replace localhost with network IP for mobile devices
        if (Platform.OS === 'android') {
          // Android emulator uses 10.0.2.2 to access host machine's localhost
          apiUrl = apiUrl.replace('localhost', '10.0.2.2');
        } else if (Platform.OS === 'ios') {
          // For iOS, we need to detect if we're in development
          // In production, EXPO_PUBLIC_APP_URL should be set to the production URL
          // Only replace localhost in development
          // Note: In production builds, this should never be reached if EXPO_PUBLIC_APP_URL is set correctly
          console.warn('iOS development: localhost detected. Ensure EXPO_PUBLIC_APP_URL is set for production.');
          // For development, you'll need to set this to your local network IP
          // For production, EXPO_PUBLIC_APP_URL should be set to https://www.smile-score.com
          apiUrl = apiUrl.replace('localhost', '10.0.0.36');
        }
      }
      // If apiUrl doesn't contain localhost, normalize and return it (production URL)
      return normalizeUrl(apiUrl);
    }
    
    // If no EXPO_PUBLIC_APP_URL set, this is an error in production
    // Use a production fallback or throw an error
    if (__DEV__) {
      // Development fallback
      if (Platform.OS === 'android') {
        return 'http://10.0.2.2:3000';
      }
      // iOS development - you'll need to update this IP for your network
      console.warn('EXPO_PUBLIC_APP_URL not set. Using development fallback. Set EXPO_PUBLIC_APP_URL for production.');
      return 'http://10.0.0.36:3000';
    } else {
      // Production: EXPO_PUBLIC_APP_URL should always be set
      console.error('EXPO_PUBLIC_APP_URL is not set in production!');
      return 'https://www.smile-score.com'; // Production fallback - use www to avoid redirect
    }
  }
  
  // Fallback
  return apiUrl || (__DEV__ ? 'http://localhost:3000' : 'https://www.smile-score.com');
}

