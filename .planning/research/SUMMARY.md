# Project Research Summary

**Project:** SmileScore Mobile App Improvements
**Domain:** Mobile health/beauty analysis app (oral hygiene/smile improvement)
**Researched:** 2026-01-26
**Confidence:** HIGH

## Executive Summary

SmileScore is a mobile-first oral health analysis app requiring three major improvements: migrating from Vercel serverless to Supabase edge functions for unified backend, implementing working push notifications (FCM v1, physical device testing required), and building immersive onboarding with delayed paywall and categorized analysis UI. The recommended approach is a **value-first architecture**: allow anonymous users to scan immediately, show teaser results behind soft paywall, then convert to authenticated users only after value is demonstrated. This follows proven patterns from DoorDash (delayed friction), Headspace (story-driven onboarding), and looksmaxing apps (categorized analysis).

The migration from Vercel to Supabase requires treating it as a **rewrite, not a port** - Node.js code cannot run in Deno without conversion. The critical insight is to shift from API-centric architecture (30+ routes, manual auth, RLS bypassed) to RLS-first architecture (direct database access for reads, edge functions only for privileged operations like OpenAI calls and webhooks). This reduces network hops from 3 to 1-2, simplifies authentication, and enables real-time subscriptions. Push notifications must use FCM v1 (legacy shutdown in Sept 2024), require development builds (not Expo Go on Android SDK 53+), and need permission primers to achieve >60% grant rates.

The biggest risk is exposing the database through missing RLS policies - 83% of Supabase breaches involve RLS misconfigurations. Prevention: enable RLS before migrating first API route, test with anon key (never service role during development), and add indexes on policy columns. Secondary risks include OpenAI timeout in edge functions (redesign as immediate-return + background processing with client polling), webhook signature validation breaking (test with Stripe CLI before deploying), and anonymous user data lost on signup (use Supabase anonymous auth + linkIdentity upgrade path).

## Key Findings

### Recommended Stack

The 2026 stack centers on **Supabase as unified platform** for database, auth, storage, and edge functions, eliminating the split Vercel/Supabase architecture. Migration must account for Deno vs Node.js runtime incompatibility - this is a rewrite requiring import conversion, environment variable changes (process.env → Deno.env.get()), and pattern updates (waitUntil not available).

**Core technologies:**
- **Supabase Edge Functions (Deno 2.1)**: Replaces all Vercel API routes, provides global edge deployment with 50-100ms cold starts, 120s+ execution timeout sufficient for OpenAI calls
- **expo-notifications (0.28.15+)**: Official mobile push solution requiring FCM v1 credentials, development builds (not Expo Go), physical device testing, and explicit project ID configuration
- **Moti (0.30.0) + Reanimated 3**: Declarative animation API built on Reanimated 3 (not v4 which requires New Architecture), reduces boilerplate 80% for onboarding transitions while maintaining 60fps
- **Lottie (6.x)**: Designer-owned vector animations exported from After Effects for polish moments (celebrations, loading states, onboarding illustrations)
- **@supabase/supabase-js (2.x)**: Unified client SDK for React Native and Next.js with AsyncStorage for mobile session persistence, enabling direct RLS-secured database access

