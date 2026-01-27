# Phase 5: Onboarding & Anonymous Flow - Research

**Researched:** 2026-01-27
**Domain:** React Native onboarding, Supabase anonymous authentication, RevenueCat anonymous purchases
**Confidence:** HIGH

## Summary

Phase 5 implements a value-first onboarding experience where users can scan their smile anonymously before account creation, see teaser results behind a paywall, and seamlessly convert to permanent accounts after purchase. This research identifies the standard libraries and patterns for building modern React Native onboarding flows with Lottie animations, interactive quiz elements, anonymous authentication, and permission primers.

The standard approach combines three main technologies: (1) React Native onboarding libraries with Lottie for story screens and animations, (2) Supabase anonymous authentication with manual identity linking for seamless data migration, and (3) RevenueCat's anonymous purchase support with proper user identification post-payment. The critical implementation detail is ensuring RLS policies distinguish between anonymous and permanent users using the `is_anonymous` JWT claim, while maintaining proper data migration when users convert.

**Primary recommendation:** Use react-native-onboarding-swiper or @blazejkustra/react-native-onboarding for story screens, lottie-react-native for animations, Supabase's signInAnonymously() for guest mode, and RevenueCat's logIn() method post-purchase to merge anonymous and identified users.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| lottie-react-native | 7.2.2+ | Lottie animations in React Native | Official Lottie library, fully compatible with Expo SDK 52+, renders After Effects animations in real time |
| @supabase/supabase-js | 2.83.0+ | Supabase client with anonymous auth | Built-in anonymous authentication with identity linking, seamless migration to permanent users |
| react-native-purchases | 8.2.0+ | RevenueCat SDK for mobile payments | Industry standard for mobile subscriptions, handles anonymous user aliasing automatically |
| expo-notifications | 0.32.13+ | Push notification handling | Expo's official notification library, works with Expo Push API and native platforms |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| react-native-onboarding-swiper | 1.2.0+ | Swipeable onboarding screens | Quick setup for story-style onboarding with built-in progress dots, skip buttons |
| @blazejkustra/react-native-onboarding | 1.0.0+ | Customizable onboarding flows | Need more flexibility, works on iOS/Android/Web, includes smooth animations |
| react-native-gesture-handler | 2.20.0+ | Advanced gesture handling | Interactive quiz elements with swipes, taps, drags |
| react-native-reanimated | 4.1.1+ | Performant animations | Custom onboarding animations, 60fps requirements |
| moti | 0.30.0+ | Declarative animations | Simpler animation API, good for basic transitions |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| react-native-onboarding-swiper | Custom implementation with FlatList | More control but requires building progress indicators, skip logic, and animations from scratch |
| Supabase anonymous auth | Custom guest token system | Would need to build own migration logic, lose RLS benefits, reinvent security |
| RevenueCat | Stripe/Apple/Google directly | Must handle platform differences, subscription management, webhook orchestration manually |

**Installation:**
```bash
# Core onboarding and animations
npx expo install lottie-react-native

# Gesture handling (if building custom quiz interactions)
npx expo install react-native-gesture-handler

# Onboarding library (choose one)
npm install react-native-onboarding-swiper
# OR
npm install @blazejkustra/react-native-onboarding

# Already installed in project:
# - @supabase/supabase-js (2.83.0)
# - react-native-purchases (8.2.0)
# - expo-notifications (0.32.13)
# - react-native-reanimated (4.1.1)
# - moti (0.30.0)
```

## Architecture Patterns

### Recommended Project Structure
```
mobile/src/
├── screens/
│   ├── onboarding/
│   │   ├── OnboardingScreen.tsx         # Main onboarding container
│   │   ├── StoryScreens.tsx             # 3-4 story slides with Lottie
│   │   ├── PersonalizationQuiz.tsx      # Interactive quiz component
│   │   └── PermissionPrimer.tsx         # Push notification primer
│   ├── auth/
│   │   ├── AnonymousAuthScreen.tsx      # Guest mode handler
│   │   └── AccountCreationScreen.tsx    # Post-value account prompt
│   └── paywall/
│       ├── PaywallScreen.tsx            # Main paywall with teaser
│       └── TeaserResults.tsx            # Partial analysis preview
├── components/
│   ├── onboarding/
│   │   ├── ProgressIndicator.tsx        # Dots/steps indicator
│   │   ├── SkipButton.tsx               # Consistent skip handling
│   │   └── QuizOption.tsx               # Swipeable/tappable options
│   └── animations/
│       └── LottieView.tsx               # Wrapped Lottie component
├── services/
│   ├── auth/
│   │   ├── anonymousAuth.ts             # signInAnonymously wrapper
│   │   └── userMigration.ts             # Anonymous → permanent conversion
│   └── payments/
│       └── revenueCat.ts                # Anonymous purchase & identification
├── hooks/
│   ├── useOnboardingProgress.ts         # Track onboarding state
│   ├── useAnonymousAuth.ts              # Manage anonymous sessions
│   └── usePermissionPrimer.ts           # Permission request flow
└── utils/
    └── storage.ts                       # Persist onboarding completion
```

