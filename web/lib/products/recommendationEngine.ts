import { createClient } from '@/lib/supabase/client';

export async function getRecommendedProducts(
  userId: string
): Promise<any[]> {
  const supabase = createClient();

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('goals, sensitivity_concerns, toothpaste_preferences, toothbrush_type, brushing_frequency, flossing_frequency, mouthwash_usage')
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

/**
 * Check if a product is recommended for a specific user based on their profile
 */
export async function isProductRecommendedForUser(
  userId: string,
  productId: string
): Promise<boolean> {
  const supabase = createClient();

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('goals, sensitivity_concerns, toothpaste_preferences, toothbrush_type, brushing_frequency, flossing_frequency, mouthwash_usage')
    .eq('id', userId)
    .single();

  if (!profile) return false;

  // Get product with recommendation triggers
  const { data: product } = await supabase
    .from('product_recommendations')
    .select('recommendation_triggers')
    .eq('id', productId)
    .eq('is_active', true)
    .single();

  if (!product || !product.recommendation_triggers) return false;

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
  if (!profile.flossing_frequency || profile.flossing_frequency === 'never' || profile.flossing_frequency === 'rarely') {
    triggers.push('improvement');
  }
  if (!profile.mouthwash_usage) {
    triggers.push('improvement');
  }

  // Check if any user triggers match product triggers
  const productTriggers = product.recommendation_triggers as string[];
  return triggers.some(trigger => productTriggers.includes(trigger));
}

/**
 * Get list of recommended product IDs for a user
 */
export async function getRecommendedProductIds(userId: string): Promise<string[]> {
  const supabase = createClient();

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('goals, sensitivity_concerns, toothpaste_preferences, toothbrush_type, brushing_frequency, flossing_frequency, mouthwash_usage')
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
  if (!profile.flossing_frequency || profile.flossing_frequency === 'never' || profile.flossing_frequency === 'rarely') {
    triggers.push('improvement');
  }
  if (!profile.mouthwash_usage) {
    triggers.push('improvement');
  }

  if (triggers.length === 0) return [];

  // Get products matching triggers
  const { data: products } = await supabase
    .from('product_recommendations')
    .select('id')
    .eq('is_active', true)
    .contains('recommendation_triggers', triggers);

  return products?.map(p => p.id) || [];
}

