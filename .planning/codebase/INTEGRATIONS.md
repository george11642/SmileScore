# External Integrations

**Analysis Date:** 2026-01-26

## APIs & External Services

**Database & Authentication:**
- Supabase
  - What it's used for: User authentication, data storage (PostgreSQL), file storage
  - SDK/Client: `@supabase/supabase-js` (2.83.0), `@supabase/ssr` (0.7.0)
  - Auth: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
  - Client implementations: `web/lib/supabase/client.ts`, `web/lib/supabase/server.ts`, `web/lib/supabase/admin.ts`, `mobile/lib/supabase/client.ts`

**AI & Vision:**
- OpenAI
  - What it's used for: Image analysis using Vision API for oral hygiene scoring
  - SDK/Client: `openai` (6.9.1)
  - Auth: `OPENAI_API_KEY` (server-only)
  - Implementation: `web/lib/openai/client.ts`
  - Usage: Photo analysis in `web/app/api/analyses/create/route.ts`

**Payment Processing (Web):**
- Stripe
  - What it's used for: Subscription checkout, payment processing, subscription management
  - SDK/Client: `stripe` (20.0.0)
  - Auth: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
  - Webhook endpoint: `POST /api/webhooks/stripe`
  - Webhook events handled: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`
  - Implementation: `web/lib/stripe/client.ts`, `web/app/api/webhooks/stripe/route.ts`
  - Additional features: Customer portal sessions via `web/app/api/stripe/create-portal-session/route.ts`

**In-App Purchases (Mobile):**
- RevenueCat
  - What it's used for: Cross-platform subscription management for iOS and Android
  - SDK/Client: `react-native-purchases` (8.2.0)
  - Auth: `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS`, `EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID`
  - Webhook endpoint: `POST /api/webhooks/revenuecat`
  - Webhook auth: `REVENUECAT_WEBHOOK_SECRET`
  - Implementation: `mobile/lib/revenuecat/client.ts`, `web/app/api/revenuecat/sync/route.ts`, `web/app/api/revenuecat/attribution/route.ts`
  - Events: Purchase events, subscription updates, referral attribution
  - Backend endpoints for scripts: `web/scripts/grant-affiliate-entitlement*.ts` (grant promotional entitlements)

**Email Service:**
- Resend
  - What it's used for: Transactional email delivery (confirmations, notifications, referral emails)
  - SDK/Client: `resend` (6.5.0)
  - Auth: `RESEND_API_KEY`
  - From address: `RESEND_FROM_EMAIL` (defaults to noreply@smilescore.com)
  - Implementation: `web/lib/resend/client.ts`
  - Email functions in `web/lib/emails/send.ts`: subscription confirmations, referral success, commission tier upgrades

**Rate Limiting & Caching:**
- Upstash Redis
  - What it's used for: Rate limiting for API endpoints
  - SDK/Client: `@upstash/redis` (1.35.7), `@upstash/ratelimit` (2.0.7), alternative `ioredis` (5.8.2)
  - Auth: `REDIS_URL` or `smilescore_REDIS_URL`
  - Implementation: `web/lib/redis/client.ts` with sliding window algorithm
  - Supports: redislabs.com, redis.cloud, upstash.io providers with TLS
  - Fallback: In-memory rate limiting if Redis unavailable
  - Usage: API endpoint protection (analyses, notifications, affiliate clicks)

## Data Storage

**Databases:**
- Supabase PostgreSQL
  - Connection: Via `NEXT_PUBLIC_SUPABASE_URL` and service role key
  - Client: `@supabase/supabase-js` (direct client), `@supabase/ssr` (server integration)
  - Schema types: Auto-generated in `web/types/database.ts`
  - Tables: profiles, subscriptions, analyses, routine_templates, user_routines, habit_logs, affiliates, referrals, commissions, payouts, payout_preferences

**File Storage:**
- Supabase Storage
  - Bucket: `user-photos` (public access)
  - Image formats: Photo uploads for analysis
  - Use: Store user oral health analysis photos
  - CDN URLs: Configured remote patterns in `web/next.config.ts` for `**.supabase.co` and `**.supabase.in`

**Caching:**
- Redis (Upstash or self-hosted)
  - Purpose: Rate limiting, session data
  - Optional: Falls back to in-memory if not available

## Authentication & Identity

**Auth Provider:**
- Supabase Auth
  - Implementation: Row-level security (RLS) policies
  - Mechanisms: Email/password authentication
  - Session management: Via Supabase cookies in `web/lib/supabase/server.ts`
  - Mobile auth sync: `web/app/api/auth/sync-session/route.ts`
  - Client implementations: `web/lib/auth/context.tsx` (React context)

## Monitoring & Observability

**Error Tracking:**
- Sentry (Optional)
  - Packages: `@sentry/nextjs` (optional), `@sentry/react-native` (~7.2.0)
  - Auth: `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`
  - Configuration: Conditional initialization in `web/sentry.server.config.ts`, `web/sentry.client.config.ts`
  - Status: Only enabled in production
  - Features: Source map uploads, session replay (10% sample rate), automatic instrumentation
  - Mobile: `web/sentry.edge.config.ts` for edge functions

**Logs:**
- Console logging
  - Approach: Direct console.log/console.error throughout codebase
  - No centralized logging service detected

**Monitoring:**
- Vercel Cron (Web)
  - Purpose: Scheduled jobs (notification scheduling, routine health checks)
  - Auth: `CRON_SECRET` for verification

## CI/CD & Deployment

**Hosting:**
- Vercel (Web)
  - Platform: Serverless Next.js functions
  - Environment: Production deployment target
  - Auto-deploying from GitHub

- EAS Build (Mobile)
  - Platform: Expo Application Services for iOS/Android builds
  - Command: `eas build --platform ios` or `eas build --platform android`
  - Configuration: Managed by `app.json` and EAS CLI

**CI Pipeline:**
- GitHub Actions (inferred)
  - No explicit workflow files found

**Build Process:**
- Web: `npm run build:expo` (build Expo web to static), then `next build`
- Mobile: EAS build service for iOS and Android

## Environment Configuration

**Required env vars (Web - .env.local or production):**
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon key
- `SUPABASE_SERVICE_ROLE_KEY` - Service role (server-side operations)
- `STRIPE_SECRET_KEY` - Stripe API key
- `STRIPE_WEBHOOK_SECRET` - Webhook signature verification
- `OPENAI_API_KEY` - OpenAI Vision API key
- `RESEND_API_KEY` - Email service key
- `VAPID_PRIVATE_KEY` - Web push notifications

**Required env vars (Mobile - .env):**
- `EXPO_PUBLIC_SUPABASE_URL` - Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon key
- `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS` - RevenueCat iOS SDK key
- `EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID` - RevenueCat Android SDK key
- `APPLE_SHARED_SECRET` - Apple IAP shared secret

**Optional env vars:**
- `REDIS_URL` / `smilescore_REDIS_URL` - Redis for rate limiting
- `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` - Error tracking
- `REVENUECAT_WEBHOOK_SECRET` - RevenueCat webhook verification
- `CRON_SECRET` - Scheduled job authentication
- `NEXT_PUBLIC_APP_URL` - App base URL for API calls
- `NEXT_PUBLIC_PRICE_MONTHLY`, `NEXT_PUBLIC_PRICE_YEARLY` - Display prices

**Secrets location:**
- Development: `.env.local` (web), `.env` (mobile)
- Production: Vercel environment variables dashboard, Expo secrets management
- None committed to git (using .gitignore)

## Webhooks & Callbacks

**Incoming (Server receiving):**

**Stripe Webhook:**
- Endpoint: `POST /api/webhooks/stripe`
- Location: `web/app/api/webhooks/stripe/route.ts`
- Events handled:
  - `checkout.session.completed` - Create subscription, send confirmation email
  - `customer.subscription.created` - Subscription created
  - `customer.subscription.updated` - Update subscription status/billing period
  - `customer.subscription.deleted` - Mark subscription as canceled
  - `invoice.payment_failed` - Handle failed payments
- Signature verification: Stripe `stripe-signature` header validation
- Webhook secret: `STRIPE_WEBHOOK_SECRET`

**RevenueCat Webhook:**
- Endpoint: `POST /api/webhooks/revenuecat`
- Location: `web/app/api/webhooks/revenuecat/route.ts`
- Events handled:
  - Purchase events (iOS, Android)
  - Subscription renewal
  - Referral attribution
  - Entitlement changes
- Signature verification: Authorization header with `REVENUECAT_WEBHOOK_SECRET`
- Production vs Sandbox: Different auth handling for environment

**Outgoing (Server calling):**

**RevenueCat Attribution:**
- Endpoint: `POST /api/revenuecat/attribution`
- Location: `web/app/api/revenuecat/attribution/route.ts`
- Purpose: Send referral code attribution when purchase completes
- Called from: Mobile app after RevenueCat purchase, grant-affiliate scripts

**RevenueCat Sync:**
- Endpoint: `POST /api/revenuecat/sync`
- Location: `web/app/api/revenuecat/sync/route.ts`
- Purpose: Sync mobile subscription data to backend Supabase
- Called from: Mobile app after successful purchase or app launch

**Email Callbacks:**
- Resend email delivery tracking (webhook configuration in Resend dashboard, not implemented in codebase)

## Data Flows

**Subscription Flow (Web Stripe):**
1. User clicks subscribe → Stripe Checkout session created
2. User completes payment → Stripe sends `checkout.session.completed` webhook
3. Backend creates subscription record in Supabase
4. Confirmation email sent via Resend

**Subscription Flow (Mobile RevenueCat):**
1. User purchases in-app → RevenueCat processes payment via App Store/Play Store
2. RevenueCat sends webhook to backend
3. Backend creates/updates subscription in Supabase
4. Optional: Send confirmation via Resend

**Referral Attribution Flow:**
1. User clicks referral link with `referralCode` query param
2. During checkout (Stripe) or purchase (RevenueCat), referral code attached to session/subscription
3. Webhook includes referral info
4. Backend creates referral record linking affiliate to new user
5. Commission calculated and tracked

**Image Analysis Flow:**
1. User uploads photo via mobile/web
2. Photo stored in Supabase Storage
3. Backend calls OpenAI Vision API with photo URL
4. Analysis results stored in Supabase `analyses` table
5. Recommendations displayed to user

**Rate Limiting:**
1. Request arrives at API endpoint
2. Redis client checks sliding window counter for IP/user
3. If over limit: return 429 response
4. If available: allow request, increment counter
5. Fallback: Allow if Redis unavailable

---

*Integration audit: 2026-01-26*
