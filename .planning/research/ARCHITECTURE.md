# Architecture Research: Vercel to Supabase Migration

**Domain:** Mobile/Web SaaS Application - Backend Migration
**Researched:** 2026-01-26
**Confidence:** HIGH

## Migration Overview

### Current Architecture (Vercel-Based)

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Applications                      │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐        │
│  │ Mobile  │  │  Web    │  │ Expo    │  │ Stripe  │        │
│  │  App    │  │  App    │  │  Push   │  │Webhooks │        │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘        │
│       │            │            │            │              │
├───────┴────────────┴────────────┴────────────┴──────────────┤
│                   Vercel API Routes (Next.js)                │
│                     30+ route handlers                       │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────┐    │
│  │         Business Logic Layer (Node.js)              │    │
│  │  • OpenAI Vision API calls                          │    │
│  │  • Stripe payment processing                        │    │
│  │  • RevenueCat webhook handling                      │    │
│  │  • Push notification delivery                       │    │
│  │  • Analysis processing (60s timeout)                │    │
│  └─────────────────────────────────────────────────────┘    │
├─────────────────────────────────────────────────────────────┤
│                    Supabase (Database Only)                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                   │
│  │PostgreSQL│  │   Auth   │  │ Storage  │                   │
│  └──────────┘  └──────────┘  └──────────┘                   │
└─────────────────────────────────────────────────────────────┘
```

**Current pain points:**
- 30+ API routes scattered across Vercel
- Service role client bypasses RLS everywhere
- Complex authentication handling (Bearer tokens + cookies)
- Vercel-specific APIs (waitUntil, after)
- 4.5MB request size limits
- No direct database access from mobile
- CORS complexity for mobile apps

### Target Architecture (Supabase-Native)

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Applications                      │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐        │
│  │ Mobile  │  │  Web    │  │ Expo    │  │ Stripe  │        │
│  │  App    │  │  App    │  │  Push   │  │Webhooks │        │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘        │
│       │            │            │            │              │
│       │            │            │            │              │
│  ┌────▼────────────▼────────────▼────────────▼────┐        │
│  │         Supabase Edge Functions (Deno)         │        │
│  │  • 3-5 functions (grouped by domain)           │        │
│  │  • Internal routing (Hono/Express)             │        │
│  │  • EdgeRuntime.waitUntil() for background     │        │
│  └────────────────┬───────────────────────────────┘        │
│                   │                                         │
├───────────────────┴─────────────────────────────────────────┤
│                    Supabase Platform                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │
│  │PostgreSQL│  │   Auth   │  │ Storage  │  │Webhooks  │    │
│  │   +RLS   │  │          │  │   +RLS   │  │          │    │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘    │
└─────────────────────────────────────────────────────────────┘
            │
            ▼
   ┌────────────────┐
   │  Vercel (Web)  │
   │  Static Only   │
   └────────────────┘
```

**Architectural improvements:**
- Direct RLS-secured database access from clients
- Edge functions only for privileged operations
- Unified authentication (no manual token parsing)
- Database webhooks replace API polling
- Reduced request chain (2 hops vs 3)
- Smaller attack surface

## Component Responsibilities

| Component | Current Responsibility | Target Responsibility | Migration Complexity |
|-----------|------------------------|----------------------|---------------------|
| **Mobile App** | API consumer only, no direct DB | Direct DB reads via RLS, Edge Functions for writes | **Medium** - Add Supabase client, refactor API calls |
| **Web App** | API consumer + Next.js server | Static site + direct DB reads, Edge Functions for writes | **Low** - Already has Supabase client |
| **Vercel** | 30+ API routes, business logic | Static hosting only (optional) | **High** - Full migration |
| **Supabase Edge Functions** | None | Privileged operations, webhooks, background jobs | **High** - New implementation |
| **Supabase Database** | Storage only, bypassed by service role | Primary data layer with RLS enforcement | **Medium** - Add comprehensive RLS policies |
| **Supabase Storage** | File storage with weak RLS | Secure storage with proper RLS | **Low** - Policy tightening |

## Recommended Project Structure

### Supabase Functions Structure

