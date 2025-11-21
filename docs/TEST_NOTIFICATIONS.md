# Testing Push Notifications

## Quick Test

### 1. Test the Process Endpoint Manually

```bash
# Replace with your actual domain and cron secret
curl -X POST https://your-domain.vercel.app/api/notifications/process \
  -H "Authorization: Bearer your-cron-secret" \
  -H "Content-Type: application/json"
```

Expected response:
```json
{
  "success": true,
  "results": {
    "processed": 0,
    "sent": 0,
    "failed": 0,
    "skipped": 0
  }
}
```

### 2. Test with a Scheduled Notification

1. **Create a test notification in the database:**
   ```sql
   INSERT INTO scheduled_notifications (
     user_id,
     notification_type,
     scheduled_time,
     task_name,
     status
   ) VALUES (
     'your-user-id',
     'task_reminder',
     NOW() + INTERVAL '1 minute',
     'Test Notification',
     'pending'
   );
   ```

2. **Call the process endpoint** (see step 1)

3. **Check the notification status:**
   ```sql
   SELECT status, sent_at, error_message 
   FROM scheduled_notifications 
   WHERE id = 'your-notification-id';
   ```

### 3. Test Push Token Registration

1. Open the mobile app
2. Log in with a test account
3. Check the database:
   ```sql
   SELECT id, email, push_token 
   FROM profiles 
   WHERE push_token IS NOT NULL;
   ```

### 4. Test Sending a Notification Directly

```bash
curl -X POST https://your-domain.vercel.app/api/notifications/send \
  -H "Authorization: Bearer your-auth-token" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-id",
    "title": "Test Notification",
    "body": "This is a test notification",
    "data": {"type": "test"}
  }'
```

### 5. Verify Cron Job is Running

1. Go to Vercel Dashboard → Your Project → Cron Jobs
2. Check if the cron job appears and shows execution history
3. Look for logs showing successful executions

## Using the Test Script

Run the automated test script:

```bash
cd web
npx tsx scripts/test-notifications.ts
```

Make sure you have these environment variables set:
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `CRON_SECRET`
- `NEXT_PUBLIC_APP_URL`

## Common Issues

### "Unauthorized" Error
- Check that `CRON_SECRET` is set correctly in Vercel
- Verify the Authorization header matches the secret

### "No push token" Error
- User needs to open the mobile app and log in
- Push token is registered automatically on login

### "No pending notifications"
- Create a test notification in the database
- Ensure `scheduled_time` is in the past or near future

### Cron Job Not Running
- Verify `vercel.json` is in the root of your web directory
- Check Vercel project settings for cron job configuration
- Ensure the project is deployed to Vercel

## Monitoring

### Check Notification Status
```sql
SELECT 
  notification_type,
  status,
  COUNT(*) as count,
  COUNT(*) FILTER (WHERE scheduled_time <= NOW()) as due
FROM scheduled_notifications
GROUP BY notification_type, status;
```

### Check User Push Tokens
```sql
SELECT 
  COUNT(*) as total_users,
  COUNT(*) FILTER (WHERE push_token IS NOT NULL) as users_with_tokens
FROM profiles;
```

### View Recent Notifications
```sql
SELECT 
  id,
  notification_type,
  status,
  scheduled_time,
  sent_at,
  error_message
FROM scheduled_notifications
ORDER BY created_at DESC
LIMIT 20;
```

