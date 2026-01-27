# Technology Stack Research

**Project:** SmileScore Mobile App Improvements
**Researched:** 2026-01-26
**Confidence:** HIGH

## Executive Summary

This research covers the 2026 stack for migrating from Vercel serverless to Supabase edge functions, implementing working push notifications, building immersive animated onboarding, and creating categorized analysis UI for SmileScore.

**Key Findings:**
- Supabase Edge Functions (Deno 2.1) replace Vercel API routes for unified backend
- expo-notifications requires FCM v1 credentials and development builds (not Expo Go)
- Moti + Reanimated 3 provide declarative animations for onboarding
- Lottie adds designer-friendly vector animations for polish

## Recommended Stack

### Backend Migration: Vercel → Supabase

| Technology | Version | Purpose | Why Recommended | Confidence |
|------------|---------|---------|-----------------|------------|
| Supabase Edge Functions | Deno 2.1 | Backend API, webhooks, AI orchestration | Single platform for DB + Auth + Functions, global edge deployment, TypeScript-first | HIGH |
| @supabase/supabase-js | 2.x | Client SDK for React Native + Next.js | Official client, RLS integration, unified API across platforms | HIGH |
| expo-sqlite | Latest | Local session persistence in Expo | Required for auth session storage in React Native | HIGH |

**Why Migrate from Vercel:**
- **Unified platform**: Database, auth, storage, and functions in one place
- **Edge performance**: Functions deploy globally with minimal cold starts
- **Direct DB access**: RLS policies enable secure client-side queries
- **Cost efficiency**: Single platform billing vs. Vercel + Supabase

**Migration Note:** Vercel uses Node.js runtime while Supabase uses Deno. Cannot deploy Supabase edge functions via Vercel. Recommended approach: exclude `supabase/` folder from Vercel tsconfig, deploy edge functions separately via Supabase CLI.

### Push Notifications (Mobile + Web)

| Technology | Version | Purpose | Why Recommended | Confidence |
|------------|---------|---------|-----------------|------------|
| expo-notifications | 0.28.15+ | Mobile push notifications (iOS + Android) | Official Expo solution, handles FCM/APNs complexity, unified API | HIGH |
| expo-device | Latest | Device type detection | Required for expo-notifications setup, prevents emulator errors | HIGH |
| expo-constants | Latest | Project ID retrieval | Required for FCM v1 token attribution | HIGH |
| Firebase (FCM v1) | v1 API | Android push delivery | Required (FCM legacy shut down Sept 2024), current standard | HIGH |

**Critical Configuration Requirements:**

1. **FCM v1 Migration Complete**: FCM legacy API shut down September 8, 2024. MUST use FCM v1.
2. **Development Build Required**: Push notifications unavailable in Expo Go on Android from SDK 53+
3. **Real Device Testing**: Push notifications not supported on emulators/simulators
4. **Config Plugin**: Add `"expo-notifications"` to app.json plugins array
5. **Project ID**: Must configure `projectId` in app.json/expo.constants or token attribution fails

**Known Issues to Avoid:**
- Android 12+ requires `SCHEDULE_EXACT_ALARM` permission for scheduled notifications
- iOS requires expo-notifications config plugin (undocumented breaking change in recent versions)
- Android channels ignored when app backgrounded (notifications fall into "Miscellaneous")
- Preview builds fail if Project ID not properly configured

**Web Push Notes:**
- `expo-notifications` does NOT support web push
- For web notifications, use separate solution (standard Web Push API or service like OneSignal)
- Current `web-push` library in project is incompatible with expo-notifications

### Animation Stack

| Technology | Version | Purpose | Why Recommended | Confidence |
|------------|---------|---------|-----------------|------------|
| react-native-reanimated | 3.19.5 | Core animation engine | Industry standard, 60fps native thread animations, gesture support | HIGH |
| moti | 0.30.0 | Declarative animation API | Built on Reanimated 3, Framer Motion-like DX, reduces boilerplate 80% | HIGH |
| lottie-react-native | 6.x | Designer-made vector animations | After Effects export, lightweight, scales infinitely, polish factor | HIGH |

**Animation Strategy:**

**Use Moti for:**
- Mount/unmount animations (fade in/out, slide in/out)
- State-based transitions (theme changes, tab switches)
- Onboarding flow transitions
- Simple gesture interactions

