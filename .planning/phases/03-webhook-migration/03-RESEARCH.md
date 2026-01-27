# Phase 3: Webhook Migration - Research

**Researched:** 2026-01-27
**Domain:** Webhook handlers (Stripe, RevenueCat), Supabase Edge Functions, payment processing security
**Confidence:** HIGH

## Summary

Phase 3 migrates two critical webhook handlers from Next.js API routes (Vercel) to Supabase Edge Functions: Stripe checkout/subscription webhooks and RevenueCat mobile in-app purchase webhooks. These webhooks sync subscription status to the database when users purchase or modify subscriptions.

The migration requires different security patterns than typical authenticated Edge Functions. Webhooks are **unauthenticated** by design (called by third-party services, not users), so signature verification replaces JWT authentication. The existing Next.js webhooks already implement proper patterns: Stripe uses `stripe.webhooks.constructEvent()` for HMAC-SHA256 signature verification, and RevenueCat uses a shared secret in the Authorization header.

Key architectural decisions:
1. Deploy Edge Functions with `--no-verify-jwt` flag (webhooks don't have user JWTs)
2. Use service role Supabase client (bypasses RLS) for database updates
3. Implement idempotency using event IDs to handle duplicate deliveries
4. Return HTTP 200 immediately, process asynchronously if needed
5. Log all webhook events with structured data for debugging failed deliveries

The research confirms both Stripe and RevenueCat have mature webhook systems with automatic retries (Stripe: 3 days, RevenueCat: 5 attempts). Edge Functions must respond within 60 seconds or the webhook delivery times out.

**Primary recommendation:** Migrate webhooks with signature verification as the primary security layer, use service role for database operations, implement comprehensive logging for failed deliveries, and test locally with Stripe CLI before deployment.

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Stripe Node | v14+ | Stripe API client with webhook verification | Official Stripe library, provides `constructEventAsync` for Deno with `SubtleCryptoProvider` |
| Supabase Edge Functions | Latest | Webhook endpoint hosting (Deno runtime) | Globally distributed, low latency, built-in logging |
| Deno Crypto API | Built-in | Signature verification for Stripe webhooks | Required for Stripe's `SubtleCryptoProvider` in Deno |
| Supabase Service Role | Built-in | Database client that bypasses RLS | Webhooks update any user's data, need god-mode access |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Stripe CLI | Latest | Local webhook testing with signature verification | Development and testing before deployment |
| Supabase CLI | Latest | Deploy functions with `--no-verify-jwt` flag | Required to disable JWT auth for webhooks |
| TypeScript | 5.x+ | Type safety for webhook event payloads | Define event types for Stripe/RevenueCat payloads |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Signature verification | IP allowlisting | Signature verification is more secure (IPs can change, signatures can't be spoofed) |
| Service role client | RLS with impersonation | Service role is correct pattern for webhooks (no user context) |
| Immediate response | Synchronous processing | Must respond <60s or webhook times out, async prevents timeouts |
| Event ID idempotency | Database transactions only | Event IDs prevent duplicate side effects (emails, notifications) across retries |

**Installation:**
```bash
# Stripe library for Deno (in Edge Function)
import Stripe from 'https://esm.sh/stripe@14?target=denonext'

# Stripe CLI for local testing
brew install stripe/stripe-cli/stripe
# or
scoop bucket add stripe https://github.com/stripe/scoop-stripe-cli.git
scoop install stripe

# Supabase CLI for deployment
npm install -g supabase
```

## Architecture Patterns

### Recommended Project Structure
```
supabase/functions/
├── _shared/
│   ├── cors.ts              # CORS headers (webhooks may not need CORS)
│   ├── supabase.ts          # Service client factory
│   ├── errors.ts            # Error response helpers
│   └── webhook-logger.ts    # Structured webhook logging (NEW)
├── stripe-webhook/
│   └── index.ts             # Stripe webhook handler
└── revenuecat-webhook/
    └── index.ts             # RevenueCat webhook handler
```

### Pattern 1: Stripe Webhook Signature Verification (Deno)

**What:** Verify Stripe webhook signatures using `constructEventAsync` with `SubtleCryptoProvider` for Deno's Web Crypto API.

**When to use:** Always, in every Stripe webhook handler. Never process unverified webhooks.

**Example:**
```typescript
// Source: https://supabase.com/docs/guides/functions/examples/stripe-webhooks

import Stripe from 'https://esm.sh/stripe@14?target=denonext'

const stripe = new Stripe(Deno.env.get('STRIPE_API_KEY') as string, {
  apiVersion: '2024-11-20'
})

// Required for Deno's Web Crypto API
const cryptoProvider = Stripe.createSubtleCryptoProvider()

Deno.serve(async (request) => {
  const signature = request.headers.get('Stripe-Signature')

  // CRITICAL: Use .text() not .json() - verification requires raw body
  const body = await request.text()

  let event
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature!,
      Deno.env.get('STRIPE_WEBHOOK_SIGNING_SECRET')!,
      undefined,
      cryptoProvider
    )
  } catch (err) {
    console.error('⚠️ Webhook signature verification failed:', err.message)
    return new Response(err.message, { status: 400 })
  }

  console.log(`🔔 Event received: ${event.id}`)

  // Process event...

  return new Response(JSON.stringify({ ok: true }), { status: 200 })
})
```

**Security notes:**
- Stripe signs events with HMAC-SHA256 using your endpoint secret
- Signature includes timestamp to prevent replay attacks (5-minute window)
- Must use raw request body (`.text()`) - any body manipulation breaks verification
- Test vs Live mode use different signing secrets (`whsec_test_...` vs `whsec_...`)

### Pattern 2: RevenueCat Authorization Header Verification

**What:** Verify RevenueCat webhooks using a shared secret sent in the Authorization header.

**When to use:** Always, for RevenueCat webhook handlers. Note: RevenueCat may not send auth headers for TEST/SANDBOX events.

**Example:**
```typescript
// Adapted from existing web/app/api/webhooks/revenuecat/route.ts

Deno.serve(async (request) => {
  const expectedToken = Deno.env.get('REVENUECAT_WEBHOOK_SECRET')

  if (!expectedToken) {
    return new Response(
      JSON.stringify({ error: 'Webhook not configured' }),
      { status: 500 }
    )
  }

  const body = await request.json()
  const event = body as RevenueCatEvent

  // RevenueCat known limitation: TEST and SANDBOX events may not include auth
  const isTestEvent = event.event?.type === 'TEST'
  const isSandboxEvent = event.event?.environment === 'SANDBOX'

  const authHeader = request.headers.get('Authorization') ||
                     request.headers.get('authorization')

  let token: string | null = null
  if (authHeader) {
    token = authHeader.startsWith('Bearer ')
      ? authHeader.substring(7)
      : authHeader
  }

  // Allow TEST/SANDBOX without auth (RevenueCat limitation)
  if ((isSandboxEvent || isTestEvent) && !token) {
    console.warn(`[RevenueCat] ${event.event?.type} event without auth (expected for test/sandbox)`)
  } else if (!token) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401 }
    )
  } else if (token !== expectedToken) {
    console.error('[RevenueCat] Token mismatch')
    return new Response(
      JSON.stringify({ error: 'Invalid authorization token' }),
      { status: 401 }
    )
  }

  // Process event...

  return new Response(JSON.stringify({ received: true }), { status: 200 })
})
```

**Security notes:**
- RevenueCat uses simple shared secret (not cryptographic signatures like Stripe)
- Configure token in RevenueCat dashboard webhook settings
- TEST and SANDBOX events are exempt from auth (RevenueCat limitation)
- Recommend checking User-Agent header for additional verification (`RevenueCat`)

### Pattern 3: Service Role Client for Database Updates

**What:** Use service role Supabase client (bypasses RLS) for webhook-driven database updates.

**When to use:** Always in webhook handlers. Webhooks operate without user context and need to update any user's subscription.

**Example:**
```typescript
// Source: Established pattern from _shared/supabase.ts

import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2'

function createServiceClient(): SupabaseClient {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )
}

Deno.serve(async (request) => {
  // Verify webhook signature first...

  const supabase = createServiceClient() // God-mode access

  // Update subscription status (bypasses RLS)
  const { error } = await supabase
    .from('subscriptions')
    .update({
      status: 'active',
      current_period_end: new Date(subscription.current_period_end * 1000).toISOString()
    })
    .eq('stripe_subscription_id', subscription.id)

  if (error) {
    console.error('Database error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500 }
    )
  }

  return new Response(JSON.stringify({ received: true }), { status: 200 })
})
```

**Why service role:**
- Webhooks have no user JWT (called by Stripe/RevenueCat, not authenticated users)
- Need to update subscriptions for any user (RLS would block cross-user updates)
- Service role is the **correct pattern** for backend-to-backend operations

### Pattern 4: Idempotency with Event ID Tracking

**What:** Track processed event IDs in database to prevent duplicate processing when webhooks retry.

**When to use:** Always. Both Stripe and RevenueCat guarantee "at least once" delivery, meaning duplicate events are expected.

**Example:**
```typescript
// Check if event already processed
const { data: existing } = await supabase
  .from('webhook_events')
  .select('id')
  .eq('event_id', event.id)
  .single()

if (existing) {
  console.log(`Event ${event.id} already processed, skipping`)
  return new Response(JSON.stringify({ received: true }), { status: 200 })
}

// Process event...
await processSubscriptionUpdate(event)

// Mark event as processed
await supabase
  .from('webhook_events')
  .insert({
    event_id: event.id,
    event_type: event.type,
    provider: 'stripe',
    processed_at: new Date().toISOString()
  })

return new Response(JSON.stringify({ received: true }), { status: 200 })
```

**Schema for webhook_events table:**
```sql
CREATE TABLE webhook_events (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id TEXT UNIQUE NOT NULL,  -- Stripe event.id or RevenueCat event.id
  event_type TEXT NOT NULL,        -- 'checkout.session.completed', 'INITIAL_PURCHASE', etc.
  provider TEXT NOT NULL,          -- 'stripe' or 'revenuecat'
  processed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_webhook_events_event_id ON webhook_events(event_id);
```

**Why idempotency matters:**
- Prevents duplicate subscription confirmations (multiple emails)
- Prevents double-counting in analytics
- Safe to retry webhook processing if initial attempt partially succeeded

### Pattern 5: Structured Logging for Failed Deliveries

**What:** Log all webhook events with structured data to debug failed deliveries and signature verification issues.

**When to use:** Always. Both Stripe and RevenueCat dashboard show webhook delivery status but limited debugging info.

**Example:**
```typescript
// _shared/webhook-logger.ts

export function logWebhookReceived(provider: string, eventId: string, eventType: string) {
  console.log(JSON.stringify({
    level: 'info',
    provider,
    event_id: eventId,
    event_type: eventType,
    timestamp: new Date().toISOString(),
    message: `${provider} webhook received`
  }))
}

export function logWebhookError(provider: string, eventId: string | null, error: unknown) {
  console.error(JSON.stringify({
    level: 'error',
    provider,
    event_id: eventId,
    error: error instanceof Error ? error.message : String(error),
    timestamp: new Date().toISOString(),
    message: `${provider} webhook error`
  }))
}

export function logWebhookProcessed(provider: string, eventId: string, durationMs: number) {
  console.log(JSON.stringify({
    level: 'info',
    provider,
    event_id: eventId,
    duration_ms: durationMs,
    timestamp: new Date().toISOString(),
    message: `${provider} webhook processed`
  }))
}
```

**Usage in webhook handler:**
```typescript
Deno.serve(async (request) => {
  const startTime = Date.now()

  try {
    const event = await verifyAndParseEvent(request)
    logWebhookReceived('stripe', event.id, event.type)

    await processEvent(event)

    const duration = Date.now() - startTime
    logWebhookProcessed('stripe', event.id, duration)

    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  } catch (error) {
    logWebhookError('stripe', null, error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: error.status || 500 }
    )
  }
})
```

### Pattern 6: Deploy Webhooks Without JWT Verification

**What:** Deploy Edge Functions with `--no-verify-jwt` flag to disable Supabase's automatic JWT authentication.

**When to use:** Always for webhook endpoints. Third-party services (Stripe, RevenueCat) don't send user JWTs.

**Example:**
```bash
# Deploy with JWT verification disabled
supabase functions deploy stripe-webhook --no-verify-jwt
supabase functions deploy revenuecat-webhook --no-verify-jwt

# Verify deployment
curl -X POST https://project-ref.supabase.co/functions/v1/stripe-webhook \
  -H "Stripe-Signature: test" \
  -d '{"type":"test"}'
# Should return 400 (signature invalid) not 401 (unauthorized)
```

**Security model:**
- JWT verification OFF (webhooks called by external services)
- Signature verification ON (HMAC-SHA256 for Stripe, shared secret for RevenueCat)
- Service role client for database (bypasses RLS)

### Anti-Patterns to Avoid

- **Never skip signature verification:** Unverified webhooks are a massive security hole - attackers can forge events.
- **Don't use authenticated Supabase client in webhooks:** No user JWT exists, use service role client instead.
- **Don't parse JSON before signature verification:** Stripe requires raw body for HMAC verification - parsing breaks it.
- **Don't process synchronously if >10s:** Webhooks timeout at 60 seconds. Long operations (email sends, API calls) should be async.
- **Don't return 500 for invalid signatures:** Return 400 - webhook is malformed, not a server error.
- **Don't log sensitive data:** Webhook bodies may contain customer emails, payment details. Log event IDs and types only.
- **Don't ignore duplicate events:** Implement idempotency or risk double-charging, duplicate emails, incorrect analytics.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Signature verification | Custom HMAC implementation | `stripe.webhooks.constructEventAsync()` | Handles timestamp validation, replay protection, edge cases |
| Webhook retries | Custom retry queue | Rely on Stripe/RevenueCat automatic retries | Built-in exponential backoff, 3-5 day retry window |
| Event deduplication | Application logic only | Database event ID tracking | Survives restarts, prevents duplicates across function instances |
| Local webhook testing | Manual curl with hardcoded signatures | Stripe CLI `stripe listen --forward-to` | Generates real signatures, simulates retry behavior |
| Webhook delivery monitoring | Custom logging | Stripe/RevenueCat dashboard + structured logs | Dashboard shows delivery status, logs provide debugging context |

**Key insight:** Webhook systems have subtle edge cases (replay attacks, duplicate deliveries, signature timing windows). Use official libraries and tools that handle these correctly.

## Common Pitfalls

### Pitfall 1: Using JSON Body for Stripe Signature Verification

**What goes wrong:** Calling `request.json()` before signature verification causes verification to fail. Stripe's HMAC signature is computed over the **raw request body**, and parsing to JSON modifies the body.

**Why it happens:** Developers instinctively parse JSON first, not realizing signature verification needs the exact bytes Stripe sent.

**How to avoid:**
- Always use `request.text()` to get raw body string
- Pass raw string to `constructEventAsync()`
- Parse the returned event object (already JSON)

**Warning signs:**
- "Invalid signature" errors in production
- Webhooks work in Stripe CLI but fail in deployed function
- Signature verification errors with "signature mismatch"

**Example:**
```typescript
// ❌ BAD: Parses JSON first, breaks signature
const event = await request.json()
stripe.webhooks.constructEventAsync(JSON.stringify(event), ...) // Won't work!

// ✅ GOOD: Raw body for signature verification
const body = await request.text()
const event = await stripe.webhooks.constructEventAsync(body, signature, secret, undefined, cryptoProvider)
```

### Pitfall 2: Test vs Live Mode Signing Secret Mismatch

**What goes wrong:** Using test mode webhook secret (`whsec_test_...`) in production while Stripe sends live mode events, or vice versa. All webhook deliveries fail with signature verification errors.

**Why it happens:**
- Copy-paste secret from Stripe CLI (test mode) to production env vars
- Forget to update secrets when switching from test to live mode
- Stripe dashboard shows both test and live secrets, easy to grab wrong one

**How to avoid:**
- Separate environment variables: `STRIPE_WEBHOOK_SECRET_TEST` and `STRIPE_WEBHOOK_SECRET_LIVE`
- Check Stripe dashboard event logs - shows which mode event was sent in
- Stripe CLI secret (from `stripe listen`) is **only for local development**
- Production secret comes from Stripe dashboard > Webhooks > [your endpoint] > Reveal secret

**Warning signs:**
- 100% webhook delivery failures after deployment
- Error logs show "signature verification failed"
- Stripe dashboard shows all deliveries as failed (red)
- Secret starts with `whsec_test_` but receiving live mode events

**Example env vars:**
```bash
# Development (Stripe CLI)
STRIPE_WEBHOOK_SECRET=whsec_test_abc123...

# Production (Stripe Dashboard)
STRIPE_WEBHOOK_SECRET=whsec_def456...
```

### Pitfall 3: Missing Idempotency on Retries

**What goes wrong:** Webhook handler processes same event multiple times (Stripe retries for 3 days, RevenueCat retries 5 times). Results in duplicate subscription confirmations, multiple emails, double-counted analytics.

**Why it happens:**
- Developers assume webhooks are "fire once"
- Initial processing succeeds but response times out
- Database operation succeeds but function crashes before responding
- Both Stripe and RevenueCat guarantee "at least once" delivery

**How to avoid:**
- Track processed event IDs in database with UNIQUE constraint
- Check for existing event ID **before** any side effects
- Return 200 for already-processed events (prevents further retries)
- Use database transactions for multi-step operations

**Warning signs:**
- Users receive multiple subscription confirmation emails
- Analytics show inflated conversion counts
- Database has duplicate subscription records
- Logs show same event ID processed multiple times

**Example:**
```typescript
// ✅ GOOD: Idempotent webhook handler
const { data: existing } = await supabase
  .from('webhook_events')
  .select('id')
  .eq('event_id', event.id)
  .single()

if (existing) {
  console.log(`Event ${event.id} already processed`)
  return new Response(JSON.stringify({ received: true }), { status: 200 })
}

// Process event...
await updateSubscription(event)
await sendConfirmationEmail(event)

// Mark as processed
await supabase.from('webhook_events').insert({ event_id: event.id, ... })
```

### Pitfall 4: RevenueCat SANDBOX Events Without Authorization

**What goes wrong:** RevenueCat webhook handler rejects TEST and SANDBOX events due to missing Authorization header, even though this is a **known RevenueCat limitation**.

**Why it happens:**
- RevenueCat doesn't send Authorization headers for TEST/SANDBOX events
- Developers implement strict auth checks that reject these events
- Documentation warns about this but it's easy to miss

**How to avoid:**
- Check event type and environment before enforcing auth
- Allow TEST and SANDBOX events without Authorization header
- Log a warning but don't reject
- Recommend verifying User-Agent header contains "RevenueCat" as additional check

**Warning signs:**
- TEST events fail in RevenueCat dashboard
- SANDBOX (development) purchases don't sync to database
- Production (PRODUCTION environment) works but testing doesn't
- Logs show "Missing Authorization header" for sandbox events

**Example:**
```typescript
// ✅ GOOD: Allow SANDBOX/TEST without auth
const isTestEvent = event.event?.type === 'TEST'
const isSandboxEvent = event.event?.environment === 'SANDBOX'
const token = extractToken(request.headers)

if ((isSandboxEvent || isTestEvent) && !token) {
  console.warn(`[RevenueCat] ${event.event?.type} event without auth (expected)`)
  // Continue processing
} else if (!token || token !== expectedToken) {
  return new Response(
    JSON.stringify({ error: 'Unauthorized' }),
    { status: 401 }
  )
}
```

### Pitfall 5: Timeout on Synchronous Processing

**What goes wrong:** Webhook handler performs long-running operations (multiple API calls, email sends, image processing) synchronously. Function exceeds 60-second timeout, webhook delivery marked as failed, Stripe/RevenueCat retry.

**Why it happens:**
- Developers treat webhooks like regular API endpoints
- Don't realize webhook providers have aggressive timeouts
- Synchronous code is simpler than async patterns

**How to avoid:**
- Return HTTP 200 within 5-10 seconds max
- Use `EdgeRuntime.waitUntil()` for background tasks in Deno
- Offload heavy operations to queues or separate functions
- Database updates should be fast (<1s), complex workflows async

**Warning signs:**
- Webhook deliveries show as "timed out" in Stripe/RevenueCat dashboard
- Multiple retries for same event
- Processing succeeds but Stripe marks delivery as failed
- Logs show function execution >30 seconds

**Example:**
```typescript
// ❌ BAD: Synchronous email send blocks response
await updateSubscription(event)
await sendConfirmationEmail(user.email)  // Could take 5-10 seconds
await updateAnalytics(event)
return new Response(JSON.stringify({ ok: true }), { status: 200 })

// ✅ GOOD: Return immediately, process async
await updateSubscription(event)  // Fast database update

EdgeRuntime.waitUntil(
  processWebhookAsync(event)  // Email, analytics, etc.
)

return new Response(JSON.stringify({ ok: true }), { status: 200 })
```

### Pitfall 6: Deploying Webhook with JWT Verification Enabled

**What goes wrong:** Webhook endpoint returns 401 Unauthorized for all requests because Supabase expects JWT in Authorization header, but Stripe/RevenueCat don't send JWTs.

**Why it happens:**
- Forget to add `--no-verify-jwt` flag during deployment
- Default Supabase Edge Functions require JWT authentication
- Stripe/RevenueCat use Authorization header for their own auth (conflicts)

**How to avoid:**
- Always deploy webhooks with `--no-verify-jwt` flag
- Test deployment with curl - should return signature error (400) not unauthorized (401)
- Document deployment command in README
- Create deployment script to ensure flag is always included

**Warning signs:**
- All webhook deliveries fail with 401
- Stripe dashboard shows "unauthorized" errors
- curl to webhook endpoint returns 401 before checking signature
- Function logs show JWT validation errors

**Example:**
```bash
# ❌ BAD: Default deployment (JWT required)
supabase functions deploy stripe-webhook
# Returns 401 for webhook requests

# ✅ GOOD: Disable JWT verification
supabase functions deploy stripe-webhook --no-verify-jwt
# Returns 400 (invalid signature) for test requests
```

## Code Examples

Verified patterns from official sources:

### Complete Stripe Webhook Handler (Deno Edge Function)

```typescript
// Source: https://supabase.com/docs/guides/functions/examples/stripe-webhooks
// Adapted for SmileScore subscription sync

import Stripe from 'https://esm.sh/stripe@14?target=denonext'
import { createServiceClient } from '../_shared/supabase.ts'

const stripe = new Stripe(Deno.env.get('STRIPE_API_KEY') as string, {
  apiVersion: '2024-11-20'
})

const cryptoProvider = Stripe.createSubtleCryptoProvider()

Deno.serve(async (request) => {
  const signature = request.headers.get('Stripe-Signature')

  if (!signature) {
    return new Response(
      JSON.stringify({ error: 'No signature' }),
      { status: 400 }
    )
  }

  // Get raw body for signature verification
  const body = await request.text()
  let event: Stripe.Event

  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      Deno.env.get('STRIPE_WEBHOOK_SIGNING_SECRET')!,
      undefined,
      cryptoProvider
    )
  } catch (err) {
    console.error('⚠️ Webhook signature verification failed:', err.message)
    return new Response(err.message, { status: 400 })
  }

  console.log(`🔔 Stripe event received: ${event.id} (${event.type})`)

  const supabase = createServiceClient()

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        const userId = session.metadata?.supabase_user_id

        if (!userId) {
          console.error('No user ID in session metadata')
          break
        }

        // Get subscription details
        const subscription = await stripe.subscriptions.retrieve(
          session.subscription as string
        )

        // Upsert subscription record
        const { error } = await supabase.from('subscriptions').upsert({
          user_id: userId,
          tier: 'pro',
          status: subscription.status === 'active' ? 'active' : 'trialing',
          stripe_subscription_id: subscription.id,
          stripe_customer_id: subscription.customer as string,
          payment_provider: 'stripe',
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          cancel_at_period_end: subscription.cancel_at_period_end || false
        })

        if (error) {
          console.error('Database error:', error)
          return new Response(
            JSON.stringify({ error: error.message }),
            { status: 500 }
          )
        }

        console.log(`✅ Subscription created for user ${userId}`)
        break
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription

        const status =
          subscription.status === 'active' ? 'active' :
          subscription.status === 'canceled' ? 'canceled' :
          subscription.status === 'past_due' ? 'past_due' :
          subscription.status === 'trialing' ? 'trialing' : 'incomplete'

        const { error } = await supabase
          .from('subscriptions')
          .update({
            status,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            cancel_at_period_end: subscription.cancel_at_period_end || false
          })
          .eq('stripe_subscription_id', subscription.id)

        if (error) {
          console.error('Database error:', error)
          return new Response(
            JSON.stringify({ error: error.message }),
            { status: 500 }
          )
        }

        console.log(`✅ Subscription ${subscription.id} updated to ${status}`)
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice
        const customerId = invoice.customer as string

        const { error } = await supabase
          .from('subscriptions')
          .update({ status: 'past_due' })
          .eq('stripe_customer_id', customerId)

        if (error) {
          console.error('Database error:', error)
        }

        console.log(`⚠️ Payment failed for customer ${customerId}`)
        break
      }

      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    return new Response(JSON.stringify({ received: true }), { status: 200 })
  } catch (error) {
    console.error('Webhook handler error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500 }
    )
  }
})
```

### Complete RevenueCat Webhook Handler (Deno Edge Function)

```typescript
// Adapted from web/app/api/webhooks/revenuecat/route.ts

import { createServiceClient } from '../_shared/supabase.ts'

interface RevenueCatEvent {
  event: {
    id: string
    type: string
    app_user_id: string
    product_id: string
    period_type: string
    purchased_at_ms: number
    expiration_at_ms: number | null
    environment: string
    entitlement_ids: string[]
    transaction_id: string
    original_transaction_id: string
  }
}

Deno.serve(async (request) => {
  const expectedToken = Deno.env.get('REVENUECAT_WEBHOOK_SECRET')

  if (!expectedToken) {
    console.error('[RevenueCat] Webhook secret not configured')
    return new Response(
      JSON.stringify({ error: 'Webhook not configured' }),
      { status: 500 }
    )
  }

  // Parse body to check event type/environment
  let body: RevenueCatEvent
  try {
    body = await request.json()
  } catch (error) {
    console.error('[RevenueCat] Invalid JSON:', error)
    return new Response(
      JSON.stringify({ error: 'Invalid request body' }),
      { status: 400 }
    )
  }

  const event = body.event
  const isTestEvent = event.type === 'TEST'
  const isSandboxEvent = event.environment === 'SANDBOX'

  // Verify authorization
  const authHeader = request.headers.get('Authorization') ||
                     request.headers.get('authorization')

  let token: string | null = null
  if (authHeader) {
    token = authHeader.startsWith('Bearer ')
      ? authHeader.substring(7)
      : authHeader
  }

  // Allow TEST/SANDBOX without auth (RevenueCat limitation)
  if ((isSandboxEvent || isTestEvent) && !token) {
    console.warn(`[RevenueCat] ${event.type} event (${event.environment}) without auth (expected)`)
  } else if (!token) {
    console.error('[RevenueCat] Missing Authorization header')
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401 }
    )
  } else if (token !== expectedToken) {
    console.error('[RevenueCat] Token mismatch')
    return new Response(
      JSON.stringify({ error: 'Invalid authorization token' }),
      { status: 401 }
    )
  }

  console.log(`🔔 RevenueCat event: ${event.type} for user ${event.app_user_id}`)

  // Skip TEST events
  if (isTestEvent) {
    console.log('[RevenueCat] TEST event acknowledged')
    return new Response(JSON.stringify({ received: true }), { status: 200 })
  }

  const supabase = createServiceClient()

  try {
    // Determine tier from entitlements
    let tier: 'essential' | 'pro' | null = null
    if (event.entitlement_ids.includes('Smile Score Pro') ||
        event.entitlement_ids.includes('pro')) {
      tier = 'pro'
    } else if (event.entitlement_ids.includes('essential')) {
      tier = 'essential'
    }

    if (!tier) {
      console.log('[RevenueCat] No valid entitlement found')
      return new Response(JSON.stringify({ received: true }), { status: 200 })
    }

    const userId = event.app_user_id

    switch (event.type) {
      case 'INITIAL_PURCHASE': {
        const expirationDate = event.expiration_at_ms
          ? new Date(event.expiration_at_ms).toISOString()
          : null
        const purchaseDate = new Date(event.purchased_at_ms).toISOString()

        const { error } = await supabase.from('subscriptions').upsert({
          user_id: userId,
          tier: tier,
          status: 'active',
          revenuecat_subscription_id: event.transaction_id,
          revenuecat_customer_id: event.app_user_id,
          payment_provider: 'revenuecat',
          current_period_start: purchaseDate,
          current_period_end: expirationDate,
          cancel_at_period_end: false
        })

        if (error) {
          console.error('[RevenueCat] Database error:', error)
          return new Response(
            JSON.stringify({ error: error.message }),
            { status: 500 }
          )
        }

        console.log(`✅ Subscription created for user ${userId}`)
        break
      }

      case 'RENEWAL': {
        const expirationDate = event.expiration_at_ms
          ? new Date(event.expiration_at_ms).toISOString()
          : null
        const purchaseDate = new Date(event.purchased_at_ms).toISOString()

        const { error } = await supabase
          .from('subscriptions')
          .update({
            status: 'active',
            current_period_start: purchaseDate,
            current_period_end: expirationDate,
            cancel_at_period_end: false
          })
          .eq('revenuecat_customer_id', event.app_user_id)
          .eq('payment_provider', 'revenuecat')

        if (error) {
          console.error('[RevenueCat] Database error:', error)
        }

        console.log(`✅ Subscription renewed for user ${userId}`)
        break
      }

      case 'CANCELLATION': {
        const { error } = await supabase
          .from('subscriptions')
          .update({ cancel_at_period_end: true })
          .eq('revenuecat_customer_id', event.app_user_id)
          .eq('payment_provider', 'revenuecat')

        if (error) {
          console.error('[RevenueCat] Database error:', error)
        }

        console.log(`⚠️ Subscription cancelled for user ${userId}`)
        break
      }

      case 'EXPIRATION': {
        const { error } = await supabase
          .from('subscriptions')
          .update({ status: 'canceled' })
          .eq('revenuecat_customer_id', event.app_user_id)
          .eq('payment_provider', 'revenuecat')

        if (error) {
          console.error('[RevenueCat] Database error:', error)
        }

        console.log(`⚠️ Subscription expired for user ${userId}`)
        break
      }

      default:
        console.log(`[RevenueCat] Unhandled event type: ${event.type}`)
    }

    return new Response(JSON.stringify({ received: true }), { status: 200 })
  } catch (error) {
    console.error('[RevenueCat] Webhook handler error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500 }
    )
  }
})
```

### Testing Webhooks Locally with Stripe CLI

```bash
# Source: https://docs.stripe.com/stripe-cli/use-cli

# 1. Login to Stripe account
stripe login

# 2. Start local webhook listener (forwards to local Edge Function)
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook

# Output shows webhook signing secret:
# > Ready! Your webhook signing secret is whsec_abc123... (^C to quit)

# 3. Set signing secret in local env
export STRIPE_WEBHOOK_SIGNING_SECRET=whsec_abc123...

# 4. Start Supabase Edge Functions locally
supabase functions serve

# 5. Trigger test events
stripe trigger checkout.session.completed
stripe trigger customer.subscription.updated
stripe trigger invoice.payment_failed

# 6. View webhook logs in terminal
# Both Stripe CLI and Supabase logs show event processing
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Vercel API routes (Node.js) | Supabase Edge Functions (Deno) | Migration in progress | Global distribution, lower cold starts, closer to database |
| IP allowlisting | Signature verification (HMAC-SHA256) | Industry standard (2015+) | More secure, works across cloud providers, prevents spoofing |
| Synchronous processing | Async with immediate response | Webhook providers enforce timeouts (2018+) | Prevents timeout failures, reliable delivery |
| Manual retry logic | Provider automatic retries | Stripe (2017), RevenueCat (2019+) | 3-5 day retry window, exponential backoff built-in |
| Application-level deduplication | Database event ID tracking | Production best practice (2020+) | Survives restarts, prevents duplicates across instances |

**Deprecated/outdated:**
- **No signature verification:** Security vulnerability. Always verify signatures.
- **Long synchronous processing:** Webhooks timeout at 60 seconds. Return 200 immediately.
- **Testing in production only:** Stripe CLI enables local testing with real signatures since 2019.
- **Ignoring duplicate deliveries:** "Exactly once" is impossible. Design for "at least once" with idempotency.

## Open Questions

1. **Edge Function response time for webhook deliveries**
   - What we know: Must respond <60 seconds or timeout
   - What's unclear: Actual latency for Supabase Edge Functions processing webhooks
   - Recommendation: Monitor response times in logs, aim for <5 seconds

2. **Webhook event retention and debugging**
   - What we know: Should log all webhook events for debugging
   - What's unclear: Best practice for webhook_events table retention (7 days? 30 days? Forever?)
   - Recommendation: Start with 90-day retention, evaluate based on debugging needs

3. **Failed delivery alerting**
   - What we know: Stripe/RevenueCat dashboards show failed deliveries
   - What's unclear: Should implement custom alerting (email, Slack) for critical events
   - Recommendation: Monitor dashboards initially, add alerting if failures occur

4. **Webhook testing in staging environment**
   - What we know: Stripe CLI works locally, RevenueCat has TEST events
   - What's unclear: Best practice for testing webhooks in staging with real Stripe/RevenueCat accounts
   - Recommendation: Use Stripe test mode and RevenueCat sandbox for staging, separate webhook endpoints

## Sources

### Primary (HIGH confidence)

- [Stripe Webhooks Documentation](https://docs.stripe.com/webhooks) - Official webhook implementation guide
- [Handle Signed Stripe Webhooks in Deno Edge Function](https://supabase.com/docs/guides/functions/examples/stripe-webhooks) - Supabase official example
- [RevenueCat Webhooks Documentation](https://www.revenuecat.com/docs/integrations/webhooks) - Official webhook integration guide
- **/websites/stripe** (Context7) - Signature verification, constructEvent patterns
- **/websites/supabase** (Context7) - Edge Functions, CORS, deployment

### Secondary (MEDIUM confidence)

- [Best practices I wish we knew when integrating Stripe webhooks](https://www.stigg.io/blog-posts/best-practices-i-wish-we-knew-when-integrating-stripe-webhooks) - Production lessons learned
- [Handling Payment Webhooks Reliably](https://medium.com/@sohail_saifii/handling-payment-webhooks-reliably-idempotency-retries-validation-69b762720bf5) - Idempotency and retry patterns
- [Webhook Best Practices: Production-Ready Implementation Guide](https://inventivehq.com/blog/webhook-best-practices-guide) - Industry best practices
- [Handling failed webhook deliveries - GitHub Docs](https://docs.github.com/en/webhooks/using-webhooks/handling-failed-webhook-deliveries) - Error handling patterns
- [Set up and deploy a webhook | Stripe Documentation](https://docs.stripe.com/webhooks/quickstart) - Quickstart guide
- [Use the Stripe CLI | Stripe Documentation](https://docs.stripe.com/stripe-cli/use-cli) - Local testing with Stripe CLI

### Tertiary (LOW confidence)

- Web search results on webhook security 2026 - Community discussions
- RevenueCat Community forums - Known limitations (SANDBOX auth, TEST events)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official Stripe and Supabase documentation, verified in Context7
- Architecture: HIGH - Patterns from official examples and current project implementation
- Pitfalls: HIGH - Common mistakes verified across multiple authoritative sources and production incidents

**Research date:** 2026-01-27
**Valid until:** 60 days (webhook systems stable, but Stripe API version updates quarterly)

**Migration scope:**
- Stripe webhook: `web/app/api/webhooks/stripe/route.ts` → `supabase/functions/stripe-webhook/index.ts`
- RevenueCat webhook: `web/app/api/webhooks/revenuecat/route.ts` → `supabase/functions/revenuecat-webhook/index.ts`

**Dependencies:**
- Phase 1: RLS policies completed (service role client bypasses RLS)
- Phase 2: Edge function migration pattern established
- Stripe account with webhook endpoints configured
- RevenueCat account with webhook authorization token configured

**Environment variables required:**
- `STRIPE_API_KEY` - Stripe secret key
- `STRIPE_WEBHOOK_SIGNING_SECRET` - Webhook endpoint secret from Stripe dashboard
- `REVENUECAT_WEBHOOK_SECRET` - Authorization token from RevenueCat dashboard
- `SUPABASE_URL` - Project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Service role key for database access