```
supabase/
├── functions/
│   ├── _shared/              # Shared utilities across functions
│   │   ├── auth.ts          # Auth helpers (getUser, requireAuth)
│   │   ├── cors.ts          # CORS configuration
│   │   ├── errors.ts        # Standard error responses
│   │   ├── openai.ts        # OpenAI client setup
│   │   ├── stripe.ts        # Stripe client setup
│   │   ├── expo.ts          # Expo push notification helpers
│   │   └── supabase.ts      # Supabase client factory
│   │
│   ├── analysis/            # Analysis processing
│   │   ├── index.ts         # Main handler (Deno.serve)
│   │   ├── routes.ts        # Internal routing (Hono)
│   │   └── processor.ts     # Background processing logic
│   │
│   ├── webhooks/            # External webhook handlers
│   │   ├── index.ts         # Main handler
│   │   ├── stripe.ts        # Stripe webhook processing
│   │   └── revenuecat.ts    # RevenueCat webhook processing
│   │
│   ├── notifications/       # Push notification system
│   │   ├── index.ts         # Main handler
│   │   ├── expo.ts          # Expo push delivery
│   │   └── scheduler.ts     # Notification scheduling
│   │
│   ├── subscriptions/       # Subscription management
│   │   ├── index.ts         # Main handler
│   │   └── routes.ts        # Checkout, portal, verify
│   │
│   └── admin/               # Admin operations
│       ├── index.ts         # Main handler
│       └── operations.ts    # Grant subscription, payouts
│
├── migrations/              # Database migrations (already exist)
│   └── [existing migrations]
│
└── seed.sql                 # Seed data
```

### Structure Rationale

