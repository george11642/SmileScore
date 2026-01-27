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

**Why deferred:** Test execution requires database runtime environment. The test file is structurally sound (correct pgTAP syntax, 12 assertions match plan(12), proper ROLLBACK cleanup), but automated verification cannot execute it programmatically.

**Verification report:** `.planning/phases/01-backend-migration-foundation/01-backend-migration-foundation-VERIFICATION.md`

---

## Phase 2 Execution (2026-01-27)

### Verification Gap: Database Webhook for Analysis Completion

**Type:** Gap Identified
**Status:** Logged for /gsd:plan-phase --gaps

**What's Missing:**
Success criterion #5 states "Analysis completion triggers database webhook for notifications" but this is not implemented:
- No PostgreSQL trigger on `analyses` table for `status='completed'` events
- No edge function webhook endpoint that gets called on completion
- No `pg_notify` mechanism to signal notification delivery

**Current Behavior:**
- Analysis completes via EdgeRuntime.waitUntil (works)
- Database updates to status='completed' (works)
- Client polls every 1.5 seconds to check completion (works as fallback)
- No push notification sent when analysis finishes (gap)

**Decision:**
AUTO-DECIDED: Log and continue because:
1. All 3 implementation plans completed with verified artifacts
2. Core functionality (edge function + async OpenAI) works correctly
3. Polling fallback exists and works for MVP
4. Webhook trigger is input for Phase 4 (Push Notification Infrastructure)
5. Gap appears to be scope clarification issue in original success criteria

**Next Step:**
Either run `/gsd:plan-phase 2 --gaps` to add webhook trigger, or update success criteria to defer to Phase 4.

**Verification report:** `.planning/phases/02-core-api-migration/02-VERIFICATION.md`

### Human Verification Items (from 02-VERIFICATION.md)

1. **End-to-End Analysis Flow** - Test photo upload -> edge function -> OpenAI -> completion on real device
2. **Storage Bucket Configuration** - Verify 'user-photos' bucket exists in Supabase Dashboard
3. **OpenAI API Integration** - Deploy edge function with OPENAI_API_KEY and test processing

---

## Phase 2 UAT (2026-01-27)

### UAT Tests Requiring Human Verification

**Type:** checkpoint:human-verify
**Status:** Skipped during autonomous UAT

The following UAT tests were skipped as they require physical device testing:

1. **Test 3: Mobile App Photo Upload**
   - Requires: Physical device with camera, Supabase storage bucket configured
   - Action: Open camera, capture photo, verify upload to user-photos bucket

2. **Test 4: Immediate Analysis Response**
   - Requires: Running mobile app with edge function deployed
   - Action: Capture photo, verify edge function returns in <2 seconds with status='processing'

3. **Test 5: Background Processing Completion**
   - Requires: OpenAI API key configured in Supabase Dashboard
   - Action: Verify analysis completes within 60 seconds with valid score

**Code-verifiable tests passed:** 4/7 (Tests 1, 2, 6, 7)
**UAT report:** `.planning/phases/02-core-api-migration/02-UAT.md`

---

## Phase 3 Execution (2026-01-27)

### Webhook Edge Function Deployment

**Type:** Authentication Gate
**Status:** Pending deployment

**What's Complete:**
- [x] Stripe webhook Edge Function created (197 lines) - commit 94d49403
- [x] RevenueCat webhook Edge Function created (347 lines) - commit 94d49403

**What's Pending:**
- [ ] `supabase login` - CLI authentication required
- [ ] `supabase functions deploy stripe-webhook --no-verify-jwt`
- [ ] `supabase functions deploy revenuecat-webhook --no-verify-jwt`

**Environment Variables to Configure (after deployment):**
1. **Stripe:**
   - `STRIPE_API_KEY` - Stripe Dashboard -> Developers -> API keys
   - `STRIPE_WEBHOOK_SIGNING_SECRET` - Stripe Dashboard -> Webhooks -> Endpoint signing secret

2. **RevenueCat:**
   - `REVENUECAT_WEBHOOK_SECRET` - RevenueCat Dashboard -> Webhooks -> Authorization token

**Dashboard Configuration Required:**
1. **Stripe:** Add webhook endpoint URL to Stripe Dashboard -> Webhooks
2. **RevenueCat:** Add webhook endpoint URL to RevenueCat Dashboard -> Webhooks

**Why deferred:** Supabase CLI requires interactive browser authentication (`supabase login`)

---

## Phase 3 UAT (2026-01-27)

### UAT Tests Requiring Deployment

**Type:** checkpoint:human-action
**Status:** Skipped during autonomous UAT

The following UAT tests were skipped as they require Edge Function deployment:

1. **Test 5: Stripe Webhook Deployed to Supabase**
   - Requires: `supabase login` + `supabase functions deploy stripe-webhook --no-verify-jwt`
   - Verify: Function accessible at edge function URL

2. **Test 6: RevenueCat Webhook Deployed to Supabase**
   - Requires: `supabase login` + `supabase functions deploy revenuecat-webhook --no-verify-jwt`
   - Verify: Function accessible at edge function URL

3. **Test 7: Stripe CLI Webhook Test**
   - Requires: Tests 5-6 complete + `stripe trigger checkout.session.completed`
   - Verify: Webhook returns 200, database updated

**Code-verifiable tests passed:** 4/7 (Tests 1-4 verified programmatically)
**UAT report:** `.planning/phases/03-webhook-migration/03-UAT.md`

---


*Last updated: 2026-01-27 after Phase 3 verification complete*

## Phase 4 Execution - Plan 02 (2026-01-27)

### FCM Credentials Verification

**Type:** checkpoint:human-verify
**Plan:** 04-02
**Status:** Deferred (RALPH autonomous mode)

**What was built:**
- Database webhook trigger migration created (commit 8ea4e24d)
- pg_net trigger on scheduled_notifications INSERT
- Calls send-push-notification Edge Function via HTTP POST

**Verification steps deferred:**

1. **Verify migration syntax:**
   Review: `supabase/migrations/20250127100001_scheduled_notifications_webhook_trigger.sql`

2. **Verify FCM v1 credentials:**
   ```bash
   cd mobile && npx eas credentials
   ```
   Select: Android → production → Check for "FCM V1 service account key"

3. **Confirm Expo project setup:**
   Visit: https://expo.dev/accounts/smilescore/projects/smilescore/credentials

**Why deferred:** Autonomous mode (RALPH) - checkpoint logged for later human verification

---

*Last updated: 2026-01-27 after Phase 4 Plan 02 execution*
- [ ] Visual verification needed (phase 4, iteration 2)
- [ ] Manual action: Manual action (phase 4, iteration 2)
- [ ] Manual action: Manual action (phase 4, iteration 2)