**Critical configuration requirements:**
- FCM v1 migration complete (legacy API shutdown Sept 8, 2024)
- Development build required (push unavailable in Expo Go on Android SDK 53+)
- Real device testing (emulators don't support push)
- Project ID in app.json/expo.constants (token attribution fails without)
- Reanimated babel plugin must be last in plugins array
- RLS policies enabled on ALL tables before exposing to clients

### Expected Features

SmileScore improvements fall into two categories: **table stakes** (users abandon without these) and **differentiators** (competitive advantage through value-first UX).

**Must have (table stakes):**
- **Guest/Browse Mode**: Allow core action (smile scan) without account - 30% of users abandon if forced to register upfront
- **Skip Button on All Onboarding**: Lacking skip is a common mistake; users expect escape hatch and return when ready
- **Permission Context**: Pre-permission prompts explaining value before system prompt achieve 4x higher grant rates
- **Progress Visualization**: Health apps need visual feedback (progress bars, gauges) - table stake expectation
- **Basic Score Display**: All beauty/looksmaxing apps show numerical scores - users expect quantified results

**Should have (differentiators):**
- **Story-Driven Onboarding**: Apps using emotional storytelling (like Headspace) see 5x engagement and 80%+ completion - multi-screen story about oral health impact on confidence/dating/career
- **Categorized Analysis Breakdown**: Looksmaxing apps differentiate through granular categories (jawline, skin, symmetry) - SmileScore needs whiteness, alignment, gum health, symmetry breakdown with actionable tips
- **Delayed Paywall (Post-Scan)**: Show teaser score, lock full breakdown - apps delaying signup until after value delivery see significantly higher conversion (DoorDash pattern)
- **Push Primer Strategy**: Custom in-app message asking if user wants reminders, then triggering system prompt only if they agree - personalized notifications have 4x higher open rates
- **AI-Powered Recommendations**: 54% of consumers aged 30-39 trust generative AI for health advice - provide personalized improvement plan based on weakest categories using LLM

**Defer (v2+):**
- **Gamified Progress Tracking**: Streaks, achievements, leaderboards - requires multi-scan history (defer until users average 3+ scans)
- **Interactive Before/After**: AI-generated "improved" version of smile - powerful conversion tool but high complexity, defer until conversion rate plateaus
- **Progressive Onboarding**: Gradually reveal advanced features - only needed once feature set expands beyond basic scan-analyze-improve flow

**Critical anti-features to avoid:**
- Upfront account creation (30% abandon when forced to register before value)
- Kitchen sink onboarding (overloading users reduces completion to <20%)
- Early permission requests (sudden prompts increase denial rates)
- Generic push notifications (users get 46 messages/day - marketing disguised as utility erodes trust)
- Notification permission on launch (biggest first-time UX mistake, significantly lower opt-in)

### Architecture Approach

The migration shifts from **API-centric** (Vercel routes as middleware) to **RLS-first** architecture where clients access database directly for most operations, with edge functions reserved for privileged actions.

**Major components:**

1. **Supabase Edge Functions (3-5 grouped functions)** — Handles privileged operations only: OpenAI analysis processing (service-level API access), Stripe/RevenueCat webhooks (signature verification), push notification delivery (Expo API access), admin operations (grant subscription). Uses internal routing (Hono) to group related endpoints and reduce cold starts.

2. **RLS-Secured Database Layer** — Primary data access for clients (mobile + web) with row-level security policies enforcing user_id filtering. Enables direct queries without API middleware, real-time subscriptions for live updates, automatic authentication via JWT. Performance critical: wrap auth.uid() in SELECT for 99.94% speedup, add indexes on policy columns.

3. **Database Webhooks + Background Processing** — Event-driven architecture where database changes (analysis status → completed) trigger edge functions automatically. Decouples event producers from consumers, enables async notification delivery, uses EdgeRuntime.waitUntil() for long-running tasks within edge function timeout.

4. **Client State Management (Zustand)** — Lightweight state for onboarding flow persistence via AsyncStorage, synced to database on completion. Supports offline viewing of past analyses, optimistic updates with database sync, progress tracking across sessions.

5. **Supabase Storage with RLS** — Private buckets for user photos (path: user-photos/{user_id}/{filename}), policies enforce folder-based access control, serves via signed URLs or edge function proxy to prevent unauthorized access.

**Key architectural patterns:**
- **Direct DB access for reads**: Mobile/web query database directly with automatic RLS filtering (1 network hop vs 3)
- **Edge functions for privileged writes**: Operations requiring service-level access (OpenAI, Stripe, admin) use edge functions (2 hops)
- **Background processing**: Create record with status: 'processing', return immediately, process async with EdgeRuntime.waitUntil(), client polls or subscribes to real-time updates
- **Anonymous auth upgrade**: Use signInAnonymously() from start to get persistent user ID, call linkIdentity() on signup to upgrade without losing data
- **Internal routing**: Single edge function handles multiple related routes (e.g., subscriptions function routes /create-checkout, /create-portal, /verify) to reduce cold starts

### Critical Pitfalls

1. **Assuming Node.js code will "just work" in Deno** — Vercel uses Node.js runtime, Supabase uses Deno - fundamentally incompatible. Cannot deploy Supabase edge functions via Vercel. Prevention: Treat as rewrite, use Deno standard library imports, replace process.env with Deno.env.get(), test locally with supabase functions serve before deployment. Plan 2-3 hours per complex route.

2. **Missing RLS policies = exposed database** — RLS disabled by default when creating tables via SQL. 170+ apps exposed in Jan 2025 (CVE-2025-48757), 83% involved RLS misconfigurations. Prevention: Enable RLS immediately (ALTER TABLE ENABLE ROW LEVEL SECURITY), create policies before inserting data, never use user_metadata in policies (users can modify it), add indexes on policy columns, test with anon key not service role.

3. **OpenAI API calls exceeding edge function timeout** — Analysis uses OpenAI Vision with multiple images (30-45s calls typical). Vercel's waitUntil() doesn't exist in Supabase. Prevention: Return analysis ID immediately with status: 'processing', process in background, client polls for completion or subscribes to real-time updates. Use EdgeRuntime.waitUntil() for background processing within 150s edge function timeout.

4. **Push notifications "work in dev" but fail in production** — Missing project ID configuration when requesting push tokens. Expo Go on Android SDK 53+ doesn't support push at all (requires development build). Emulators can't receive push. Prevention: Always pass projectId explicitly in getExpoPushTokenAsync(), test on physical devices only, use EAS Build for dev builds, request SCHEDULE_EXACT_ALARM permission on Android 12+, create notification channels before scheduling.

5. **Anonymous user data lost on signup conversion** — User performs anonymous analysis, creates account, analysis history disappears (linked to old anonymous session). Prevention: Use Supabase signInAnonymously() from start (generates real persistent user ID), call linkIdentity() on signup to upgrade anonymous to authenticated (preserves user_id and all data), test full flow: anonymous → purchase → signup → verify data persists.

6. **Notification permission prompts triggering too early** — iOS users deny permission before understanding value, can never be re-prompted (iOS limitation). Prevention: Delay permission request until user completes first analysis and sees value, show primer screen explaining benefits before system prompt, aim for >60% grant rate, build features to work without permissions (in-app badges, manual refresh).

7. **Premature paywall = high drop-off, delayed paywall = low conversion** — Early paywall (before value) causes bounce, late paywall (after full access) misses conversion window. Prevention: Show paywall immediately after first analysis completes (peak motivation), allow scan without signup (reduce friction) but lock results behind paywall (capture motivation), track that 82% of trial starts happen on installation day.

8. **Webhook signature validation breaks in edge functions** — Different runtimes handle request body parsing differently, causing signature hash mismatch despite correct webhook secret. Prevention: Test webhook signature validation first before porting logic, use Stripe's official Deno library, log raw body length to verify match, test with Stripe CLI (stripe listen --forward-to) against local edge function, consider keeping webhooks on Vercel initially if validation proves difficult.

## Implications for Roadmap

Based on research, suggested phase structure follows dependency-driven order: foundation (RLS + edge functions setup) → non-critical migrations (profile, routines) → external integrations (webhooks) → user-facing features (notifications, onboarding).

### Phase 1: Backend Migration Foundation
**Rationale:** Must establish secure foundation before exposing database to clients. RLS policies are hardest to retrofit and easiest to get wrong (83% of breaches). Edge function patterns learned here apply to all subsequent phases.

**Delivers:**
- Supabase edge functions directory structure with _shared utilities
- Comprehensive RLS policies for all tables with performance indexes
- Test suite validating unauthorized access blocked
- 1-2 migrated simple routes proving Deno conversion approach

**Addresses:**
- RLS-first architecture component (prevents exposed database pitfall)
- Direct database access pattern (table stake for mobile performance)

**Avoids:**
- Missing RLS policies pitfall (enable before first migration)
- Node.js → Deno incompatibility (establish conversion patterns early)

**Research needed:** None - well-documented patterns in Supabase docs, standard RLS policies.

### Phase 2: Core API Migration (Analysis Processing)
**Rationale:** Analysis creation is the core value proposition - migrate this after proving patterns work but before peripheral features. OpenAI timeout risk requires careful async redesign.

**Delivers:**
- Edge function for analysis processing with background execution
- Photo upload to Supabase Storage with RLS policies
- OpenAI Vision integration with timeout protection
- Client polling or real-time subscription for completion
- Database webhook triggering notification on completion

**Uses:**
- Supabase Edge Functions for OpenAI API access (privileged operation)
- EdgeRuntime.waitUntil() for background processing
- Supabase Storage for photo management

**Implements:**
- Background processing architectural pattern
- RLS-secured storage component

**Avoids:**
- OpenAI timeout pitfall (async with client polling)
- Blocking on background tasks (return immediately, process async)

**Research needed:** None - OpenAI integration patterns proven, edge function timeouts well-documented.

### Phase 3: Webhook Migration
**Rationale:** External dependencies require coordination with Stripe/RevenueCat. Can test in parallel with existing system. Migrate after core APIs proven stable to reduce variables during debugging.

**Delivers:**
- Edge function handling Stripe webhooks with signature validation
- Edge function handling RevenueCat webhooks
- Subscription sync to database
- Webhook testing with Stripe CLI validation

**Addresses:**
- External webhook handlers architectural component
- Subscription management features

**Avoids:**
- Webhook signature validation breaking (test with CLI first)
- Integration gotchas (queue email jobs, don't block webhook response)

**Research needed:** Low - may need Stripe webhook troubleshooting if signature validation fails.

### Phase 4: Push Notification Infrastructure
**Rationale:** Builds on webhook pattern (database triggers edge function). Can test alongside existing system. Requires physical devices and production credentials - surface issues early before onboarding depends on notifications.

**Delivers:**
- Edge function for Expo push notification delivery
- Database webhooks triggering notifications on analysis completion
- Push token storage and refresh logic
- Notification scheduling system (optional: queue table for scheduled notifications)
- Physical device testing confirming delivery

**Addresses:**
- Push notification delivery (differentiator feature)
- Smart notification timing (behavior-triggered, not generic)

**Implements:**
- Database webhooks architectural pattern
- Event-driven notification flow

**Avoids:**
- Push notifications fail in production (test on physical devices with production build)
- Permission prompts too early (implemented in next phase, but infrastructure ready)

**Research needed:** None - expo-notifications well-documented, FCM v1 patterns proven.

### Phase 5: Onboarding & Anonymous Flow
**Rationale:** Depends on push notification infrastructure (permission primer flow), analysis processing (value to demonstrate), and database foundation (anonymous auth). Most UX-dependent phase - requires user testing for paywall timing.

**Delivers:**
- Story-driven onboarding (3-4 screens) with Moti animations
- Anonymous authentication with signup upgrade path (preserves data)
- Guest mode allowing scan without account
- Delayed paywall after first scan (teaser result → paywall → full breakdown)
- Permission primer for notifications (post-value demonstration)
- Post-analysis account prompt ("save your progress")

**Addresses:**
- Story-driven onboarding (differentiator: 5x engagement)
- Guest mode (table stake: 30% abandon without)
- Delayed paywall (differentiator: value-first conversion)
- Push primer strategy (differentiator: 4x notification engagement)

**Implements:**
- Anonymous auth upgrade pattern (signInAnonymously + linkIdentity)
- Client state management with Zustand + AsyncStorage
- Onboarding state tracking in database

**Avoids:**
- Anonymous data lost on signup (use Supabase anonymous auth with upgrade)
- Paywall timing wrong (show after first scan at peak motivation)
- Permission prompts too early (delay until post-value, use primer)

**Research needed:** Medium - may need paywall timing research if A/B testing reveals unexpected behavior.

### Phase 6: Categorized Analysis UI
**Rationale:** Depends on analysis processing working (Phase 2). Can be built iteratively after core flow proven. High visual/UX complexity but no backend complexity.

**Delivers:**
- Breakdown into 7 categories (whiteness, alignment, gum health, symmetry, proportion, oral hygiene, overall)
- Progress visualization for each category (gauges/progress bars)
- AI-powered recommendations per weak category (LLM-generated tips)
- Lottie animations for category reveals and improvements
- History tracking and progress comparisons

**Addresses:**
- Categorized analysis breakdown (key differentiator vs flat score)
- AI-powered recommendations (differentiator: personalized improvement plan)
- Progress visualization (table stake for health apps)

**Uses:**
- Moti for category reveal animations
- Lottie for celebration moments (score improvements)
- Reanimated for scroll-based animations

**Avoids:**
- No new pitfalls - builds on proven foundation

**Research needed:** None - UI patterns proven in looksmaxing apps, animation libraries well-documented.

### Phase 7: Client Refactoring & Vercel Decommission
**Rationale:** Only after all edge functions proven stable in production. Allows fallback to old routes if issues discovered. Final cleanup phase.

**Delivers:**
- Replace API calls with direct Supabase client access
- Add real-time subscriptions for live updates
- Remove manual auth token management
- Decommission Vercel API routes
- (Optional) Move web hosting to static deployment

**Addresses:**
- Direct database access for all reads (RLS-secured)
- Real-time subscriptions for analysis completion

**Avoids:**
- No new pitfalls - validation step

**Research needed:** None - cleanup phase.

### Phase Ordering Rationale

- **Foundation first (Phase 1)**: RLS policies must be correct before exposing database - retrofitting is dangerous and prone to errors
- **Core value second (Phase 2)**: Analysis processing is the product - prove this works before peripheral features
- **External dependencies third (Phase 3)**: Webhooks can be tested in parallel with old system, have external coordination overhead
- **Infrastructure before UX (Phase 4 → 5)**: Notifications must work reliably before onboarding depends on permission primers
- **Polish last (Phase 6-7)**: Categorized UI and client refactoring can iterate after core flows proven

This ordering minimizes risk by:
- Testing one migration pattern at a time (Deno conversion, RLS policies, webhooks, real-time)
- Keeping fallbacks available (old routes active until new ones proven)
- Surfacing authentication/security issues early (Phase 1) before user-facing features depend on them
- Delaying UX-dependent work (onboarding, paywall timing) until backend stable for confident iteration

### Research Flags

**Phases likely needing deeper research during planning:**
- **Phase 3 (Webhook Migration)**: If signature validation fails in edge functions despite local testing, may need Stripe-specific Deno library research or decision to keep webhooks on Vercel
- **Phase 5 (Onboarding & Anonymous Flow)**: If A/B testing reveals unexpected paywall timing results (conversion <12%), may need pricing strategy research or user research for value perception

**Phases with standard patterns (skip research-phase):**
- **Phase 1 (Backend Migration Foundation)**: RLS patterns well-documented in Supabase docs, edge function setup proven
- **Phase 2 (Core API Migration)**: OpenAI integration patterns proven, edge function async patterns documented
- **Phase 4 (Push Notification Infrastructure)**: expo-notifications extensively documented, FCM v1 patterns proven
- **Phase 6 (Categorized Analysis UI)**: Animation libraries well-documented, UI patterns proven in looksmaxing apps
- **Phase 7 (Client Refactoring)**: Cleanup work, no new patterns

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Verified with official Supabase docs, Expo docs, and package changelogs. Deno 2.1 update confirmed Dec 2025. FCM v1 migration deadline verified (Sept 2024). Moti/Reanimated versions confirmed compatible with Expo 54. |
| Features | HIGH | Researched via 30+ sources including mobile onboarding guides, looksmaxing app analysis, paywall optimization studies, and push notification best practices. Value-first patterns proven across DoorDash, Headspace, and beauty app case studies. |
| Architecture | HIGH | Verified with official Supabase architecture docs, RLS guides, and edge function examples. Migration patterns confirmed via GitHub discussions. RLS performance optimizations documented in official guides. Zustand patterns confirmed via 2026 state management research. |
| Pitfalls | HIGH | Based on official troubleshooting docs (Expo notifications FAQ), security advisories (CVE-2025-48757 RLS breach), verified GitHub issues (Vercel deployment incompatibility), and migration guides. All critical pitfalls validated with multiple sources. |

**Overall confidence:** HIGH

All core technologies (Supabase Edge Functions, expo-notifications, Moti/Reanimated) verified via official documentation. Architecture patterns validated with Supabase best practices guides. Pitfalls confirmed through CVEs, GitHub issues, and official troubleshooting documentation. Feature research based on industry studies (paywall timing, permission priming, anonymous auth patterns) with quantified benchmarks.

### Gaps to Address

While overall confidence is high, these areas need validation during implementation:

- **Edge function timeout for OpenAI calls**: Research indicates 30-45s typical for document analysis, within 150s timeout limit, but actual performance depends on prompt complexity and image count. Monitor actual response times in production, add Promise.race() timeout protection, and be prepared to increase timeout limit or split into multiple requests if needed.

- **Webhook signature validation in Deno runtime**: While Stripe provides Deno-compatible libraries, actual behavior of request body parsing in edge functions may differ from documented examples. Test with Stripe CLI early in Phase 3 and be prepared to keep webhooks on Vercel if signature validation proves unsolvable within reasonable timeframe.

- **Paywall timing optimization**: Research suggests showing paywall immediately after first scan (82% of trials start on installation day), but actual conversion depends on perceived value of teaser vs. locked content. Plan A/B test during Phase 5 to validate timing (before upload, after processing, after teaser result) and be prepared to adjust based on data.

- **Anonymous to authenticated migration edge cases**: Supabase anonymous auth + linkIdentity() is documented, but edge cases (user signs up with different email than purchase email, user has multiple anonymous sessions across devices) may require custom reconciliation logic. Test migration thoroughly before launch and monitor for orphaned anonymous records.

- **RLS policy performance at scale**: Research documents wrapping auth.uid() in SELECT for 99.94% improvement, but actual query performance depends on table size and join complexity. Add indexes proactively (Phase 1) but monitor slow query logs after launch and be prepared to refactor complex policies into simplified ones or use materialized views.

## Sources

### Primary (HIGH confidence)

**Supabase:**
- [Supabase Edge Functions Documentation](https://supabase.com/docs/guides/functions) — Architecture, deployment, Deno 2.1 update
- [Supabase Edge Functions Quickstart](https://supabase.com/docs/guides/functions/quickstart) — Setup patterns, Deno.serve syntax
- [Supabase Row Level Security Guide](https://supabase.com/docs/guides/database/postgres/row-level-security) — RLS patterns, performance optimization (auth.uid() wrapping)
- [Using Supabase with Expo](https://docs.expo.dev/guides/using-supabase/) — Official integration guide for React Native

**Expo Notifications:**
- [Expo Push Notifications Overview](https://docs.expo.dev/push-notifications/overview/) — Setup, FCM v1 requirements
- [Expo Push Notifications Setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) — Configuration, project ID requirements
- [Expo Push Notifications FAQ](https://docs.expo.dev/push-notifications/faq/) — Troubleshooting, common issues
- [FCM v1 Migration Deadline](https://expo.dev/blog/fcm-v1-migration-deadline-changed-to-july-20th) — Critical timeline verification

**Animation Stack:**
- [React Native Reanimated Documentation](https://docs.swmansion.com/react-native-reanimated/) — API reference, compatibility
- [Moti Documentation](https://moti.fyi/) — Declarative API, Reanimated 3 integration
- [Lottie React Native NPM](https://www.npmjs.com/package/lottie-react-native) — Version info, breaking changes

### Secondary (MEDIUM confidence)

**Migration Patterns:**
- [Best Practices for Supabase](https://www.leanware.co/insights/supabase-best-practices) — Security, scaling, maintainability
- [Vercel → Supabase Edge Functions GitHub Discussion](https://github.com/orgs/supabase/discussions/22470) — Runtime incompatibility confirmation
- [State Management in 2026](https://www.nucamp.co/blog/state-management-in-2026-redux-context-api-and-modern-patterns) — Zustand adoption trends

**Feature Research:**
- [Mobile App Onboarding Guide 2026](https://vwo.com/blog/mobile-app-onboarding-guide/) — Best practices, completion rates
- [Paywall Timing Paradox](https://dev.to/paywallpro/the-paywall-timing-paradox-why-showing-your-price-upfront-can-5x-your-conversions-4alc) — Conversion benchmarks
- [Push Notification Best Practices 2026](https://reteno.com/blog/push-notification-best-practices-ultimate-guide-for-2026) — Permission priming, engagement rates
- [Gradual Engagement Design Pattern](https://www.appcues.com/blog/gradual-engagement-mobile-app-first-screen) — Anonymous auth patterns

**Security:**
- [Supabase Security Flaw: 170+ Apps Exposed](https://byteiota.com/supabase-security-flaw-170-apps-exposed-by-missing-rls/) — CVE-2025-48757 analysis
- [Supabase RLS Complete Guide 2025](https://vibeappscanner.com/supabase-row-level-security) — Mobile app security patterns

### Tertiary (LOW confidence)

**Implementation Examples:**
- [Making Expo Notifications Actually Work](https://medium.com/@gligor99/making-expo-notifications-actually-work-even-on-android-12-and-ios-206ff632a845) — Real-world fixes, community solutions
- [OpenAI Timeout Migration to Supabase Edge Functions](https://drlee.io/your-ai-api-calls-keep-timing-out-heres-the-5-minute-migration-to-supabase-edge-functions-that-f94fd63c8569) — Timeout handling patterns
- [Looksmax AI App Analysis](https://attractivenesstest.com/looksmax) — Categorized analysis UI patterns

---
*Research completed: 2026-01-26*
*Ready for roadmap: yes*
