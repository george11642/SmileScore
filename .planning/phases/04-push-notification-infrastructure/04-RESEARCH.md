# Phase 4: Push Notification Infrastructure - Research

**Researched:** 2026-01-27
**Domain:** Mobile Push Notifications (Expo + FCM v1 + Supabase Edge Functions)
**Confidence:** HIGH

## Summary

Push notification infrastructure requires coordination between Expo's push service, Firebase Cloud Messaging v1 API, Apple Push Notification service, and Supabase Edge Functions. The current SmileScore codebase has local notification scheduling implemented but lacks the server-side delivery mechanism to send remote push notifications to devices.

The standard approach is to:
1. Configure FCM v1 credentials (not legacy) and APNs keys through EAS CLI/Dashboard
2. Collect and store Expo push tokens in the database when users grant permissions
3. Create a Supabase Edge Function that accepts notification payloads and sends to Expo's push API
4. Set up database webhooks to trigger the Edge Function when notification events occur
5. Implement token refresh logic to handle rotation and device changes

**Primary recommendation:** Create a `send-push-notification` Edge Function triggered by database webhooks on the `scheduled_notifications` table, using Expo's Push API with proper token validation and receipt checking.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| expo-notifications | 0.32.13+ | Client-side notification handling | Official Expo SDK, handles permissions, tokens, and foreground/background notifications |
| Expo Push API | v2 | Server-side notification delivery | Expo's managed service abstracts FCM/APNs complexity |
| FCM v1 API | Current | Android push delivery | Google's current protocol (legacy deprecated June 2024) |
| APNs | Current | iOS push delivery | Apple's push notification service |
| Supabase Edge Functions | Deno | Server-side notification trigger | Already in use, pg_net webhook integration |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| expo-device | Latest | Physical device detection | Required - push notifications don't work on simulators |
| expo-constants | Latest | Project ID retrieval | Required - Expo push tokens need project attribution |
| @react-native-async-storage/async-storage | 2.2.0 | Token storage | Cache tokens locally to detect changes |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Expo Push API | Direct FCM/APNs | More control but 10x complexity, manual credential rotation, platform-specific code |
| Database webhooks | Cron jobs | Works but delays notifications, no event-driven triggers |
| Edge Functions | Direct HTTP from client | Security risk - credentials exposed, no centralized rate limiting |

**Installation:**
Already installed. No new dependencies required.

## Architecture Patterns

### Recommended Project Structure
```
supabase/functions/
├── send-push-notification/
│   ├── index.ts                  # Webhook handler
│   └── README.md                 # Credential setup docs
└── _shared/
    ├── expo-push.ts              # Expo API client utilities
    └── notification-types.ts     # Type definitions
```

### Pattern 1: Database-Triggered Push Delivery

**What:** Use PostgreSQL triggers (via pg_net webhooks) to invoke Edge Functions when notification records are inserted into `scheduled_notifications` table.

**When to use:** Event-driven notifications (analysis complete, milestone reached, streak at risk)

**Example:**
```typescript
// supabase/functions/send-push-notification/index.ts
// Source: https://supabase.com/docs/guides/functions/examples/push-notifications

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4'

const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN')

interface WebhookPayload {
  type: 'INSERT'
  table: string
  record: {
    id: string
    user_id: string
    notification_type: string
    scheduled_time: string
    task_name?: string
  }
  schema: string
  old_record: null
}

serve(async (req) => {
  const payload: WebhookPayload = await req.json()

  // Get user's push token from profiles table
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', payload.record.user_id)
    .single()

  if (!profile?.push_token) {
    console.log('No push token found for user')
    return new Response('No token', { status: 200 })
  }

  // Send to Expo Push API
  const message = {
    to: profile.push_token,
    sound: 'default',
    title: getNotificationTitle(payload.record.notification_type),
    body: getNotificationBody(payload.record),
    data: {
      notificationId: payload.record.id,
      type: payload.record.notification_type
    },
  }

  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${EXPO_ACCESS_TOKEN}`,
    },
    body: JSON.stringify(message),
  })

  const result = await response.json()

  // Update notification status in database
  if (result.data?.[0]?.status === 'ok') {
    await supabase
      .from('scheduled_notifications')
      .update({
        status: 'sent',
        sent_at: new Date().toISOString()
      })
      .eq('id', payload.record.id)
  } else {
    await supabase
      .from('scheduled_notifications')
      .update({
        status: 'failed',
        error_message: result.data?.[0]?.message || 'Unknown error'
      })
      .eq('id', payload.record.id)
  }

  return new Response(JSON.stringify(result), {
    headers: { 'Content-Type': 'application/json' },
  })
})

