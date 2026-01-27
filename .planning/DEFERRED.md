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

*Last updated: 2026-01-27 after Phase 4 execution complete*
- [ ] Visual verification needed (phase 4, iteration 2)
- [ ] Manual action: | DEFERRED |\n| 2 | E2E Push Notification Verification | checkpoint:human-verify | DEFERRED |\n\n## Prior Work Complete\n\nPlan 04-03 depends on:\n- ✅ **04-01**: Push token refresh listener, Expo Push API utilities, send-push-notification Edge Function\n- ✅ **04-02**: Database webhook trigger migration (pg_net on scheduled_notifications)\n\nAll code artifacts are complete and committed. This plan contains no auto tasks - only deployment and physical device verification.\n\n## Deferred Actions\n\n### Task 1: Deployment\n\nRequires Supabase CLI authentication (`supabase login`) - interactive browser OAuth.\n\nSteps documented in `.planning/DEFERRED.md`:\n1. `supabase login`\n2. `supabase link --project-ref <ref>`\n3. `supabase secrets set EXPO_ACCESS_TOKEN=<token>`\n4. `supabase functions deploy send-push-notification --no-verify-jwt`\n5. `supabase db push`\n\n### Task 2: E2E Verification\n\nRequires physical iOS and Android devices with production builds.\n\nTests documented in `.planning/DEFERRED.md`:\n1. Verify push token registration\n2. Test via Expo Push Notifications tool\n3. Test E2E via database INSERT\n4. Verify notification status updates\n5. Repeat on second platform\n\n## Commits\n\nNone - no auto tasks in this plan.\n\n## Next Steps\n\nAfter human completes DEFERRED.md items:\n1. Run deployment commands\n2. Execute E2E verification tests\n3. Update this SUMMARY.md with results\n4. Mark plan complete\n\n## Notes\n\nThis plan is the final verification step for Phase 4. All code infrastructure is ready - only deployment and testing remain.\n (phase 4, iteration 2)
- [ ] Visual verification needed (phase 4, iteration 2)
- [ ] Manual action: | DEFERRED |\n| 2 | E2E Push Notification Verification | checkpoint:human-verify | DEFERRED |\n\n## Prior Work Complete\n\nPlan 04-03 depends on:\n- ✅ **04-01**: Push token refresh listener, Expo Push API utilities, send-push-notification Edge Function\n- ✅ **04-02**: Database webhook trigger migration (pg_net on scheduled_notifications)\n\nAll code artifacts are complete and committed. This plan contains no auto tasks - only deployment and physical device verification.\n\n## Deferred Actions\n\n### Task 1: Deployment\n\nRequires Supabase CLI authentication (`supabase login`) - interactive browser OAuth.\n\nSteps documented in `.planning/DEFERRED.md`:\n1. `supabase login`\n2. `supabase link --project-ref <ref>`\n3. `supabase secrets set EXPO_ACCESS_TOKEN=<token>`\n4. `supabase functions deploy send-push-notification --no-verify-jwt`\n5. `supabase db push`\n\n### Task 2: E2E Verification\n\nRequires physical iOS and Android devices with production builds.\n\nTests documented in `.planning/DEFERRED.md`:\n1. Verify push token registration\n2. Test via Expo Push Notifications tool\n3. Test E2E via database INSERT\n4. Verify notification status updates\n5. Repeat on second platform\n\n## Commits\n\nNone - no auto tasks in this plan.\n\n## Next Steps\n\nAfter human completes DEFERRED.md items:\n1. Run deployment commands\n2. Execute E2E verification tests\n3. Update this SUMMARY.md with results\n4. Mark plan complete\n\n## Notes\n\nThis plan is the final verification step for Phase 4. All code infrastructure is ready - only deployment and testing remain.\n (phase 4, iteration 2)
