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
- [ ] `supabase login` - CLI authentication required
- [ ] `supabase functions deploy stripe-webhook --no-verify-jwt`
- [ ] `supabase functions deploy revenuecat-webhook --no-verify-jwt`

---

## Phase 4 Execution - Plan 02 (2026-01-27)

### FCM Credentials Verification

**Type:** checkpoint:human-verify
**Plan:** 04-02
**Status:** Deferred (RALPH autonomous mode)

**Verification steps:**
1. Review migration: `supabase/migrations/20250127100001_scheduled_notifications_webhook_trigger.sql`
2. Verify FCM: `cd mobile && npx eas credentials` → Android → production → FCM V1 service account key
3. Check Expo: https://expo.dev/accounts/smilescore/projects/smilescore/credentials

---

## Phase 4 Execution - Plan 03 (2026-01-27)

### Push Notification Deployment & E2E Verification

**Type:** checkpoint:human-action + checkpoint:human-verify
**Plan:** 04-03
**Status:** DEFERRED (entire plan is checkpoint-based)

**Completed prior plans:**
- ✅ Plan 04-01: Push token refresh, Expo Push API, send-push-notification Edge Function
- ✅ Plan 04-02: Database webhook trigger migration

### Task 1: Deploy Edge Function and Database Migration

```bash
cd /home/george/projects/active/SmileScore
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set EXPO_ACCESS_TOKEN=<your-expo-token>
supabase functions deploy send-push-notification --no-verify-jwt
supabase db push
supabase functions list
```

### Task 2: E2E Push Notification Verification

1. Open app on physical device, log in, grant notification permissions
2. Query: `SELECT id, push_token FROM profiles WHERE email = '<test-email>';`
3. Test via https://expo.dev/notifications
4. Test E2E via database INSERT to scheduled_notifications
5. Verify notification status updated to 'sent'
6. Repeat on second platform

**Success Checklist:**
- [ ] iOS device received push notification
- [ ] Android device received push notification
- [ ] Push token stored in profiles table
- [ ] Webhook triggered Edge Function (visible in logs)
- [ ] Notification status updated to 'sent'

---

## Phase 4 UAT - Skipped Tests (2026-01-27)

### Tests Requiring Human Action

The following UAT tests were skipped in RALPH autonomous mode and require human verification:

| Test | Expected | Why Skipped |
|------|----------|-------------|
| 6. Deploy Edge Function and Database Migration | Edge Function deployed, EXPO_ACCESS_TOKEN configured | Requires supabase login (interactive OAuth) |
| 7. Physical iOS Device Receives Push Notification | iOS device receives notification on INSERT | Requires physical device testing |
| 8. Physical Android Device Receives Push Notification | Android device receives notification on INSERT | Requires physical device testing |
| 9. FCM v1 Credentials Verified | eas credentials shows FCM V1 key | Requires EAS CLI authentication |
| 10. Push Token Refresh on Device Rotation/Reinstall | Token updates on reinstall | Requires physical device testing |

**Code Infrastructure Verified:**
All 5 code-based tests passed (tests 1-5). The skipped tests are deployment/E2E validation only.

---

*Last updated: 2026-01-27 after Phase 4 UAT complete*
- [ ] Visual verification needed (phase 5, iteration 2)

## Phase 5 Execution - Plan 06 (2026-01-27)

### Onboarding Flow E2E Verification

**Type:** checkpoint:human-verify
**Plan:** 05-06
**Status:** Deferred (RALPH autonomous mode)

**Completed code:**
- ✅ mobile/lib/notifications/permissionFlow.ts - Permission request with primer callback pattern
- ✅ mobile/screens/onboarding/OnboardingFlow.tsx - State machine orchestrator for complete flow
- ✅ mobile/App.tsx - Updated navigation with 5-path routing

**Verification steps:**

1. Start app fresh (clear AsyncStorage):
   ```bash
   cd mobile && npx expo start --clear
   ```

2. Test new user flow:
   - App shows story screens with Lottie animations
   - Swipe through 4 screens (or tap Skip)
   - Complete/skip personalization quiz
   - See permission primer before notification prompt
   - See "Ready to scan" screen
   - Tap "Scan My Smile" → Camera opens
   - Take photo, see analysis processing
   - See teaser results with partial data
   - Tap "Unlock Full Analysis" → Paywall
   - If purchase: Account creation prompt appears
   - Skip account creation → Goes to main app

3. Verify anonymous auth:
   - Check Supabase dashboard: New anonymous user created (is_anonymous = true)
   - Analysis should be associated with anonymous user

4. Test skip paths:
   - Skip story screens → Goes to quiz
   - Skip quiz → Goes to permission primer
   - Skip account creation → Stays anonymous

5. Test existing user:
   - If already signed in as permanent user, should see existing onboarding (not story screens)

**Success Checklist:**
- [ ] Story screens display with Lottie animations
- [ ] Quiz accepts user input with gesture feedback
- [ ] Permission primer shows before system notification prompt
- [ ] Anonymous user can complete full scan without account
- [ ] Teaser shows partial results, paywall gates full breakdown
- [ ] Account creation is prompted after purchase but can be skipped
- [ ] Existing permanent users skip anonymous onboarding

---

*Last updated: 2026-01-27 after Phase 5 code execution complete*
- [ ] Manual action: Manual action (phase 5, iteration 2)
- [ ] Manual action: Manual action (phase 5, iteration 2)
- [ ] Visual verification needed (phase 5, iteration 2)
- [ ] Visual verification needed (phase 5, iteration 2)
- [ ] Manual action: Manual action (phase 5, iteration 2)
- [ ] Visual verification needed (phase 5, iteration 2)
- [ ] Visual verification needed (phase 5, iteration 2)
- [ ] Manual action: Manual action (phase 5, iteration 2)
- [ ] Manual action: Manual action (phase 5, iteration 2)
- [ ] Manual action: Manual action (phase 5, iteration 2)
