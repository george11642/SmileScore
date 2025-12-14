import { createClient } from '@/lib/supabase/server';

export async function checkSubscription(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('subscriptions')
    .select('tier, status, current_period_end')
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  // If no subscription found, return null
  if (!data) {
    return null;
  }

  // Check if subscription has expired
  // If current_period_end is null, treat as lifetime/valid subscription
  // Otherwise, check if it's in the future
  if (data.current_period_end) {
    const expirationDate = new Date(data.current_period_end);
    const now = new Date();
    if (expirationDate <= now) {
      // Subscription has expired
      return null;
    }
  }

  return data;
}

export async function requireSubscription(userId: string) {
  const subscription = await checkSubscription(userId);
  if (!subscription) {
    throw new Error('Subscription required');
  }
  return subscription;
}

