-- Add streak tracking columns to profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'current_streak'
  ) THEN
    ALTER TABLE public.profiles ADD COLUMN current_streak INTEGER DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'last_analysis_at'
  ) THEN
    ALTER TABLE public.profiles ADD COLUMN last_analysis_at TIMESTAMPTZ;
  END IF;
END $$;

-- Function to update streak on new analysis
CREATE OR REPLACE FUNCTION update_streak_on_analysis()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Update last_analysis_at and calculate streak
  UPDATE profiles
  SET
    last_analysis_at = NEW.created_at,
    current_streak = CASE
      WHEN last_analysis_at IS NULL THEN 1
      WHEN last_analysis_at > NOW() - INTERVAL '48 hours' THEN current_streak + 1
      ELSE 1  -- Reset streak if gap > 48 hours
    END
  WHERE id = NEW.user_id;

  RETURN NEW;
END;
$$;

-- Create trigger to update streak on analysis INSERT
DROP TRIGGER IF EXISTS analysis_streak_trigger ON analyses;
CREATE TRIGGER analysis_streak_trigger
  AFTER INSERT ON analyses
  FOR EACH ROW
  EXECUTE FUNCTION update_streak_on_analysis();

-- Function to check for users with streaks at risk
-- Users who haven't analyzed in 20+ hours but have a streak
-- Deduplication: Don't send if already sent in last 24 hours
CREATE OR REPLACE FUNCTION check_streak_at_risk()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO scheduled_notifications (user_id, notification_type, scheduled_time, status)
  SELECT
    p.id,
    'streak_reminder',
    NOW(),
    'pending'
  FROM profiles p
  LEFT JOIN analyses a ON a.user_id = p.id
    AND a.created_at > NOW() - INTERVAL '20 hours'
  WHERE
    p.push_token IS NOT NULL
    AND a.id IS NULL  -- No recent analysis
    AND p.last_analysis_at IS NOT NULL  -- Has analyzed before
    AND p.last_analysis_at > NOW() - INTERVAL '7 days'  -- Active user
    AND NOT EXISTS (
      SELECT 1 FROM scheduled_notifications sn
      WHERE sn.user_id = p.id
        AND sn.notification_type = 'streak_reminder'
        AND sn.created_at > NOW() - INTERVAL '24 hours'
    );
END;
$$;

-- Function to check for streak milestones (7, 14, 30, 60, 90, 180, 365 days)
CREATE OR REPLACE FUNCTION check_milestones()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  milestone_days INT[] := ARRAY[7, 14, 30, 60, 90, 180, 365];
BEGIN
  INSERT INTO scheduled_notifications (user_id, notification_type, scheduled_time, status, task_name)
  SELECT
    p.id,
    'milestone',
    NOW(),
    'pending',
    p.current_streak::text || ' day streak!'
  FROM profiles p
  WHERE
    p.push_token IS NOT NULL
    AND p.current_streak = ANY(milestone_days)
    AND NOT EXISTS (
      SELECT 1 FROM scheduled_notifications sn
      WHERE sn.user_id = p.id
        AND sn.notification_type = 'milestone'
        AND sn.task_name = p.current_streak::text || ' day streak!'
    );
END;
$$;

-- Function to check for inactive users (7-30 days since last analysis)
-- Don't spam long-inactive users (>30 days)
CREATE OR REPLACE FUNCTION check_inactive_users()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO scheduled_notifications (user_id, notification_type, scheduled_time, status)
  SELECT
    p.id,
    'motivational',
    NOW(),
    'pending'
  FROM profiles p
  WHERE
    p.push_token IS NOT NULL
    AND p.last_analysis_at < NOW() - INTERVAL '7 days'
    AND p.last_analysis_at > NOW() - INTERVAL '30 days'
    AND NOT EXISTS (
      SELECT 1 FROM scheduled_notifications sn
      WHERE sn.user_id = p.id
        AND sn.notification_type = 'motivational'
        AND sn.created_at > NOW() - INTERVAL '7 days'
    );
END;
$$;