**Use Reanimated directly for:**
- Complex gesture sequences (drag-to-dismiss, swipe actions)
- Chained animations with callbacks
- Performance-critical scroll animations
- Granular control over animation timing

**Use Lottie for:**
- Splash screens and loading states
- Onboarding illustrations
- Celebration animations (smile score improvements)
- Branded motion graphics

**Why This Combination:**
- Moti provides 80% of animation needs with 20% of code complexity
- Reanimated handles edge cases where Moti abstraction breaks down
- Lottie enables designers to own animation creation (no engineer bottleneck)

**Version Notes:**
- Moti 0.30.0 (last stable ~1 year ago, mature and stable)
- Moti powered by Reanimated 3 (not Reanimated 4 which requires New Architecture)
- Reanimated 3.19.5 supports old architecture (compatible with Expo 54 + RN 0.81)

### Onboarding Libraries

| Library | Version | Purpose | When to Use | Confidence |
|---------|---------|---------|-------------|------------|
| @blazejkustra/react-native-onboarding | Latest | Pre-built onboarding flow | Quick MVP, standard patterns | MEDIUM |
| react-native-app-onboard | Latest | Customizable onboarding with animations | More control than blazejkustra | MEDIUM |
| Custom with Moti + Reanimated | N/A | Fully custom onboarding | Brand-specific UX, full design control | HIGH |

**Recommendation:** Build custom onboarding with Moti + Reanimated
- SmileScore has specific brand requirements (oral hygiene UI patterns)
- Pre-built libraries constrain animation creativity
- Moti makes custom flows easy enough to justify
- Full control over categorized analysis UI integration

### Supabase Client Configuration

| Package | Version | Purpose | Required Config | Confidence |
|---------|---------|---------|-----------------|------------|
| @supabase/supabase-js | 2.x | Client library | API URL, anon key, localStorage | HIGH |

**Critical Configuration:**
```typescript
// React Native (Expo)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false, // Important for React Native
    },
  }
);
```

**RLS Best Practices:**
- ALWAYS enable RLS on production tables
- Use anon key in client (safe with RLS enabled)
- NEVER expose service_role key in client code
- Keep policies simple (complex joins slow queries)
- Test policies by connecting as different user types

## Installation Guide

### 1. Supabase Edge Functions Setup

```bash
# Install Supabase CLI globally
npm install -g supabase

# Initialize Supabase in project
supabase init

# Create edge function
supabase functions new [function-name]

# Test locally
supabase functions serve

# Deploy to edge
supabase functions deploy [function-name]
```

**Entry Point Pattern (Deno.serve):**
```typescript
Deno.serve(async (req) => {
  // Function logic here
  return new Response(
    JSON.stringify(data),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
```

**Deprecated Pattern (DO NOT USE):**
```typescript
import { serve } from 'std/http/server.ts'; // ❌ DEPRECATED
```

### 2. Expo Notifications Setup

```bash
# Install required packages
npx expo install expo-notifications expo-device expo-constants

# Build with credentials (EAS Build)
eas build --platform android
eas build --platform ios
```

**app.json Configuration:**
```json
{
  "expo": {
    "plugins": [
      "expo-notifications"
    ],
    "extra": {
      "eas": {
        "projectId": "YOUR_PROJECT_ID"
      }
    }
  }
}
```

**Notification Handler Setup:**
```typescript
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});
```

### 3. Animation Libraries Setup

```bash
# Install animation stack
npx expo install react-native-reanimated moti lottie-react-native

# Reanimated 3 requires babel plugin
```

**babel.config.js:**
```javascript
module.exports = {
  presets: ['babel-preset-expo'],
  plugins: ['react-native-reanimated/plugin'], // Must be last
};
```

### 4. Supabase Client Setup

```bash
# React Native dependencies
npx expo install @supabase/supabase-js @react-native-async-storage/async-storage

# Next.js dependencies (if keeping Next.js for web)
npm install @supabase/supabase-js
```

## Alternatives Considered

| Category | Recommended | Alternative | When to Use Alternative | Confidence |
|----------|-------------|-------------|-------------------------|------------|
| Backend | Supabase Edge Functions | Keep Vercel API routes | If Next.js SSR/ISR critical for web app | HIGH |
| Push Notifications | expo-notifications | OneSignal, Firebase directly | Need web push support, complex segmentation | MEDIUM |
| Animations | Moti + Reanimated | React Native Animated | Legacy codebase, simple opacity/translation only | HIGH |
| Vector Animations | Lottie | Rive | Interactive animations, gaming-like UX | LOW |
| Onboarding Library | Custom (Moti/Reanimated) | Pre-built library | MVP speed > brand differentiation | MEDIUM |

