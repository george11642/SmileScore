---
phase: 05-onboarding-&-anonymous-flow
plan: 06
subsystem: mobile-onboarding
tags: [react-native, onboarding, anonymous-auth, navigation, asyncstorage, expo-notifications]
requires: [05-01, 05-02, 05-03, 05-04, 05-05]
provides:
  - Complete anonymous-first onboarding flow orchestration
  - Local progress tracking with AsyncStorage
  - Navigation routing for anonymous vs permanent users
  - Permission request flow with primer pattern
affects: []
tech-stack:
  added: []
  patterns:
    - Onboarding state machine with AsyncStorage persistence
    - Multi-path navigation routing based on user type
    - Permission primer before system dialog pattern
decisions:
  - decision: Use AsyncStorage for local onboarding progress, separate from server profile
    id: local-asyncstorage-state
    rationale: Anonymous users need progress tracking before database profile exists
  - decision: OnboardingFlow orchestrator handles all anonymous onboarding states
    id: onboarding-flow-orchestrator
    rationale: Single source of truth for stories → quiz → permission → scan flow
  - decision: Navigation decision tree with 5 distinct paths based on user type and progress
    id: multi-path-navigation
    rationale: Support anonymous, permanent, new, and mid-flow users without conflicts
key-files:
  created:
    - mobile/lib/notifications/permissionFlow.ts
    - mobile/lib/hooks/useOnboardingProgress.ts
    - mobile/screens/onboarding/OnboardingFlow.tsx
  modified:
    - mobile/App.tsx
metrics:
  duration: 4.4 minutes
  commits: 3
  files_changed: 5
  completed: 2026-01-27
---

# Phase 05 Plan 06: First-Time Flow Integration Summary

**One-liner:** Complete anonymous onboarding orchestrator with local progress tracking, permission primer, and multi-path navigation routing.

## What Was Built

### 1. Permission Request Flow (`permissionFlow.ts`)
- **Purpose:** Handle notification permission with custom primer before system dialog
- **Key Functions:**
  - `requestNotificationPermissionWithPrimer()`: Shows primer callback, then requests system permission
  - `checkNotificationPermission()`: Maps Expo status to simpler values (granted/denied/undetermined)
  - `openNotificationSettings()`: Opens device settings for manual permission enabling
- **Pattern:** Callback-based primer to improve permission grant rates

### 2. Local Progress Hook (`useOnboardingProgress.ts`)
- **Purpose:** Track onboarding progress in AsyncStorage, independent of server state
- **State Tracked:**
  - storiesCompleted
  - quizCompleted
  - permissionAsked
  - scanCompleted
  - teaserViewed
  - accountPromptShown
  - completedAt timestamp
- **Methods:**
  - Individual step markers (`markStoryCompleted()`, etc.)
  - Batch update (`updateProgress()`)
  - Reset capability (`resetProgress()`)
- **Why AsyncStorage:** Anonymous users don't have database profiles yet; local state persists across app restarts

### 3. OnboardingFlow Orchestrator
- **State Machine:**
  ```
  initializing → stories → quiz → permission_primer → ready_to_scan → complete
  ```
- **Features:**
  - Creates anonymous user if none exists
  - Resumes from last completed step
  - Integrates StoryScreens, PersonalizationQuiz, PermissionPrimer components
  - "Ready to Scan" screen with instructions before camera
  - Navigates to camera for scan flow (teaser → paywall → account prompt handled by camera)
- **Smart Resume:** Checks `useOnboardingProgress()` to continue from interruption point

### 4. App.tsx Navigation Updates
- **5 Navigation Paths:**
  1. **No user + local incomplete** → OnboardingFlow (creates anonymous)
  2. **Anonymous + local incomplete** → OnboardingFlow (continues)
  3. **Anonymous + local complete** → MainStack (anonymous usage)
  4. **Permanent + server incomplete** → OnboardingScreen (old flow)
  5. **Permanent + server complete** → MainStack/FirstAnalysisGuide

- **Key Logic:**
  - Uses `isAnonymous` from AuthContext
  - Uses `localOnboardingComplete` from useOnboardingProgress hook
  - Uses `onboardingCompleted` from server profiles table
  - Camera screen accessible from OnboardingFlow stack
  - Backward compatible with existing permanent user flows

## Technical Implementation

