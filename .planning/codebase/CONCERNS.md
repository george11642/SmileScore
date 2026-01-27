# Codebase Concerns

**Analysis Date:** 2026-01-26

## Tech Debt

**Supabase .single() Array Return Edge Case:**
- Issue: `.single()` query method occasionally returns array instead of object, requiring manual type coercion
- Files: `mobile/App.tsx` (line 270), `mobile/screens/AnalysisDetailScreen.tsx` (line 237)
- Impact: Inconsistent data handling patterns; type safety reduced; potential runtime errors if data shape assumptions fail
- Fix approach: Create wrapper function for `.single()` queries that normalizes response format; add comprehensive error handling and data type validation at query boundary

**Excessive "any" Type Usage:**
- Issue: 80 instances of `any[]`, `any{}`, `as any`, or `error: any` across 34 files
- Files: `mobile/screens/RoutinesScreen.tsx` (14 instances), `mobile/screens/ProgressScreen.tsx` (4 instances), multiple API routes
- Impact: Type safety violations; IDE autocomplete won't work; difficult to catch type-related bugs during development; increased debugging overhead
- Fix approach: Replace all `any` with proper types; use discriminated unions for error handling; create shared type definitions for common patterns

**Large Monolithic Screen Components:**
- Issue: Screens have grown to 2200+ lines (RoutineCustomizationScreen), 1500+ lines (CameraScreen), 1400+ lines (AnalysisDetailScreen)
- Files: `mobile/screens/RoutineCustomizationScreen.tsx` (2215 lines), `mobile/app/camera/CameraScreen.tsx` (1508 lines), `mobile/screens/AnalysisDetailScreen.tsx` (1484 lines)
- Impact: Difficult to test in isolation; unclear responsibility boundaries; increased cognitive load; harder to reuse logic
- Fix approach: Extract hooks (useFetch, useFormState, useTimer); break into sub-components; move business logic to utility files

**Complex Navigation State Synchronization:**
- Issue: Polling and Realtime both handle onboarding/first-analysis completion with manual coordination via `realtimeValuesSet` ref
- Files: `mobile/App.tsx` (lines 237-502)
- Impact: Multiple setTimeout/setInterval timers (3s, 5s polling); potential race conditions between Realtime and polling; hard to reason about state transitions; console spam during development
- Fix approach: Consolidate into single state machine; use Realtime as primary with polling as explicit fallback; eliminate manual ref tracking

## Known Bugs

**Deeply Nested Navigation Routes Not Always Reachable:**
- Symptoms: Some modal/stack screens defined in multiple places (Camera appears twice, FirstAnalysisCelebration appears twice)
- Files: `mobile/App.tsx` (MainStack: lines 169-232 and FirstAnalysisGuide stack: lines 672-681)
- Trigger: Navigate to Camera from MainStack vs FirstAnalysisGuide context; may cause navigation state confusion
- Workaround: Ensure all overlapping screens are properly keyed by navigation state

**Session Sync Race Condition on Web:**
- Symptoms: Auth state may not be synchronized before rendering AuthProvider
- Files: `mobile/App.tsx` (lines 709-732), `web/components/auth/SessionSync.tsx`
- Trigger: Page reload on web platform with cookies; session sync promise may not complete before AuthProvider renders
- Workaround: Defer AuthProvider render until `sessionSynced` is true; add timeout fallback

**Image Loading Failures on Web Platform:**
- Symptoms: CORS errors when loading user-uploaded photos; fallback shows "Failed to load image" placeholder
- Files: `mobile/screens/AnalysisDetailScreen.tsx` (lines 15-66)
- Trigger: Image requests from browser to Supabase storage; occurs with certain CORS configurations
- Workaround: Use CORS-compatible image loader; add error logging for debugging

## Security Considerations

