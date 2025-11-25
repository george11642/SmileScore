import { createClient } from '@/lib/supabase/server';

export async function checkSubscription(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('subscriptions')
    .select('tier, status')
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  return data;
}

export async function requireSubscription(userId: string) {
  const subscription = await checkSubscription(userId);
  if (!subscription) {
    throw new Error('Subscription required');
  }
  return subscription;
}

