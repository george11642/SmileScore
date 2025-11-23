# Supabase Cron Migration

This document describes the migration from Vercel Cron to Supabase Cron for notification processing.

## What Changed

1. **Created Supabase Edge Function**: `process-notifications`
   - Located at: `/functions/v1/process-notifications`
   - Handles processing of pending notifications
   - Uses Supabase service role key internally for database access

2. **Set up pg_cron Job**: `process-notifications-cron`
   - Runs every 5 minutes (same schedule as before: `*/5 * * * *`)
   - Calls the Edge Function via `pg_net` HTTP requests
   - Uses vault secrets for project URL and anon key

3. **Removed Vercel Cron Configuration**
   - Removed cron job from `web/vercel.json`
   - The Vercel endpoint `/api/notifications/process` still exists for manual testing

## Setup

### Vault Secrets (Already Configured)

The following secrets are stored in Supabase Vault:
- `project_url`: Your Supabase project URL
- `anon_key`: Your Supabase anon key (for JWT verification)

### Edge Function Environment Variables

The Edge Function uses these environment variables (set in Supabase Dashboard > Edge Functions > Settings):
- `VAPID_PRIVATE_KEY`: For web push notifications (optional, has default)
- `RESEND_FROM_EMAIL`: Contact email for VAPID (optional, has default)
- `SUPABASE_URL`: Automatically provided by Supabase
- `SUPABASE_SERVICE_ROLE_KEY`: Automatically provided by Supabase

### Cron Job Status

To check if the cron job is running:

```sql
-- Check cron job configuration
SELECT * FROM cron.job WHERE jobname = 'process-notifications-cron';

-- View recent execution history
SELECT * FROM cron.job_run_details 
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'process-notifications-cron')
ORDER BY start_time DESC LIMIT 10;
```

## Benefits

1. **No External Dependencies**: Everything runs within Supabase
2. **Better Monitoring**: View cron job runs directly in Supabase Dashboard
3. **Simpler Setup**: No need to configure Vercel cron jobs
4. **Cost Effective**: Uses Supabase infrastructure you're already paying for

## Manual Testing

The Vercel endpoint `/api/notifications/process` is still available for manual testing:

```bash
curl -X POST https://your-domain.com/api/notifications/process \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

However, the automated processing now happens via Supabase cron.

## Troubleshooting

### Cron Job Not Running

1. Check if pg_cron extension is enabled:
   ```sql
   SELECT * FROM pg_extension WHERE extname = 'pg_cron';
   ```

2. Check if pg_net extension is enabled:
   ```sql
   SELECT * FROM pg_extension WHERE extname = 'pg_net';
   ```

3. Verify vault secrets exist:
   ```sql
   SELECT name FROM vault.decrypted_secrets;
   ```

4. Check Edge Function logs in Supabase Dashboard > Edge Functions > process-notifications > Logs

### Edge Function Errors

1. Check Edge Function logs in Supabase Dashboard
2. Verify environment variables are set correctly
3. Ensure the function has access to the database (service role key)

### Notifications Not Being Sent

1. Check if notifications are being created in `scheduled_notifications` table
2. Verify user profiles have `push_token` set
3. Check notification preferences in user profiles
4. Review Edge Function logs for specific errors

## Migration Date

This migration was completed on: 2025-01-20

