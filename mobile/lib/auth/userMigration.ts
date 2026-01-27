import { supabase } from '../supabase/client';
import Purchases from 'react-native-purchases';
import type { User } from '@supabase/supabase-js';

export type MigrationResult = {
  success: boolean;
  method: 'email' | 'oauth' | 'merge';
  needsEmailVerification?: boolean;
  needsMerge?: boolean;
  mergeSourceUserId?: string;
  error?: string;
};

export type MergeStrategy = 'keep_anonymous' | 'keep_existing' | 'merge_both';

/**
 * Main migration entry point for converting anonymous users to permanent accounts
 * @param options - Email or OAuth provider for conversion
 * @returns Migration result with status and next steps
 */
export const migrateAnonymousUser = async (options: {
  email?: string;
  provider?: 'google' | 'apple';
}): Promise<MigrationResult> => {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        success: false,
        method: 'email',
        error: 'No user session found',
      };
    }

    // Check if user is actually anonymous
    const isAnonymous = user.app_metadata?.is_anonymous === true;
    if (!isAnonymous) {
      return {
        success: false,
        method: 'email',
        error: 'User is already a permanent account',
      };
    }

    // Email conversion
    if (options.email) {
      try {
        const { data, error } = await supabase.auth.updateUser({ email: options.email });

        if (error) {
          // Check if email already exists - requires manual merge
          if (
            error.message.includes('already exists') ||
            error.message.includes('already registered') ||
            error.message.includes('User already registered')
          ) {
            console.warn('[userMigration] Email already exists, merge required');
            return {
              success: false,
              method: 'email',
              needsMerge: true,
              error: 'Email already exists. Please sign in with your existing account.',
            };
          }

          console.error('[userMigration] Email conversion failed:', error.message);
          return {
            success: false,
            method: 'email',
            error: error.message,
          };
        }

        if (__DEV__) {
          console.log('[userMigration] Email conversion initiated:', {
            userId: data.user?.id,
            email: data.user?.email,
          });
        }

        // User needs to verify email before we identify to RevenueCat
        return {
          success: true,
          method: 'email',
          needsEmailVerification: true,
        };
      } catch (error) {
        console.error('[userMigration] Unexpected error during email conversion:', error);
        return {
          success: false,
          method: 'email',
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }

    // OAuth conversion
    if (options.provider) {
      try {
        const { data, error } = await supabase.auth.linkIdentity({ provider: options.provider });

        if (error) {
          console.error('[userMigration] OAuth conversion failed:', error.message);
          return {
            success: false,
            method: 'oauth',
            error: error.message,
          };
        }

        if (__DEV__) {
          console.log('[userMigration] OAuth conversion initiated:', {
            provider: options.provider,
            url: data?.url,
          });
        }

        // After OAuth completes, identify to RevenueCat
        // This happens automatically when user returns to app
        const {
          data: { user: updatedUser },
        } = await supabase.auth.getUser();

        if (updatedUser && !updatedUser.app_metadata?.is_anonymous) {
          await identifyToRevenueCat(updatedUser.id);
        }

        return {
          success: true,
          method: 'oauth',
        };
      } catch (error) {
        console.error('[userMigration] Unexpected error during OAuth conversion:', error);
        return {
          success: false,
          method: 'oauth',
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }

    return {
      success: false,
      method: 'email',
      error: 'No email or provider specified',
    };
  } catch (error) {
    console.error('[userMigration] Unexpected error in migrateAnonymousUser:', error);
    return {
      success: false,
      method: 'email',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

/**
 * Handle case where user tries to convert but email already exists
 * Signs into existing account and merges anonymous user's data
 * @param existingEmail - Email that already has an account
 * @param password - Password for existing account
 * @param strategy - How to handle conflicting data
 * @returns Migration result
 */
export const handleExistingEmailMerge = async (
  existingEmail: string,
  password: string,
  strategy: MergeStrategy
): Promise<MigrationResult> => {
  try {
    // Get current anonymous user ID before signing out
    const {
      data: { user: anonUser },
    } = await supabase.auth.getUser();

    if (!anonUser) {
      return {
        success: false,
        method: 'merge',
        error: 'No anonymous user session found',
      };
    }

    const anonUserId = anonUser.id;

    // Sign in with existing account credentials
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: existingEmail,
      password,
    });

    if (signInError) {
      console.error('[userMigration] Sign in failed for merge:', signInError.message);
      return {
        success: false,
        method: 'merge',
        error: 'Invalid email or password',
      };
    }

    if (!signInData.user) {
      return {
        success: false,
        method: 'merge',
        error: 'Sign in succeeded but no user returned',
      };
    }

    const existingUserId = signInData.user.id;

    // Handle merge based on strategy
    try {
      if (strategy === 'keep_anonymous') {
        // Reassign anonymous data to existing user
        await reassignAnonymousData(anonUserId, existingUserId);
      } else if (strategy === 'keep_existing') {
        // Discard anonymous data (no reassignment needed)
        console.log('[userMigration] Discarding anonymous data per user choice');
      } else if (strategy === 'merge_both') {
        // Combine data - for now same as keep_anonymous
        // Could implement more sophisticated merge logic in the future
        await reassignAnonymousData(anonUserId, existingUserId);
      }

      // Identify to RevenueCat with existing user ID
      await identifyToRevenueCat(existingUserId);

      if (__DEV__) {
        console.log('[userMigration] Merge complete:', {
          anonUserId,
          existingUserId,
          strategy,
        });
      }

      return {
        success: true,
        method: 'merge',
      };
    } catch (mergeError) {
      console.error('[userMigration] Data merge failed:', mergeError);
      return {
        success: false,
        method: 'merge',
        error:
          mergeError instanceof Error
            ? mergeError.message
            : 'Failed to merge data between accounts',
      };
    }
  } catch (error) {
    console.error('[userMigration] Unexpected error in handleExistingEmailMerge:', error);
    return {
      success: false,
      method: 'merge',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

/**
 * Reassign anonymous user's data to existing permanent user
 * Updates all user-owned tables with new user_id
 * @param fromUserId - Anonymous user ID
 * @param toUserId - Permanent user ID
 */
export const reassignAnonymousData = async (
  fromUserId: string,
  toUserId: string
): Promise<void> => {
  try {
    // Update analyses table
    const { error: analysesError } = await supabase
      .from('analyses')
      .update({ user_id: toUserId })
      .eq('user_id', fromUserId);

    if (analysesError) {
      console.error('[userMigration] Failed to reassign analyses:', analysesError.message);
      throw new Error(`Failed to reassign analyses: ${analysesError.message}`);
    }

    // TODO: Update other user-owned tables if they exist
    // - routines
    // - habits
    // - user preferences
    // - etc.

    if (__DEV__) {
      console.log('[userMigration] Data reassignment complete:', {
        fromUserId,
        toUserId,
      });
    }
  } catch (error) {
    console.error('[userMigration] Unexpected error in reassignAnonymousData:', error);
    throw error;
  }
};

/**
 * Identify user to RevenueCat after conversion from anonymous
 * This aliases the anonymous RevenueCat user to the identified user
 * Call this AFTER Supabase user is converted (not while still anonymous)
 * @param userId - Permanent user ID
 */
export const identifyToRevenueCat = async (userId: string): Promise<void> => {
  try {
    const { customerInfo } = await Purchases.logIn(userId);

    if (__DEV__) {
      console.log('[userMigration] RevenueCat user identified:', {
        userId,
        originalAppUserId: customerInfo.originalAppUserId,
      });
    }
  } catch (error: any) {
    console.error('[userMigration] Error identifying RevenueCat user:', error?.message || error);
    // Don't throw - RevenueCat identification is important but not critical
    // User migration is still successful even if RevenueCat fails
  }
};

/**
 * Check if user is eligible for migration
 * @param user - User object to check
 * @returns Eligibility status with reason if not eligible
 */
export const checkMigrationEligibility = (
  user: User | null
): { canMigrate: boolean; reason?: string } => {
  if (!user) {
    return {
      canMigrate: false,
      reason: 'No user session found',
    };
  }

  // Check if user is actually anonymous
  const isAnonymous = user.app_metadata?.is_anonymous === true;
  if (!isAnonymous) {
    return {
      canMigrate: false,
      reason: 'User is already a permanent account',
    };
  }

  // User must have at least one analysis to be worth migrating
  // This check would need to be async, so we'll just verify they're anonymous here
  // The actual data check can happen in the UI layer

  return {
    canMigrate: true,
  };
};
