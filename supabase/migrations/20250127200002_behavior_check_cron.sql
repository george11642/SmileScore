-- Schedule behavior analysis checks using pg_cron
-- Purpose: Automatically detect users needing behavior-triggered notifications
-- Functions: check_streak_at_risk, check_milestones, check_inactive_users

-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Grant usage to postgres role (required for pg_cron)
GRANT USAGE ON SCHEMA cron TO postgres;

-- Remove any existing behavior check cron jobs (for migration idempotency)
SELECT cron.unschedule(jobname)
FROM cron.job
WHERE jobname LIKE 'check-%';

-- Schedule streak-at-risk checks multiple times daily
-- Run at 8am, 12pm, 4pm, 8pm UTC to catch users in different timezones
-- Detects users who haven't analyzed in 20+ hours (within 48h streak window)
SELECT cron.schedule(
  'check-streak-at-risk',
  '0 8,12,16,20 * * *',
  $$SELECT check_streak_at_risk()$$
);

-- Schedule milestone checks once daily at 9am UTC
-- Detects users hitting 7/14/30/60/90/180/365 day streaks
-- Daily is sufficient since achievements are date-based
SELECT cron.schedule(
  'check-milestones',
  '0 9 * * *',
  $$SELECT check_milestones()$$
);

-- Schedule inactive user checks once daily at 10am UTC
-- Re-engages users inactive 7-30 days (not spamming long-gone users)
-- Daily prevents notification spam
SELECT cron.schedule(
  'check-inactive-users',
  '0 10 * * *',
  $$SELECT check_inactive_users()$$
);

-- Log cron job creation for verification
DO $$
BEGIN
  RAISE NOTICE 'Behavior notification cron jobs created:';
  RAISE NOTICE '- check-streak-at-risk: 8am, 12pm, 4pm, 8pm UTC (4x daily)';
  RAISE NOTICE '- check-milestones: 9am UTC (daily)';
  RAISE NOTICE '- check-inactive-users: 10am UTC (daily)';
  RAISE NOTICE 'Note: Times are UTC. Adjust for target user timezone if needed.';
END $$;

-- Grant execute permissions for cron jobs
GRANT EXECUTE ON FUNCTION public.check_streak_at_risk() TO postgres;
GRANT EXECUTE ON FUNCTION public.check_milestones() TO postgres;
GRANT EXECUTE ON FUNCTION public.check_inactive_users() TO postgres;
