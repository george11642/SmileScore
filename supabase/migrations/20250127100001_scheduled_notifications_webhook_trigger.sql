-- Enable pg_net extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA net;

-- Create webhook trigger function for push notifications
CREATE OR REPLACE FUNCTION public.trigger_send_push_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, net
AS $$
DECLARE
  supabase_url text;
  service_role_key text;
  payload jsonb;
  request_id bigint;
BEGIN
  -- Get Supabase URL and service role key from vault
  -- These must be stored in Supabase Dashboard > Vault or as app settings
  supabase_url := current_setting('app.supabase_url', true);
  service_role_key := current_setting('app.service_role_key', true);

  -- Fallback to environment defaults if settings not available
  IF supabase_url IS NULL OR supabase_url = '' THEN
    supabase_url := 'https://' || current_setting('supabase.project_ref', true) || '.supabase.co';
  END IF;

  -- Build webhook payload matching expected format
  payload := jsonb_build_object(
    'type', TG_OP,
    'table', TG_TABLE_NAME,
    'schema', TG_TABLE_SCHEMA,
    'record', row_to_json(NEW)::jsonb,
    'old_record', CASE WHEN TG_OP = 'UPDATE' THEN row_to_json(OLD)::jsonb ELSE NULL END
  );

  -- Only trigger for pending notifications
  IF NEW.status = 'pending' AND service_role_key IS NOT NULL THEN
    -- Make async HTTP request to Edge Function via pg_net
    SELECT net.http_post(
      url := supabase_url || '/functions/v1/send-push-notification',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || service_role_key
      ),
      body := payload
    ) INTO request_id;

    RAISE LOG 'Push notification webhook triggered for notification %: request_id=%', NEW.id, request_id;
  ELSE
    RAISE LOG 'Push notification webhook skipped - status=%, service_key_configured=%', NEW.status, service_role_key IS NOT NULL;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger on scheduled_notifications table
DROP TRIGGER IF EXISTS on_scheduled_notification_insert ON public.scheduled_notifications;

CREATE TRIGGER on_scheduled_notification_insert
  AFTER INSERT ON public.scheduled_notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_send_push_notification();

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.trigger_send_push_notification() TO authenticated;
GRANT EXECUTE ON FUNCTION public.trigger_send_push_notification() TO service_role;

-- Add comment for documentation
COMMENT ON FUNCTION public.trigger_send_push_notification() IS
  'Webhook trigger that calls send-push-notification Edge Function when notifications are scheduled';