### Pattern 1: Anonymous Authentication Flow
**What:** User starts as anonymous, data persists, converts to permanent post-value
**When to use:** Value-first experiences, reducing friction to core feature
**Example:**
```typescript
// Source: https://supabase.com/docs/guides/auth/auth-anonymous
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

// 1. Sign in anonymously on app launch or first scan
const { data, error } = await supabase.auth.signInAnonymously()

// User creates scan, data is associated with anonymous user_id
// RLS policies check: (select auth.uid()) = user_id

// 2. After purchase, prompt for account creation
// Convert anonymous to permanent via email
const { data: updateData, error: updateError } = await supabase.auth.updateUser({
  email: 'user@example.com',
})

// User verifies email (OTP or magic link)
// Then set password
const { data: passwordData, error: passwordError } = await supabase.auth.updateUser({
  password: 'secure_password',
})

// OR convert via OAuth
const { data: oauthData, error: oauthError } = await supabase.auth.linkIdentity({
  provider: 'google'
})

// All anonymous data automatically stays with the user
// Same user_id maintained throughout conversion
```

### Pattern 2: RLS Policies for Anonymous Users
**What:** Distinguish anonymous from permanent users in database policies
**When to use:** Restricting features to verified users while allowing anonymous access
**Example:**
```sql
-- Source: https://supabase.com/docs/guides/auth/auth-anonymous
-- Allow anonymous users to create scans but not share publicly
create policy "Anonymous users can create scans"
on scans for insert
to authenticated
with check (
  (select auth.uid()) = user_id
);

-- Only permanent users can share scans
create policy "Only permanent users can share scans"
on scans as restrictive for update
to authenticated
using (
  (select (auth.jwt()->>'is_anonymous')::boolean) is false
  and (select auth.uid()) = user_id
);

-- Both can view their own scans
create policy "Users can view their scans"
on scans for select
to authenticated
using ( (select auth.uid()) = user_id );

-- IMPORTANT: Use (select auth.uid()) wrapper for performance
-- Mark restrictive policies to ensure is_anonymous checks are enforced
```

### Pattern 3: RevenueCat Anonymous User Aliasing
**What:** RevenueCat automatically merges anonymous and identified users
**When to use:** Purchases made before account creation
**Example:**
```typescript
// Source: https://www.revenuecat.com/docs/customers/identifying-customers
import Purchases from 'react-native-purchases'

// 1. SDK starts with anonymous ID automatically
await Purchases.configure({
  apiKey: REVENUECAT_API_KEY,
  // No appUserID provided = anonymous
})

// 2. User purchases while anonymous
const offerings = await Purchases.getOfferings()
const { customerInfo } = await Purchases.purchasePackage(offerings.current.monthly)

// 3. After seeing value, user creates account
// Convert Supabase user from anonymous to permanent (as shown in Pattern 1)

// 4. Once Supabase user is permanent, identify to RevenueCat
const user = await supabase.auth.getUser()
await Purchases.logIn(user.data.user.id)

// RevenueCat automatically aliases (merges) the anonymous and identified users
// Purchase history and entitlements transfer seamlessly
// Charts won't double-count the user
```

### Pattern 4: Permission Primer Before System Dialog
**What:** Show custom explanation before triggering native permission prompt
**When to use:** Push notifications, camera, location - any sensitive permission
**Example:**
```typescript
// Source: Multiple React Native best practices sources
import * as Notifications from 'expo-notifications'
import { useState } from 'react'

const usePermissionPrimer = () => {
  const [showPrimer, setShowPrimer] = useState(false)

  const requestPermission = async () => {
    // 1. Check current permission status
    const { status: existingStatus } = await Notifications.getPermissionsAsync()

    if (existingStatus === 'granted') {
      return true // Already have permission
    }

    if (existingStatus === 'denied') {
      // Can't show system dialog again, guide to settings
      return false
    }

    // 2. Show primer explaining value BEFORE system dialog
    setShowPrimer(true)
    // User reads primer, taps "Enable Notifications"
    // Then trigger system permission

    // 3. Request permission
    const { status } = await Notifications.requestPermissionsAsync()
    return status === 'granted'
  }

  return { showPrimer, setShowPrimer, requestPermission }
}

// In component:
// <PermissionPrimerModal
//   visible={showPrimer}
//   onAccept={async () => {
//     setShowPrimer(false)
//     await requestPermission()
//   }}
//   title="Stay Updated on Your Oral Health"
//   description="Get reminders for follow-up scans and tips to improve your smile score"
// />
```

