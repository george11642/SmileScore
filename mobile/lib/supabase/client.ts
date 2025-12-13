import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { CookieStorageAdapter } from './cookieStorage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'placeholder_anon_key';

// Custom storage adapter for React Native using SecureStore
// On web, use cookie storage to share sessions with Next.js app
const ExpoSecureStoreAdapter = {
  getItem: async (key: string) => {
    if (Platform.OS === 'web') {
      // Use cookie storage on web to share sessions with Next.js
      return await CookieStorageAdapter.getItem(key);
    }
    return await SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string) => {
    if (Platform.OS === 'web') {
      // Use cookie storage on web to share sessions with Next.js
      return await CookieStorageAdapter.setItem(key, value);
    }
    await SecureStore.setItemAsync(key, value);
  },
  removeItem: async (key: string) => {
    if (Platform.OS === 'web') {
      // Use cookie storage on web to share sessions with Next.js
      return await CookieStorageAdapter.removeItem(key);
    }
    await SecureStore.deleteItemAsync(key);
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // Handle refresh token errors gracefully
    flowType: 'pkce',
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
    // Transport will be auto-detected by Supabase
  },
  global: {
    // Handle network errors and token refresh failures
    fetch: async (url, options = {}) => {
      try {
        // Ensure Accept header is set for REST API calls to avoid 406 errors
        // Supabase REST API requires Accept: application/json
        const urlString = url.toString();
        const isRestApiCall = urlString.includes('/rest/v1/');
        
        // Always ensure Accept header for REST API calls
        // Create new options object to avoid mutating the original
        const fetchOptions = { ...options };
        
        if (isRestApiCall) {
          const existingHeaders = fetchOptions.headers;
          
          if (existingHeaders instanceof Headers) {
            // Clone and ensure Accept is set
            const headers = new Headers(existingHeaders);
            headers.set('Accept', 'application/json'); // Always set, overwrite if exists
            fetchOptions.headers = headers;
          } else if (existingHeaders && typeof existingHeaders === 'object') {
            // Plain object - merge and ensure Accept
            fetchOptions.headers = {
              ...existingHeaders,
              'Accept': 'application/json', // Always set, overwrite if exists
            };
          } else {
            // No headers, create new object
            fetchOptions.headers = { 'Accept': 'application/json' };
          }
        }
        
        const response = await fetch(url, fetchOptions);
        
        // If we get a 400 error on token refresh, clear invalid tokens
        if (response.status === 400 && url.toString().includes('/auth/v1/token') && url.toString().includes('grant_type=refresh_token')) {
          const errorData = await response.clone().json().catch(() => ({}));
          if (errorData.error === 'refresh_token_not_found' || errorData.error_description?.includes('refresh_token')) {
            // Clear invalid tokens from storage
            if (Platform.OS === 'web') {
              // Clear Supabase auth cookie
              const { CookieStorageAdapter } = await import('./cookieStorage');
              // Try to get the cookie name and delete it
              const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
              const projectRef = supabaseUrl.match(/https?:\/\/([^.]+)\.supabase\.(co|in)/)?.[1];
              if (projectRef) {
                await CookieStorageAdapter.removeItem(`sb-${projectRef}-auth-token`);
              }
            } else {
              // For native, clear from SecureStore
              try {
                const secureStoreKeys = ['supabase.auth.token', 'sb-auth-token'];
                for (const key of secureStoreKeys) {
                  await SecureStore.deleteItemAsync(key).catch(() => {});
                }
              } catch (e) {
                // Ignore errors
              }
            }
          }
        }
        
        // Log 406 errors for debugging (but don't block the request)
        if (response.status === 406) {
          console.warn('Supabase 406 error:', {
            url: url.toString(),
            status: response.status,
            statusText: response.statusText,
          });
        }
        
        return response;
      } catch (error) {
        console.error('Supabase fetch error:', error);
        throw error;
      }
    },
  },
});

