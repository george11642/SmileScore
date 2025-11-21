import { createClient } from '@/lib/supabase/client';

export async function getRecommendedProducts(
  userId: string
): Promise<any[]> {
  const supabase = createClient();

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('goals, sensitivity_concerns, toothpaste_preferences, toothbrush_type, brushing_frequency')
    .eq('id', userId)
    .single();

  if (!profile) return [];

  const triggers: string[] = [];

  // Determine triggers based on profile
  if (profile.goals?.includes('whiter_teeth')) {
    triggers.push('whitening');
  }
  if (profile.sensitivity_concerns?.includes('sensitive_teeth')) {
    triggers.push('sensitivity');
  }
  if (profile.toothbrush_type === 'electric') {
    triggers.push('electric');
  }
  if (profile.brushing_frequency === '1x_per_day') {
    triggers.push('improvement');
  }

  // Get products matching triggers
  const { data: products } = await supabase
    .from('product_recommendations')
    .select('*')
    .eq('is_active', true)
    .contains('recommendation_triggers', triggers)
    .limit(5);

  return products || [];
}

export async function trackProductView(userId: string, productId: string): Promise<void> {
  const supabase = createClient();

  await supabase.from('user_product_views').upsert({
    user_id: userId,
    product_id: productId,
    viewed_at: new Date().toISOString(),
    clicked: false,
  });
}

export async function trackProductClick(userId: string, productId: string): Promise<void> {
  const supabase = createClient();

  await supabase.from('user_product_views').upsert({
    user_id: userId,
    product_id: productId,
    viewed_at: new Date().toISOString(),
    clicked: true,
  });
}