## What NOT to Use

| Avoid | Why | Use Instead | Confidence |
|-------|-----|-------------|------------|
| `import { serve }` in edge functions | Deprecated in favor of Deno.serve | `Deno.serve(async (req) => {})` | HIGH |
| FCM Legacy API | Shut down September 8, 2024 | FCM v1 with service account key | HIGH |
| Expo Go for push testing | Push notifications unavailable SDK 53+ | Development build via `eas build` | HIGH |
| web-push with expo-notifications | Incompatible, different platforms | Separate web push solution for web app | HIGH |
| Reanimated 4 | Requires New Architecture (not in Expo 54) | Reanimated 3.x (stable, compatible) | HIGH |
| React Native Animated API | Lower performance, no gesture support | Reanimated 3 for all animations | MEDIUM |
| node_modules in edge functions | Node.js APIs not supported in Deno | Use Deno-compatible packages (jsr:) | HIGH |

## Stack Patterns by Use Case

### Pattern 1: Mobile-First with Web Admin

**Current SmileScore Architecture:**
- Mobile: Expo + React Native
- Web: Next.js 16 on Vercel
- Backend: Supabase (DB + Auth) + Vercel API routes

**Recommended 2026 Architecture:**
- Mobile: Expo + React Native + Supabase client
- Web: Next.js 16 on Vercel + Supabase client
- Backend: Supabase Edge Functions ONLY (remove Vercel API routes)

**Why:**
- Unified backend reduces complexity
- RLS policies secure both mobile and web
- Edge functions faster for mobile users globally
- Next.js still valuable for SEO/marketing pages

### Pattern 2: Push Notification Flow

**Mobile (expo-notifications):**
1. Request permission → `Notifications.requestPermissionsAsync()`
2. Get Expo push token → `Notifications.getExpoPushTokenAsync({ projectId })`
3. Store token in Supabase via edge function
4. Send notifications via Expo Push API from edge function

**Web (separate solution):**
- Use Web Push API or OneSignal
- Store web push subscription in Supabase
- Send via edge function calling Web Push service

**DO NOT:** Try to use expo-notifications for web (unsupported)

### Pattern 3: Onboarding Animation Complexity

**Simple screens (use Moti):**
```typescript
import { MotiView } from 'moti';

<MotiView
  from={{ opacity: 0, translateY: 50 }}
  animate={{ opacity: 1, translateY: 0 }}
  transition={{ type: 'timing', duration: 500 }}
/>
```

**Complex gestures (use Reanimated):**
```typescript
import { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

const panGesture = Gesture.Pan()
  .onUpdate((e) => {
    translateX.value = e.translationX;
  })
  .onEnd(() => {
    translateX.value = withSpring(0);
  });
```

**Designer animations (use Lottie):**
```typescript
import LottieView from 'lottie-react-native';

<LottieView
  source={require('./animations/smile-celebration.json')}
  autoPlay
  loop={false}
/>
```

## Version Compatibility Matrix

| Package | Version | Compatible With | Notes |
|---------|---------|-----------------|-------|
| expo | 54.0.x | React Native 0.81, React 19 | SDK 55 beta available, drops Legacy Architecture |
| react-native-reanimated | 3.19.5 | Expo 54, RN 0.81 | Reanimated 4 requires New Architecture |
| moti | 0.30.0 | Reanimated 3.x | Powered by Reanimated 3, not 4 |
| expo-notifications | 0.28.15+ | Expo 54, FCM v1 | Requires dev build on Android SDK 53+ |
| lottie-react-native | 6.x | React 19, RN 0.78+, Expo 53+ | Breaking changes in v6, check migration guide |
| @supabase/supabase-js | 2.x | React Native, Next.js, Deno | Platform-agnostic client |
| Supabase Edge Functions | Deno 2.1 | TypeScript, WASM | Updated Dec 2025, current as of Jan 2026 |

**Critical Incompatibilities:**
- Deno (Supabase) vs Node.js (Vercel) - cannot deploy edge functions via Vercel
- expo-notifications (mobile only) vs web-push (web only) - separate implementations required
- Reanimated 4 (New Arch) vs Expo 54 (Legacy Arch) - stay on Reanimated 3