### Pattern 5: Onboarding State Management
**What:** Persist onboarding completion, allow skip, show progress
**When to use:** Any multi-step onboarding flow
**Example:**
```typescript
// Source: https://www.npmjs.com/package/react-native-onboarding-swiper
import { useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

const ONBOARDING_COMPLETE_KEY = '@onboarding_complete'

export const useOnboardingProgress = () => {
  const [isComplete, setIsComplete] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)

  useEffect(() => {
    checkOnboardingStatus()
  }, [])

  const checkOnboardingStatus = async () => {
    const completed = await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY)
    setIsComplete(completed === 'true')
  }

  const completeOnboarding = async () => {
    await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, 'true')
    setIsComplete(true)
  }

  const skipOnboarding = async () => {
    await completeOnboarding()
    // Navigate to main app
  }

  return {
    isComplete,
    currentStep,
    setCurrentStep,
    completeOnboarding,
    skipOnboarding,
  }
}

// Usage in navigation:
// if (!isComplete && !user?.id) {
//   return <OnboardingScreen />
// }
```

### Pattern 6: Lottie Animations in Onboarding
**What:** Use Lottie animations for emotional impact in story screens
**When to use:** Explaining value, showing benefits, emotional storytelling
**Example:**
```typescript
// Source: https://docs.expo.dev/versions/v53.0.0/sdk/lottie/
import LottieView from 'lottie-react-native'
import { useRef, useEffect } from 'react'

export const StoryScreen = ({ animation, title, description }) => {
  const animationRef = useRef<LottieView>(null)

  useEffect(() => {
    // Auto-play animation when screen appears
    animationRef.current?.play()
  }, [])

  return (
    <View style={styles.container}>
      <LottieView
        ref={animationRef}
        source={animation} // Can be require() or URL
        autoPlay
        loop
        style={styles.animation}
      />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  )
}

// Story screens:
// 1. "Track Your Smile Journey" - animation of smile transformation
// 2. "Boost Your Confidence" - animation of person smiling confidently
// 3. "Improve Your Oral Health" - animation of healthy teeth
// 4. "Unlock Your Best Smile" - animation of trophy/achievement

// Lottie files: https://lottiefiles.com/search?q=smile&category=animations
```

### Anti-Patterns to Avoid

- **Forcing account creation before value:** Users should experience core feature (scan) before signup, not after
- **No skip button:** Users drop off if forced through long onboarding; always provide skip with visible button
- **Not distinguishing anonymous users in RLS:** Will grant unintended access; always check `is_anonymous` claim for restricted features
- **Manual user migration:** Supabase's `updateUser()` and `linkIdentity()` handle migration automatically; don't copy data manually
- **Requesting permissions without primers:** iOS/Android users trained to deny permissions; explain value first
- **Showing onboarding every time:** Persist completion state in AsyncStorage to prevent repeat viewings
- **Not wrapping auth.uid() in RLS:** Causes function to run on every row; use `(select auth.uid())` for performance
- **Skipping restrictive RLS policies:** Anonymous user checks combine with OR by default; mark policies as `restrictive`

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Anonymous authentication | Custom guest token system with manual DB linking | Supabase signInAnonymously() | Built-in JWT with is_anonymous claim, automatic RLS integration, identity linking APIs, handles session refresh |
| Anonymous to permanent migration | Manual data copying between user records | Supabase updateUser() / linkIdentity() | Preserves same user_id, updates JWT claims atomically, no data loss risk, handles verification flows |
| Cross-platform push permissions | Platform-specific permission checks | expo-notifications permission API | Abstracts iOS/Android differences, handles permission states consistently, integrates with Expo Push |
| Subscription paywall UI | Custom modal with product lists | RevenueCat Paywalls (react-native-purchases-ui) | Pre-built templates, A/B testing, remote config, handles edge cases |
| Anonymous purchase tracking | Custom purchase-to-user mapping | RevenueCat's automatic aliasing | Merges anonymous and identified users automatically, prevents double-counting, preserves purchase history |
| Onboarding progress indicators | Custom dot components | react-native-onboarding-swiper's built-in pagination | Handles active/inactive states, animations, accessibility |
| Lottie animation playback | After Effects → custom RN animations | lottie-react-native | Plays After Effects files directly, 60fps, small file size, designer-friendly |
| Quiz state with gestures | Raw touch handlers | react-native-gesture-handler | Cross-platform gestures, declarative API, prevents gesture conflicts |

