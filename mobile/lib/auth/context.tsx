import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { Platform } from 'react-native';
import { supabase } from '../supabase/client';
import type { User, Session } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import {
  signInAnonymously as signInAnonymouslyUtil,
  isAnonymousUser as isAnonymousUserUtil,
  convertToEmailUser as convertToEmailUserUtil,
  convertWithOAuth as convertWithOAuthUtil,
} from './anonymousAuth';

const emailRedirectTo = process.env.EXPO_PUBLIC_EMAIL_REDIRECT || 'smilescore://auth/callback';
const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://smile-score.com';

// Complete OAuth session in web browser
WebBrowser.maybeCompleteAuthSession();

type AuthContextType = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAnonymous: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInAnonymously: () => Promise<void>;
  signOut: () => Promise<void>;
  convertToEmail: (email: string) => Promise<{ success: boolean; needsMerge: boolean; error?: string }>;
  convertWithOAuth: (provider: 'google' | 'apple') => Promise<{ success: boolean; error?: string }>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isAnonymous: false,
  signIn: async () => {},
  signUp: async () => {},
  signInWithGoogle: async () => {},
  signInAnonymously: async () => {},
  signOut: async () => {},
  convertToEmail: async () => ({ success: false, needsMerge: false }),
  convertWithOAuth: async () => ({ success: false }),
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Compute isAnonymous from user state
  const isAnonymous = useMemo(() => isAnonymousUserUtil(user), [user]);

  useEffect(() => {
    // On web, try to sync session from cookies first as a fallback
    const initializeSession = async () => {
      if (Platform.OS === 'web') {
        try {
          // Check if we have a session first
          const { data: { session: existingSession } } = await supabase.auth.getSession();
          
          // If no session, try syncing from cookies
          if (!existingSession) {
            if (__DEV__) {
              console.log('[AuthProvider] No session found, attempting cookie sync');
            }
            
            try {
              const { syncSessionFromCookies } = await import('./syncSession');
              const synced = await syncSessionFromCookies();
              if (synced && __DEV__) {
                console.log('[AuthProvider] Successfully synced session from cookie');
              }
            } catch (syncError) {
              if (__DEV__) {
                console.log('[AuthProvider] Cookie sync failed or no cookie found:', syncError);
              }
            }
          }
        } catch (error) {
          if (__DEV__) {
            console.log('[AuthProvider] Error during cookie sync check:', error);
          }
        }
      }
      
      // Get initial session (after potential sync)
      supabase.auth.getSession()
        .then(({ data: { session }, error }) => {
          if (error) {
            console.error('[AuthProvider] Error getting session:', error);
            // Clear invalid session data and sign out to remove bad tokens
            // This handles cases like "refresh_token_not_found"
            supabase.auth.signOut().catch(() => {
              // Ignore sign out errors - token might already be cleared
            });
            setSession(null);
            setUser(null);
          } else {
            if (__DEV__) {
              console.log('[AuthProvider] Session retrieved:', {
                hasSession: !!session,
                userId: session?.user?.id,
              });
            }
            setSession(session);
            setUser(session?.user ?? null);
          }
          setLoading(false);
        })
        .catch((error) => {
          console.error('[AuthProvider] Error getting session:', error);
          // Clear invalid session data on error and sign out to remove bad tokens
          supabase.auth.signOut().catch(() => {
            // Ignore sign out errors - token might already be cleared
          });
          setSession(null);
          setUser(null);
          setLoading(false);
        });
    };
    
    initializeSession();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Handle token refresh errors - if session becomes null due to refresh failure, clear state
      if (event === 'TOKEN_REFRESHED' && !session) {
        // Token refresh failed, clear invalid tokens
        supabase.auth.signOut().catch(() => {
          // Ignore sign out errors
        });
        setSession(null);
        setUser(null);
        setLoading(false);
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        setLoading(false);
      } else {
        // For all other events (SIGNED_IN, TOKEN_REFRESHED with session, etc.), update state
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
      },
    });

    if (error) throw error;

    // Check if user was created but needs confirmation
    if (data.user && !data.session) {
      // User created but not confirmed - this is normal
      // In development, you might want to auto-confirm or guide user
      console.log('User created, check email for confirmation');
    }
  };

  const signInWithGoogle = async () => {
    // Get the redirect URL based on platform
    const redirectUrl = Platform.OS === 'web'
      ? `${process.env.EXPO_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '')}/auth/callback`
      : Linking.createURL('auth/callback');

    console.log('Google Sign-In redirect URL:', redirectUrl);

    if (Platform.OS === 'web') {
      // Web: Use standard OAuth flow
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
        },
      });
      if (error) throw error;
    } else {
      // Native (iOS/Android): Use expo-web-browser for OAuth
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true, // We'll handle the browser ourselves
        },
      });

      if (error) throw error;
      if (!data?.url) throw new Error('No OAuth URL returned');

      // Open the OAuth URL in a web browser
      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectUrl,
        {
          showInRecents: true,
          preferEphemeralSession: false,
        }
      );

      console.log('WebBrowser result:', result.type);

      if (result.type === 'success' && result.url) {
        // Extract the URL and handle the callback
        const url = new URL(result.url);
        const params = new URLSearchParams(url.hash.substring(1)); // Remove the # from hash
        
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');

        if (accessToken) {
          // Set the session with the tokens
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken || '',
          });

          if (sessionError) throw sessionError;
        } else {
          // Try to get tokens from query params (some OAuth flows use this)
          const code = url.searchParams.get('code');
          if (code) {
            const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
            if (exchangeError) throw exchangeError;
          }
        }
      } else if (result.type === 'cancel') {
        throw new Error('Sign in was cancelled');
      }
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
    setSession(null);
  };

  const signInAnonymously = async () => {
    await signInAnonymouslyUtil();
    // The auth state listener will automatically update user/session
  };

  const convertToEmail = async (email: string) => {
    const result = await convertToEmailUserUtil(email);
    // After successful conversion, the auth state listener handles session update
    return result;
  };

  const convertWithOAuth = async (provider: 'google' | 'apple') => {
    const result = await convertWithOAuthUtil(provider);
    // After successful conversion, the auth state listener handles session update
    return result;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAnonymous,
        signIn,
        signUp,
        signInWithGoogle,
        signInAnonymously,
        signOut,
        convertToEmail,
        convertWithOAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