function getNotificationTitle(type: string): string {
  switch (type) {
    case 'task_reminder': return 'Time for your routine!'
    case 'streak_reminder': return 'Keep your streak alive!'
    case 'analysis_reminder': return 'Time for your smile check!'
    case 'motivational': return 'You\'re making progress!'
    case 'milestone': return 'Achievement unlocked!'
    default: return 'SmileScore'
  }
}

function getNotificationBody(record: any): string {
  if (record.task_name) {
    return `Time to ${record.task_name.toLowerCase()}`
  }
  return 'Open SmileScore to see more'
}
```

### Pattern 2: Token Registration and Refresh

**What:** Store push tokens on user signup/login, refresh when token changes, clean up on logout.

**When to use:** Always - required for any push notification system

**Example:**
```typescript
// Mobile app: mobile/lib/notifications/pushToken.ts (already exists)
// Source: https://docs.expo.dev/push-notifications/push-notifications-setup/

import * as Notifications from 'expo-notifications';
import { supabase } from '../supabase/client';

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  // 1. Request permissions
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return null;

  // 2. Get Expo push token (handles FCM/APNs internally)
  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId: process.env.EXPO_PUBLIC_PROJECT_ID,
  });

  return tokenData.data;
}

export async function savePushTokenToProfile(token: string, userId: string) {
  await supabase
    .from('profiles')
    .update({ push_token: token })
    .eq('id', userId);
}

// Listen for token changes (rotation, reinstall)
Notifications.addPushTokenListener(async (tokenData) => {
  const user = supabase.auth.getUser();
  if (user) {
    await savePushTokenToProfile(tokenData.data, user.id);
  }
});
```

### Pattern 3: Database Webhook Configuration

**What:** Configure Supabase Dashboard to trigger Edge Function on `scheduled_notifications` INSERT events.

**When to use:** Production deployment after Edge Function is created

**Example:**
```sql
-- Webhook configuration in Supabase Dashboard:
-- Table: scheduled_notifications
-- Events: INSERT
-- Type: Supabase Edge Functions
-- Function: send-push-notification
-- HTTP Method: POST
-- HTTP Headers:
--   Content-type: application/json
--   Authorization: Bearer <service-role-key>
-- Timeout: 5000ms
```

### Pattern 4: Push Receipt Validation

**What:** Check Expo's push receipts to verify delivery and detect invalid tokens.

**When to use:** Background job (cron) to clean up failed deliveries

**Example:**
```typescript
// Check push receipts for delivery status
const receiptIds = ['push-receipt-id-1', 'push-receipt-id-2'];

const response = await fetch('https://exp.host/--/api/v2/push/getReceipts', {
  method: 'POST',
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ ids: receiptIds }),
});

const receipts = await response.json();