**Key insight:** Authentication and payment flows have countless edge cases (session expiry, payment failures, network issues, platform-specific behaviors). Using battle-tested libraries like Supabase Auth and RevenueCat prevents reinventing these solutions poorly.

## Common Pitfalls

### Pitfall 1: Anonymous User Data Loss on Conversion
**What goes wrong:** User creates account with existing email, loses anonymous scan data
**Why it happens:** Supabase updateUser() with existing email fails; developer doesn't handle linking to existing account scenario
**How to avoid:**
1. Catch updateUser() errors indicating email already exists
2. Prompt user to sign in with existing credentials
3. Manually reassign anonymous user's data to existing user_id
4. Implement data conflict resolution (merge, overwrite, or user choice)
**Warning signs:** User support tickets about "lost scans after signing up"

### Pitfall 2: RLS Policies Don't Account for Anonymous Users
**What goes wrong:** Enabling anonymous sign-ins breaks existing features or grants unintended access
**Why it happens:** Existing policies use `authenticated` role, which anonymous users also have; forgot to check `is_anonymous` claim
**How to avoid:**
1. Audit ALL RLS policies before enabling anonymous auth in dashboard
2. Add `restrictive` policies checking `is_anonymous` = false for sensitive operations
3. Use `(select (auth.jwt()->>'is_anonymous')::boolean) is false` pattern
4. Test with anonymous and permanent users to verify access control
**Warning signs:** Anonymous users can access features meant for verified users; data leakage between users

### Pitfall 3: RevenueCat User Identification Too Early
**What goes wrong:** Call Purchases.logIn() before user is permanent, breaking anonymous flow
**Why it happens:** Developer identifies user to RevenueCat immediately after Supabase signInAnonymously()
**How to avoid:**
1. Let RevenueCat use anonymous ID until user creates permanent account
2. Only call Purchases.logIn() AFTER Supabase user is converted (email verified or OAuth linked)
3. Use Supabase user.id (not email) as RevenueCat app user ID for consistency
**Warning signs:** Purchases not transferring to identified user; multiple RevenueCat user records for same person

### Pitfall 4: No Permission Primer for Push Notifications
**What goes wrong:** Low notification opt-in rates; users deny permission immediately
**Why it happens:** App requests permission without explaining value; system dialog is abrupt
**How to avoid:**
1. Show custom modal BEFORE triggering system permission dialog
2. Explain concrete benefits: "Get reminders for follow-up scans"
3. Use friendly tone, not demanding: "Stay updated" not "Allow notifications"
4. Make primer dismissible; don't trap user
5. For denied permissions, guide to settings with explanation
**Warning signs:** < 30% notification opt-in rate; users complain about permission requests

### Pitfall 5: Onboarding Completion Not Persisted
**What goes wrong:** Users see onboarding every app launch, creating frustration
**Why it happens:** Forgot to save completion state to AsyncStorage; checking wrong storage key
**How to avoid:**
1. Save onboarding completion to AsyncStorage on complete or skip
2. Check completion state before showing onboarding
3. Clear flag on logout (if onboarding is user-specific)
4. Test app kill/restart to verify persistence
**Warning signs:** User complaints about repetitive onboarding; analytics showing multiple onboarding completions per user

### Pitfall 6: Lottie Animations Cause Performance Issues
**What goes wrong:** Onboarding screens lag or drop frames during animation
**Why it happens:** Large Lottie files, too many concurrent animations, not optimizing for mobile
**How to avoid:**
1. Use optimized Lottie files (< 100KB each recommended)
2. Avoid multiple simultaneous complex animations
3. Use `loop={false}` for one-time animations to reduce load
4. Test on low-end Android devices (often worst performance)
5. Consider pre-rendering critical animations
**Warning signs:** Janky onboarding experience; FPS drops during story screens; slow loading