**CORS Headers Allow All Origins:**
- Risk: `Access-Control-Allow-Origin: *` exposes API endpoints to cross-origin requests from any domain
- Files: `web/app/api/analyses/create/route.ts` (line 23), `web/app/api/profile/delete/route.ts`, `web/app/api/routines/from-analysis/route.ts`
- Current mitigation: Bearer token authentication required; requests still validated; mobile app explicitly needs CORS
- Recommendations: Restrict CORS to known origins (mobile app domain, web domain); implement origin whitelist; consider using Authorization-only pattern instead of blanket CORS

**Missing Input Validation on Numeric Amounts:**
- Risk: Amount fields parsed with `parseFloat()` without upper/lower bounds or format validation
- Files: `web/app/api/admin/payouts/create/route.ts` (lines 54, 77, 95), `web/app/api/stripe/create-checkout/route.ts`
- Current mitigation: Admin-only endpoints; user must be authenticated
- Recommendations: Validate amount ranges; reject negative/zero amounts; add decimal precision limits; use BigInt or fixed-point arithmetic for financial calculations

**Admin Check Via Single Profile Query Without Error Handling:**
- Risk: If `.single()` fails silently or returns null, admin check may default to false (safe) but error goes unlogged
- Files: `web/app/api/admin/grant-subscription/route.ts` (line 17-24), `web/app/api/admin/payouts/create/route.ts` (lines 18-25)
- Current mitigation: Request returns 403 if profile not found; Supabase RLS policies should prevent escalation
- Recommendations: Explicitly check error objects; log all permission check failures; use dedicated admin verification utility; consider caching admin status

**Supabase Service Role Key Exposure Risk:**
- Risk: Service role key used directly in client-side code and API routes without rotation mechanism
- Files: `web/app/api/analyses/create/route.ts`, `web/lib/supabase/admin.ts` (if exists)
- Current mitigation: Key stored in environment variables (not committed); Next.js API routes run on server
- Recommendations: Rotate service role keys quarterly; implement key versioning; use RLS policies as primary auth mechanism; never log service role key; consider using API proxy

**Email Validation Not Enforced:**
- Risk: Email fields accept any string without format validation before storage or sending
- Files: `web/app/api/admin/grant-subscription/route.ts` (line 38 uses `.trim().toLowerCase()` only), email sending functions
- Current mitigation: Resend will reject invalid emails on send
- Recommendations: Use email validation library (zod, yup); validate format before database insert; sanitize email strings

## Performance Bottlenecks

**Polling on 3 Second Interval During App Initialization:**
- Problem: `mobile/App.tsx` polls database every 3 seconds to check onboarding status; blocks on both Realtime and polling
- Files: `mobile/App.tsx` (lines 483-496)
- Cause: Realtime subscription may be delayed; polling added as fallback; no de-duplication between checks
- Improvement path: Implement exponential backoff (start 3s, increase to 10s); stop polling after Realtime confirms; add jitter to prevent thundering herd

**Full Affiliate User List Pagination with 1000-Per-Page Limit:**
- Problem: `grant-subscription` endpoint lists all auth users with pagination when email lookup fails
- Files: `web/app/api/admin/grant-subscription/route.ts` (lines 60-93)
- Cause: Supabase admin API doesn't support email-only search; must paginate entire user list
- Improvement path: Use profiles table (case-insensitive ilike) as primary lookup (already done); remove pagination fallback; cache user list with expiry; implement proper database indexes

**Routine Customization Screen Re-renders Entire Task List:**
- Problem: RoutineCustomizationScreen is 2215 lines with complex state; re-renders all tasks when single task changes
- Files: `mobile/screens/RoutineCustomizationScreen.tsx` (full file)
- Cause: Monolithic state management; no memoization; child components not extracted
- Improvement path: Extract TaskList as separate component with React.memo; use useCallback for handlers; implement virtual scrolling for large lists

**Multiple Simultaneous Supabase Queries Without Connection Pooling:**
- Problem: API routes make sequential queries (profile lookup, subscription check, affiliate check, commission update)
- Files: `web/app/api/admin/grant-subscription/route.ts` (lines 44-148)
- Cause: No query batching or parallel execution
- Improvement path: Use `Promise.all()` for independent queries; batch dependent queries; implement Supabase connection pooling if available