// Handle errors
for (const [id, receipt] of Object.entries(receipts.data)) {
  if (receipt.status === 'error') {
    if (receipt.details?.error === 'DeviceNotRegistered') {
      // User uninstalled app - remove token from database
      await removeInvalidToken(pushToken);
    }
  }
}
```

### Anti-Patterns to Avoid

- **Sending notifications from client**: Exposes credentials, no centralized control, rate limiting impossible
- **Storing FCM tokens directly**: Use Expo push tokens - they abstract platform differences
- **Not handling token refresh**: Tokens can rotate, must listen to `addPushTokenListener`
- **Polling for notification triggers**: Use database webhooks - event-driven is more efficient
- **Not validating receipts**: Silent failures accumulate, database fills with invalid tokens
- **Using legacy FCM API**: Deprecated June 2024, will stop working

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Push token management | Custom token storage/rotation | Expo's `addPushTokenListener` | Handles platform differences, automatic refresh on app update/reinstall |
| FCM/APNs integration | Direct FCM/APNs SDK | Expo Push API | Manages credentials, handles protocol differences, provides unified interface |
| Notification receipt tracking | Manual status polling | Expo's push receipts API | Batch checking, automatic retry logic, error categorization |
| Token expiration detection | Cron job to ping devices | `DeviceNotRegistered` error handling | Expo tells you when tokens are invalid |
| Notification scheduling | setTimeout/setInterval | Local notifications + database webhooks | Survives app restarts, respects timezone changes |

**Key insight:** Push notifications have many edge cases (device offline, token rotation, OS permission changes, network failures). Expo's managed service handles 90% of these. The remaining 10% is token storage and webhook triggering.

## Common Pitfalls

### Pitfall 1: FCM v1 Credentials Not Configured

**What goes wrong:** Android notifications fail silently with "credentials not configured" in Expo dashboard.

**Why it happens:** FCM legacy API was deprecated June 2024. New projects require FCM v1 service account JSON.

**How to avoid:**
1. Go to Firebase Console → Project Settings → Service Accounts
2. Click "Generate New Private Key" (downloads JSON file)
3. Run `eas credentials` → Android → production → Google Service Account
4. Upload the service account JSON file
5. Verify in EAS Dashboard under Credentials → Android → FCM V1 service account key

**Warning signs:**
- Push notifications work on iOS but not Android
- Expo push tool shows "ok" but device doesn't receive notification
- EAS Dashboard shows "No FCM credentials" warning

**Source:** [Expo FCM Credentials Documentation](https://docs.expo.dev/push-notifications/fcm-credentials/)

### Pitfall 2: Missing Project ID in getExpoPushTokenAsync()

**What goes wrong:** Push tokens work in development but fail in production builds.

**Why it happens:** `getExpoPushTokenAsync()` requires `projectId` parameter. Development builds use Expo Go's project, production builds need explicit EAS project ID.

**How to avoid:**
```typescript
// WRONG: Will fail in production
const token = await Notifications.getExpoPushTokenAsync();

// CORRECT: Use EAS project ID
const token = await Notifications.getExpoPushTokenAsync({
  projectId: Constants.expoConfig?.extra?.eas?.projectId,
});
```

**Warning signs:**
- "Error: No project ID specified" in production logs
- Push tokens are null in release builds
- Works in Expo Go, breaks after `eas build`

**Source:** [Solving Expo Notification Issues on Preview Build](https://medium.com/@openjournals.info/solving-expo-notification-issues-on-preview-build-the-project-id-fix-d113c5140c90)

### Pitfall 3: Push Tokens Not Refreshed on App Update

**What goes wrong:** Notifications stop working after app updates or device changes.

**Why it happens:** Expo push tokens can change on reinstall (especially Android). If app doesn't listen for token updates, database stores stale tokens.

**How to avoid:**
```typescript
// Register listener ONCE during app initialization
Notifications.addPushTokenListener(async (newToken) => {
  const user = await supabase.auth.getUser();
  if (user?.data?.user) {
    await supabase
      .from('profiles')
      .update({ push_token: newToken.data })
      .eq('id', user.data.user.id);
  }
});
```

**Warning signs:**
- Notifications work on fresh install, stop working after update
- Android users report "notifications stopped" more than iOS
- Database has tokens starting with "ExponentPushToken[...]" that are old

**Source:** [Best practices for FCM registration token management](https://firebase.google.com/docs/cloud-messaging/manage-tokens)

### Pitfall 4: Database Webhook Timeout Too Short

**What goes wrong:** Edge Function times out before completing Expo API request, webhook retries create duplicate notifications.

**Why it happens:** Default webhook timeout is 1000ms. Expo API can take 2-3 seconds under load. Failed webhooks retry automatically.

**How to avoid:**
- Set webhook timeout to 5000ms (5 seconds) in Supabase Dashboard
- Implement idempotency: check if notification already sent before calling Expo API
- Use `status` column to track 'pending', 'sent', 'failed' states

**Warning signs:**
- Users receive duplicate notifications
- Edge Function logs show "Function timeout exceeded"
- `scheduled_notifications` table has multiple records with same content

**Source:** [Database Webhooks | Supabase Docs](https://supabase.com/docs/guides/database/webhooks)

### Pitfall 5: Not Handling DeviceNotRegistered Errors

**What goes wrong:** Database fills with invalid tokens, notifications fail silently, no cleanup.

**Why it happens:** When users uninstall app, Expo returns `DeviceNotRegistered` error. If not handled, app keeps trying to send to dead tokens.

**How to avoid:**
```typescript
// In Edge Function after sending notification
const result = await expoResponse.json();

