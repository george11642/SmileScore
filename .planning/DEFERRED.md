# Deferred Human Involvement Items

Items logged by Ralph-GSD that need human review after milestone completion.

---

## Phase 1 Execution (2026-01-27)

### RLS Test Suite Execution

**Type:** Human Verification Required
**Status:** Pending

**Action Required:**
Run RLS test suite to confirm all 12 pgTAP tests pass:
```bash
cd /home/george/projects/active/SmileScore
supabase db test
```

**Expected:** All 12 pgTAP tests pass without errors

**Why deferred:** Test execution requires database runtime environment.

---

## Phase 2 Execution (2026-01-27)

### Verification Gap: Database Webhook for Analysis Completion

**Type:** Gap Identified
**Status:** Logged for /gsd:plan-phase --gaps

**What's Missing:**
Success criterion #5 states "Analysis completion triggers database webhook for notifications" but this is not implemented.

**Decision:** Log and continue - webhook trigger is input for Phase 4.

---

## Phase 3 Execution (2026-01-27)

### Webhook Edge Function Deployment

**Type:** Authentication Gate
**Status:** Pending deployment

**What's Pending:**
- [ ] supabase login - CLI authentication required
- [ ] supabase functions deploy stripe-webhook --no-verify-jwt
- [ ] supabase functions deploy revenuecat-webhook --no-verify-jwt

---

## Phase 4 Execution (2026-01-27)

### Push Notification Deployment & E2E Verification

**Type:** checkpoint:human-action + checkpoint:human-verify
**Plan:** 04-03
**Status:** DEFERRED (entire plan is checkpoint-based)

**Completed prior plans:**
- Plan 04-01: Push token refresh, Expo Push API, send-push-notification Edge Function
- Plan 04-02: Database webhook trigger migration

---

## Phase 5 Execution (2026-01-27)

### Onboarding Flow E2E Verification

**Type:** checkpoint:human-verify
**Plan:** 05-06
**Status:** Deferred (RALPH autonomous mode)

---

## Phase 6 Execution - Wave 4 (2026-01-28)

### Plan 06-06: Human Verification of Complete Phase 6 Functionality

**Type:** checkpoint:human-verify
**Plan:** 06-06
**Status:** DEFERRED (RALPH autonomous mode - entire plan is checkpoint-based)

---

## Phase 7 Execution (2026-01-28)

### Plan 07-06: Human Verification of Complete Vercel Decommission

**Type:** checkpoint:human-verify
**Plan:** 07-06
**Status:** DEFERRED (RALPH autonomous mode)

**Automated Verification Results (all PASSED):**
- SC1: All API routes removed (web/app/api/ deleted)
- SC2: Zero fetch('/api/') calls remain, 14+ supabase.from() usages
- SC3: Realtime subscription utility (124 lines), no polling patterns
- SC4: next.config.ts has output: 'export', images: { unoptimized: true }
- SC5: vercel.json has no crons/functions, zero 'use server' directives

**Human Verification Steps:**
1. Run cd web && npm run build -- verify build succeeds
2. Test Stripe checkout flow with test card
3. Test admin payout and subscription granting
4. Verify Realtime subscriptions work for analysis status changes
5. Check Vercel deployment produces zero serverless functions

---

*Last updated: 2026-01-28 after Phase 7 execution complete*
