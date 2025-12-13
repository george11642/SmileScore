/**
 * Cookie-based storage adapter for Supabase auth on web
 * Shares the same session cookies as Next.js (@supabase/ssr)
 * This allows seamless authentication between marketing site and Expo web app
 */

/**
 * Extract project reference from Supabase URL
 * Example: https://abc123.supabase.co -> abc123
 */
function getProjectRef(url: string): string | null {
  if (typeof window === 'undefined') return null;
  
  try {
    const match = url.match(/https?:\/\/([^.]+)\.supabase\.(co|in)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Get the Supabase auth cookie name
 * Format: sb-{project-ref}-auth-token
 * This matches the cookie name used by @supabase/ssr
 */
function getAuthCookieName(): string {
  if (typeof window === 'undefined') return 'sb-auth-token';
  
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
  const projectRef = getProjectRef(supabaseUrl);
  
  if (projectRef) {
    return `sb-${projectRef}-auth-token`;
  }
  
  // Fallback to default if we can't extract project ref
  return 'sb-auth-token';
}

/**
 * Parse cookie string to get a specific cookie value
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
 * Set a cookie with proper attributes matching @supabase/ssr format
 */
function setCookie(
  name: string,
  value: string,
  maxAge: number = 31536000, // 1 year in seconds (matches Supabase SSR default)
  options: {
    path?: string;
    domain?: string;
    sameSite?: 'strict' | 'lax' | 'none';
    secure?: boolean;
  } = {}
): void {
  if (typeof document === 'undefined') return;
  
  const {
    path = '/',
    domain,
    sameSite = 'lax',
    secure = window.location.protocol === 'https:',
  } = options;
  
  const cookieValue = encodeURIComponent(value);
  let cookieString = `${name}=${cookieValue}; path=${path}; max-age=${maxAge}`;
  
  if (domain) {
    cookieString += `; domain=${domain}`;
  }
  
  cookieString += `; SameSite=${sameSite}`;
  
  if (secure) {
    cookieString += '; Secure';
  }
  
  document.cookie = cookieString;
}

/**
 * Delete a cookie
 */
function deleteCookie(name: string, options: { path?: string; domain?: string } = {}): void {
  if (typeof window === 'undefined') return;
  
  const { path = '/', domain } = options;
  
  // Set cookie with max-age=0 to delete it
  let cookieString = `${name}=; path=${path}; max-age=0`;
  
  if (domain) {
    cookieString += `; domain=${domain}`;
  }
  
  document.cookie = cookieString;
}

/**
 * Cookie-based storage adapter for Supabase auth
 * Compatible with @supabase/ssr cookie format
 * 
 * Supabase JS client passes storage keys like "sb-{project-ref}-auth-token"
 * We use that key directly as the cookie name to match @supabase/ssr format
 */
export const CookieStorageAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (typeof window === 'undefined') return null;
    
    // Supabase passes the storage key (e.g., "sb-abc123-auth-token")
    // Use it directly as the cookie name - it should match the cookie set by @supabase/ssr
    const cookieValue = getCookie(key);
    
    // Debug logging (can be removed in production)
    if (__DEV__ && key.includes('auth-token')) {
      console.log('[CookieStorage] getItem:', { 
        key, 
        found: !!cookieValue,
        valueLength: cookieValue?.length || 0,
        allCookies: document.cookie.split(';').map(c => c.trim().split('=')[0]),
      });
    }
    
    return cookieValue;
  },
  
  setItem: async (key: string, value: string): Promise<void> => {
    if (typeof window === 'undefined') return;
    
    // Use the key directly as the cookie name
    // This ensures it matches what @supabase/ssr uses
    try {
      // Parse the value to extract expiration if available
      let maxAge = 31536000; // Default 1 year
      try {
        const sessionData = JSON.parse(value);
        if (sessionData.expires_at) {
          const expiresAt = new Date(sessionData.expires_at * 1000);
          const now = new Date();
          const diffSeconds = Math.floor((expiresAt.getTime() - now.getTime()) / 1000);
          if (diffSeconds > 0) {
            maxAge = diffSeconds;
          }
        }
      } catch {
        // If value is not JSON, use default maxAge
      }
      
      // Store the value directly in the cookie using the key as the cookie name
      setCookie(key, value, maxAge, {
        path: '/',
        sameSite: 'lax',
        secure: window.location.protocol === 'https:',
      });
      
      // Debug logging
      if (__DEV__ && key.includes('auth-token')) {
        try {
          const sessionData = JSON.parse(value);
          console.log('[CookieStorage] setItem:', { 
            key, 
            hasValue: !!value,
            valueLength: value.length,
            hasAccessToken: !!sessionData.access_token,
            hasRefreshToken: !!sessionData.refresh_token,
            expiresAt: sessionData.expires_at,
          });
        } catch {
          console.log('[CookieStorage] setItem:', { key, hasValue: !!value, valueLength: value.length });
        }
      }
    } catch (error) {
      console.error('[CookieStorage] Error setting auth cookie:', error);
    }
  },
  
  removeItem: async (key: string): Promise<void> => {
    if (typeof window === 'undefined') return;
    
    // Delete the cookie using the key as the cookie name
    deleteCookie(key, { path: '/' });
    
    // Debug logging
    if (__DEV__ && key.includes('auth-token')) {
      console.log('[CookieStorage] removeItem:', { key });
    }
  },
};