if (result.data?.[0]?.details?.error === 'DeviceNotRegistered') {
  // Remove invalid token from database
  await supabase
    .from('profiles')
    .update({ push_token: null })
    .eq('push_token', profile.push_token);
}
```

**Warning signs:**
- Notification success rate drops over time
- Expo dashboard shows high "DeviceNotRegistered" error rate
- Profiles table has tokens for users who uninstalled months ago

**Source:** [Push notifications troubleshooting and FAQ](https://docs.expo.dev/push-notifications/faq/)

### Pitfall 6: Testing Only on Simulators

**What goes wrong:** Push notifications appear to work in development, completely fail on real devices.

**Why it happens:** iOS Simulator and Android Emulator don't support remote push notifications. Only local notifications work.

**How to avoid:**
- Always test on physical devices with production builds (`eas build --profile production`)
- Use Expo's push notification tool (expo.dev/notifications) to test with real tokens
- Don't rely on Expo Go for push testing - it uses Expo's development certificates

**Warning signs:**
- Local notifications work, remote notifications don't
- "Push notifications only work on physical devices" console warning
- Can't get push token (`getExpoPushTokenAsync()` returns null)

**Source:** [Expo push notifications setup](https://docs.expo.dev/push-notifications/push-notifications-setup/)

### Pitfall 7: Missing Expo Access Token for Server

**What goes wrong:** Edge Function can't authenticate with Expo API, all push requests fail with 401 Unauthorized.

**Why it happens:** Expo's push API requires authentication token for security. Unlike client SDK, server must provide explicit token.

**How to avoid:**
1. Go to expo.dev/settings/access-tokens
2. Create new token with "Read and write" scope
3. Toggle on "Enhanced Security for Push Notifications"
4. Save token in Supabase secrets: `supabase secrets set EXPO_ACCESS_TOKEN=<token>`
5. Never commit token to git

**Warning signs:**
- Edge Function returns 401 from Expo API
- "Invalid access token" in Expo dashboard
- All push attempts fail with authentication error

**Source:** [Sending Push Notifications | Supabase Docs](https://supabase.com/docs/guides/functions/examples/push-notifications)

## Code Examples

Verified patterns from official sources:

### Complete Push Token Registration Flow
```typescript
// Source: https://docs.expo.dev/versions/latest/sdk/notifications/
// mobile/lib/notifications/pushToken.ts

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';

// Configure how notifications appear in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function registerForPushNotificationsAsync() {
  let token;

  // Check if physical device (required)
  if (!Device.isDevice) {
    alert('Must use physical device for Push Notifications');
    return null;
  }

  // Android: Create notification channel (required for API 26+)
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  // Request permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  // Get Expo push token (handles FCM/APNs internally)
  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    if (!projectId) {
      throw new Error('Project ID not found');
    }

    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (e) {
    console.error('Failed to get push token:', e);
    return null;
  }

  return token;
}
```

### Database Webhook Edge Function
```typescript
// Source: https://supabase.com/docs/guides/functions/examples/push-notifications
// supabase/functions/send-push-notification/index.ts

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
  const payload = await req.json()

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  // Get user's push token
  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', payload.record.user_id)
    .single()

  if (!profile?.push_token) {
    return new Response('No token', { status: 200 })
  }

  // Send to Expo
  const message = {
    to: profile.push_token,
    sound: 'default',
    title: 'Notification Title',
    body: 'Notification Body',
    data: { /* custom data */ },
  }

  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${Deno.env.get('EXPO_ACCESS_TOKEN')}`,
    },
    body: JSON.stringify(message),
  })

  return new Response(JSON.stringify(await response.json()), {
    headers: { 'Content-Type': 'application/json' },
  })
})
```

