---
phase: 05-onboarding-&-anonymous-flow
verified: 2026-01-27T21:15:00Z
status: gaps_found
score: 6/8 must-haves verified
gaps:
  - truth: "User sees teaser analysis result, then paywall gates full breakdown"
    status: partial
    reason: "TeaserResults and PaywallScreen exist but not integrated into scan flow"
    artifacts:
      - path: "mobile/screens/paywall/TeaserResults.tsx"
        issue: "Component exists but no camera/scan screen to call it"
      - path: "mobile/screens/paywall/PaywallScreen.tsx"
        issue: "Component exists but not wired to post-scan flow"
    missing:
      - "Camera/scan screen that triggers teaser after analysis completes"
      - "Navigation integration from OnboardingFlow to camera to teaser to paywall"
      - "Analysis completion handler that shows TeaserResults"
  - truth: "Account creation is prompted after value shown but not forced"
    status: partial
    reason: "AccountCreationPrompt exists but not integrated into post-purchase flow"
    artifacts:
      - path: "mobile/screens/auth/AccountCreationPrompt.tsx"
        issue: "Component exists with skip functionality but no caller in flow"
    missing:
      - "Post-purchase handler that calls AccountCreationPrompt"
      - "Navigation routing after PaywallScreen purchase completes"
      - "Integration with camera/analysis flow to show prompt at right time"
---

# Phase 5: Onboarding & Anonymous Flow Verification Report

**Phase Goal:** Users experience value before creating account and convert at peak motivation
**Verified:** 2026-01-27T21:15:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User sees 3-4 story screens about oral health impact with Lottie animations | ✓ VERIFIED | StoryScreens.tsx has 4 story slides with Lottie animations (lines 32-61), animation files exist, LottieView component renders them |
| 2 | User can complete personalization quiz with interactive elements (swipes, taps) | ✓ VERIFIED | PersonalizationQuiz.tsx has 3 questions with QuizOption components, tap animations via reanimated (QuizOption.tsx:35-55), haptic feedback on selection |
| 3 | User can scan smile without creating account (anonymous auth) | ✓ VERIFIED | anonymousAuth.ts exports signInAnonymously (line 9), context.tsx integrates it (line 261), RLS migration allows anonymous analyses (20250128000002_anonymous_user_rls.sql) |
| 4 | User sees teaser analysis result, then paywall gates full breakdown | ⚠️ PARTIAL | TeaserResults.tsx (389 lines) and PaywallScreen.tsx (100+ lines) exist with full implementations, BUT no camera/scan screen found to trigger them in flow |
| 5 | Anonymous user data migrates seamlessly when they create account after purchase | ✓ VERIFIED | userMigration.ts has migrateAnonymousUser (line 21), handleExistingEmailMerge (line 168), reassignAnonymousData (line 270) with analyses table update |
| 6 | Account creation is prompted after value shown but not forced | ⚠️ PARTIAL | AccountCreationPrompt.tsx exists with skip button (line 487), but not wired to post-purchase/post-scan flow |
| 7 | Permission primer explains notification value before system prompt appears | ✓ VERIFIED | PermissionPrimer.tsx modal with benefits list (lines 95-108), OnboardingFlow.tsx shows primer before system request (line 107-111) |
| 8 | User can skip any onboarding screen with visible progress indicator | ✓ VERIFIED | SkipButton component used in StoryScreens (line 231), quiz has skip (line 239), ProgressIndicator shows dots (lines 19-31) |

