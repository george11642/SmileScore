import { supabase } from '../supabase/client';

/**
 * Check if the current user has an active subscription
 * @param userId - Optional user ID, if not provided will check from auth context
 * @returns Promise<boolean> - true if user has active subscription
 */
export async function checkSubscription(userId?: string): Promise<boolean> {
  try {
    let targetUserId = userId;
    
    // If no userId provided, try to get from auth
    if (!targetUserId) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;
      targetUserId = user.id;
    }

    const { data, error } = await supabase
      .from('subscriptions')
      .select('id, current_period_end')
      .eq('user_id', targetUserId)
      .eq('status', 'active')
      .maybeSingle();

    // If error is a 406 or other HTTP error, log it but don't throw
    if (error && error.code !== 'PGRST116') {
      console.warn('Subscription check error:', error);
    }

    // If no subscription found, return false
    if (!data) {
      return false;
    }

    // Check if subscription has expired
    // If current_period_end is null, treat as lifetime/valid subscription
    // Otherwise, check if it's in the future
    if (data.current_period_end) {
      const expirationDate = new Date(data.current_period_end);
      const now = new Date();
      if (expirationDate <= now) {
        // Subscription has expired
        return false;
      }
    }

    return true;
  } catch (error) {
    // If no subscription found, single() will throw an error
    // This is expected behavior, so return false
    return false;
  }
}

/**
 * Check subscription and navigate to pricing if no subscription
 * @param navigation - Navigation object
 * @param action - Optional callback to execute if subscription exists
 * @returns Promise<boolean> - true if user has subscription, false otherwise
 */
export async function checkSubscriptionAndPrompt(
  navigation: any,
  action?: () => void | Promise<void>
): Promise<boolean> {
  const hasSubscription = await checkSubscription();
  
  if (!hasSubscription) {
    navigation.navigate('Pricing');
    return false;
  }
  
  if (action) {
    await action();
  }
  
  return true;
}