- **_shared/**: Common code prevents duplication, follows Supabase convention (imports with relative paths)
- **Domain grouping**: 3-5 functions vs 30+ routes reduces cold starts and improves organization
- **Internal routing**: Each function handles multiple related endpoints using Hono router
- **Separation of concerns**: Webhooks isolated from user-facing functions for security

## Architectural Patterns

### Pattern 1: RLS-First Data Access

**What:** Clients access database directly through Supabase client with RLS policies enforcing security

**When to use:** All user data reads, most user data writes

**Trade-offs:**
- **Pro:** No API layer needed, automatic security, reduces latency
- **Pro:** Real-time subscriptions built-in
- **Con:** Complex authorization moves to SQL policies
- **Con:** Testing requires understanding RLS behavior

**Example:**
```typescript
// BEFORE (Vercel API route)
const response = await fetch('/api/analyses/create', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: JSON.stringify({ photos_data })
});

// AFTER (Direct RLS-secured access)
const { data, error } = await supabase
  .from('analyses')
  .insert({
    user_id: user.id,  // RLS policy validates this matches auth.uid()
    photo_url,
    status: 'processing'
  })
  .select()
  .single();
```

**RLS Policy:**
```sql
CREATE POLICY "Users can insert their own analyses"
    ON public.analyses FOR INSERT
    WITH CHECK (
        (SELECT auth.uid()) = user_id  -- Wrapped for performance
    );
```

### Pattern 2: Edge Functions for Privileged Operations

**What:** Use edge functions ONLY for operations requiring service-level access (OpenAI, Stripe, admin actions)

**When to use:**
- External API calls (OpenAI, Stripe)
- Background processing (analysis, notifications)
- Admin operations (grant subscription)
- Webhook handlers

**Trade-offs:**
- **Pro:** Clear separation between user and system operations
- **Pro:** Secrets stay server-side
- **Con:** Additional deployment step vs direct DB access

**Example:**
```typescript
// supabase/functions/analysis/index.ts
Deno.serve(async (req) => {
  const { data: { user }, error } = await supabase.auth.getUser(
    req.headers.get('Authorization')?.replace('Bearer ', '')
  );

  if (error || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401
    });
  }

  // Service-level operation: Call OpenAI
  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [...],
  });

  // Update with service role (bypasses RLS for system updates)
  await supabase.from('analyses').update({
    score, summary, recommendations
  }).eq('id', analysisId);

  return new Response(JSON.stringify({ success: true }), { status: 200 });
});
```

### Pattern 3: Database Webhooks for Event-Driven Architecture

**What:** Trigger edge functions automatically when database events occur (INSERT, UPDATE, DELETE)

**When to use:**
- Send notification after analysis completes
- Calculate commissions when subscription created
- Schedule follow-up tasks

**Trade-offs:**
- **Pro:** Decouples event producers from consumers
- **Pro:** Automatic retries and error handling
- **Con:** Debugging async flows is harder
- **Con:** Watch for infinite loops (trigger → update → trigger)

**Example:**
```sql
-- Database webhook configuration (Supabase Dashboard)
-- Trigger: analyses table, event: UPDATE
-- Condition: status = 'completed'
-- Function: notifications/send
```

```typescript
// supabase/functions/notifications/index.ts
Deno.serve(async (req) => {
  const { record } = await req.json(); // Webhook payload

  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', record.user_id)
    .single();

  if (profile?.push_token) {
    await sendExpoPush(profile.push_token, {
      title: 'Analysis Complete!',
      body: `Your SmileScore is ${record.score}`,
    });
  }

  return new Response(JSON.stringify({ success: true }), { status: 200 });
});
```

### Pattern 4: Background Tasks with EdgeRuntime.waitUntil()

**What:** Process long-running tasks without blocking HTTP response

**When to use:**
- AI analysis (can take 30-60s)
- Batch notifications
- Analytics/logging

**Trade-offs:**
- **Pro:** Fast API response, better UX
- **Pro:** Works within edge function timeout limits
- **Con:** Errors don't reach client, need monitoring

**Example:**
```typescript
Deno.serve(async (req) => {
  // Create analysis record immediately
  const { data: analysis } = await supabase
    .from('analyses')
    .insert({ user_id, status: 'processing' })
    .select()
    .single();

  // Process in background
  EdgeRuntime.waitUntil(
    (async () => {
      try {
        const result = await openai.chat.completions.create({...});
        await supabase.from('analyses').update({
          status: 'completed',
          score: result.score,
        }).eq('id', analysis.id);
      } catch (error) {
        await supabase.from('analyses').update({
          status: 'failed',
          error_message: error.message,
        }).eq('id', analysis.id);
      }
    })()
  );

  // Return immediately
  return new Response(JSON.stringify(analysis), { status: 202 });
});
```

### Pattern 5: Internal Routing for Grouped Endpoints

**What:** Single edge function handles multiple routes using Hono/Express router

**When to use:** Related endpoints (all subscription operations, all notification operations)

**Trade-offs:**
- **Pro:** Fewer cold starts (one function vs multiple)
- **Pro:** Shared middleware and utilities
- **Con:** Function becomes larger bundle
- **Con:** All routes must share same prefix

**Example:**
```typescript
// supabase/functions/subscriptions/index.ts
import { Hono } from 'https://deno.land/x/hono@v3.11.7/mod.ts';

const app = new Hono();

// All routes prefixed with /subscriptions
app.post('/subscriptions/create-checkout', async (c) => {
  // Stripe checkout creation
});

app.post('/subscriptions/create-portal', async (c) => {
  // Stripe portal creation
});

app.post('/subscriptions/verify', async (c) => {
  // Session verification
});

Deno.serve(app.fetch);
```

## Data Flow Patterns

### Current Flow: API-Centric

```
Mobile App Request
    ↓
[Vercel API Route]
    ↓ (parse auth header manually)
[Verify token with service role client]
    ↓ (bypass RLS)
[Database query with service role]
    ↓
[Business logic]
    ↓
[Database update with service role]
    ↓
Response to Mobile App
```

**Issues:** 3 network hops (mobile → Vercel → Supabase → Vercel → mobile), manual auth, RLS bypassed

### Target Flow 1: Direct Database Access (Reads)

```
Mobile App Request
    ↓ (Supabase client with user JWT)
[Supabase Database]
    ↓ (RLS policy evaluates auth.uid())
[Row-level filtered results]
    ↓
Response to Mobile App
```

**Benefits:** 1 network hop, automatic auth, RLS enforced

### Target Flow 2: Edge Function (Privileged Operations)

```
Mobile App Request
    ↓ (with user JWT)
[Supabase Edge Function]
    ↓ (getUser validates JWT)
[External API call or privileged DB operation]
    ↓
[Update database with service role if needed]
    ↓
Response to Mobile App
```

**Benefits:** 2 network hops (vs 3), automatic JWT validation, clear privilege boundary

### Target Flow 3: Webhook-Triggered Background Job

```
External Service (Stripe/RevenueCat)
    ↓ (webhook POST)
[Supabase Edge Function]
    ↓ (verify webhook signature)
[Database INSERT with service role]
    ↓ (triggers database webhook)
[Notification Edge Function]
    ↓
[Send push notification]
    ↓ (async, no response needed)
Complete
```

**Benefits:** Event-driven, decoupled, automatic retries

## RLS Policy Patterns for Mobile

### Pattern 1: User-Owned Data (Most Common)

```sql
-- Read own data
CREATE POLICY "Users can view their own analyses"
    ON public.analyses FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- Write own data
CREATE POLICY "Users can insert their own analyses"
    ON public.analyses FOR INSERT
    TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);
```

**Performance optimization:** Wrap `auth.uid()` in SELECT to cache per statement (99.94% improvement per Supabase docs)

**Client-side filter:** Always include `.eq('user_id', user.id)` in queries to help query planner

### Pattern 2: Public Read, Private Write

```sql
-- Anyone can read routine templates
CREATE POLICY "Anyone can view routine templates"
    ON public.routine_templates FOR SELECT
    USING (TRUE);

-- Only admins can write
CREATE POLICY "Admins can manage routine templates"
    ON public.routine_templates FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_admin = TRUE
        )
    );
```

**Use case:** Reference data, public content

### Pattern 3: Relational Access (Joins in Policies)

```sql
-- Affiliates can view their own referrals
CREATE POLICY "Affiliates can view their own referrals"
    ON public.referrals FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.affiliates
            WHERE id = referrals.affiliate_id
              AND user_id = auth.uid()
        )
    );
```

**Performance:** Add index on `affiliate_id` and `user_id` to avoid full table scans

### Pattern 4: Storage RLS for User Photos

```sql
-- Users can upload to their own folder
CREATE POLICY "Users can upload own photos"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'user-photos'
        AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
    );

-- Users can read their own photos
CREATE POLICY "Users can view own photos"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'user-photos'
        AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
    );
```

**Path structure:** `user-photos/{user_id}/{filename}`

### Pattern 5: Service Role Bypass (Edge Functions Only)

```typescript
// In edge function with service role client
const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!  // Bypasses RLS
);

// Can read/write any data - use carefully!
await supabase.from('analyses').update({ status: 'completed' });
```

**Use case:** Background jobs, admin operations, system updates

## Push Notification Architecture

### Component Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      Notification Flow                       │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  [Trigger Event]                                             │
│       ↓                                                      │
│  ┌────────────────────────────────┐                         │
│  │  Database Webhook              │                         │
│  │  (analyses.status = completed) │                         │
│  └────────────┬───────────────────┘                         │
│               ↓                                              │
│  ┌─────────────────────────────────────────┐                │
│  │  Edge Function: notifications/send      │                │
│  │  1. Fetch user's push_token from DB     │                │
│  │  2. Determine token type (Expo/Web)     │                │
│  │  3. Send via appropriate service        │                │
│  └────────┬────────────────────────────────┘                │
│           ↓                                                  │
│  ┌────────┴────────┐         ┌──────────────┐               │
│  │ Expo Push API   │    OR   │ Web Push API │               │
│  │ (Mobile)        │         │ (Web/PWA)    │               │
│  └────────┬────────┘         └──────┬───────┘               │
│           ↓                         ↓                        │
│  ┌─────────────────────────────────────────┐                │
│  │  Push Notification Services             │                │
│  │  • FCM (Android)                        │                │
│  │  • APNs (iOS)                           │                │
│  │  • Browser Push (Web)                   │                │
│  └─────────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────────┘
```

### Database Schema for Notifications

```sql
-- Add to profiles table (already has push_token column)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notification_preferences JSONB DEFAULT '{
    "analysis_complete": true,
    "routine_reminder": true,
    "weekly_report": true
  }'::jsonb;

-- Notification queue table (for scheduled notifications)
CREATE TABLE public.notification_queue (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB,
  scheduled_for TIMESTAMPTZ NOT NULL,
  sent_at TIMESTAMPTZ,
  status TEXT CHECK (status IN ('pending', 'sent', 'failed')) DEFAULT 'pending',
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notification_queue_scheduled
  ON public.notification_queue(scheduled_for)
  WHERE status = 'pending';
```

### Expo Push Notification Pattern

```typescript
// supabase/functions/_shared/expo.ts
export async function sendExpoPush(
  pushToken: string,
  notification: { title: string; body: string; data?: any }
): Promise<{ success: boolean; error?: string }> {
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: pushToken,
      sound: 'default',
      title: notification.title,
      body: notification.body,
      data: notification.data || {},
      priority: 'default',
      channelId: 'default',
    }),
  });

  const result = await response.json();
  return result.data?.status === 'ok'
    ? { success: true }
    : { success: false, error: result.data?.message };
}
```

### Web Push Notification Pattern

```typescript
// supabase/functions/_shared/webpush.ts
import webpush from 'npm:web-push@3.6.6';

webpush.setVapidDetails(
  `mailto:${Deno.env.get('VAPID_EMAIL')}`,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!
);

export async function sendWebPush(
  subscription: PushSubscription,
  notification: { title: string; body: string; data?: any }
): Promise<{ success: boolean; error?: string }> {
  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: notification.title,
        body: notification.body,
        icon: '/icon.png',
        data: notification.data || {},
      })
    );
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
```

### Database Webhook Configuration

**Trigger:** `analyses` table, `UPDATE` event
**Condition:** `OLD.status != 'completed' AND NEW.status = 'completed'`
**Function:** `notifications/send`
**HTTP Headers:** `Content-Type: application/json`

## Onboarding State Management

### Database-Backed Onboarding State

```sql
-- profiles table already has onboarding_completed column
-- Add granular onboarding state tracking
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_state JSONB DEFAULT '{
    "steps_completed": [],
    "current_step": "welcome",
    "started_at": null,
    "completed_at": null
  }'::jsonb;
```

### Client-Side State Management Pattern

**Recommended:** Zustand for lightweight state management (2026 trend: 40% adoption, 30% YoY growth)

```typescript
// mobile/stores/onboardingStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

type OnboardingStep = 'welcome' | 'goals' | 'sensitivity' | 'photo' | 'complete';

interface OnboardingStore {
  currentStep: OnboardingStep;
  completedSteps: OnboardingStep[];
  isComplete: boolean;

  // Actions
  completeStep: (step: OnboardingStep) => void;
  goToStep: (step: OnboardingStep) => void;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingStore>()(
  persist(
    (set) => ({
      currentStep: 'welcome',
      completedSteps: [],
      isComplete: false,

      completeStep: (step) => set((state) => ({
        completedSteps: [...state.completedSteps, step],
        currentStep: getNextStep(step),
        isComplete: step === 'complete',
      })),

      goToStep: (step) => set({ currentStep: step }),

      reset: () => set({
        currentStep: 'welcome',
        completedSteps: [],
        isComplete: false,
      }),
    }),
    {
      name: 'onboarding-storage',
      storage: {
        getItem: async (name) => {
          const value = await AsyncStorage.getItem(name);
          return value ? JSON.parse(value) : null;
        },
        setItem: async (name, value) => {
          await AsyncStorage.setItem(name, JSON.stringify(value));
        },
        removeItem: async (name) => {
          await AsyncStorage.removeItem(name);
        },
      },
    }
  )
);
```

### Sync Pattern: Local + Database

```typescript
// Optimistic local update, sync to database
const completeOnboarding = async (goals: string[], sensitivity: string[]) => {
  // Update local state immediately
  useOnboardingStore.getState().completeStep('complete');

  // Sync to database (RLS-secured)
  const { error } = await supabase
    .from('profiles')
    .update({
      onboarding_completed: true,
      goals,
      sensitivity_concerns: sensitivity,
      onboarding_state: {
        steps_completed: ['welcome', 'goals', 'sensitivity', 'photo', 'complete'],
        current_step: 'complete',
        completed_at: new Date().toISOString(),
      },
    })
    .eq('id', user.id);

  if (error) {
    console.error('Failed to sync onboarding:', error);
    // Could revert local state or retry
  }
};
```

### Analytics Integration

```typescript
// Track onboarding funnel
const trackOnboardingStep = async (step: OnboardingStep) => {
  // Local analytics (Expo Analytics, Segment, etc.)
  Analytics.track('Onboarding Step Completed', { step });

  // Could also store in database for server-side analytics
  await supabase.from('analytics_events').insert({
    user_id: user.id,
    event_type: 'onboarding_step',
    event_data: { step },
  });
};
```

## Migration Strategy

### Phase 1: Foundation (Week 1)

**What to build:**
1. Set up Supabase edge functions directory structure
2. Implement `_shared` utilities (auth, CORS, error handling)
3. Add comprehensive RLS policies for all tables
4. Test RLS policies with different user scenarios

**Why first:**
- Foundation for all other work
- RLS policies must be correct before exposing DB to clients
- Shared utilities prevent duplication

**Migration risk:** LOW (additive, doesn't break existing)

### Phase 2: Non-Critical Endpoints (Week 2)

**What to migrate:**
1. Profile management (`/api/profile/*`)
2. Routine customization (`/api/routines/*`)
3. Notification preferences (`/api/notifications/preferences`)

**Why next:**
- Simple CRUD operations
- Low usage, low risk
- Good learning ground for patterns

**Migration pattern:**
```typescript
// OLD: Vercel API route
// DELETE /web/app/api/profile/update/route.ts

// NEW: Direct client access (RLS-secured)
await supabase.from('profiles').update({ name, age_range }).eq('id', user.id);

// Or edge function if needed
// supabase/functions/profile/index.ts
```

**Migration risk:** LOW (fallback to old routes if issues)

### Phase 3: Webhooks (Week 2-3)

**What to migrate:**
1. Stripe webhook (`/api/webhooks/stripe`)
2. RevenueCat webhook (`/api/webhooks/revenuecat`)

**Why next:**
- External integrations, good isolation
- Can test in parallel with existing
- Webhook signatures ensure security

**Migration pattern:**
```typescript
// supabase/functions/webhooks/index.ts
import { Hono } from 'hono';

const app = new Hono();

app.post('/webhooks/stripe', async (c) => {
  const signature = c.req.header('stripe-signature');
  const event = stripe.webhooks.constructEvent(
    await c.req.text(),
    signature,
    Deno.env.get('STRIPE_WEBHOOK_SECRET')!
  );

  // Process webhook...
  return c.json({ received: true });
});

app.post('/webhooks/revenuecat', async (c) => {
  // Process RevenueCat webhook...
});

Deno.serve(app.fetch);
```

**Deployment:**
1. Deploy edge function
2. Update webhook URLs in Stripe/RevenueCat dashboard
3. Test with webhook testing tools
4. Monitor for errors, rollback if needed

**Migration risk:** MEDIUM (external dependency, need coordination)

### Phase 4: Push Notifications (Week 3)

**What to migrate:**
1. Notification sending (`/api/notifications/send`)
2. Notification scheduling (`/api/notifications/schedule`)
3. Database webhooks for auto-notifications

**Why next:**
- Builds on webhook pattern
- Can test alongside existing system
- Event-driven architecture showcase

**Migration pattern:**
```typescript
// supabase/functions/notifications/index.ts
import { Hono } from 'hono';
import { sendExpoPush, sendWebPush } from '../_shared/expo.ts';

const app = new Hono();

// Manual send (called by client or admin)
app.post('/notifications/send', async (c) => {
  const { userId, title, body } = await c.req.json();

  const { data: profile } = await supabase
    .from('profiles')
    .select('push_token')
    .eq('id', userId)
    .single();

  if (profile?.push_token.startsWith('ExponentPushToken')) {
    await sendExpoPush(profile.push_token, { title, body });
  } else if (profile?.push_token.startsWith('WebPushToken')) {
    // Parse and send web push
  }

  return c.json({ success: true });
});

// Database webhook handler (triggered by DB events)
app.post('/notifications/webhook', async (c) => {
  const { record, type } = await c.req.json();

  if (type === 'INSERT' && record.table === 'analyses') {
    // Send analysis complete notification
  }

  return c.json({ success: true });
});

Deno.serve(app.fetch);
```

**Database webhook setup:**
- Trigger on `analyses` UPDATE where `status = 'completed'`
- Calls `notifications/webhook` function

**Migration risk:** MEDIUM (timing-sensitive, user-facing)

### Phase 5: Analysis Processing (Week 4)

**What to migrate:**
1. Analysis creation (`/api/analyses/create`)
2. OpenAI processing logic
3. Background job handling

**Why last:**
- Most complex, highest risk
- 60s timeout, large payloads
- Critical user-facing feature

**Migration pattern:**
```typescript
// supabase/functions/analysis/index.ts
import { Hono } from 'hono';
import { createClient } from '@supabase/supabase-js';

const app = new Hono();

app.post('/analysis/create', async (c) => {
  const { photos_data } = await c.req.json();

  // Validate user
  const authHeader = c.req.header('Authorization');
  const { data: { user } } = await supabase.auth.getUser(
    authHeader?.replace('Bearer ', '')
  );

  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  // Create analysis record (status: processing)
  const { data: analysis } = await supabase
    .from('analyses')
    .insert({ user_id: user.id, status: 'processing' })
    .select()
    .single();

  // Process in background
  EdgeRuntime.waitUntil(
    processAnalysis(analysis.id, photos_data)
  );

  // Return immediately
  return c.json(analysis, 202);
});

async function processAnalysis(analysisId: string, photos: any[]) {
  try {
    // Download from storage
    const imageData = await downloadPhotos(photos);

    // Call OpenAI
    const result = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [...],
    });

    // Update analysis
    await supabase.from('analyses').update({
      status: 'completed',
      score: result.score,
      summary: result.summary,
    }).eq('id', analysisId);
  } catch (error) {
    await supabase.from('analyses').update({
      status: 'failed',
      error_message: error.message,
    }).eq('id', analysisId);
  }
}

Deno.serve(app.fetch);
```

**Migration risk:** HIGH (complex logic, critical feature)

**Rollback plan:**
- Keep Vercel route active as fallback
- Feature flag to toggle between old/new
- Monitor error rates closely

### Phase 6: Client Refactoring (Week 5)

**What to change:**
1. Replace API calls with direct Supabase client calls
2. Add real-time subscriptions for live updates
3. Remove manual auth token management

**Mobile app changes:**
```typescript
// OLD: API call
const response = await fetch(`${API_URL}/analyses/create`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: JSON.stringify({ photos_data }),
});

// NEW: Direct database + edge function
// 1. Upload photos to storage (RLS-secured)
const { data: files } = await supabase.storage
  .from('user-photos')
  .upload(`${user.id}/${Date.now()}.jpg`, photoBlob);

// 2. Call edge function for processing
const { data } = await supabase.functions.invoke('analysis/create', {
  body: { photos_data: files.map(f => f.path) },
});

// 3. Subscribe to real-time updates
const subscription = supabase
  .channel(`analysis:${data.id}`)
  .on('postgres_changes',
    { event: 'UPDATE', schema: 'public', table: 'analyses', filter: `id=eq.${data.id}` },
    (payload) => {
      if (payload.new.status === 'completed') {
        // Show results
      }
    }
  )
  .subscribe();
```

**Web app changes:** Similar, but already has Supabase client configured

**Migration risk:** MEDIUM (client-side changes, needs testing)

### Phase 7: Decommission Vercel API Routes (Week 6)

**What to do:**
1. Monitor edge function usage for 1 week
2. Confirm zero traffic to old API routes
3. Remove Vercel API routes directory
4. Update Vercel deployment to static-only
5. (Optional) Move web hosting to Vercel, Netlify, or Cloudflare Pages

**Migration risk:** LOW (validation step)

## Scaling Considerations

| Concern | Current (Vercel) | Target (Supabase) | Migration Impact |
|---------|------------------|-------------------|------------------|
| **Cold starts** | 200-500ms per route | 50-100ms per function | **Better** - Fewer functions, faster isolate startup |
| **Concurrent requests** | Unlimited (Vercel scales) | 10-50 per function instance | **Watch** - May need horizontal scaling for high traffic |
| **Database connections** | Service role bypasses pooling issues | RLS requires connection per request | **Watch** - Enable connection pooling, use transaction pooling |
| **Request size** | 4.5MB limit (Vercel) | 6MB limit (Supabase) | **Better** - More headroom for photo uploads |
| **Execution time** | 60s (Vercel Pro) | 120s+ (Supabase) | **Better** - More time for AI processing |
| **Real-time updates** | Manual polling or websockets | Built-in realtime | **Better** - No custom implementation needed |

### Scaling Strategy

**0-1K users:** Current setup handles easily
- Single edge function instance per region
- Default connection pooling
- No optimization needed

**1K-10K users:** Optimize queries and connections
- Add database indexes for RLS policy columns
- Enable statement timeout (10s)
- Use transaction pooling mode
- Monitor edge function concurrency

**10K-100K users:** Horizontal scaling
- Multiple edge function instances per region
- Read replicas for analytics queries
- CDN for static assets
- Consider separating read/write workloads

**100K+ users:** Advanced architecture
- Database sharding by user_id
- Dedicated edge functions per feature domain
- Caching layer (Redis) for hot data
- Queue system for background jobs (pg_cron or external)

## Anti-Patterns to Avoid

### Anti-Pattern 1: Service Role Everywhere

**What people do:** Use service role client in edge functions for all operations, bypassing RLS

**Why it's wrong:**
- Defeats purpose of RLS migration
- Manual authorization prone to bugs
- Can't leverage database-level security

**Do this instead:**
```typescript
// BAD: Service role for user data
const { data } = await supabaseAdmin
  .from('analyses')
  .select()
  .eq('user_id', user.id); // Manual filtering

// GOOD: User client with RLS
const { data } = await supabase
  .from('analyses')
  .select(); // RLS automatically filters
```

**Exception:** Use service role ONLY for system operations (webhooks, background jobs, admin actions)

### Anti-Pattern 2: One Function Per Endpoint

**What people do:** Create separate edge function for each API endpoint

**Why it's wrong:**
- 30+ functions = 30+ cold starts
- Duplicate shared logic
- Deployment complexity

**Do this instead:**
```typescript
// BAD: Separate functions
// supabase/functions/create-checkout/
// supabase/functions/create-portal/
// supabase/functions/verify-session/

// GOOD: Grouped function with routing
// supabase/functions/subscriptions/index.ts
import { Hono } from 'hono';

const app = new Hono();
app.post('/subscriptions/create-checkout', ...);
app.post('/subscriptions/create-portal', ...);
app.post('/subscriptions/verify', ...);
```

### Anti-Pattern 3: Ignoring RLS Performance

**What people do:** Write RLS policies without considering query performance

**Why it's wrong:**
- Slow queries block user requests
- Expensive joins on every row
- Missing indexes cause full table scans

**Do this instead:**
```sql
-- BAD: Expensive join on every row
CREATE POLICY "policy" ON table
USING (
  EXISTS (
    SELECT 1 FROM large_table  -- Full table scan!
    WHERE id = table.ref_id
  )
);

-- GOOD: Indexed join with cached auth.uid()
CREATE POLICY "policy" ON table
USING (
  (SELECT auth.uid()) = user_id  -- Cached per statement
);

-- Add index
CREATE INDEX idx_table_user_id ON table(user_id);
```

### Anti-Pattern 4: Storing Secrets in Client Code

**What people do:** Put API keys in React Native app config

**Why it's wrong:**
- Client code can be decompiled
- Secrets exposed to users
- Can't rotate without app release

**Do this instead:**
```typescript
// BAD: OpenAI key in mobile app
const openai = new OpenAI({ apiKey: 'sk-...' });

// GOOD: OpenAI call in edge function
// supabase/functions/analysis/index.ts
const openai = new OpenAI({
  apiKey: Deno.env.get('OPENAI_API_KEY') // Secret stored in Supabase
});
```

### Anti-Pattern 5: Blocking on Background Tasks

**What people do:** Wait for long-running tasks to complete before returning response

**Why it's wrong:**
- Poor UX (60s waiting)
- Timeout risk
- Wastes edge function execution time

**Do this instead:**
```typescript
// BAD: Wait for AI processing
const result = await openai.chat.completions.create({...});
await supabase.from('analyses').update({ score: result.score });
return response; // User waits 60s

// GOOD: Return immediately, process in background
const { data: analysis } = await supabase
  .from('analyses')
  .insert({ status: 'processing' })
  .select()
  .single();

EdgeRuntime.waitUntil(processAnalysis(analysis.id));
return new Response(JSON.stringify(analysis), { status: 202 });

// Client polls or subscribes to real-time updates
```

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| **OpenAI** | Edge function calls API, stores in DB | Use `EdgeRuntime.waitUntil()` for long requests |
| **Stripe** | Webhooks → Edge Function → DB update | Verify webhook signatures, use service role client |
| **RevenueCat** | Webhooks → Edge Function → DB sync | Handle attribution updates |
| **Expo Push** | Edge Function → Expo API | Store `EXPO_ACCESS_TOKEN` in secrets |
| **Web Push** | Edge Function → Browser Push API | VAPID keys in secrets |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| **Mobile ↔ Database** | Direct (RLS-secured) | Read-heavy operations, real-time subscriptions |
| **Mobile ↔ Edge Functions** | HTTPS with JWT | Write operations, privileged actions |
| **Web ↔ Database** | Direct (RLS-secured) | Same as mobile |
| **Edge Functions ↔ Database** | Service role or user context | User context for user operations, service role for system operations |
| **Database ↔ Edge Functions** | Webhooks | Event-driven triggers |

## Monitoring and Observability

### Key Metrics to Track

**Edge Functions:**
- Invocation count per function
- Average execution time
- Cold start frequency
- Error rate
- 95th percentile latency

**Database:**
- Query duration (slow query log)
- Connection count (watch for pool exhaustion)
- RLS policy evaluation time
- Lock contention

**Real-time:**
- Active subscriptions
- Message throughput
- Subscription errors

**Push Notifications:**
- Delivery success rate
- Expo API errors
- Invalid token rate

### Recommended Tools

- **Supabase Dashboard:** Built-in metrics for functions and database
- **Sentry:** Error tracking in edge functions
- **LogDNA/Datadog:** Centralized logging (export from Supabase)
- **Custom analytics table:** Track key user events for funnel analysis

## Sources

- [Supabase Edge Functions Architecture](https://supabase.com/docs/guides/functions/architecture) - Official architecture documentation
- [Supabase Edge Functions Best Practices](https://www.leanware.co/insights/supabase-best-practices) - Security, scaling, and maintainability patterns
- [Supabase Row Level Security Guide](https://supabase.com/docs/guides/database/postgres/row-level-security) - RLS patterns and performance optimization
- [Supabase RLS Complete Guide 2025](https://vibeappscanner.com/supabase-row-level-security) - Mobile app security patterns
- [Push Notifications with Supabase](https://supabase.com/docs/guides/functions/examples/push-notifications) - Expo and FCM integration
- [Building Push Notifications with Edge Functions](https://launchtoday.dev/blog/ios-push-notifications-supabase) - Serverless architecture
- [Next.js 15 + Supabase Configuration](https://gist.github.com/findmory/178d4cf3b22e87bf58416bbb5d3298d0) - Migration guide
- [State Management in 2026](https://www.nucamp.co/blog/state-management-in-2026-redux-context-api-and-modern-patterns) - Zustand and modern patterns
- [React Native Onboarding Patterns](https://vocal.media/01/react-native-app-onboarding-walkthroughs-and-tooltips-2026) - State management for onboarding

---

*Architecture research for: SmileScore Backend Migration*
*Researched: 2026-01-26*
*Confidence: HIGH (verified with official Supabase documentation and current ecosystem patterns)*
