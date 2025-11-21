import { createClient } from '@/lib/supabase/server';
import type { SupabaseClient } from '@supabase/supabase-js';

const ANALYSIS_LIMITS = {
  essential: 10, // 10 analyses per month
  pro: 999, // Effectively unlimited (fair use)
} as const;

export async function checkAnalysisLimit(
  userId: string,
  supabaseClient?: SupabaseClient
): Promise<{
  allowed: boolean;
  remaining: number;
  limit: number;
  tier: string | null;
}> {
  const supabase = supabaseClient || await createClient();

  // Get user's subscription
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('tier')
    .eq('user_id', userId)
    .eq('status', 'active')
    .single();

  if (!subscription) {
    return {
      allowed: false,
      remaining: 0,
      limit: 0,
      tier: null,
    };
  }

  const tier = subscription.tier as 'essential' | 'pro';
  const limit = ANALYSIS_LIMITS[tier];

  // Get current month's analyses
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const { count } = await supabase
    .from('analyses')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfMonth.toISOString());

  const used = count || 0;
  const remaining = Math.max(0, limit - used);

  return {
    allowed: remaining > 0,
    remaining,
    limit,
    tier,
  };
}

export async function enforceAnalysisLimit(
  userId: string,
  supabaseClient?: SupabaseClient
): Promise<{
  allowed: boolean;
  message?: string;
}> {
  const limitCheck = await checkAnalysisLimit(userId, supabaseClient);

  if (!limitCheck.allowed) {
    return {
      allowed: false,
      message:
        limitCheck.tier === 'essential'
          ? `You've reached your monthly limit of ${limitCheck.limit} analyses. Upgrade to Pro for unlimited analyses.`
          : 'Analysis limit reached. Please contact support.',
    };
  }

  return { allowed: true };
}

