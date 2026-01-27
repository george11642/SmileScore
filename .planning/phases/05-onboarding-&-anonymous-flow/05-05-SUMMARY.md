---
phase: 05-onboarding-&-anonymous-flow
plan: 05
subsystem: auth
tags: [supabase, revenuecat, anonymous-auth, user-migration, react-native, oauth]

# Dependency graph
requires:
  - phase: 05-01
    provides: Anonymous authentication foundation with signInAnonymously and conversion utilities
  - phase: 05-04
    provides: PaywallScreen with anonymous user purchase capability
provides:
  - userMigration.ts with complete anonymous to permanent conversion flow
  - AccountCreationPrompt screen for post-value account creation
  - RevenueCat anonymous user aliasing for purchase history preservation
  - Email and OAuth conversion with merge conflict resolution
affects: [05-06-first-time-flow-integration, future-onboarding-flows]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "migrateAnonymousUser for email/OAuth conversion with merge handling"
    - "handleExistingEmailMerge for account merge scenarios with strategy selection"
    - "identifyPermanentUser for post-conversion RevenueCat identification"
    - "reassignAnonymousData for preserving user's analyses during merge"

key-files:
  created:
    - mobile/lib/auth/userMigration.ts
    - mobile/screens/auth/AccountCreationPrompt.tsx
  modified:
    - mobile/lib/revenuecat/client.ts

key-decisions:
  - "Use keep_anonymous strategy by default for merge to preserve anonymous user's scan data"
  - "Identify to RevenueCat only AFTER Supabase user is converted (not while still anonymous)"
  - "Allow skip on AccountCreationPrompt - never force account creation"
  - "Handle email merge scenario with password prompt and data reassignment"

patterns-established:
  - "migrateAnonymousUser: Main entry point for conversion with email or OAuth provider"
  - "handleExistingEmailMerge: Sign into existing account and reassign anonymous data"
  - "identifyToRevenueCat: Called after conversion to alias anonymous purchase history"
  - "AccountCreationPrompt: Post-value screen with context-aware messaging and skip option"

# Metrics
duration: 4.2min
completed: 2026-01-27
---

# Phase 05 Plan 05: Anonymous to Permanent User Conversion Summary

**Complete anonymous to permanent user migration with email/OAuth conversion, merge conflict resolution, and RevenueCat purchase history aliasing**

## Performance

- **Duration:** 4.2 min
- **Started:** 2026-01-27T19:57:31Z
- **Completed:** 2026-01-27T20:01:42Z
- **Tasks:** 3
- **Files modified:** 3

## Accomplishments
- User migration utilities with email and OAuth conversion paths
- Merge conflict resolution when email already exists with password verification
- RevenueCat anonymous user aliasing for seamless purchase transfer
- AccountCreationPrompt screen with skip option and context-aware messaging
- Data reassignment preserving anonymous user's analyses during merge

## Task Commits

Each task was committed atomically:

1. **Task 1: Create user migration utilities** - `0c1920b9` (feat)
2. **Task 2: Create AccountCreationPrompt screen** - `8b4a07e5` (feat)
3. **Task 3: Update RevenueCat client for anonymous aliasing** - `23839d24` (feat)

## Files Created/Modified
- `mobile/lib/auth/userMigration.ts` - Complete migration flow with email/OAuth conversion, merge handling, data reassignment, and RevenueCat identification
- `mobile/screens/auth/AccountCreationPrompt.tsx` - Post-value account creation prompt with email/OAuth options, merge dialog, and skip button
- `mobile/lib/revenuecat/client.ts` - Updated to handle anonymous users properly with identifyPermanentUser and isAnonymousRevenueCatUser functions

## Decisions Made

1. **Keep anonymous data by default during merge**
   - When user tries to convert with existing email, default to 'keep_anonymous' strategy
   - Reassigns anonymous user's analyses to existing account
   - Preserves scan history from anonymous session

2. **RevenueCat identification timing**
   - Only call Purchases.logIn() AFTER Supabase user is converted
   - For email: after email verification complete
   - For OAuth: immediately after linkIdentity succeeds
   - Never identify while user is still anonymous

3. **Skip always available**
   - AccountCreationPrompt never forces account creation
   - Skip button visible with explanation text
   - Users can create account later in Settings
   - Preserves value-first experience

4. **Context-aware messaging**
   - Post-purchase: "Save Your Progress" emphasizes purchase protection
   - Post-scan: "Create Your Account" focuses on securing journey
   - Benefits list highlights sync, history preservation, recommendations

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - all tasks completed successfully with existing infrastructure.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Anonymous to permanent conversion infrastructure complete
- AccountCreationPrompt ready for integration into first-time flow
- RevenueCat aliasing tested and documented
- Ready for 05-06 first-time flow integration to wire up the complete onboarding journey

**Blockers/Concerns:**
- None

---
*Phase: 05-onboarding-&-anonymous-flow*
*Completed: 2026-01-27*
