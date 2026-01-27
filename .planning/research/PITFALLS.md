# Pitfalls Research

**Domain:** Backend Migration & Feature Additions (Vercel → Supabase, Push Notifications, Onboarding)
**Researched:** 2026-01-26
**Confidence:** HIGH

## Critical Pitfalls

### Pitfall 1: Assuming Node.js Code Will "Just Work" in Deno

**What goes wrong:**
Vercel serverless functions run on Node.js runtime, while Supabase Edge Functions run on Deno. Direct migration fails because the runtimes are fundamentally incompatible. You cannot deploy Deno-based Supabase Edge Functions via Vercel - attempting this results in TypeScript errors like `Cannot find name 'Deno'`.

**Why it happens:**
Developers assume serverless is serverless, treating Vercel and Supabase as interchangeable deployment targets. The codebase uses Node.js-specific APIs (Buffer, process, fs, etc.) that don't exist in Deno without explicit imports.

**How to avoid:**
- Accept that this is a **rewrite, not a migration**. Each API route needs conversion, not copying.
- Use Deno's standard library imports: `import { Buffer } from "https://deno.land/std/node/buffer.ts"`
- Replace `process.env` with `Deno.env.get()` for environment variables
- Test each function locally with `supabase functions serve` before deployment
- Plan for 2-3 hours per complex API route (like `/analyses/create` with OpenAI integration)

**Warning signs:**
- TypeScript errors about missing Node.js globals during `supabase functions deploy`
- Edge functions failing silently in production but working locally (if testing in Node.js environment)
- Import statements referencing `node:` protocol or npm packages without Deno compatibility

**Phase to address:**
Phase 1 (Backend Migration Foundation) - Create conversion checklist and migrate 1-2 simple routes first to validate approach.

---

### Pitfall 2: Missing RLS Policies = Exposed Database

**What goes wrong:**
RLS (Row Level Security) is **disabled by default** when creating tables via SQL. Developers prototype with RLS off, forget to enable it before launch, and expose the entire database via the API. In January 2025, 170+ apps were found with exposed Supabase databases (CVE-2025-48757) - 83% involved RLS misconfigurations.

**Why it happens:**
"Works in dev" mentality - developers use service role keys during development (which bypass RLS), test everything, ship to production, and never realize data is publicly accessible via the anon key.

**How to avoid:**
- **Enable RLS immediately** when creating any table: `ALTER TABLE table_name ENABLE ROW LEVEL SECURITY;`
- **Create policies before inserting data** - RLS with no policies = deny all access
- **Never use `user_metadata` in policies** - authenticated users can modify this field, creating security holes
- Add indexes on columns used in policies (e.g., `user_id`) - policy checks scan every row without indexes
- Test with anon key first, not service role key - if you can access data you shouldn't, RLS is wrong

**Warning signs:**
- API calls succeed without authentication during development
- Service role key used in client-side code or edge functions accessing user data
- Queries slow down after enabling RLS (missing indexes)
- `SELECT` policy missing for tables that have `UPDATE` policies (UPDATE requires SELECT to work)

**Phase to address:**
Phase 1 (Backend Migration Foundation) - Define RLS policies for all tables before migrating first API route. Create test script that attempts unauthorized access.

---

### Pitfall 3: OpenAI API Calls Exceeding Edge Function Timeout

**What goes wrong:**
Your `/analyses/create` route uses OpenAI Vision API with multiple images and complex prompts. OpenAI calls typically take 30-45 seconds for document analysis, and GPT-4 can take 10-60 seconds. Supabase Edge Functions timeout at 150 seconds (free tier) or 400 seconds (pro tier), but Vercel Edge Functions timeout at 25 seconds. If you naively port the Vercel background processing pattern (`waitUntil`), edge functions will fail.

**Why it happens:**
Vercel's `waitUntil()` and Next.js `after()` APIs don't exist in Supabase Edge Functions. Developers port the code assuming async background processing works the same way, but edge functions must complete within their timeout window.

