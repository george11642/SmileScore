# Requirements: SmileScore

**Defined:** 2026-01-26
**Core Value:** Users get hooked on improving their smile through engaging analysis and clear progress tracking — ready to pay before creating an account.

## v1 Requirements

Requirements for this milestone. Each maps to roadmap phases.

### Onboarding

- [ ] **ONBD-01**: User sees 3-4 story screens about oral health improving life (confidence, dating, career)
- [ ] **ONBD-02**: Onboarding includes Lottie animations for emotional impact
- [ ] **ONBD-03**: User completes personalization quiz (smile goals, concerns)
- [ ] **ONBD-04**: Onboarding has interactive elements (swipes, taps, not just passive slides)
- [ ] **ONBD-05**: User can skip any onboarding screen
- [ ] **ONBD-06**: Progress indicator shows position in onboarding flow

### Account Flow

- [ ] **ACCT-01**: User can scan smile without creating account (guest mode)
- [ ] **ACCT-02**: User sees teaser results, then paywall gates full analysis
- [ ] **ACCT-03**: Anonymous user data migrates seamlessly when they create account
- [ ] **ACCT-04**: Account creation is prompted but not forced after seeing value
- [ ] **ACCT-05**: User can use app anonymously after purchase until they choose to sign up

### Analysis UI

- [x] **ANLS-01**: Analysis displays 5-7 oral hygiene-specific categories with individual scores
- [x] **ANLS-02**: Each category shows actionable tips for improvement
- [x] **ANLS-03**: Score reveals are animated (not static display)
- [x] **ANLS-04**: AI generates personalized recommendations based on category scores

### Push Notifications

- [ ] **PUSH-01**: Push notifications actually deliver to devices (fix broken state)
- [ ] **PUSH-02**: Permission primer explains notification value before system prompt
- [x] **PUSH-03**: User receives daily care reminders at configured time
- [x] **PUSH-04**: Notifications trigger based on user behavior (streak at risk, milestone reached)
- [x] **PUSH-05**: Re-engagement notifications sent to inactive users

### Backend Migration

- [ ] **BACK-01**: All API routes migrated from Vercel serverless to Supabase edge functions
- [x] **BACK-02**: RLS policies enabled and configured for all user-facing tables
- [x] **BACK-03**: Stripe webhook migrated to Supabase edge function
- [x] **BACK-04**: RevenueCat webhook migrated to Supabase edge function
- [ ] **BACK-05**: Client apps use direct Supabase queries for reads (RLS-protected)
- [x] **BACK-06**: Vercel reduced to static web hosting only (no serverless functions)

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Progress & Gamification

- **PROG-01**: User sees before/after comparisons across scans
- **PROG-02**: Streak tracking with visual rewards
- **PROG-03**: Achievement badges for milestones

### Social

- **SOCL-01**: User can share progress to social media
- **SOCL-02**: Referral program with rewards

### Advanced Notifications

- **NOTF-01**: Smart timing learns optimal notification times per user
- **NOTF-02**: Web push notifications for web app users

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Generic looksmaxing features (face shape, jawline) | Oral hygiene specific only — stay focused |
| Real-time chat/support | Not core to value prop, adds complexity |
| Social features (following, sharing) | Defer until core experience is solid |
| Web-based camera scanning | Mobile-first — web is for dashboard/marketing |
| Multiple language support | English first, internationalize later |
| Dark mode for onboarding | Use system theme, don't over-engineer |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| ONBD-01 | Phase 5 | Pending |
| ONBD-02 | Phase 5 | Pending |
| ONBD-03 | Phase 5 | Pending |
| ONBD-04 | Phase 5 | Pending |
| ONBD-05 | Phase 5 | Pending |
| ONBD-06 | Phase 5 | Pending |
| ACCT-01 | Phase 5 | Pending |
| ACCT-02 | Phase 5 | Pending |
| ACCT-03 | Phase 5 | Pending |
| ACCT-04 | Phase 5 | Pending |
| ACCT-05 | Phase 5 | Pending |
| ANLS-01 | Phase 6 | Complete |
| ANLS-02 | Phase 6 | Complete |
| ANLS-03 | Phase 6 | Complete |
| ANLS-04 | Phase 6 | Complete |
| PUSH-01 | Phase 4 | Pending |
| PUSH-02 | Phase 5 | Pending |
| PUSH-03 | Phase 6 | Complete |
| PUSH-04 | Phase 6 | Complete |
| PUSH-05 | Phase 6 | Complete |
| BACK-01 | Phase 2 | Pending |
| BACK-02 | Phase 1 | Complete |
| BACK-03 | Phase 3 | Complete |
| BACK-04 | Phase 3 | Complete |
| BACK-05 | Phase 2 | Pending |
| BACK-06 | Phase 7 | Complete |

**Coverage:**
- v1 requirements: 26 total
- Mapped to phases: 26 (100% coverage)
- Unmapped: 0

---
*Requirements defined: 2026-01-26*
*Last updated: 2026-01-28 after Phase 7 completion (BACK-06 Complete)*