### Pitfall 7: Skip Button Hidden or Unclear
**What goes wrong:** Users abandon app because they can't skip lengthy onboarding
**Why it happens:** Designer prioritizes completion over user choice; skip button too small or unclear
**How to avoid:**
1. Always show skip button in top-right corner (standard position)
2. Make skip button visible on all onboarding screens
3. Use clear label: "Skip" not vague icons
4. Don't require scrolling or multiple taps to skip
5. Track skip rates; high rates indicate onboarding too long
**Warning signs:** High drop-off during onboarding; users force-close app during onboarding

### Pitfall 8: Anonymous User Abuse Prevention Not Implemented
**What goes wrong:** Bad actors create thousands of anonymous users, bloating database
**Why it happens:** No rate limiting or CAPTCHA on anonymous sign-in endpoint
**How to avoid:**
1. Enable CAPTCHA or Cloudflare Turnstile in Supabase dashboard for anonymous sign-ins
2. Use IP-based rate limiting (30/hour default, adjustable)
3. Implement automatic cleanup: delete anonymous users > 30 days old without purchases
4. Monitor anonymous user creation rates in dashboard
**Warning signs:** Sudden spike in auth.users table; many anonymous users never converted

## Code Examples

Verified patterns from official sources:

### Anonymous Authentication with Auto-Upgrade Post-Purchase
```typescript
// Source: https://supabase.com/docs/guides/auth/auth-anonymous
import { createClient } from '@supabase/supabase-js'
import Purchases from 'react-native-purchases'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

// 1. App Launch: Sign in anonymously if no session
export const initializeAuth = async () => {
  const { data: { session } } = await supabase.auth.getSession()

  if (!session) {
    const { data, error } = await supabase.auth.signInAnonymously()
    if (error) throw error
    return data.user
  }

  return session.user
}

// 2. After Purchase: Prompt for account creation
export const handlePostPurchaseConversion = async (email: string, provider?: 'google' | 'apple') => {
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) throw new Error('No user session')

  // Check if user is anonymous
  const isAnonymous = user.app_metadata?.is_anonymous
  if (!isAnonymous) {
    // Already permanent user
    return user
  }

  try {
    if (provider) {
      // OAuth conversion
      const { data, error } = await supabase.auth.linkIdentity({ provider })
      if (error) throw error

      // After OAuth completes, identify to RevenueCat
      const { data: { user: updatedUser } } = await supabase.auth.getUser()
      await Purchases.logIn(updatedUser.id)

      return updatedUser
    } else {
      // Email conversion
      const { data, error } = await supabase.auth.updateUser({ email })
      if (error) throw error

      // User needs to verify email before we can identify to RevenueCat
      // Show "Check your email" screen
      return data.user
    }
  } catch (error) {
    if (error.message.includes('email already exists')) {
      // Email belongs to existing user, need manual merge
      return await handleExistingUserMerge(email)
    }
    throw error
  }
}

// 3. Handle case where email already has an account
const handleExistingUserMerge = async (email: string) => {
  const { data: anonData } = await supabase.auth.getSession()
  const anonUserId = anonData.session?.user.id

  // Prompt user to sign in with existing account
  // After successful sign-in, reassign anonymous data

  // This would be called after user signs in:
  const reassignAnonymousData = async (existingUserId: string) => {
    // Reassign scans from anonymous user to existing user
    const { error } = await supabase
      .from('scans')
      .update({ user_id: existingUserId })
      .eq('user_id', anonUserId)

    if (error) throw error

    // Delete anonymous user (optional, or let cleanup job handle it)
    // Note: Can't delete auth.users directly, would need admin API

    // Identify to RevenueCat with existing user
    await Purchases.logIn(existingUserId)
  }

  return null // Returns null to indicate manual merge needed
}
```

### Restrictive RLS Policies for Anonymous Users
```sql
-- Source: https://supabase.com/docs/guides/auth/auth-anonymous
-- Users table: Allow viewing own profile
create policy "Users can view own profile"
on profiles for select
to authenticated
using ( (select auth.uid()) = id );

-- Scans table: Both anonymous and permanent can create/read own scans
create policy "Users can create scans"
on scans for insert
to authenticated
with check ( (select auth.uid()) = user_id );

create policy "Users can view own scans"
on scans for select
to authenticated
using ( (select auth.uid()) = user_id );

-- Only permanent users can share scans publicly
create policy "Only permanent users can publish scans"
on scans as restrictive for update
to authenticated
using (
  (select auth.uid()) = user_id
  and (select (auth.jwt()->>'is_anonymous')::boolean) is false
)
with check (
  (select auth.uid()) = user_id
  and (select (auth.jwt()->>'is_anonymous')::boolean) is false
);

-- Sharing table: Only permanent users can share
create policy "Only permanent users can create shares"
on scan_shares as restrictive for insert
to authenticated
with check (
  (select (auth.jwt()->>'is_anonymous')::boolean) is false
);

-- Important: Mark as "restrictive" to ensure is_anonymous check is enforced
-- even when combined with other permissive policies
```

