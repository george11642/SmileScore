# Roadmap: SmileScore

## Overview

Transform SmileScore from a signup-first app into a value-first experience where users get hooked before committing. Migrate the backend from Vercel serverless to Supabase edge functions with RLS-secured database access, fix broken push notifications, build immersive onboarding with anonymous guest flow, and create categorized oral hygiene analysis UI. The journey follows dependency order: secure foundation first (RLS policies), then core value migration (analysis processing), external integrations (webhooks), notification infrastructure, user-facing features (onboarding and analysis UI), and finally cleanup (Vercel decommission).

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Backend Migration Foundation** - Establish RLS-secured database and edge function patterns
- [x] **Phase 2: Core API Migration** - Migrate analysis processing to edge functions with async execution
- [x] **Phase 3: Webhook Migration** - Move Stripe and RevenueCat webhooks to edge functions
- [ ] **Phase 4: Push Notification Infrastructure** - Fix broken notifications and build delivery system
- [ ] **Phase 5: Onboarding & Anonymous Flow** - Value-first onboarding with guest mode and delayed paywall
- [x] **Phase 6: Analysis UI & Smart Notifications** - Categorized analysis breakdown and behavior-triggered notifications
- [x] **Phase 7: Vercel Decommission** - Remove serverless functions and finalize migration

## Phase Details

### Phase 1: Backend Migration Foundation
**Goal**: Database is secure and accessible from clients with proven edge function patterns
**Depends on**: Nothing (first phase)
**Requirements**: BACK-02
**Success Criteria** (what must be TRUE):
  1. All user-facing tables have RLS policies enabled and configured
  2. Unauthorized users cannot access other users' data through direct database queries
  3. RLS policies include performance indexes on user_id columns
  4. At least one migrated edge function proves Node.js to Deno conversion pattern
  5. Test suite validates unauthorized access is blocked
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — Complete RLS policy coverage and optimize for performance
- [x] 01-02-PLAN.md — Create first Edge Function (profile-update migration)
- [x] 01-03-PLAN.md — Create RLS test suite with pgTAP

### Phase 2: Core API Migration
**Goal**: Users can create smile analyses through edge functions with async OpenAI processing
**Depends on**: Phase 1
**Requirements**: BACK-01, BACK-05
**Success Criteria** (what must be TRUE):
  1. User can upload smile photo to Supabase Storage
  2. Analysis processes in background without blocking user (immediate return with status)
  3. Mobile and web clients query database directly for analysis results (no API middleware)
  4. OpenAI Vision API calls complete within edge function timeout
  5. Analysis completion triggers database webhook for notifications
**Plans**: 3 plans

Plans:
- [x] 02-01-PLAN.md — Add database columns for multi-photo and error tracking
- [x] 02-02-PLAN.md — Create analysis-create edge function with async OpenAI processing
- [x] 02-03-PLAN.md — Update mobile app to use edge function

### Phase 3: Webhook Migration
**Goal**: Subscription payments sync to database through edge function webhooks
**Depends on**: Phase 2
**Requirements**: BACK-03, BACK-04
**Success Criteria** (what must be TRUE):
  1. Stripe webhook delivers to edge function and validates signature
  2. RevenueCat webhook delivers to edge function and validates signature
  3. Subscription status updates in database when payment succeeds
  4. Failed webhook deliveries are logged for debugging
  5. Webhook testing via Stripe CLI confirms signature validation works
**Plans**: 2 plans

Plans:
- [x] 03-01-PLAN.md — Migrate Stripe webhook to Edge Function with signature verification
- [x] 03-02-PLAN.md — Migrate RevenueCat webhook to Edge Function with auth verification

### Phase 4: Push Notification Infrastructure
**Goal**: Push notifications actually deliver to user devices
**Depends on**: Phase 3
**Requirements**: PUSH-01
**Success Criteria** (what must be TRUE):
  1. Physical iOS device receives push notification from production build
  2. Physical Android device receives push notification from production build
  3. Push tokens are stored and refreshed automatically
  4. Database webhooks trigger edge function for notification delivery
  5. FCM v1 credentials are configured (not legacy API)
**Plans**: 3 plans

Plans:
- [x] 04-01-PLAN.md — Add push token refresh listener and create send-push-notification Edge Function
- [x] 04-02-PLAN.md — Create database webhook trigger and verify FCM v1 credentials
- [~] 04-03-PLAN.md — Deploy infrastructure and verify E2E delivery on physical devices (DEFERRED)

