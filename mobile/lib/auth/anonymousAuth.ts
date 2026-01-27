import { supabase } from '../supabase/client';
import type { User } from '@supabase/supabase-js';

/**
 * Sign in anonymously to Supabase
 * Creates a temporary session with is_anonymous claim in JWT
 * @returns The anonymous user or null on error
 */
export const signInAnonymously = async () => {
  try {
    const { data, error } = await supabase.auth.signInAnonymously();

    if (error) {
      console.error('[anonymousAuth] Sign in failed:', error.message);
      throw error;
    }

    if (__DEV__) {
      console.log('[anonymousAuth] Anonymous sign in successful:', {
        userId: data.user?.id,
        isAnonymous: data.user?.app_metadata?.is_anonymous,
      });
    }

    return data.user;
  } catch (error) {
    console.error('[anonymousAuth] Unexpected error during sign in:', error);
    throw error;
  }
};

/**
 * Check if a user is anonymous
 * @param user - The user object to check
 * @returns true if user is anonymous, false otherwise
 */
export const isAnonymousUser = (user: User | null): boolean => {
  if (!user) return false;

  // Check both patterns: app_metadata.is_anonymous (new) and user.is_anonymous (direct property)
  return (
    user.app_metadata?.is_anonymous === true ||
    (user as any)?.is_anonymous === true
  );
};

/**
 * Convert anonymous user to email/password user
 * @param email - The email address to associate with the account
 * @returns Object with success status, needsMerge flag, and optional error
 */
export const convertToEmailUser = async (
  email: string
): Promise<{ success: boolean; needsMerge: boolean; error?: string }> => {
  try {
    const { data, error } = await supabase.auth.updateUser({ email });

    if (error) {
      // Check if email already exists - requires manual merge
      if (
        error.message.includes('already exists') ||
        error.message.includes('already registered') ||
        error.message.includes('User already registered')
      ) {
        console.warn('[anonymousAuth] Email already exists, merge required');
        return {
          success: false,
          needsMerge: true,
          error: 'Email already exists. Please sign in with your existing account.',
        };
      }

      console.error('[anonymousAuth] Email conversion failed:', error.message);
      return {
        success: false,
        needsMerge: false,
        error: error.message,
      };
    }

    if (__DEV__) {
      console.log('[anonymousAuth] Email conversion successful:', {
        userId: data.user?.id,
        email: data.user?.email,
      });
    }

    return { success: true, needsMerge: false };
  } catch (error) {
    console.error('[anonymousAuth] Unexpected error during email conversion:', error);
    return {
      success: false,
      needsMerge: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

/**
 * Convert anonymous user to OAuth user
 * @param provider - The OAuth provider (google or apple)
 * @returns Object with success status and optional error
 */
export const convertWithOAuth = async (
  provider: 'google' | 'apple'
): Promise<{ success: boolean; error?: string }> => {
  try {
    const { data, error } = await supabase.auth.linkIdentity({ provider });

    if (error) {
      console.error('[anonymousAuth] OAuth conversion failed:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }

    if (__DEV__) {
      console.log('[anonymousAuth] OAuth conversion successful:', {
        provider,
        url: data?.url,
      });
    }

    return { success: true };
  } catch (error) {
    console.error('[anonymousAuth] Unexpected error during OAuth conversion:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

/**
 * Get all data created by the current anonymous user
 * Used for merge conflict resolution when user converts to permanent account
 * @returns Array of analyses created by the anonymous user
 */
export const getAnonymousUserData = async () => {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      console.warn('[anonymousAuth] No user session found');
      return [];
    }

    // Query analyses table for user's records
    const { data: analyses, error } = await supabase
      .from('analyses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[anonymousAuth] Failed to fetch user data:', error.message);
      throw error;
    }

    if (__DEV__) {
      console.log('[anonymousAuth] Fetched anonymous user data:', {
        userId: user.id,
        analysisCount: analyses?.length || 0,
      });
    }

    return analyses || [];
  } catch (error) {
    console.error('[anonymousAuth] Unexpected error fetching user data:', error);
    return [];
  }
};
