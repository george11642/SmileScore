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

## Phase 6 UAT Complete (2026-01-27)

### Summary

**Type:** UAT Verification
**Status:** All tests passed (9/9)

---

## Phase 6 Execution - Wave 4 (2026-01-28)

### Plan 06-06: Human Verification of Complete Phase 6 Functionality

**Type:** checkpoint:human-verify
**Plan:** 06-06
**Status:** DEFERRED (RALPH autonomous mode - entire plan is checkpoint-based)

**What Was Built (Plans 06-00 through 06-05):**
1. AI category breakdown in OpenAI prompt (06-00)
2. Category data types and animated UI components (06-01)
3. AnalysisResultsScreen with staggered category reveals (06-02)
4. Daily care reminder with time picker (06-03)
5. Behavior notification database functions - streak, milestone, re-engagement (06-04)
6. analyze-behavior Edge Function and pg_cron scheduling (06-05)

**Verification Steps:**
1. Run cd mobile && npx expo start and navigate to an analysis
2. Verify 7 category cards appear with staggered animation
3. Tap a category - verify tips expand
4. Navigate to notification settings, enable daily reminder, set time
5. Run SELECT check_streak_at_risk(); in Supabase SQL editor
6. Check scheduled_notifications table for new entries
7. Verify streak tracking updates on new analysis creation

**Success Checklist:**
- [ ] Analysis displays 7 categories with animated scores
- [ ] Each category expands to show AI-generated tips
- [ ] Score reveals are animated (spring physics)
- [ ] Daily care reminder fires at configured time
- [ ] Behavior check functions execute without errors
- [ ] pg_cron jobs are scheduled correctly

---

*Last updated: 2026-01-28 after Phase 6 execution complete (plans 06-01, 06-02, 06-05 executed; 06-06 deferred)*
