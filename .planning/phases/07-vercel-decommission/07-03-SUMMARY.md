---
phase: 07-vercel-decommission
plan: 03
subsystem: api
tags: [supabase-edge-functions, resend, web-push, vapid, expo-push, notifications, affiliates, admin, dentist]

# Dependency graph
requires:
  - phase: 01-backend-migration-foundation
    provides: Edge function patterns (_shared utilities, CORS, auth)
  - phase: 04-push-notification-infrastructure
    provides: Expo Push API utilities and notification handling patterns
provides:
  - send-notification edge function for both web push (VAPID) and Expo mobile notifications
  - dentist-share-report edge function for email-based report sharing via Resend
  - admin-create-payout edge function with admin verification and Resend email notifications
  - admin-grant-subscription edge function with admin verification and user lookup
  - All notification, affiliate, dentist, and admin components rewired to use direct Supabase queries or edge functions
affects: [07-vercel-decommission]

# Tech tracking
tech-stack:
  added: [web-push@3.6.7 (for Deno edge functions)]
  patterns:
    - "Admin privilege verification in edge functions before service role operations"
    - "Resend email integration via direct API calls in edge functions"
    - "Web push token detection and routing (VAPID vs Expo)"
    - "Referral tracking with direct Supabase inserts and cookie management"

key-files:
  created:
    - supabase/functions/send-notification/index.ts
    - supabase/functions/dentist-share-report/index.ts
    - supabase/functions/admin-create-payout/index.ts
    - supabase/functions/admin-grant-subscription/index.ts
  modified:
    - web/components/notifications/NotificationPreferences.tsx
    - web/app/test-notifications/page.tsx
    - web/app/dashboard/affiliate/page.tsx
    - web/lib/utils/referral-tracking.ts
    - web/components/dentist/ReportGenerator.tsx
    - web/app/admin/payouts/page.tsx
    - web/app/admin/subscriptions/page.tsx

key-decisions:
  - "Use direct Resend API calls in edge functions instead of importing shared email utilities"
  - "Admin edge functions verify is_admin before any privileged operations"
  - "Payout preferences loaded without decryption on client (bank details encrypted in DB)"
  - "Referral tracking sets cookie via document.cookie for client-side attribution"

patterns-established:
  - "Admin-only edge functions: authenticate user, verify is_admin profile field, then use service client for cross-user operations"
  - "Email notification edge functions: check RESEND_API_KEY, build HTML template inline, call Resend API directly"
  - "Push notification routing: detect token type (WebPushToken[ prefix vs Expo), route to appropriate send function"

# Metrics
duration: 7min
completed: 2026-01-28
---

# Phase 7 Plan 03: Remaining Components Rewiring Summary

**Four new edge functions created for notifications, dentist reports, and admin operations; all remaining page components rewired from Vercel API routes to direct Supabase queries and edge functions**

## Performance

- **Duration:** 7 min
- **Started:** 2026-01-28T19:17:26Z
- **Completed:** 2026-01-28T19:24:01Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments
- send-notification edge function handles both web push (VAPID) and Expo mobile push from a single endpoint
- Three admin/dentist edge functions with proper privilege verification and Resend email integration
- All notification preferences, affiliate operations, and admin actions now use direct Supabase queries or edge functions
- Zero remaining fetch('/api/...') calls in rewired components

## Task Commits

Each task was committed atomically:

1. **Task 1: Create send-notification edge function and rewire notification/affiliate components** - `8f5258f8` (feat)
2. **Task 2: Create dentist and admin edge functions and rewire components** - `e9593188` (feat)

## Files Created/Modified

### Created
- `supabase/functions/send-notification/index.ts` - Unified push notification handler for web (VAPID) and mobile (Expo), invoked by test notifications page
- `supabase/functions/dentist-share-report/index.ts` - Sends dentist report summary emails via Resend with medical disclaimer
- `supabase/functions/admin-create-payout/index.ts` - Admin-only payout creation with commission updates and email notifications
- `supabase/functions/admin-grant-subscription/index.ts` - Admin-only subscription granting with optional affiliate creation and user lookup

### Modified
- `web/components/notifications/NotificationPreferences.tsx` - Direct Supabase queries for loading/saving notification preferences
- `web/app/test-notifications/page.tsx` - Calls send-notification edge function via supabase.functions.invoke
- `web/app/dashboard/affiliate/page.tsx` - Direct Supabase queries for payout preferences (encryption handled server-side)
- `web/lib/utils/referral-tracking.ts` - Direct Supabase insert for referral clicks with cookie management
- `web/components/dentist/ReportGenerator.tsx` - Calls dentist-share-report edge function for email sharing
- `web/app/admin/payouts/page.tsx` - Calls admin-create-payout edge function for payout processing
- `web/app/admin/subscriptions/page.tsx` - Calls admin-grant-subscription edge function for subscription granting

## Decisions Made

1. **Admin privilege verification pattern:** All admin edge functions authenticate the requesting user, then query profiles.is_admin before executing any privileged operations. This prevents unauthorized access even with valid auth tokens.

2. **Resend API direct integration:** Rather than importing Node.js-specific email utilities, edge functions call the Resend API directly via fetch. This avoids dependency issues in Deno runtime while maintaining email functionality.

3. **Push token detection strategy:** send-notification edge function detects token type by checking for "WebPushToken[" prefix. VAPID tokens are base64-encoded subscription objects, Expo tokens are plain strings. This allows unified endpoint for all push types.

4. **Payout preferences encryption deferral:** Client-side payout preferences loading doesn't decrypt bank details (shows empty strings for sensitive fields). Users must re-enter bank details to update, preventing exposure of encrypted data on client. Full decryption happens server-side in admin edge function only.

5. **Client-side cookie attribution:** Referral tracking sets attribution cookie via document.cookie since we're in browser context. Cookie persists 30 days for conversion tracking alongside localStorage deduplication.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## Next Phase Readiness

- All notification, affiliate, dentist, and admin components rewired successfully
- Four new edge functions deployed to supabase/functions/
- Zero fetch('/api/...') calls remain in rewired components
- Ready for final verification and Vercel API route cleanup in subsequent plans

---
*Phase: 07-vercel-decommission*
*Completed: 2026-01-28*
