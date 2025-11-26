-- Setup pg_cron job to process notifications every 5 minutes
-- This is the PRIMARY notification processor (Vercel cron is fallback)

-- First, remove any existing notification cron jobs
SELECT cron.unschedule(jobname) 
FROM cron.job 
WHERE jobname LIKE 'process_notifications%';

-- Create a function to process notifications via pg_net HTTP call
CREATE OR REPLACE FUNCTION public.process_notifications_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  app_url TEXT;
  cron_secret TEXT;
  request_id BIGINT;
BEGIN
  -- Get the app URL from vault or use default
  -- You should store NEXT_PUBLIC_APP_URL in Supabase vault for security
  -- For now, using the production URL directly
  app_url := 'https://smile-score.com';
  
  -- Get cron secret from vault (you should set this via Supabase Dashboard > Vault)
  -- SELECT decrypted_secret INTO cron_secret FROM vault.decrypted_secrets WHERE name = 'CRON_SECRET';
  -- For now, we'll use a placeholder - you need to update this with your actual secret
  cron_secret := current_setting('app.cron_secret', true);
  
  -- If no secret configured, skip (Vercel cron will be fallback)
  IF cron_secret IS NULL OR cron_secret = '' THEN
    RAISE NOTICE 'CRON_SECRET not configured, skipping pg_cron notification processing';
    RETURN;
  END IF;
  
  -- Make HTTP request to process notifications endpoint
  SELECT net.http_post(
    url := app_url || '/api/notifications/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || cron_secret
    ),
    body := '{}'::jsonb
  ) INTO request_id;
  
  RAISE NOTICE 'Notification processing triggered, request_id: %', request_id;
END;
$$;

-- Schedule the cron job to run every 5 minutes
-- This matches the Vercel cron schedule for consistency
SELECT cron.schedule(
  'process_notifications_primary',  -- job name
  '*/5 * * * *',                    -- every 5 minutes
  $$SELECT public.process_notifications_cron()$$
);

-- Also create a function to directly process notifications in-database
-- This is a backup method that processes notifications without HTTP calls
CREATE OR REPLACE FUNCTION public.process_pending_notifications_direct()
RETURNS TABLE(
  processed INT,
  sent INT,
  failed INT,
  skipped INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  notification RECORD;
  profile RECORD;
  v_processed INT := 0;
  v_sent INT := 0;
  v_failed INT := 0;
  v_skipped INT := 0;
  current_time_str TEXT;
  request_id BIGINT;
BEGIN
  current_time_str := to_char(NOW() AT TIME ZONE 'UTC', 'HH24:MI');
  
  -- Get all pending notifications that are due
  FOR notification IN 
    SELECT sn.*, p.push_token, p.quiet_hours_start, p.quiet_hours_end, p.notification_preferences
    FROM scheduled_notifications sn
    JOIN profiles p ON sn.user_id = p.id
    WHERE sn.status = 'pending'
      AND sn.scheduled_time <= NOW()
    ORDER BY sn.scheduled_time
    LIMIT 100  -- Process in batches
  LOOP
    v_processed := v_processed + 1;
    
    -- Skip if no push token
    IF notification.push_token IS NULL OR notification.push_token = '' THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;
    
    -- Check quiet hours (simplified check)
    IF notification.quiet_hours_start IS NOT NULL AND notification.quiet_hours_end IS NOT NULL THEN
      IF current_time_str >= notification.quiet_hours_start::TEXT 
         AND current_time_str < notification.quiet_hours_end::TEXT THEN
        v_skipped := v_skipped + 1;
        CONTINUE;
      END IF;
    END IF;
    
    -- For Expo push tokens, send via Expo API using pg_net
    IF notification.push_token LIKE 'ExponentPushToken%' THEN
      BEGIN
        SELECT net.http_post(
          url := 'https://exp.host/--/api/v2/push/send',
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Accept', 'application/json'
          ),
          body := jsonb_build_object(
            'to', notification.push_token,
            'sound', 'default',
            'title', CASE notification.notification_type
              WHEN 'task_reminder' THEN 'Time for your routine!'
              WHEN 'streak_reminder' THEN 'Keep your streak going! 🔥'
              WHEN 'analysis_reminder' THEN 'Time for your monthly check-in'
              WHEN 'motivational' THEN 'You got this! 💪'
              WHEN 'milestone' THEN 'Congratulations! 🎉'
              ELSE 'SmileScore Reminder'
            END,
            'body', CASE notification.notification_type
              WHEN 'task_reminder' THEN COALESCE('Don''t forget to ' || LOWER(notification.task_name), 'Complete your daily routine')
              WHEN 'streak_reminder' THEN 'You''re doing great! Don''t break your streak'
              WHEN 'analysis_reminder' THEN 'Track your progress with a new SmileScore analysis'
              WHEN 'motivational' THEN 'Keep up the great work with your oral hygiene routine'
              WHEN 'milestone' THEN 'You''ve reached a new milestone!'
              ELSE 'Don''t forget to complete your daily routine'
            END,
            'data', jsonb_build_object('notificationId', notification.id, 'type', notification.notification_type)
          )
        ) INTO request_id;
        
        -- Mark as sent
        UPDATE scheduled_notifications 
        SET status = 'sent', sent_at = NOW(), updated_at = NOW()
        WHERE id = notification.id;
        
        v_sent := v_sent + 1;
      EXCEPTION WHEN OTHERS THEN
        -- Mark as failed
        UPDATE scheduled_notifications 
        SET status = 'failed', error_message = SQLERRM, updated_at = NOW()
        WHERE id = notification.id;
        
        v_failed := v_failed + 1;
      END;
    ELSE
      -- For other token types (web push), skip direct processing
      -- These will be handled by the HTTP endpoint
      v_skipped := v_skipped + 1;
    END IF;
  END LOOP;
  
  RETURN QUERY SELECT v_processed, v_sent, v_failed, v_skipped;
END;
$$;

-- Create a backup cron job that processes notifications directly in DB
-- This runs every 5 minutes, offset by 2 minutes from the HTTP job
-- So if HTTP job runs at :00, :05, :10... this runs at :02, :07, :12...
SELECT cron.schedule(
  'process_notifications_direct_backup',
  '2-57/5 * * * *',  -- every 5 minutes, starting at minute 2
  $$SELECT * FROM public.process_pending_notifications_direct()$$
);

-- Grant necessary permissions
GRANT USAGE ON SCHEMA net TO postgres;
GRANT EXECUTE ON FUNCTION public.process_notifications_cron() TO postgres;
GRANT EXECUTE ON FUNCTION public.process_pending_notifications_direct() TO postgres;