### Onboarding Flow with Progress Indicator and Skip
```typescript
// Source: https://www.npmjs.com/package/react-native-onboarding-swiper
import Onboarding from 'react-native-onboarding-swiper'
import LottieView from 'lottie-react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'

const ONBOARDING_KEY = '@onboarding_complete'

export const OnboardingScreen = ({ navigation }) => {
  const handleDone = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true')
    navigation.replace('Main')
  }

  const handleSkip = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true')
    navigation.replace('Main')
  }

  return (
    <Onboarding
      onDone={handleDone}
      onSkip={handleSkip}
      showSkip={true}
      pages={[
        {
          backgroundColor: '#fff',
          image: (
            <LottieView
              source={require('./animations/smile-journey.json')}
              autoPlay
              loop
              style={{ width: 300, height: 300 }}
            />
          ),
          title: 'Track Your Smile Journey',
          subtitle: 'Scan your smile and watch your oral health improve over time',
        },
        {
          backgroundColor: '#f8f9fa',
          image: (
            <LottieView
              source={require('./animations/confidence.json')}
              autoPlay
              loop
              style={{ width: 300, height: 300 }}
            />
          ),
          title: 'Boost Your Confidence',
          subtitle: 'A great smile opens doors in dating, career, and social life',
        },
        {
          backgroundColor: '#fff',
          image: (
            <LottieView
              source={require('./animations/oral-health.json')}
              autoPlay
              loop
              style={{ width: 300, height: 300 }}
            />
          ),
          title: 'Improve Your Oral Health',
          subtitle: 'Get personalized recommendations to address dental concerns',
        },
        {
          backgroundColor: '#f8f9fa',
          image: (
            <LottieView
              source={require('./animations/best-smile.json')}
              autoPlay
              loop={false}
              style={{ width: 300, height: 300 }}
            />
          ),
          title: 'Ready to Unlock Your Best Smile?',
          subtitle: "Let's scan your smile - no account needed to start",
        },
      ]}
    />
  )
}

// Check onboarding status in root navigator
export const RootNavigator = () => {
  const [isOnboardingComplete, setIsOnboardingComplete] = useState(null)

  useEffect(() => {
    checkOnboarding()
  }, [])

  const checkOnboarding = async () => {
    const completed = await AsyncStorage.getItem(ONBOARDING_KEY)
    setIsOnboardingComplete(completed === 'true')
  }

  if (isOnboardingComplete === null) {
    return <LoadingScreen />
  }

  return (
    <Stack.Navigator>
      {!isOnboardingComplete ? (
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      ) : (
        <Stack.Screen name="Main" component={MainTabNavigator} />
      )}
    </Stack.Navigator>
  )
}
```

### Interactive Quiz with Gestures
```typescript
// Source: https://blog.logrocket.com/react-native-gesture-handler-tutorial-examples/
import { GestureDetector, Gesture } from 'react-native-gesture-handler'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'

type QuizOption = {
  id: string
  text: string
  icon?: string
}

export const QuizQuestion = ({ question, options, onSelect }) => {
  const [selected, setSelected] = useState<string | null>(null)

  const renderOption = (option: QuizOption) => {
    const scale = useSharedValue(1)

    const tap = Gesture.Tap()
      .onBegin(() => {
        scale.value = withSpring(0.95)
      })
      .onFinalize(() => {
        scale.value = withSpring(1)
        setSelected(option.id)
        onSelect(option.id)
      })

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
    }))

    return (
      <GestureDetector gesture={tap} key={option.id}>
        <Animated.View style={[styles.option, animatedStyle]}>
          {option.icon && <Text style={styles.icon}>{option.icon}</Text>}
          <Text style={styles.optionText}>{option.text}</Text>
          {selected === option.id && <CheckIcon />}
        </Animated.View>
      </GestureDetector>
    )
  }

  return (
    <View style={styles.container}>
      <Text style={styles.question}>{question}</Text>
      <View style={styles.options}>
        {options.map(renderOption)}
      </View>
    </View>
  )
}

// Example quiz flow:
const PersonalizationQuiz = ({ onComplete }) => {
  const [answers, setAnswers] = useState({})

  const questions = [
    {
      id: 'goal',
      question: 'What is your main smile goal?',
      options: [
        { id: 'whiter', text: 'Whiter teeth', icon: '✨' },
        { id: 'straighter', text: 'Straighter teeth', icon: '📏' },
        { id: 'healthier', text: 'Healthier gums', icon: '🦷' },
        { id: 'confidence', text: 'More confidence', icon: '😊' },
      ],
    },
    {
      id: 'concerns',
      question: 'Any specific concerns?',
      options: [
        { id: 'stains', text: 'Staining/discoloration', icon: '☕' },
        { id: 'gaps', text: 'Gaps between teeth', icon: '〰️' },
        { id: 'crooked', text: 'Crooked teeth', icon: '🦷' },
        { id: 'gums', text: 'Gum issues', icon: '🩸' },
      ],
    },
    // Add 2-3 more questions
  ]

  // Show progress indicator: "Question 2 of 4"
  // Allow swiping between questions
  // Save answers to user metadata or separate table
}
```

