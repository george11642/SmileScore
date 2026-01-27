---
phase: 05
plan: 03
subsystem: mobile-onboarding
tags: [mobile, onboarding, quiz, personalization, permissions, gestures, animations, react-native]

# Dependencies
requires:
  - phase: 05
    plan: 02
    reason: "Uses ProgressIndicator component from story screens"
provides:
  artifacts:
    - path: mobile/hooks/useOnboardingProgress.ts
      type: hook
      exports: [useOnboardingProgress]
    - path: mobile/components/onboarding/QuizOption.tsx
      type: component
      exports: [QuizOption]
    - path: mobile/screens/onboarding/PersonalizationQuiz.tsx
      type: screen
      exports: [PersonalizationQuiz]
    - path: mobile/screens/onboarding/PermissionPrimer.tsx
      type: component
      exports: [PermissionPrimer]
  capabilities:
    - Interactive personalization quiz with gesture feedback
    - Onboarding progress persistence with AsyncStorage
    - Permission primer modal for push notifications
affects:
  - phase: 05
    plan: 04
    how: "Quiz completion triggers teaser results flow"
  - phase: 05
    plan: 05
    how: "Permission primer shown before system notification request"

# Tech Stack
tech-stack:
  added: []
  patterns:
    - pattern: AsyncStorage persistence
      location: mobile/hooks/useOnboardingProgress.ts
      usage: "Local device state for onboarding progress tracking"
    - pattern: Reanimated gestures
      location: mobile/components/onboarding/QuizOption.tsx
      usage: "Scale animations on tap with spring physics"
    - pattern: Moti animations
      location: mobile/screens/onboarding/PersonalizationQuiz.tsx
      usage: "Question transitions and modal entrance effects"
    - pattern: Modal permission primers
      location: mobile/screens/onboarding/PermissionPrimer.tsx
      usage: "Value-first permission explanation before system prompt"

# File Changes
key-files:
  created:
    - path: mobile/hooks/useOnboardingProgress.ts
      purpose: "Onboarding state management with AsyncStorage persistence"
      exports: [useOnboardingProgress, OnboardingState, OnboardingActions]
      lines: 147
    - path: mobile/components/onboarding/QuizOption.tsx
      purpose: "Interactive quiz option with tap gesture and visual feedback"
      exports: [QuizOption, QuizOptionProps]
      lines: 163
    - path: mobile/screens/onboarding/PersonalizationQuiz.tsx
      purpose: "3-question personalization quiz with single/multi select"
      exports: [PersonalizationQuiz, PersonalizationQuizProps]
      lines: 296
    - path: mobile/screens/onboarding/PermissionPrimer.tsx
      purpose: "Push notification permission primer modal"
      exports: [PermissionPrimer, PermissionPrimerProps]
      lines: 231
  modified: []

# Decisions
decisions:
  - id: quiz-auto-advance-single
    what: "Single-select quiz questions auto-advance after 300ms delay"
    why: "Provides visual feedback while maintaining flow momentum"
    alternatives:
      - "Require explicit Next button for all questions (slower UX)"
      - "Instant advance (no visual feedback confirmation)"
    impact: "Better UX for single selections, clear multi-select behavior"

  - id: local-asyncstorage-state
    what: "Use AsyncStorage for local onboarding state, separate from Supabase profile"
    why: "Device-specific progress for anonymous users before account creation"
    alternatives:
      - "Only track server-side (loses progress for anonymous users)"
      - "Use Context only (loses progress on app restart)"
    impact: "Preserves onboarding progress across app restarts for anonymous users"

  - id: permission-primer-modal
    what: "Show value-first permission primer before system notification prompt"
    why: "iOS permission prompts are one-time only; must explain value first to maximize acceptance"
    alternatives:
      - "Direct system prompt (lower acceptance rate)"
      - "Skip notifications entirely (misses engagement opportunity)"
    impact: "Higher notification permission acceptance by explaining value proposition"

# Metrics
duration: 4
completed: 2026-01-27
---

# Phase 5 Plan 03: Personalization Quiz & Permission Primer Summary

Interactive personalization quiz with gesture-based feedback, permission primer modal for push notifications, and AsyncStorage-backed onboarding progress tracking.

## What Was Built

### 1. useOnboardingProgress Hook
**File:** `mobile/hooks/useOnboardingProgress.ts`

State management hook for tracking onboarding progress with AsyncStorage persistence:

