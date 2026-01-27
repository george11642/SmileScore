---
phase: 04-push-notification-infrastructure
plan: 01
subsystem: notifications
tags: [expo-push, push-notifications, edge-functions, webhooks, deno]

# Dependency graph
requires:
  - phase: 01-backend-migration-foundation
    provides: Edge Function _shared utilities pattern, service role client pattern
  - phase: 02-core-api-migration
    provides: Profiles table with push_token column, scheduled_notifications table
provides:
  - Mobile push token refresh listener via addPushTokenListener
  - Expo Push API shared utilities in _shared/expo-push.ts
  - send-push-notification Edge Function for webhook-triggered delivery
  - Automatic cleanup of invalid push tokens (DeviceNotRegistered)
affects: [04-02, 04-03, notification-scheduling, webhook-triggers]

# Tech tracking
tech-stack:
  added: [expo-notifications addPushTokenListener, Expo Push API v2]
  patterns: [token-refresh-listener, push-api-shared-utilities, webhook-to-push-delivery]

key-files:
  created:
    - supabase/functions/_shared/expo-push.ts
    - supabase/functions/send-push-notification/index.ts
  modified:
    - mobile/lib/notifications/pushToken.ts

key-decisions:
  - "Use addPushTokenListener for automatic token refresh on rotation/reinstall"
  - "Clean up invalid tokens when DeviceNotRegistered error received from Expo"
  - "Use service role client in Edge Function to bypass RLS for notification status updates"

patterns-established:
  - "Expo Push API utilities in _shared pattern for reusability"
  - "Webhook payload parsing with type safety (WebhookPayload interface)"
  - "Token cleanup on DeviceNotRegistered to maintain profile data hygiene"

# Metrics
duration: 3min
completed: 2026-01-27
---

# Phase 04 Plan 01: Push Token Refresh and Server-Side Delivery Summary

**Push token auto-refresh via addPushTokenListener, Expo Push API integration with DeviceNotRegistered cleanup in send-push-notification Edge Function**

## Performance

- **Duration:** 3 min
- **Started:** 2026-01-27T18:52:15Z
- **Completed:** 2026-01-27T18:55:05Z
- **Tasks:** 3
- **Files modified:** 3

## Accomplishments
- Mobile app automatically refreshes push tokens when they change (device rotation, app reinstall, updates)
- Edge Function delivers push notifications via Expo Push API v2 in response to database webhooks
- Invalid push tokens cleaned up automatically when Expo returns DeviceNotRegistered error
- Reusable Expo Push API utilities for future notification functions

## Task Commits

Each task was committed atomically:

1. **Task 1: Add push token refresh listener to mobile app** - `f97522bd` (feat)
2. **Task 2: Create Expo Push API shared utilities** - `f36710b0` (feat)
3. **Task 3: Create send-push-notification Edge Function** - `80d53478` (feat)

**Plan metadata:** (pending)

## Files Created/Modified
- `mobile/lib/notifications/pushToken.ts` - Added setupPushTokenRefreshListener and cleanupPushTokenRefreshListener functions, integrated into initializePushNotifications
- `supabase/functions/_shared/expo-push.ts` - Expo Push API utilities (sendExpoPushNotification, getNotificationContent, isDeviceNotRegistered) with TypeScript interfaces
- `supabase/functions/send-push-notification/index.ts` - Edge Function webhook handler for scheduled_notifications INSERT events, sends via Expo Push API, updates notification status

## Decisions Made

**1. Token refresh via addPushTokenListener**
- Rationale: Expo push tokens can change when apps are reinstalled, updated, or device settings change. Listener ensures database always has current token.
- Implementation: Called in initializePushNotifications before getting initial token, cleanup function provided for logout/unmount.

**2. Service role client for notification status updates**
- Rationale: Edge Function needs to update scheduled_notifications regardless of user RLS policies. Service role client bypasses RLS.
- Pattern: Established in Phase 01, continues to Phase 02-02 background processing pattern.

**3. DeviceNotRegistered cleanup**
- Rationale: Invalid tokens waste Expo API quota and prevent debugging. Automatic cleanup maintains profile data hygiene.
- Implementation: Check ticket.details.error === 'DeviceNotRegistered', set push_token to null in profiles.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - all TypeScript compilation, imports, and verification checks passed on first attempt.

## User Setup Required

**External services require manual configuration.** See 04-USER-SETUP.md for:
- EXPO_ACCESS_TOKEN environment variable (required for push delivery)
- Expo access token creation with "Read and write" scope
- Enhanced Security for Push Notifications configuration
- Verification commands

## Next Phase Readiness

**Ready for Phase 04-02 (Notification Scheduling):**
- Edge Function ready to receive webhook triggers from scheduled_notifications table
- Token refresh ensures push_token column always current
- Shared utilities available for additional notification functions

**Deployment note:** Edge Function requires deployment via `supabase functions deploy send-push-notification` and webhook configuration on scheduled_notifications table INSERT events.

**Configuration dependency:** EXPO_ACCESS_TOKEN must be set before function can send notifications (fails with 500 if not configured).

---
*Phase: 04-push-notification-infrastructure*
*Completed: 2026-01-27*