### Anonymous User Flow
1. User opens app → No user detected
2. OnboardingFlow initializes → Calls `signInAnonymously()`
3. Anonymous user created in Supabase auth
4. User progresses through stories/quiz/permission
5. Local progress saved to AsyncStorage
6. Ready to scan → Camera → Analysis creation
7. Teaser shown → Paywall → Optional account creation
8. If no account: User continues as anonymous with full app access

### Backward Compatibility
- Permanent users (non-anonymous) bypass OnboardingFlow
- Server-side `onboarding_completed` flag still used for permanent users
- Existing OnboardingScreen unchanged
- No breaking changes to current user flows

### Permission Handling
- Primer shown before system dialog (increases grant rate)
- Primer explains value: tracking progress, scan reminders, tips
- Accept → System permission request
- Decline → Continues without blocking (user can enable later in settings)
- Permission state tracked in local progress

## Deviations from Plan

None - plan executed exactly as written.

## Testing Notes

**Automated Verification:**
- TypeScript compilation: ✅ No new errors
- File exports verified: ✅ All required functions present
- Navigation routing verified: ✅ All paths implemented

**Manual Verification Needed:**
- Story screen animations and swipe gestures
- Quiz auto-advance on single-select questions
- Permission primer modal appearance and flow
- Ready to scan screen display
- Anonymous user creation in Supabase
- Camera navigation from onboarding
- AsyncStorage persistence across app restarts
- Navigation path correctness for each user type
- Backward compatibility with permanent users

## Integration Points

**Inputs:**
- `05-01`: Anonymous auth utilities (`signInAnonymously`, `isAnonymousUser`)
- `05-02`: StoryScreens component with Lottie animations
- `05-03`: PersonalizationQuiz, PermissionPrimer components
- `05-04`: TeaserResults, PaywallScreen (referenced but not directly used in flow)
- `05-05`: AccountCreationPrompt (handled post-purchase in camera flow)

**Outputs:**
- OnboardingFlow orchestrator for anonymous users
- useOnboardingProgress hook for local state
- Updated App.tsx navigation with multi-path routing
- Permission request utilities for notification setup

**Affects:**
- Camera flow will handle post-scan teaser/paywall/account prompt
- Main app screens accessible to anonymous users
- Dashboard/analyses work with anonymous user IDs

## Decisions Made

| ID | Decision | Rationale |
|----|----------|-----------|
| local-asyncstorage-state | Use AsyncStorage for local onboarding progress, separate from server profile | Anonymous users need progress tracking before database profile exists |
| onboarding-flow-orchestrator | OnboardingFlow orchestrator handles all anonymous onboarding states | Single source of truth for stories → quiz → permission → scan flow |
| multi-path-navigation | Navigation decision tree with 5 distinct paths based on user type and progress | Support anonymous, permanent, new, and mid-flow users without conflicts |

## Known Limitations

1. **Local state only:** If user clears app data, onboarding progress resets
2. **Device-specific:** Progress doesn't sync across devices for anonymous users (by design)
3. **Migration gap:** Anonymous → permanent conversion doesn't auto-migrate local progress to server (handled separately)

## Next Phase Readiness

**Blockers:** None

**Concerns:**
- Post-purchase account creation prompt integration needs testing with camera flow
- Anonymous user merge scenarios during account creation need E2E verification
- RevenueCat anonymous user aliasing after purchase needs physical device testing

**Recommendations:**
- Test full flow with real camera hardware and photo upload
- Verify Supabase RLS policies work correctly for anonymous users
- Test account creation after purchase completes successfully
- Verify anonymous user data preserved during email/OAuth conversion

## Commits

| Hash | Message | Files |
|------|---------|-------|
| a8d4af6a | feat(05-06): create permission request flow with primer | permissionFlow.ts |
| 3c89972a | feat(05-06): create OnboardingFlow orchestrator | useOnboardingProgress.ts, OnboardingFlow.tsx |
| 8e0b1c50 | feat(05-06): update App.tsx navigation for anonymous onboarding | App.tsx |

## Checkpoint Status

**Type:** human-verify (Task 4)
**Status:** Code complete, awaiting manual verification
**Verification Required:**
- Complete flow testing from app launch through scan
- Anonymous user creation in Supabase dashboard
- Permission primer appearance and system prompt
- AsyncStorage persistence across restarts
- Navigation routing for all 5 user paths
- Backward compatibility with permanent users

**Resume Instructions:** Type "approved" after verification, or describe issues found for fixes.
