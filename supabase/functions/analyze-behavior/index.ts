// Analyze Behavior Edge Function
// Purpose: Run periodic behavior analysis to detect users needing notifications
// Triggers: pg_cron schedule (multiple times daily)
// Actions: Invokes check_streak_at_risk, check_milestones, check_inactive_users

import { createServiceClient } from '../_shared/supabase.ts';
import { createErrorResponse, handleError } from '../_shared/errors.ts';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Accept POST or GET (for manual testing via dashboard)
    if (req.method !== 'POST' && req.method !== 'GET') {
      return createErrorResponse('Method not allowed', 405);
    }

    const supabase = createServiceClient();
    const startTime = Date.now();

    // Run behavior check functions in sequence
    // Each function inserts pending notifications which trigger send-push-notification webhook

    console.log('[AnalyzeBehavior] Starting behavior checks...');

    // Check 1: Streak at risk (users inactive 20+ hours within 48h window)
    console.log('[AnalyzeBehavior] Running streak check...');
    const { error: streakError } = await supabase.rpc('check_streak_at_risk');

    if (streakError) {
      console.error('[AnalyzeBehavior] Streak check error:', streakError);
      // Continue with other checks even if one fails
    } else {
      console.log('[AnalyzeBehavior] Streak check complete');
    }

    // Check 2: Milestones (7/14/30/60/90/180/365 day streaks)
    console.log('[AnalyzeBehavior] Running milestone check...');
    const { error: milestoneError } = await supabase.rpc('check_milestones');

    if (milestoneError) {
      console.error('[AnalyzeBehavior] Milestone check error:', milestoneError);
    } else {
      console.log('[AnalyzeBehavior] Milestone check complete');
    }

    // Check 3: Inactive users (7-30 days since last analysis)
    console.log('[AnalyzeBehavior] Running inactive user check...');
    const { error: inactiveError } = await supabase.rpc('check_inactive_users');

    if (inactiveError) {
      console.error('[AnalyzeBehavior] Inactive user check error:', inactiveError);
    } else {
      console.log('[AnalyzeBehavior] Inactive user check complete');
    }

    const duration = Date.now() - startTime;
    console.log(`[AnalyzeBehavior] All checks complete in ${duration}ms`);

    // Return success with timing information
    return new Response(
      JSON.stringify({
        status: 'completed',
        timestamp: new Date().toISOString(),
        duration_ms: duration,
        checks: {
          streak_at_risk: !streakError,
          milestones: !milestoneError,
          inactive_users: !inactiveError,
        },
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('[AnalyzeBehavior] Unexpected error:', error);
    const message = handleError(error);
    return createErrorResponse(message, 500);
  }
});