**No Caching for Frequently Accessed Subscription Status:**
- Problem: Every request checks subscription status by querying database
- Files: `mobile/lib/utils/subscriptionCheck.ts` (referenced in multiple screens)
- Cause: No local cache or memoization; Supabase query on every component mount
- Improvement path: Implement in-memory cache with TTL; use React Query/SWR for automatic caching and revalidation

## Fragile Areas

**Notification Handler with Multiple Event Listeners:**
- Files: `mobile/lib/notifications/notificationHandler.ts`, `mobile/App.tsx` (lines 522-628)
- Why fragile: Multiple `useEffect` hooks setting up/tearing down listeners; if cleanup doesn't run, listeners accumulate; deep linking and notification routing both modify navigation state
- Safe modification: Don't add more event listeners without consolidating existing ones; always test cleanup; consider using useCallback with dependency arrays
- Test coverage: No test files found; manual testing required for edge cases (app backgrounded, notification received, user taps while app launching)

**Supabase Realtime Subscription Channel Management:**
- Files: `mobile/App.tsx` (lines 365-444)
- Why fragile: Creates channel per user; removes channel on unmount but subscription may still be active; race condition if user prop changes during subscription setup
- Safe modification: Always check `supabase.removeChannel()` actually closes connection; add logging for subscription status changes; don't mount/unmount RootNavigator unnecessarily
- Test coverage: No test files found; requires Realtime service to be running

**Email Sending With Fire-and-Forget Pattern:**
- Files: `web/app/api/admin/payouts/create/route.ts` (lines 92-102), multiple email routes
- Why fragile: Email errors logged but don't fail request; if Resend is down, user gets success message but no notification sent
- Safe modification: Always await email operations; return error to client if email critical; implement retry logic with exponential backoff; add email queue
- Test coverage: No test files found; email sending is silent on failures

**Camera Permission Handling with Fallback to Web MediaAPI:**
- Files: `mobile/app/camera/CameraScreen.tsx` (lines 29-54)
- Why fragile: Web camera uses native media APIs; iOS/Android use Expo; error handling differs between platforms; stream cleanup may not work on all platforms
- Safe modification: Test permission requests on each platform; don't assume mediaDevices.getUserMedia always works; add timeout for permission dialogs
- Test coverage: No test files found; requires actual device testing

## Scaling Limits

**Database Query Performance Without Proper Indexes:**
- Current capacity: Works fine with <100k users; likely hits performance issues at 1M+ users
- Limit: Queries on profiles.email use ilike (case-insensitive); affiliates table may slow with many commissions
- Scaling path: Add database indexes on email, referral_code, user_id; implement query result caching; migrate to Redis for frequently accessed data

**Image Storage Without CDN:**
- Current capacity: Supabase storage works fine for <10GB; retrieval speed limited by Supabase infrastructure
- Limit: Users upload photos; if 100k users with 10 photos each = 500GB+; bandwidth costs increase linearly
- Scaling path: Add CDN in front of Supabase (Cloudflare, Bunny); implement image compression and resizing; set storage quotas per user

**Vercel Serverless Function Duration Limits:**
- Current capacity: 60 second max duration (configured in `web/app/api/analyses/create/route.ts` line 15)
- Limit: OpenAI Vision API can timeout; large image processing may exceed limit; no queue system
- Scaling path: Implement background job queue (Bull, AWS SQS); use Vercel Cron for scheduled tasks; add streaming response for long-running operations

**Single Redis Instance for Rate Limiting:**
- Current capacity: Works with single instance; bottleneck if >1k req/sec
- Limit: `web/proxy.ts` uses in-memory store fallback; no distributed rate limiting
- Scaling path: Use Upstash Redis (already imported but may not be fully utilized); implement distributed rate limiting; add circuit breaker pattern

## Dependencies at Risk