**State tracked:**
- `storiesComplete: boolean` - Story screens completion
- `quizComplete: boolean` - Quiz completion
- `quizAnswers: Record<string, string | string[]>` - Quiz responses
- `permissionPrimerShown: boolean` - Permission primer display tracking

**Functions provided:**
- `completeStories()` - Mark story screens as done
- `completeQuiz(answers)` - Save quiz answers and mark complete
- `skipQuiz()` - Mark quiz as complete without answers
- `markPermissionPrimerShown()` - Track permission primer shown
- `resetOnboarding()` - Clear all progress (for testing/logout)
- `isOnboardingComplete()` - Check if both stories and quiz are done

**Key features:**
- AsyncStorage keys prefixed with `@smilescore_` for namespacing
- Loads state from storage on mount
- Separate from Supabase server-side `profile.onboarding_completed` field
- Local device state for anonymous user progress preservation

### 2. QuizOption Component
**File:** `mobile/components/onboarding/QuizOption.tsx`

Interactive quiz option with gesture-based tap feedback:

**Props:**
- `id: string` - Option identifier
- `label: string` - Display text
- `icon?: string` - Optional emoji icon
- `description?: string` - Optional secondary text
- `selected: boolean` - Selection state
- `onSelect: (id: string) => void` - Selection callback
- `multiSelect?: boolean` - Allow toggle behavior

**Features:**
- React Native Reanimated scale animation (0.95 on press)
- Spring physics for smooth transitions (damping: 15, stiffness: 200)
- Haptic feedback on tap (Light impact)
- Visual feedback for selected state:
  - Primary border color (2px vs 1px)
  - Background tint with primary color
  - Checkmark icon on selection
- Card-like appearance with 16px rounded corners
- Theme-aware colors (light/dark mode)

### 3. PersonalizationQuiz Screen
**File:** `mobile/screens/onboarding/PersonalizationQuiz.tsx`

Interactive quiz with 3 questions for user personalization:

**Questions defined:**
1. **Main smile goal** (single-select)
   - Whiter teeth ✨
   - Straighter teeth 📏
   - Healthier gums 🦷
   - More confidence 😊

2. **Specific concerns** (multi-select)
   - Staining/discoloration ☕
   - Gaps between teeth 〰️
   - Crooked teeth 🦷
   - Gum issues 🩸
   - No specific concerns ✅

3. **Brushing frequency** (single-select)
   - Once a day 🌅
   - Twice a day 🌞
   - 3+ times a day ✨

**Behavior:**
- Single-select: tap option → auto-advance after 300ms visual feedback delay
- Multi-select: show "Next" button, require at least one selection
- Last question "Next" button calls `onComplete` with all answers
- "Skip Quiz" link available at any point

**UI features:**
- Question counter: "Question 1 of 3"
- ProgressIndicator dots showing current position
- Moti animations for question transitions (fade + slide)
- ScrollView for options (handles different screen sizes)
- Bottom actions fixed at bottom with safe area insets

### 4. PermissionPrimer Component
**File:** `mobile/screens/onboarding/PermissionPrimer.tsx`

Modal explaining notification value before system permission prompt:

**Props:**
- `visible: boolean` - Modal visibility
- `onAccept: () => void` - User wants notifications (parent triggers system prompt)
- `onDecline: () => void` - User declines for now

**UI structure:**
- Semi-transparent backdrop (50% black)
- Centered card with rounded corners (24px)
- Bell icon in circular primary-tinted background
- Title: "Stay On Track With Your Smile Goals"
- Benefits list explaining notification value:
  - Track your smile progress weekly
  - Complete follow-up scans
  - Learn tips to improve your score
- Primary button: "Enable Notifications"
- Ghost button: "Not Now"

**Key design decisions:**
- **Does NOT request permissions itself** - only explains value
- Parent component handles actual system permission request after accept
- Moti spring animation for modal entrance
- Pressable backdrop for dismiss on outside tap
- Theme-aware colors matching design system

## Technical Highlights

### Gesture Handling Pattern
Used React Native Reanimated instead of `react-native-gesture-handler` (not installed):
```typescript
const scale = useSharedValue(1);
scale.value = withSpring(0.95, { damping: 15, stiffness: 200 });
const animatedStyle = useAnimatedStyle(() => ({
  transform: [{ scale: scale.value }],
}));
```