## Migration Sequence

### Phase 1: Supabase Edge Functions Migration
1. Create Supabase project (already done)
2. Initialize Supabase CLI in repo
3. Migrate Vercel API routes to edge functions one-by-one
4. Update clients to call `supabase.functions.invoke()`
5. Test with local Supabase dev server
6. Deploy edge functions to Supabase
7. Remove Vercel API routes after validation

### Phase 2: Push Notifications Fix
1. Upgrade to expo-notifications 0.28.15+
2. Set up FCM v1 credentials in Firebase Console
3. Upload FCM service account key to EAS
4. Add expo-notifications plugin to app.json
5. Create development build via `eas build`
6. Implement permission flow + token storage
7. Create edge function for sending notifications
8. Test on physical devices (Android + iOS)

### Phase 3: Animated Onboarding
1. Install Reanimated 3, Moti, Lottie
2. Configure babel.config.js for Reanimated plugin
3. Design onboarding screens (sketch/Figma)
4. Build screens with Moti for transitions
5. Add Lottie animations from designer
6. Implement gesture controls with Reanimated (if needed)
7. Add AsyncStorage for "onboarding complete" flag

### Phase 4: Categorized Analysis UI
1. Design category components (reusable)
2. Implement scroll animations with Reanimated/Moti
3. Add Lottie micro-interactions (category icons, transitions)
4. Connect to Supabase via RLS-secured queries
5. Test animation performance (maintain 60fps)

## Sources

**Supabase Edge Functions:**
- [Supabase Edge Functions Documentation](https://supabase.com/docs/guides/functions) - Official docs, HIGH confidence
- [Edge Functions Quickstart Guide](https://supabase.com/docs/guides/functions/quickstart) - Setup patterns, HIGH confidence
- [Supabase Edge Functions: Deno 2.1 Update](https://supabase.com/blog/supabase-edge-functions-deploy-dashboard-deno-2-1) - Current version info, HIGH confidence
- [Supabase Edge Runtime GitHub](https://github.com/supabase/edge-runtime) - Architecture details, MEDIUM confidence

**Expo Notifications:**
- [Expo Push Notifications Overview](https://docs.expo.dev/push-notifications/overview/) - Official docs, HIGH confidence
- [Expo Push Notifications Setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) - Configuration guide, HIGH confidence
- [FCM v1 Migration Deadline](https://expo.dev/blog/fcm-v1-migration-deadline-changed-to-july-20th) - Critical timeline, HIGH confidence
- [Expo Notifications Troubleshooting](https://docs.expo.dev/push-notifications/faq/) - Common issues, HIGH confidence
- [Making Expo Notifications Actually Work](https://medium.com/@gligor99/making-expo-notifications-actually-work-even-on-android-12-and-ios-206ff632a845) - Real-world fixes, MEDIUM confidence

**Animation Stack:**
- [React Native Reanimated Documentation](https://docs.swmansion.com/react-native-reanimated/) - Official docs, HIGH confidence
- [Moti Documentation](https://moti.fyi/) - Official docs, HIGH confidence
- [Moti vs Reanimated Comparison](https://moti.fyi/reanimated) - Official comparison, HIGH confidence
- [Lottie React Native NPM](https://www.npmjs.com/package/lottie-react-native) - Version info, HIGH confidence
- [Lottie React Native GitHub Releases](https://github.com/lottie-react-native/lottie-react-native/releases) - Changelog, HIGH confidence

**Supabase Integration:**
- [Using Supabase with Expo](https://docs.expo.dev/guides/using-supabase/) - Official integration guide, HIGH confidence
- [Supabase RLS Best Practices](https://www.leanware.co/insights/supabase-best-practices) - Security patterns, MEDIUM confidence
- [Supabase JavaScript Client Reference](https://supabase.com/docs/reference/javascript/functions-invoke) - API docs, HIGH confidence

**Platform Compatibility:**
- [Expo SDK 54 Changelog](https://expo.dev/changelog/sdk-54) - Version details, HIGH confidence
- [Reanimated Compatibility Table](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/) - Version matrix, HIGH confidence
- [Next.js 16 Release Notes](https://nextjs.org/blog/next-16) - Edge runtime changes, HIGH confidence

---
*Stack research for: SmileScore Mobile App Improvements*
*Researched: 2026-01-26*
*Confidence: HIGH (verified via official documentation + Context7)*