**OpenAI API Dependency Without Fallback:**
- Risk: If OpenAI is down, entire analysis feature fails; no offline mode or cached responses
- Impact: Users can't take new analyses; mobile app becomes partially unusable
- Migration plan: Add fallback analysis engine (rule-based); cache previous analysis responses; implement retry with exponential backoff; consider using local ML model

**Stripe Webhook Processing Synchronous:**
- Risk: If webhook handler throws error, Stripe retries immediately; no message queue; duplicate webhook events not handled
- Impact: Race conditions in subscription status; incorrect commission calculations; duplicate subscription creations possible
- Migration plan: Queue webhook events; implement idempotent handlers with event deduplication; add comprehensive logging for webhook debugging

**Supabase Auth Token Refresh Timing:**
- Risk: Tokens expire; mobile app must refresh before expiry; if refresh fails, user logged out
- Impact: User stuck on login screen; no graceful degradation; requires re-authentication
- Migration plan: Implement background token refresh; show warning before expiry; implement offline mode with cached data

## Missing Critical Features

**No Input Validation Library (Zod/Yup):**
- Problem: API routes manually validate input; inconsistent validation across routes; no schema documentation
- Blocks: Can't enforce consistent data contracts; hard to document API; easy to miss validation cases
- Recommendation: Add Zod for schema validation; apply to all API routes; generate OpenAPI docs from schemas

**No Comprehensive Error Tracking Beyond Console.log:**
- Problem: Errors logged to console; errors in production invisible unless user reports
- Blocks: Can't monitor API reliability; can't identify patterns in failures; reactive debugging only
- Recommendation: Already has Sentry configured in mobile app; should add to web API routes; set up alerts for error thresholds

**No Database Connection Pooling Configured:**
- Problem: Each API request opens new database connection
- Blocks: At scale, will hit connection limit; queries will queue; performance degrades
- Recommendation: Implement PgBouncer or use Supabase connection pooling; configure connection limits

**No Background Job Queue:**
- Problem: Long-running operations (image processing, email sending) block HTTP requests
- Blocks: Can't scale email notifications; image processing timeouts at 60s limit; analytics jobs must run inline
- Recommendation: Add Bull, AWS SQS, or Vercel Cron; offload email, image processing, analytics to background jobs

## Test Coverage Gaps

**No Unit Tests for API Routes:**
- What's not tested: Grant subscription logic, payout calculation, affiliate commission tracking, Stripe webhook handlers
- Files: All `web/app/api/**/*.ts` routes
- Risk: Regressions in payment logic go undetected; admin endpoints vulnerable to logic bugs; can't refactor safely
- Priority: High - Financial operations require test coverage

**No Integration Tests for Auth Flow:**
- What's not tested: Login/signup, session persistence, token refresh, logout cascades
- Files: `mobile/lib/auth/context.tsx`, `web/lib/auth/context.tsx`, all auth API routes
- Risk: Auth regressions leave users unable to access app; session fixation attacks possible; cross-platform sync fails silently
- Priority: High - Auth is security-critical

**No Component Tests for Mobile Screens:**
- What's not tested: Screen rendering, form submission, error states, loading states
- Files: All `mobile/screens/**/*.tsx` (41 screen files)
- Risk: UI regressions introduced during refactoring; edge cases (empty lists, errors, timeouts) untested
- Priority: Medium - Can catch with E2E tests

**No E2E Tests Across Platforms:**
- What's not tested: User flows from signup→analysis→subscription on mobile and web; deep linking; referral system
- Files: No test files found
- Risk: Cross-platform inconsistencies; new features break existing flows; regression detection requires manual testing
- Priority: High - Core user journeys critical

**No Performance Tests:**
- What's not tested: API response times, database query performance, image upload speed, screen render times
- Files: No benchmarks found
- Risk: Performance regressions accumulate silently; can't detect scaling issues until production impact
- Priority: Medium - Proactive approach better than reactive troubleshooting

---

*Concerns audit: 2026-01-26*