### Phase 5: Onboarding & Anonymous Flow
**Goal**: Users experience value before creating account and convert at peak motivation
**Depends on**: Phase 4
**Requirements**: ONBD-01, ONBD-02, ONBD-03, ONBD-04, ONBD-05, ONBD-06, ACCT-01, ACCT-02, ACCT-03, ACCT-04, ACCT-05, PUSH-02
**Success Criteria** (what must be TRUE):
  1. User sees 3-4 story screens about oral health impact with Lottie animations
  2. User can complete personalization quiz with interactive elements (swipes, taps)
  3. User can scan smile without creating account (anonymous auth)
  4. User sees teaser analysis result, then paywall gates full breakdown
  5. Anonymous user data migrates seamlessly when they create account after purchase
  6. Account creation is prompted after value shown but not forced
  7. Permission primer explains notification value before system prompt appears
  8. User can skip any onboarding screen with visible progress indicator
**Plans**: 6 plans

Plans:
- [x] 05-01-PLAN.md — Install Lottie, implement anonymous auth, create RLS policies
- [x] 05-02-PLAN.md — Create story screens with Lottie animations
- [x] 05-03-PLAN.md — Build interactive quiz and permission primer
- [x] 05-04-PLAN.md — Create teaser results and paywall screens
- [x] 05-05-PLAN.md — Implement anonymous-to-permanent user conversion
- [x] 05-06-PLAN.md — Wire complete onboarding flow and update navigation

### Phase 6: Analysis UI & Smart Notifications
**Goal**: Users see detailed oral hygiene breakdown and receive behavior-triggered notifications
**Depends on**: Phase 5
**Requirements**: ANLS-01, ANLS-02, ANLS-03, ANLS-04, PUSH-03, PUSH-04, PUSH-05
**Success Criteria** (what must be TRUE):
  1. Analysis displays 5-7 oral hygiene categories with individual animated scores
  2. Each category shows actionable AI-generated tips for improvement
  3. Score reveals are animated (not static display)
  4. User receives daily care reminder at configured time
  5. User receives notification when streak is at risk
  6. User receives notification when milestone is reached
  7. Inactive users receive re-engagement notifications
**Plans**: 7 plans

Plans:
- [x] 06-00-PLAN.md — Extend OpenAI prompt for AI-generated category tips (ANLS-04)
- [x] 06-01-PLAN.md — Create category data types and animated UI components
- [x] 06-02-PLAN.md — Build AnalysisResultsScreen with animated category breakdown
- [x] 06-03-PLAN.md — Implement daily care reminder scheduling
- [x] 06-04-PLAN.md — Create behavior-triggered notification database functions
- [x] 06-05-PLAN.md — Set up analyze-behavior Edge Function and pg_cron scheduling
- [~] 06-06-PLAN.md — Human verification of complete Phase 6 functionality (DEFERRED)

### Phase 7: Vercel Decommission
**Goal**: Vercel reduced to static web hosting only with all API routes removed
**Depends on**: Phase 6
**Requirements**: BACK-06
**Success Criteria** (what must be TRUE):
  1. All API routes removed from Vercel codebase
  2. Web app uses direct Supabase client queries for all data access
  3. Real-time subscriptions replace polling for analysis completion
  4. Vercel deployment contains only static files (no serverless functions)
  5. Production traffic flows through Supabase infrastructure exclusively
**Plans**: 6 plans

Plans:
- [x] 07-01-PLAN.md -- Create Stripe edge functions and web client wrapper
- [x] 07-02-PLAN.md -- Rewire dashboard and analysis pages to direct Supabase queries
- [x] 07-03-PLAN.md -- Rewire notification, affiliate, admin, and dentist components
- [x] 07-04-PLAN.md -- Delete all API routes and configure static export
- [x] 07-05-PLAN.md -- Add Supabase Realtime subscriptions for live updates
- [~] 07-06-PLAN.md -- Verify complete decommission (automated + human) (DEFERRED)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Backend Migration Foundation | 3/3 | ✓ Complete | 2026-01-27 |
| 2. Core API Migration | 3/3 | ✓ Complete (gap logged) | 2026-01-27 |
| 3. Webhook Migration | 2/2 | ✓ Complete (deployment deferred) | 2026-01-27 |
| 4. Push Notification Infrastructure | 2/3 | ✓ Code complete (deployment deferred) | 2026-01-27 |
| 5. Onboarding & Anonymous Flow | 6/6 | ⚠ Gaps found (6/8 verified) | 2026-01-27 |
| 6. Analysis UI & Smart Notifications | 6/7 | ✓ Complete (7/7 verified, human UAT deferred) | 2026-01-28 |
| 7. Vercel Decommission | 5/6 | ✓ Complete (5/5 verified, human UAT deferred) | 2026-01-28 |

---
*Roadmap created: 2026-01-26*
*Last updated: 2026-01-28 after Phase 7 execution complete (5/5 success criteria verified)*
