import { createClient } from '@/lib/supabase/server';
import type { SupabaseClient } from '@supabase/supabase-js';

const ANALYSIS_LIMIT = 999; // Effectively unlimited (fair use)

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

  // If no subscription, still allow but with 0 limit (will be locked)
  if (!subscription) {
    return {
      allowed: false, // Will be locked, but creation is still allowed via enforceAnalysisLimit
      remaining: 0,
      limit: 0,
      tier: null,
    };
  }

  const limit = ANALYSIS_LIMIT;

  // Get current month's analyses
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const { count, error } = await supabase
    .from('analyses')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfMonth.toISOString());

  // If query fails, log but don't block - allow the analysis
  if (error) {
    console.error('[checkAnalysisLimit] Error counting analyses:', error);
    // Return permissive values on error
    return {
      allowed: true,
      remaining: limit,
      limit,
      tier: subscription.tier,
    };
  }

  const used = count || 0;
  const remaining = Math.max(0, limit - used);

  return {
    allowed: remaining > 0,
    remaining,
    limit,
    tier: subscription.tier,
  };
}

export async function enforceAnalysisLimit(
  userId: string,
  supabaseClient?: SupabaseClient
): Promise<{
  allowed: boolean;
  shouldLock: boolean;
  message?: string;
}> {
  const limitCheck = await checkAnalysisLimit(userId, supabaseClient);

  // Always allow analysis creation (users can analyze even without subscription)
  // But mark as locked if no subscription or limit reached (for UI blurring)
  const shouldLock = !limitCheck.allowed;

  return {
    allowed: true, // Always allow creation
    shouldLock, // Lock if no subscription or limit reached
    message: shouldLock ? 'Analysis will be locked (no subscription or limit reached)' : undefined,
  };
}

