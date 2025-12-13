/**
 * Session sync utility for web platform
 * Syncs session from cookies (set by Next.js @supabase/ssr) to Supabase client
 * This ensures seamless authentication when navigating from marketing site to /app
 */

import { Platform } from 'react-native';
import { supabase } from '../supabase/client';

/**
 * Get the Supabase auth cookie name
 */
function getAuthCookieName(): string {
  if (typeof window === 'undefined') return 'sb-auth-token';
  
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
  const match = supabaseUrl.match(/https?:\/\/([^.]+)\.supabase\.(co|in)/);
  const projectRef = match ? match[1] : null;
  
  if (projectRef) {
    return `sb-${projectRef}-auth-token`;
  }
  
  return 'sb-auth-token';
}

/**
 * Get cookie value by name
 */
function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  
  const nameEQ = name + '=';
  const ca = document.cookie.split(';');
  
  for (let i = 0; i < ca.length; i++) {
    let c = ca[i];
    while (c.charAt(0) === ' ') c = c.substring(1, c.length);
    if (c.indexOf(nameEQ) === 0) {
      return decodeURIComponent(c.substring(nameEQ.length, c.length));
    }
  }
  
  return null;
}

/**
 * Sync session from cookies to Supabase client
 * This is called when the Expo web app loads to ensure session is available
 * Returns true if a session was synced, false otherwise
 */
export async function syncSessionFromCookies(): Promise<boolean> {
  if (Platform.OS !== 'web') {
    return false;
  }
  
  if (typeof window === 'undefined') {
    return false;
  }
  
  try {
    // Get the cookie name first
    const cookieName = getAuthCookieName();
    
    if (__DEV__) {
      console.log('[SessionSync] Starting sync, checking cookie:', cookieName);
    }
    
    // Check if we already have a session (but don't rely on this - cookie might be newer)
    const { data: { session: existingSession } } = await supabase.auth.getSession();
    if (existingSession) {
      if (__DEV__) {
        console.log('[SessionSync] Already have session, but checking cookie anyway');
      }
    }
    
    const cookieValue = getCookie(cookieName);
    
    if (!cookieValue) {
      if (__DEV__) {
        console.log('[SessionSync] No cookie found:', cookieName);
        console.log('[SessionSync] Available cookies:', document.cookie.split(';').map(c => c.trim().split('=')[0]));
      }
      return false;
    }
    
    if (__DEV__) {
      console.log('[SessionSync] Found cookie, length:', cookieValue.length);
    }
    
    // Parse the cookie value (it's JSON)
    let sessionData: any;
    try {
      sessionData = JSON.parse(cookieValue);
    } catch (error) {
      console.error('[SessionSync] Error parsing cookie value:', error);
      return false;
    }
    
    // Extract tokens from session data
    // The cookie format from @supabase/ssr contains the full session object
    const accessToken = sessionData.access_token;
    const refreshToken = sessionData.refresh_token;
    
    if (!accessToken || !refreshToken) {
      if (__DEV__) {
        console.log('[SessionSync] Cookie missing tokens', {
          hasAccessToken: !!accessToken,
          hasRefreshToken: !!refreshToken,
        });
      }
      return false;
    }
    
    if (__DEV__) {
      console.log('[SessionSync] Setting session from cookie tokens');
    }
    
    // Set the session in Supabase client
    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    
    if (error) {
      console.error('[SessionSync] Error setting session:', error);
      return false;
    }
    
    if (data.session) {
      if (__DEV__) {
        console.log('[SessionSync] Successfully synced session from cookie', {
          userId: data.session.user?.id,
          expiresAt: data.session.expires_at,
        });
      }
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('[SessionSync] Error syncing session from cookie:', error);
    return false;
  }
}