### AsyncStorage Persistence
```typescript
// Save
await AsyncStorage.setItem('@smilescore_onboarding_quiz_complete', 'true');
await AsyncStorage.setItem('@smilescore_onboarding_quiz_answers', JSON.stringify(answers));

// Load
const [quizValue, answersValue] = await Promise.all([
  AsyncStorage.getItem('@smilescore_onboarding_quiz_complete'),
  AsyncStorage.getItem('@smilescore_onboarding_quiz_answers'),
]);
```

### Auto-Advance UX
Single-select questions auto-advance after 300ms to provide visual feedback:
```typescript
setTimeout(() => {
  if (isLastQuestion) {
    onComplete(newAnswers);
  } else {
    setCurrentQuestion(currentQuestion + 1);
  }
}, 300);
```

### Quiz Type Handling
Different behavior for single vs multi-select:
```typescript
if (question.type === 'single') {
  // Set answer and auto-advance
  setAnswers({ ...answers, [question.id]: optionId });
} else {
  // Toggle in array
  const currentArray = Array.isArray(currentAnswer) ? currentAnswer : [];
  const newArray = currentArray.includes(optionId)
    ? currentArray.filter((id) => id !== optionId)
    : [...currentArray, optionId];
  setAnswers({ ...answers, [question.id]: newArray });
}
```

## Commits

| Hash | Message | Files |
|------|---------|-------|
| b7c1634f | feat(05-03): create useOnboardingProgress hook | mobile/hooks/useOnboardingProgress.ts |
| 7ff1d171 | feat(05-03): create QuizOption component with gesture feedback | mobile/components/onboarding/QuizOption.tsx |
| 13af7180 | feat(05-03): create PersonalizationQuiz screen | mobile/screens/onboarding/PersonalizationQuiz.tsx |
| 3db7f5e0 | feat(05-03): create PermissionPrimer component | mobile/screens/onboarding/PermissionPrimer.tsx |

## Deviations from Plan

None - plan executed exactly as written.

## Success Criteria

- [x] useOnboardingProgress hook persists state to AsyncStorage
- [x] QuizOption has gesture-based tap feedback with scale animation
- [x] PersonalizationQuiz renders 3 questions with single/multi select
- [x] PermissionPrimer modal explains notification value before system prompt
- [x] All components use existing theme and styling patterns
- [x] All TypeScript compiles without errors (pre-existing errors in other files unaffected)

## Next Phase Readiness

**Ready for 05-04 (Teaser Results):**
- ✅ Quiz completion provides answers for personalized recommendations
- ✅ `onComplete` callback receives collected answers for processing
- ✅ Permission primer available for use before notification request

**Integration points for next plan:**
- `PersonalizationQuiz.onComplete(answers)` → triggers teaser results screen
- Quiz answers can be used to personalize teaser recommendations
- `PermissionPrimer` ready to show at appropriate checkpoint in onboarding flow

**No blockers for next plan.**

## Testing Notes

**Manual testing needed:**
1. Test quiz flow: complete all questions, verify auto-advance
2. Test multi-select: select multiple options, verify toggle behavior
3. Test skip: verify quiz can be skipped at any point
4. Test AsyncStorage persistence: complete quiz, restart app, verify state preserved
5. Test permission primer: verify modal appearance, buttons work correctly

**TypeScript compilation:**
- ✅ All new files compile without errors
- Pre-existing errors in other files unchanged (70 errors in project, none from new code)

**Verification checks:**
- ✅ All 4 files created
- ✅ AsyncStorage usage verified (15 occurrences)
- ✅ Gesture animations verified (scale + spring in QuizOption)
- ✅ 3 questions defined (goal, concerns, frequency)
- ✅ Exports verified for all components

## Architecture Notes

**Separation of concerns:**
- **Hook:** State management and persistence logic
- **QuizOption:** Reusable option component with gestures
- **PersonalizationQuiz:** Quiz orchestration and flow control
- **PermissionPrimer:** Permission value proposition modal

**Local vs Server State:**
- AsyncStorage = local device progress (works for anonymous users)
- Supabase profile.onboarding_completed = server-side completion flag
- Both needed: local for offline/anonymous, server for cross-device sync

**Permission Strategy:**
- Primer modal explains value first (this plan)
- Actual system prompt triggered by parent (next plan)
- iOS permission is one-time, must maximize acceptance rate

## Lessons Learned

1. **Auto-advance delay:** 300ms provides perfect balance of feedback and flow momentum
2. **Gesture pattern:** Reanimated Pressable works well without gesture-handler dependency
3. **AsyncStorage keys:** Prefix with app name prevents key collisions
4. **Quiz types:** Separating single/multi logic keeps code clean and predictable