**Score:** 6/8 truths verified (2 partial)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `mobile/lib/auth/anonymousAuth.ts` | Anonymous auth utilities | ✓ VERIFIED | 175 lines, exports all 5 required functions, substantive implementation |
| `mobile/lib/auth/context.tsx` | isAnonymous, signInAnonymously in context | ✓ VERIFIED | isAnonymous computed (line 54), signInAnonymously exported (line 261-263), imported in OnboardingFlow |
| `mobile/screens/onboarding/StoryScreens.tsx` | 4 story slides with Lottie | ✓ VERIFIED | 252 lines, STORIES array has 4 items, LottieView renders animations, swipeable FlatList |
| `mobile/screens/onboarding/PersonalizationQuiz.tsx` | Quiz with interactive elements | ✓ VERIFIED | 296 lines, 3 questions, auto-advance on single-select (line 93-99), QuizOption has tap animations |
| `mobile/screens/paywall/TeaserResults.tsx` | Partial analysis teaser | ✓ VERIFIED | 389 lines, score reveal animation, locked categories with BlurView, onUnlock callback |
| `mobile/screens/paywall/PaywallScreen.tsx` | Paywall gate | ✓ VERIFIED | 100+ lines, RevenueCat integration, context-aware copy, onPurchaseComplete callback |
| `mobile/lib/auth/userMigration.ts` | Anonymous-to-permanent migration | ✓ VERIFIED | 358 lines, migrateAnonymousUser, handleExistingEmailMerge, reassignAnonymousData, RevenueCat identification |
| `mobile/screens/auth/AccountCreationPrompt.tsx` | Post-value account prompt | ✓ VERIFIED | 500 lines, email/OAuth options, skip button (line 487), merge dialog for existing emails |
| `mobile/screens/onboarding/PermissionPrimer.tsx` | Notification permission primer | ✓ VERIFIED | 232 lines, modal with benefits, onAccept/onDecline callbacks |
| `mobile/components/onboarding/ProgressIndicator.tsx` | Progress dots | ✓ VERIFIED | 82 lines, animated dots show current position, scales active dot |
| `mobile/components/onboarding/SkipButton.tsx` | Skip functionality | ✓ VERIFIED | 48 lines, haptic feedback, visible in StoryScreens and quiz |
| `mobile/screens/onboarding/OnboardingFlow.tsx` | Orchestrator | ✓ VERIFIED | 267 lines, state machine (stories→quiz→permission→ready_to_scan), resume from progress, creates anonymous user |
| `mobile/App.tsx` | Navigation routing | ✓ VERIFIED | isAnonymous used (line 240), multi-path routing (line 669-673), OnboardingFlow imported |
| `mobile/assets/animations/*.json` | Lottie animation files | ✓ VERIFIED | 4 animation files exist: smile-journey.json, confidence.json, oral-health.json, unlock-smile.json |
| `supabase/migrations/20250128000002_anonymous_user_rls.sql` | RLS policies | ✓ VERIFIED | 80 lines, RESTRICTIVE policies prevent anonymous profile updates/affiliates, analyses allowed |
| **Camera/Scan Screen** | **Trigger for teaser/paywall flow** | **✗ MISSING** | **No camera screen found to integrate TeaserResults→PaywallScreen→AccountCreationPrompt flow** |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| StoryScreens | Lottie animations | LottieView component | ✓ WIRED | Import on line 13, used in renderStorySlide (line 109-120), animation files require()'d |
| PersonalizationQuiz | QuizOption | Component import | ✓ WIRED | Imported line 7, rendered with map (line 201-211), handles selection callback |
| QuizOption | Reanimated | Scale animations | ✓ WIRED | useAnimatedStyle (line 53), withSpring on press (lines 35-45), haptic feedback (line 49) |
| OnboardingFlow | anonymousAuth | signInAnonymously call | ✓ WIRED | Imported from context (line 5), called in initializeFlow (line 65) |
| OnboardingFlow | PermissionPrimer | Modal trigger | ✓ WIRED | showPermissionPrimer state (line 48), modal visible prop (line 212) |
| App.tsx | OnboardingFlow | Navigation routing | ✓ WIRED | isAnonymous check (line 669), localOnboardingComplete logic, routes to OnboardingFlow |
| context.tsx | anonymousAuth.ts | Import and re-export | ✓ WIRED | Import line 8-12, signInAnonymously wrapper line 261-263, isAnonymous computed line 54 |
| RLS policies | JWT claim | is_anonymous check | ✓ WIRED | auth.jwt()->>'is_anonymous' pattern in SQL, IS NOT TRUE for NULL/false handling |
| **OnboardingFlow** | **Camera screen** | **"Ready to Scan" CTA** | **⚠️ PARTIAL** | **Navigates to 'Camera' (line 145) but camera screen not found in codebase** |
| **Camera** | **TeaserResults** | **Post-analysis** | **✗ NOT_WIRED** | **TeaserResults exists but no caller found** |
| **TeaserResults** | **PaywallScreen** | **"Unlock" button** | **⚠️ PARTIAL** | **onUnlock callback exists (line 29) but no parent component passes it** |
| **PaywallScreen** | **AccountCreationPrompt** | **Post-purchase** | **✗ NOT_WIRED** | **onPurchaseComplete callback exists but no account prompt caller** |

### Requirements Coverage

Based on ROADMAP.md Phase 5 requirements:

| Requirement | Status | Blocking Issue |
|-------------|--------|----------------|
| ONBD-01 (Story screens) | ✓ SATISFIED | - |
| ONBD-02 (Personalization quiz) | ✓ SATISFIED | - |
| ONBD-03 (Skip functionality) | ✓ SATISFIED | - |
| ONBD-04 (Progress indicators) | ✓ SATISFIED | - |
| ONBD-05 (Permission primer) | ✓ SATISFIED | - |
| ONBD-06 (Anonymous flow) | ✓ SATISFIED | - |
| ACCT-01 (Account creation prompt) | ⚠️ PARTIAL | Component exists but not integrated into flow |
| ACCT-02 (Skip account creation) | ✓ SATISFIED | Skip button in AccountCreationPrompt line 487 |
| ACCT-03 (Post-value timing) | ✗ BLOCKED | No camera/scan flow to trigger post-value prompt |
| ACCT-04 (Email/OAuth options) | ✓ SATISFIED | AccountCreationPrompt has both (lines 428-447, 460-476) |
| ACCT-05 (Data migration) | ✓ SATISFIED | userMigration.ts implements all scenarios |
| PUSH-02 (Permission primer) | ✓ SATISFIED | PermissionPrimer shown before system prompt |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| mobile/lib/auth/userMigration.ts | 286 | TODO comment about other tables | ℹ️ Info | Future extensibility note, not blocking |
| mobile/screens/onboarding/OnboardingFlow.tsx | 145 | Navigates to 'Camera' screen that doesn't exist | 🛑 Blocker | Breaks "ready to scan" flow |
| mobile/screens/paywall/TeaserResults.tsx | - | No import/usage found in codebase | ⚠️ Warning | Orphaned component, not reachable |
| mobile/screens/paywall/PaywallScreen.tsx | - | No import/usage found in codebase | ⚠️ Warning | Orphaned component, not reachable |
| mobile/screens/auth/AccountCreationPrompt.tsx | - | No import/usage found in codebase | ⚠️ Warning | Orphaned component, not reachable |