### Notification Response Handling
```typescript
// Source: Existing codebase - mobile/lib/notifications/notificationHandler.ts
// Handle when user taps notification

Notifications.addNotificationResponseReceivedListener((response) => {
  const data = response.notification.request.content.data;
  const notificationType = data?.type as string;

  // Navigate based on notification type
  switch (notificationType) {
    case 'task_reminder':
      navigationRef.navigate('MainTabs', { screen: 'Routines' });
      break;
    case 'analysis_reminder':
      navigationRef.navigate('Camera');
      break;
    case 'milestone':
      navigationRef.navigate('Achievements');
      break;
  }
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| FCM legacy API (server key) | FCM v1 API (service account JSON) | June 2024 | Must migrate credentials, legacy API shut down |
| Manual FCM/APNs integration | Expo Push API | N/A (always recommended) | 90% less code, unified interface |
| Polling for notifications | Database webhooks + Edge Functions | 2023 (pg_net stable) | Event-driven, no polling overhead |
| Client-side notification sending | Server-side via Edge Functions | Security best practice | Protects credentials, enables rate limiting |
| Store FCM tokens directly | Store Expo push tokens | N/A (Expo abstraction) | Handles token rotation, platform differences |

**Deprecated/outdated:**
- **FCM Legacy API (server key)**: Deprecated June 20, 2023, shut down June 21, 2024. Use FCM v1 service account JSON.
- **Expo Go for push testing**: SDK 53+ removed push notification support in Expo Go. Use development builds.
- **`expo-server-sdk` npm package**: Expo now recommends direct API calls with `fetch()` in Edge Functions.

**Source:** [Expo Push Notifications Migrating to FCM V1](https://expo.dev/blog/expo-push-notifications-migrating-to-fcm-v1)

## Open Questions

Things that couldn't be fully resolved:

1. **Does SmileScore already have FCM v1 credentials configured?**
   - What we know: `app.json` has VAPID key for web push, RevenueCat keys in `eas.json`, no `google-services.json` in repo
   - What's unclear: Whether FCM v1 service account JSON is uploaded to EAS Dashboard (not visible in code)
   - Recommendation: Run `eas credentials` to check, plan should include verification step

2. **Are there existing push notifications being sent that will break?**
   - What we know: Local notifications work (scheduleNotifications.ts exists), no Edge Function for remote push
   - What's unclear: Whether any legacy Vercel API routes send push notifications
   - Recommendation: Grep for "exp.host" and "expo-push" in web/ directory to confirm

3. **Should notification receipts be checked synchronously or async?**
   - What we know: Expo recommends batch checking receipts periodically (not per-send)
   - What's unclear: SmileScore's scale - if <1000 notifications/day, can check synchronously
   - Recommendation: Start synchronous (simpler), add async batch checking if >1000/day

4. **How to handle notification permissions on app update?**
   - What we know: iOS/Android can revoke permissions, users might disable in settings
   - What's unclear: Whether to re-prompt users or silently disable notifications
   - Recommendation: Add "Notifications disabled" banner in settings screen, don't auto-prompt

## Sources

### Primary (HIGH confidence)
- [Expo Notifications Documentation](https://docs.expo.dev/versions/latest/sdk/notifications/) - Official API reference
- [Expo Push Notifications Setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) - Official setup guide
- [Supabase Push Notifications Example](https://supabase.com/docs/guides/functions/examples/push-notifications) - Official Edge Function pattern
- [Expo FCM v1 Migration](https://expo.dev/blog/expo-push-notifications-migrating-to-fcm-v1) - Official migration guide
- [Supabase Database Webhooks](https://supabase.com/docs/guides/database/webhooks) - Official webhook documentation
- Context7: `/websites/docs_expo_dev-versions-latest-sdk-notifications` - Current API docs

### Secondary (MEDIUM confidence)
- [Firebase FCM Token Management Best Practices](https://firebase.google.com/docs/cloud-messaging/manage-tokens) - Official Google docs
- [Expo Push Notifications FAQ](https://docs.expo.dev/push-notifications/faq/) - Official troubleshooting guide
- [Building a Serverless Push Notification System with Supabase Edge Functions](https://launchtoday.dev/blog/ios-push-notifications-supabase) - Community tutorial (verified against official docs)
- [Configuring FCM for Expo Push Notifications](https://medium.com/@amnamubarakk/configuring-fcm-for-expo-push-notifications-a-complete-guide-d9274e38cd0a) - Community guide (verified against official docs)

### Tertiary (LOW confidence)
- None - all findings verified with official sources

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official Expo and Supabase documentation, current as of 2026-01
- Architecture: HIGH - Verified patterns from official examples, used in production systems
- Pitfalls: HIGH - Extracted from official FAQ, GitHub issues, and Firebase best practices

**Research date:** 2026-01-27
**Valid until:** 30 days (2026-02-26) - Push notification APIs are stable, but check for Expo SDK updates
