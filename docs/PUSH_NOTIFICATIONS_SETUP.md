# Push Notifications Setup Guide

## Overview

Push notifications are now fully implemented in SmileScore. This guide explains how to set up and use the notification system.

## Components

### 1. Database
- `scheduled_notifications` table stores pending notifications
- `profiles.push_token` stores user's Expo push token
- `profiles.notification_preferences` stores user notification preferences

### 2. Mobile App
- `expo-notifications` package installed
- Push token registration on app start/login
- Notification settings UI

### 3. Backend API
- `/api/notifications/send` - Send a push notification to a user
- `/api/notifications/process` - Process pending notifications (cron job)
- `/api/notifications/schedule` - Schedule a notification
- `/api/notifications/preferences` - Manage notification preferences

## Setup Instructions

### 1. Configure Expo Project ID

1. Get your Expo project ID from [Expo Dashboard](https://expo.dev)
2. Update `mobile/app.json`:
   ```json
   "extra": {
     "eas": {
       "projectId": "your-actual-project-id"
     }
   }
   ```
3. Update `mobile/lib/notifications/pushToken.ts`:
   ```typescript
   const tokenData = await Notifications.getExpoPushTokenAsync({
     projectId: process.env.EXPO_PUBLIC_PROJECT_ID || 'your-actual-project-id',
   });
   ```

### 2. Set Up Cron Job

The notification processing endpoint needs to be called periodically (recommended: every 5 minutes).

#### Option A: Vercel Cron Jobs (Recommended)

Add to `vercel.json`:
```json
{
  "crons": [
    {
      "path": "/api/notifications/process",
      "schedule": "*/5 * * * *"
    }
  ]
}
```

Set environment variable in Vercel:
```
CRON_SECRET=your-secret-key-here
```

**Important:** 
1. Generate a secure random secret (e.g., `openssl rand -hex 32` or `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
2. Go to your Vercel project dashboard
3. Navigate to Settings → Environment Variables
4. Add `CRON_SECRET` with your generated secret
5. Make sure to add it for all environments (Production, Preview, Development)

#### Option B: External Cron Service

Use a service like:
- [cron-job.org](https://cron-job.org)
- [EasyCron](https://www.easycron.com)
- [GitHub Actions](https://github.com/features/actions)

Configure to call:
```
POST https://your-domain.com/api/notifications/process
Authorization: Bearer your-cron-secret
```

### 3. Environment Variables

Add to your `.env` files:

**Web (`web/.env.local`):**
```
CRON_SECRET=your-secret-key-here
```

**Mobile (`mobile/.env`):**
```
EXPO_PUBLIC_PROJECT_ID=your-expo-project-id
```

## Usage

### Scheduling Notifications

Use the scheduler functions in `web/lib/notifications/scheduler.ts`:

```typescript
import { scheduleTaskReminder } from '@/lib/notifications/scheduler';

// Schedule a task reminder
await scheduleTaskReminder(
  userId,
  'Brush teeth',
  new Date('2025-01-20T08:00:00Z')
);
```

### Sending Immediate Notifications

```typescript
// Via API
const response = await fetch('/api/notifications/send', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    userId: 'user-id',
    title: 'Reminder',
    body: 'Time to brush your teeth!',
    data: { type: 'task_reminder' }
  })
});
```

### Notification Types

- `task_reminder` - Daily routine task reminders
- `streak_reminder` - Streak maintenance reminders
- `analysis_reminder` - Monthly analysis check-ins
- `motivational` - Motivational messages
- `milestone` - Achievement/milestone celebrations

## Testing

### Test Push Token Registration

1. Open the mobile app
2. Log in
3. Check Supabase `profiles` table - `push_token` should be populated

### Test Notification Sending

1. Use Expo's push notification tool: https://expo.dev/notifications
2. Or call the API directly:
```bash
curl -X POST https://your-domain.com/api/notifications/send \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-auth-token" \
  -d '{
    "userId": "user-id",
    "title": "Test",
    "body": "This is a test notification"
  }'
```

### Test Cron Job

```bash
curl -X POST https://your-domain.com/api/notifications/process \
  -H "Authorization: Bearer your-cron-secret"
```

## Notification Preferences

Users can control notifications via:
- Mobile: Settings → Notification Settings
- Web: Dashboard → Settings → Notifications

Preferences include:
- Enable/disable task reminders
- Enable/disable streak reminders
- Enable/disable analysis reminders
- Quiet hours (no notifications during specified times)
- Adaptive timing (learns user's habits)

## Troubleshooting

### Notifications Not Sending

1. Check push token is registered in database
2. Verify cron job is running
3. Check notification preferences aren't blocking
4. Verify quiet hours aren't active
5. Check Expo push notification service status

### Push Token Not Registering

1. Verify Expo project ID is correct
2. Check app permissions are granted
3. Verify `expo-notifications` is installed
4. Check device has internet connection

### Cron Job Not Working

1. Verify `CRON_SECRET` is set correctly
2. Check cron job URL is accessible
3. Verify cron service is calling the endpoint
4. Check server logs for errors

## Production Checklist

- [ ] Expo project ID configured
- [ ] Cron job set up and running
- [ ] `CRON_SECRET` environment variable set
- [ ] Push notifications tested on iOS
- [ ] Push notifications tested on Android
- [ ] Notification preferences working
- [ ] Quiet hours tested
- [ ] Error handling verified