### Human Verification Required

#### 1. Story Screen Animations and Gestures

**Test:** Launch app as new user, swipe through story screens
**Expected:** 
- 4 story screens appear with Lottie animations playing
- Animations loop smoothly
- Horizontal swipe gesture advances to next story
- Progress dots at bottom update on swipe
- Skip button in top-right corner works
- "Get Started" button appears on final story

**Why human:** Visual animation quality and swipe gesture feel can't be verified programmatically

#### 2. Quiz Interactive Elements

**Test:** Complete personalization quiz
**Expected:**
- Single-select questions auto-advance after 300ms delay (visual feedback)
- Multi-select questions show "Next" button
- QuizOption cards have scale animation on press
- Haptic feedback on each selection
- Progress indicator shows "Question X of 3"
- Skip button allows bypassing quiz

**Why human:** Timing of animations, haptic feedback feel, and auto-advance behavior

#### 3. Permission Primer Flow

**Test:** Progress through onboarding to permission step
**Expected:**
- Modal appears with bell icon and benefits list
- "Enable Notifications" shows iOS/Android system prompt
- "Not Now" dismisses modal without showing system prompt
- Flow continues to "Ready to Scan" screen after either choice

**Why human:** System permission dialog interaction varies by platform

#### 4. Anonymous User Creation

**Test:** Fresh app install, check Supabase auth dashboard
**Expected:**
- User created automatically when OnboardingFlow initializes
- User has is_anonymous: true in JWT claims
- User can view onboarding screens without signing in

**Why human:** Requires checking Supabase dashboard for user record

#### 5. RLS Policy Enforcement

**Test:** As anonymous user, attempt to update profile via Supabase client
**Expected:**
- Profile SELECT works (can view own profile)
- Profile UPDATE blocked by RLS policy
- Analyses INSERT/SELECT works (can create and view own scans)

**Why human:** Requires manual database query execution and verification

#### 6. Anonymous-to-Permanent Conversion

**Test:** Complete anonymous flow, then create account with email
**Expected:**
- Email conversion sends verification email
- After verification, user data persists
- RevenueCat user identified (check customerInfo.originalAppUserId)
- Existing email shows merge dialog with password input

**Why human:** Email verification and RevenueCat identification require external service interaction

### Gaps Summary

**Primary Gap: Missing Camera/Scan Flow Integration**

The phase implemented all individual components correctly, but the critical integration piece—the camera/scan screen that connects onboarding to value delivery—is missing. This creates three orphaned components:

1. **TeaserResults.tsx** - Built to show partial analysis after scan, but no scan screen calls it
2. **PaywallScreen.tsx** - Built to gate full analysis, but no trigger after teaser
3. **AccountCreationPrompt.tsx** - Built for post-purchase, but no caller after paywall

**Impact:** Users can complete onboarding to "Ready to Scan" button, but clicking it navigates to a non-existent 'Camera' screen. The value-first flow (scan → teaser → paywall → account creation) cannot complete.

**What exists:**
- Onboarding orchestrator with anonymous auth ✓
- Story screens, quiz, permission primer ✓
- Teaser and paywall components ✓
- Account creation component ✓
- User migration utilities ✓

**What's missing:**
- Camera/scan screen to capture smile photo
- Integration of scan → analysis → teaser flow
- Navigation routing from teaser → paywall → account prompt
- Handler to show AccountCreationPrompt after purchase

**Clarification: Camera Screen Location**

The CameraScreen exists at `mobile/app/camera/CameraScreen.tsx` (not in `mobile/screens/`). The project uses Expo Router-style structure with screens in `mobile/app/`. Navigation to 'Camera' is correctly registered in App.tsx (lines 172, 722, 739).

**Root Cause Refined:** The gap is not missing components but missing CameraScreen integration for anonymous flow:
- CameraScreen navigates to 'FirstAnalysisCelebration' for first-time users (permanent accounts)
- For anonymous users, it should navigate to TeaserResults → PaywallScreen → AccountCreationPrompt
- The plan specified this behavior (05-06-PLAN.md lines 351-353: "Camera returns with result → OnboardingFlow transitions to teaser state")
- Implementation didn't add the anonymous user check and teaser flow to CameraScreen

**What's needed:** Modify CameraScreen to check `isAnonymous` and navigate to TeaserResults instead of FirstAnalysisCelebration for anonymous users. Then wire TeaserResults → PaywallScreen → AccountCreationPrompt flow.

---

_Verified: 2026-01-27T21:15:00Z_
_Verifier: Claude (gsd-verifier)_