### Permission Primer Component
```typescript
// Source: React Native push notification best practices
import { Modal, View, Text, Button } from 'react-native'
import * as Notifications from 'expo-notifications'

type PermissionPrimerProps = {
  visible: boolean
  onAccept: () => void
  onDecline: () => void
}

export const PushPermissionPrimer = ({ visible, onAccept, onDecline }: PermissionPrimerProps) => {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <Text style={styles.icon}>🔔</Text>
          <Text style={styles.title}>Stay On Track With Your Smile Goals</Text>
          <Text style={styles.description}>
            Get helpful reminders to:
            {'\n'}• Track your smile progress weekly
            {'\n'}• Complete follow-up scans
            {'\n'}• Learn tips to improve your score
          </Text>
          <Button title="Enable Notifications" onPress={onAccept} />
          <Button title="Not Now" onPress={onDecline} color="gray" />
        </View>
      </View>
    </Modal>
  )
}

// Usage in onboarding flow or after first scan:
export const useNotificationPermission = () => {
  const [showPrimer, setShowPrimer] = useState(false)

  const requestPermission = async () => {
    const { status: existingStatus } = await Notifications.getPermissionsAsync()

    if (existingStatus === 'granted') return true
    if (existingStatus === 'denied') {
      // Guide to settings
      Alert.alert(
        'Notifications Disabled',
        'To receive scan reminders, enable notifications in Settings',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ]
      )
      return false
    }

    // Show primer first
    setShowPrimer(true)
  }

  const handlePrimerAccept = async () => {
    setShowPrimer(false)
    const { status } = await Notifications.requestPermissionsAsync()
    return status === 'granted'
  }

  return { showPrimer, setShowPrimer, requestPermission, handlePrimerAccept }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Force account before value | Anonymous auth with post-value conversion | 2020+ (mobile UX shift) | Higher activation rates, users see value first, lower drop-off |
| Manual OAuth + custom tokens | Built-in anonymous auth with identity linking | 2023 (Supabase feature) | Simpler implementation, automatic migration, secure by default |
| Custom onboarding from scratch | Component libraries with Lottie | 2024+ (design maturity) | Faster development, designer-friendly, higher polish |
| Request permissions immediately | Permission primers before system dialog | 2021+ (iOS 14 impact) | Higher opt-in rates, better UX, less user frustration |
| Native paywall implementation | RevenueCat Paywalls with remote config | 2022+ (RevenueCat feature) | A/B testing without releases, faster iteration |
| Static onboarding content | AI-driven personalization (emerging) | 2026 (current trend) | Adaptive content based on behavior, higher completion rates |

**Deprecated/outdated:**
- **Firebase Anonymous Auth in React Native:** Supabase provides better RLS integration and simpler API
- **react-native-app-intro-slider:** Archived, use react-native-onboarding-swiper or @blazejkustra alternative
- **Manual permission checking per platform:** Expo's permission API abstracts platform differences
- **Lottie-react-native v5 and below:** Use v6+ for new architecture support and better Expo compatibility

## Open Questions

Things that couldn't be fully resolved:

1. **Quiz Data Storage Strategy**
   - What we know: User responses need persistence for personalization
   - What's unclear: Store in Supabase user_metadata (limited size) vs. separate quiz_responses table vs. local-only
   - Recommendation: Use separate table for flexibility; link to user_id; query on results screen. User_metadata good for 2-3 simple fields only.

2. **Optimal Onboarding Length**
   - What we know: 2026 best practices suggest 5-7 steps maximum, users drop off after that
   - What's unclear: For SmileScore specifically, is 3-4 story screens + quiz (total ~7-8 screens) too long?
   - Recommendation: A/B test two versions: (1) minimal 3 story + skip quiz, (2) full 4 story + required quiz. Track completion and scan rates.

3. **Anonymous User Cleanup Timing**
   - What we know: Should delete old anonymous users to prevent DB bloat; Supabase doesn't auto-cleanup
   - What's unclear: Optimal retention period (7 days? 30 days? 90 days?); risk of deleting users mid-conversion
   - Recommendation: Start with 30 days (Supabase example), add flag for "has_purchase" to prevent deletion, schedule daily cron job via pg_cron

4. **Teaser Result Content**
   - What we know: Should show partial analysis to create desire for full results
   - What's unclear: What metrics to show vs. hide? Show score but hide recommendations? Show categories without details?
   - Recommendation: Show overall score + 1-2 top insights with "Unlock full analysis to see 8+ personalized recommendations" CTA. A/B test teaser vs. no teaser.

5. **RevenueCat Identification Timing**
   - What we know: Should call Purchases.logIn() after Supabase user is permanent
   - What's unclear: If email verification is async (user hasn't clicked link yet), when exactly to identify?
   - Recommendation: Identify immediately after OAuth link completes. For email, wait for email_confirmed event via webhook or check on app open. Don't block UX waiting for email verification.

## Sources

### Primary (HIGH confidence)
- [Supabase Anonymous Sign-Ins Documentation](https://supabase.com/docs/guides/auth/auth-anonymous) - Anonymous auth patterns, identity linking
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) - RLS performance and is_anonymous patterns
- [Expo Lottie Documentation v53](https://docs.expo.dev/versions/v53.0.0/sdk/lottie/) - Current Lottie implementation with Expo
- [RevenueCat Identifying Customers](https://www.revenuecat.com/docs/customers/identifying-customers) - Anonymous user aliasing
- [RevenueCat Expo Installation](https://www.revenuecat.com/docs/getting-started/installation/expo) - React Native Purchases with Expo
- [Expo Router Authentication Guide](https://docs.expo.dev/router/advanced/authentication/) - Protected routes and auth flows

### Secondary (MEDIUM confidence)
- [React Native Onboarding Swiper npm](https://www.npmjs.com/package/react-native-onboarding-swiper) - Skip button, progress indicators
- [@blazejkustra/react-native-onboarding npm](https://www.npmjs.com/package/@blazejkustra/react-native-onboarding) - Alternative onboarding library
- [React Native Gesture Handler LogRocket Guide](https://blog.logrocket.com/react-native-gesture-handler-tutorial-examples/) - Tap and swipe gestures
- [LottieFiles React Native Tutorial](https://lottiefiles.com/tutorials/dev/how-to-add-lottie-animations-in-react-native-expo:-a-step-by-step-guide-qUoEINqKyCc) - Verified with Expo 53 compatibility
- [React Native App Onboarding 2026 Guide](https://vocal.media/01/react-native-app-onboarding-walkthroughs-and-tooltips-2026) - Current best practices and trends

### Tertiary (LOW confidence - general best practices)
- Various WebSearch results on permission primers - General pattern confirmed across multiple sources but no single authoritative doc
- RevenueCat community forums on anonymous users - Real-world usage patterns but not official documentation
- Multiple React Native onboarding articles - Convergent best practices (skip buttons, progress indicators, < 7 steps)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All libraries verified via official docs, npm, and Expo compatibility
- Architecture: HIGH - Patterns from Supabase official docs, RevenueCat docs, confirmed with package versions
- Pitfalls: MEDIUM-HIGH - Based on official warnings (Supabase RLS cautions) and common community issues, but some inferred from general patterns

**Research date:** 2026-01-27
**Valid until:** 2026-02-27 (30 days) - Libraries are stable; onboarding best practices evolve slowly; revalidate if major Expo SDK update (54 → 55+)

**Tech stack confirmed:**
- Expo SDK: 54.0.25 (installed)
- React Native: 0.81.5 (installed)
- Supabase JS: 2.83.0 (installed)
- RevenueCat: 8.2.0 (installed)
- Expo Notifications: 0.32.13 (installed)
- React Native Reanimated: 4.1.1 (installed)
- Moti: 0.30.0 (installed)
- Need to add: lottie-react-native, react-native-onboarding-swiper (or alternative)