**How to avoid:**
- **Redesign as synchronous flow**: Edge function calls OpenAI, waits for response, returns result (works because 150s > typical 30-45s call)
- Return analysis ID immediately with `status: 'processing'`, then have **client poll** for completion (don't rely on background processing)
- Use Supabase Database Webhooks or `pg_cron` to process analyses asynchronously if edge function approach fails
- Set `content.data.stream: true` in OpenAI calls to enable streaming if supported (reduces perceived latency)
- Monitor actual OpenAI response times in production - add timeout protection with `Promise.race()`

**Warning signs:**
- Edge functions timing out at 150 seconds during smile analysis
- `waitUntil is not defined` errors in edge function logs
- Analyses stuck in `processing` state forever (no retry mechanism)
- Increased timeout errors during high load (OpenAI rate limiting)

**Phase to address:**
Phase 2 (Core API Migration) - Migrate analysis creation route with revised async strategy. Add monitoring for timeout failures before migrating other routes.

---

### Pitfall 4: Webhook Signature Validation Breaks in Edge Functions

**What goes wrong:**
Your Stripe webhook handler uses `request.text()` to read the raw body for signature verification. Edge functions may buffer/transform the request body differently than Vercel serverless, causing signature validation to fail even though the webhook secret is correct. This breaks subscription sync entirely.

**Why it happens:**
Different runtimes handle request body parsing differently. Vercel's Next.js API routes and Supabase Edge Functions may apply different encodings, causing the raw body hash to mismatch what Stripe signed.

**How to avoid:**
- Test webhook signature validation **first** before porting webhook logic
- Use Supabase's built-in webhook verification if available, or use Stripe's official Deno library
- Log the raw body length and first 100 characters to verify it matches what Stripe sent
- Test with Stripe CLI (`stripe listen --forward-to`) against local edge function before deploying
- Keep webhook endpoints on Vercel initially if signature validation proves difficult - only migrate after core APIs work

**Warning signs:**
- Webhook verification succeeding on Vercel but failing on Supabase edge functions
- `Invalid signature` errors despite correct webhook secret
- Webhooks working in Stripe test mode but failing in production
- Content-length mismatches between what Stripe sends and what edge function receives

**Phase to address:**
Phase 3 (Webhook Migration) - Migrate webhooks LAST, after core APIs proven stable. Consider keeping webhooks on Vercel if edge function approach fails.

---

### Pitfall 5: Push Notifications "Work in Dev" But Fail in Production

**What goes wrong:**
Expo push notifications work perfectly in development builds but completely fail in production/preview builds. The issue: missing or misconfigured **project ID** when requesting push tokens. Expo Go on Android (SDK 53+) doesn't support push notifications at all - requires development build.

**Why it happens:**
Development environment auto-injects project ID from `eas.json`, but production builds require explicit configuration. Developers test on emulators (push notifications don't work on emulators at all), or test in Expo Go (which doesn't support notifications), and assume everything is fine.

**How to avoid:**
- **Always pass project ID explicitly**: `await Notifications.getExpoPushTokenAsync({ projectId: Constants?.easConfig?.projectId })`
- **Test on physical devices only** - emulators/simulators cannot receive push notifications
- Use EAS Build for development builds, not Expo Go (especially on Android SDK 53+)
- On Android 12+, request `SCHEDULE_EXACT_ALARM` permission for scheduled notifications (notifications fail in Doze mode without it)
- Create notification channels **before** scheduling notifications on Android (Android drops notifications if channel doesn't exist)

**Warning signs:**
- `getExpoPushTokenAsync()` returns null or undefined in production
- Notifications work on iOS but not Android (missing permissions/channels)
- Notifications received when app is open, but not when backgrounded/terminated (iOS limitation for local notifications)
- Push token changes unexpectedly after app reinstall (expected behavior - need to update stored tokens)

**Phase to address:**
Phase 4 (Notification Infrastructure) - Fix core notification setup first with simple test notifications before building scheduling logic.

---

### Pitfall 6: Notification Permission Prompts Triggering Too Early

**What goes wrong:**
iOS users get the notification permission prompt before they understand the app's value, click "Don't Allow," and never see notifications again. Re-prompting requires deep linking to system settings. Android 13+ also requires explicit notification permission.

**Why it happens:**
Developers call `Notifications.requestPermissionsAsync()` during app initialization or onboarding, before users have a reason to grant permission. iOS only allows asking once - after denial, the app cannot re-prompt.

**How to avoid:**
- **Delay permission request** until user completes first analysis and sees value
- Show a "primer" screen explaining notification benefits before requesting permission
- On Android, check if permission is granted before scheduling (permission can be revoked in system settings)
- Store permission status and handle denied state gracefully (don't keep trying to schedule)
- Build notification features to work without permissions (in-app badges, manual refresh)

**Warning signs:**
- Low notification permission grant rates (below 50%)
- Permission prompt showing during splash screen or initial onboarding
- Users complaining they "never get notifications" (denied permission and forgot)
- Multiple calls to `requestPermissionsAsync()` in logs (re-prompting doesn't work on iOS)

**Phase to address:**
Phase 4 (Notification Infrastructure) - Design permission request flow with UX primer before implementation.

---

### Pitfall 7: Anonymous User Data Lost on Signup Conversion

**What goes wrong:**
User performs analysis anonymously, gets paywalled results, purchases subscription, then creates account - analysis history disappears because it's linked to anonymous session, not their new authenticated account.

**Why it happens:**
Anonymous usage creates temporary user ID or device-based identifier. After authentication, new user ID is created, but no migration logic transfers anonymous data to authenticated user. Common in lazy registration patterns.

**How to avoid:**
- Use Supabase **anonymous authentication** (`signInAnonymously()`) from the start - generates real user ID that persists
- On signup, call `linkIdentity()` to upgrade anonymous user to authenticated user (preserves user_id)
- Store device identifier as fallback if anonymous auth not used, and migrate data during signup
- Test the full flow: anonymous analysis → paywall → purchase → signup → verify data persists
- Use RLS policies that allow users to access their own anonymous data after authentication

**Warning signs:**
- Support tickets: "I paid but my analysis is gone"
- Analysis counts reset to zero after signup
- User ID changes between anonymous and authenticated states
- Database has orphaned anonymous user records that were never migrated

**Phase to address:**
Phase 5 (Onboarding & Anonymous Flow) - Design data migration strategy before implementing anonymous usage. Test migration path thoroughly.

---

### Pitfall 8: Premature Paywall = High Drop-off, Delayed Paywall = Low Conversion

**What goes wrong:**
Showing paywall too early (before value is clear) causes users to bounce. Showing paywall too late (after users access everything) causes users to never convert. The project description says "users drop off at early signup" - but delaying paywall too much means missing the conversion window.

**Why it happens:**
Trying to find perfect timing without data. Apps that place paywall upfront convert 5-6x better than apps that wait, but "upfront" doesn't mean "before any value" - it means "at peak motivation."

**How to avoid:**
- Show paywall **immediately after first analysis completes** (peak motivation - user just got score and wants to see details)
- 82% of trial starts happen on installation day - if users don't see paywall in first session, you've lost them
- Allow scan without signup (reduce friction), but lock results behind paywall (capture motivation)
- A/B test: paywall at 3 different points (after upload, after processing, after viewing locked result)
- Track drop-off at each step to find the optimal timing for your specific flow

**Warning signs:**
- Conversion rate below 10% (industry standard is 12% for upfront paywalls)
- High bounce rate after paywall appears (too early - no value shown)
- Many free analyses with no conversions (too late - already got value)
- Long time between first session and first purchase (missed urgency window)

**Phase to address:**
Phase 5 (Onboarding & Anonymous Flow) - Design paywall timing with analytics tracking before implementation. Plan A/B test for timing optimization.

---

## Technical Debt Patterns

Shortcuts that seem reasonable but create long-term problems.

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Using service role key in edge functions for database access | Bypasses RLS, faster development | Exposes database, no user-level security | Never - always use anon key with proper RLS |
| Keeping environment variables in `.env` instead of Supabase secrets | Easy local development setup | Secrets leak in version control, CI/CD breaks | Local dev only - use `supabase secrets set` for deployed functions |
| Migrating API routes without converting to Deno imports | Seems like it should work | Functions fail in production with cryptic errors | Never - always convert imports properly |
| Polling for analysis completion without exponential backoff | Simple implementation | Hammers database, increases costs at scale | MVP only - add backoff before scaling |
| Skipping webhook migration, keeping on Vercel | Reduces migration risk | Two infrastructure platforms to maintain | Acceptable if webhook volume is low and Stripe integration is stable |
| Hard-coding notification messages instead of templates | Faster to ship initial notifications | Can't A/B test, can't update without deploy | MVP only - create template system before adding more notification types |
| Using `setTimeout` in edge functions for delayed tasks | Appears to work locally | Tasks don't execute in production (function terminates) | Never - use Database Webhooks or `pg_cron` for async tasks |

## Integration Gotchas

Common mistakes when connecting to external services.

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| OpenAI API | Sending full-resolution images (4MB+), hitting Vercel 4.5MB limit | Compress images before upload, store in Supabase Storage, send base64 from storage to OpenAI |
| Stripe Webhooks | Using synchronous email sending in webhook handler, causing timeouts | Queue email jobs or use edge function + Supabase realtime to trigger async emails |
| RevenueCat | Assuming webhooks arrive before `/receipts` API call completes | Send receipt to RevenueCat first, THEN rely on webhooks for updates (not initial creation) |
| Expo Notifications | Storing push tokens forever without refresh logic | Tokens change on app reinstall, `applicationId` change, or `experienceId` change - update tokens on app launch |
| Supabase Storage | Using public bucket URLs in API responses, assuming they're permanent | Use signed URLs with expiration for sensitive data (user photos should be private bucket) |
| Supabase Auth | Calling `getUser()` on every request without caching | Extract JWT from request header once, verify signature, cache user ID for request duration |

## Performance Traps

Patterns that work at small scale but fail as usage grows.

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| No database indexes on `user_id` columns | Queries slow down after enabling RLS | Add `CREATE INDEX idx_analyses_user_id ON analyses(user_id)` for all user-scoped tables | >1000 rows per table |
| Fetching all analysis history on dashboard load | Mobile app slow to open, high data transfer | Paginate with `limit` and `offset`, add infinite scroll | >20 analyses per user |
| Calling OpenAI for every analysis variation | API costs explode, timeout issues | Cache analysis results for identical photos (hash-based deduplication) | >1000 analyses/day |
| Not using Supabase connection pooling | "Too many connections" errors | Use `supabaseUrl` with `?pooler=true` for edge functions | >50 concurrent requests |
| Realtime subscription to entire `analyses` table | Client receives all users' analyses | Filter realtime subscription: `.on('INSERT', { filter: 'user_id=eq.{userId}' })` | >10 active users |
| Storing base64 images in database JSON columns | Database bloat, slow queries | Store images in Supabase Storage, reference paths in database | >100 images |

## Security Mistakes

Domain-specific security issues beyond general web security.

| Mistake | Risk | Prevention |
|---------|------|------------|
| Exposing `SUPABASE_SERVICE_ROLE_KEY` in client code | Full database access, data breach | Use service role key ONLY in server-side code (edge functions), never in web/mobile apps |
| No rate limiting on analysis creation endpoint | API cost attack, DoS via OpenAI calls | Use `@supabase/rate-limit` or implement IP-based rate limiting before calling OpenAI |
| User photos in public storage bucket | Privacy violation, photos accessible without auth | Use private bucket with RLS policies, serve via signed URLs or edge function proxy |
| Storing Stripe webhook secret in client-accessible env vars | Webhook forgery, fraudulent subscriptions | Use edge function environment variables, never `NEXT_PUBLIC_` prefix |
| Trusting `user_metadata` in RLS policies | Users can modify their own metadata, bypassing policies | Use `auth.uid()` and database columns, never `jwt.user_metadata` in policies |
| No CORS validation on API routes | CSRF attacks, unauthorized cross-origin requests | Whitelist specific origins or use Supabase's built-in CORS handling |

## UX Pitfalls

Common user experience mistakes in this domain.

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Showing processing spinner indefinitely if OpenAI fails | User waits forever, force-closes app, loses trust | Set max wait time (60s), show error message, offer retry |
| Asking for signup before showing analysis value | User has no motivation to sign up, bounces | Allow anonymous analysis, show locked results, then offer signup |
| No offline support for viewing past analyses | App unusable without internet, poor mobile experience | Cache analyses in AsyncStorage/SQLite, sync when online |
| Permission request without explanation | Low grant rate, users confused about notification purpose | Show primer screen: "Get reminded to brush daily" with examples before requesting |
| Paywall with no preview of locked content | User doesn't know what they're paying for, low conversion | Show blurred results, category names, score (but lock details) |
| Silent failure when notification scheduling fails | User expects notifications, never receives them, churns | Show in-app message if scheduling fails: "Enable notifications in settings" |

## "Looks Done But Isn't" Checklist

Things that appear complete but are missing critical pieces.

- [ ] **Edge function deployed:** Often missing RLS policies - verify anon key access returns 403 for unauthorized data
- [ ] **Notifications "working":** Often missing production credentials - verify token generation on physical device with production build
- [ ] **Anonymous auth implemented:** Often missing data migration on signup - verify analysis history persists after creating account
- [ ] **Webhook handler migrated:** Often missing signature validation - verify with Stripe CLI test events before deploying
- [ ] **OpenAI integration ported:** Often missing timeout handling - verify graceful failure when API is slow/down
- [ ] **Paywall implemented:** Often missing purchase restoration - verify users can restore purchases on new device
- [ ] **RLS enabled:** Often missing SELECT policies for UPDATE - verify update operations work for authenticated users
- [ ] **Push notifications scheduled:** Often missing Android channels - verify notifications appear on Android physical devices

## Recovery Strategies

When pitfalls occur despite prevention, how to recover.

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Database exposed due to missing RLS | HIGH | 1. Enable RLS immediately 2. Audit data access logs 3. Notify affected users 4. Rotate API keys 5. Review all table policies |
| Analysis data lost during signup migration | MEDIUM | 1. Query orphaned anonymous records 2. Match by device identifier or email 3. Bulk update `user_id` with SQL migration 4. Verify with affected users |
| OpenAI API timeout causing stuck analyses | LOW | 1. Query `status='processing'` records older than 5 minutes 2. Retry OpenAI call or mark as failed 3. Add retry button in UI |
| Webhook signature validation broken | MEDIUM | 1. Keep Vercel endpoint running temporarily 2. Debug edge function locally with Stripe CLI 3. Compare raw body bytes 4. Switch back to Vercel if unsolvable |
| Notifications not reaching users | MEDIUM | 1. Check expo.dev push notification tool for delivery status 2. Verify tokens are current 3. Re-request permissions if denied 4. Fall back to in-app badges |
| Service role key leaked in client code | HIGH | 1. Rotate key immediately in Supabase dashboard 2. Audit database access logs 3. Search codebase for all instances 4. Add pre-commit hook to block future leaks |

## Pitfall-to-Phase Mapping

How roadmap phases should address these pitfalls.

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Node.js → Deno incompatibility | Phase 1 (Migration Foundation) | Deploy simple edge function, verify imports work |
| Missing RLS policies | Phase 1 (Migration Foundation) | Test API with anon key, verify unauthorized access blocked |
| OpenAI timeout in edge functions | Phase 2 (Core API Migration) | Load test with concurrent analyses, verify no timeouts |
| Webhook signature validation | Phase 3 (Webhook Migration) | Test with Stripe CLI, verify all event types validate |
| Push notifications fail in prod | Phase 4 (Notification Infrastructure) | Build production app, verify notifications on physical device |
| Permission prompt too early | Phase 4 (Notification Infrastructure) | User testing: track permission grant rate >60% |
| Anonymous data lost on signup | Phase 5 (Onboarding & Anonymous Flow) | End-to-end test: anonymous analysis → purchase → signup → verify data |
| Paywall timing wrong | Phase 5 (Onboarding & Anonymous Flow) | A/B test 3 timings, measure conversion rate >12% |

## Sources

**Vercel → Supabase Migration:**
- [Issue with Deploying Supabase Edge Functions via Vercel](https://github.com/orgs/supabase/discussions/22470)
- [Discussion: Using NextJs routes over Supabase edge functions for Stripe webhooks](https://github.com/vercel/nextjs-subscription-payments/issues/256)
- [Edge Functions | Supabase Docs](https://supabase.com/docs/guides/functions)
- [Your AI API Calls Keep Timing Out — 5-Minute Migration to Supabase Edge Functions](https://drlee.io/your-ai-api-calls-keep-timing-out-heres-the-5-minute-migration-to-supabase-edge-functions-that-f94fd63c8569)

**Expo Push Notifications:**
- [Push notifications troubleshooting and FAQ - Expo Documentation](https://docs.expo.dev/push-notifications/faq/)
- [Send notifications with the Expo Push Service - Expo Documentation](https://docs.expo.dev/push-notifications/sending-notifications/)
- [Solving Expo Notification Issues on Preview Build: The Project ID Fix](https://medium.com/@openjournals.info/solving-expo-notification-issues-on-preview-build-the-project-id-fix-d113c5140c90)
- [Making Expo Notifications Actually Work (Even on Android 12+ and iOS)](https://medium.com/@gligor99/making-expo-notifications-actually-work-even-on-android-12-and-ios-206ff632a845)

**Supabase RLS Security:**
- [Row Level Security | Supabase Docs](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase Security Flaw: 170+ Apps Exposed by Missing RLS](https://byteiota.com/supabase-security-flaw-170-apps-exposed-by-missing-rls/)
- [Best Practices for Supabase | Security, Scaling & Maintainability](https://www.leanware.co/insights/supabase-best-practices)

**Onboarding & Paywall Timing:**
- [Complete Onboarding Breakdown: 9 Steps from First Screen to Paywall](https://dev.to/paywallpro/complete-onboarding-breakdown-9-steps-from-first-screen-to-paywall-2j7)
- [The Paywall Timing Paradox: Why Showing Your Price Upfront Can 5x Your Conversions](https://dev.to/paywallpro/the-paywall-timing-paradox-why-showing-your-price-upfront-can-5x-your-conversions-4alc)
- [Optimizing paywall placement: The key to unlocking more app subscribers](https://www.revenuecat.com/blog/growth/paywall-placement/)

**Anonymous User Patterns:**
- [Lazy Registration design pattern](https://ui-patterns.com/patterns/LazyRegistration)
- [Gradual engagement: Why your mobile app's first screen should not be a signup](https://www.appcues.com/blog/gradual-engagement-mobile-app-first-screen)
- [How to Support Anonymous User Accounts and Access in Your App](https://fusionauth.io/blog/anonymous-user)

**Environment Variables & Edge Functions:**
- [Next.js 15: Environment variables missing in API Routes](https://community.vercel.com/t/next-js-15-environment-variables-missing-in-api-routes/28705)
- [Edge Runtime - Vercel](https://vercel.com/docs/functions/runtimes/edge)

---
*Pitfalls research for: SmileScore Backend Migration & Feature Additions*
*Researched: 2026-01-26*
