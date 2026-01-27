# Architecture

**Analysis Date:** 2026-01-26

## Pattern Overview

**Overall:** Multi-platform monorepo with shared backend, separate frontend applications (Next.js web and Expo mobile), and decoupled API layer.

**Key Characteristics:**
- Monorepo structure with `/web`, `/mobile`, and `/supabase` directories
- API-first architecture with Next.js API routes as primary backend
- Supabase as managed database and authentication layer
- Client-side rendering for real-time features with server-side rendering for public pages
- Cross-platform data synchronization through Supabase
- Event-driven patterns for async operations (webhooks, notifications)

## Layers

**Presentation Layer (Web):**
- Purpose: Server-rendered and client-rendered Next.js application for desktop/browser users
- Location: `/web/app`, `/web/components`
- Contains: Page components with file-based routing, UI components, layout components
- Depends on: API layer, Supabase client, Authentication context
- Used by: End users via web browser

**Presentation Layer (Mobile):**
- Purpose: React Native/Expo application for iOS and Android users
- Location: `/mobile/screens`, `/mobile/components`, `/mobile/app`
- Contains: Screen components with tab and stack navigation, platform-specific UI components
- Depends on: API layer (via proxy), Supabase client, Authentication context, RevenueCat SDK
- Used by: End users via iOS/Android devices

**API Layer:**
- Purpose: Serverless API endpoints handling business logic, external integrations, webhooks
- Location: `/web/app/api`
- Contains: Route handlers for analyses, authentication, payments, notifications, admin operations
- Depends on: Supabase server client, OpenAI, Stripe, RevenueCat, Redis, external services
- Used by: Mobile and web frontends, external webhooks

**Service Layer:**
- Purpose: Shared business logic and external service integrations
- Location: `/web/lib` (shared by API), `/mobile/lib`
- Contains: Supabase client wrappers, OpenAI integration, Stripe operations, email service, notification scheduling, analysis logic
- Depends on: SDKs and external APIs
- Used by: API routes and client components

**Data Layer:**
- Purpose: Supabase-managed PostgreSQL database with RLS policies
- Location: `/supabase/migrations`
- Contains: Database schema, migrations, security policies
- Depends on: Supabase infrastructure
- Used by: API layer and clients via Supabase SDK

## Data Flow

**Authentication Flow:**
1. User initiates login/signup on web or mobile
2. Client sends credentials to Supabase Auth
3. Supabase returns session and JWT token
4. Client stores session (cookies for web, SecureStore for mobile)
5. Subsequent requests include JWT in Authorization header
6. API routes verify user via Supabase server client

**Analysis Creation Flow:**
1. Mobile user captures image via camera (`/mobile/app/camera/CameraScreen`)
2. Image uploaded to API endpoint (`/web/app/api/analyses/create/route.ts`)
3. API verifies user authentication and enforces analysis limits
4. OpenAI API called to analyze image and generate recommendations
5. Analysis results stored in Supabase database
6. Response returned to mobile client
7. Routines and habits generated from analysis via AI
8. Web dashboard reflects new analysis via real-time data sync

**Subscription/Payment Flow:**
1. User initiates subscription purchase (Stripe web, RevenueCat mobile)
2. Webhook received at `/web/app/api/webhooks/stripe/route.ts` or `/web/app/api/webhooks/revenuecat/route.ts`
3. Webhook handler updates user subscription status in database
4. Mobile RevenueCat SDK syncs entitlements with `/web/app/api/revenuecat/sync/route.ts`
5. API gates premium features based on subscription status

**Notification Flow:**
1. Backend schedules notifications via `/web/app/api/notifications/schedule/route.ts`
2. Scheduled task triggered by cron or background job
3. Notification payload sent via push notification service
4. Mobile app receives notification in background
5. User taps notification, which navigates via deep link handling in `App.tsx`
6. App handles initial notification route via `handleInitialNotification`

**State Management:**
- Web: React Context API (`/web/lib/auth/context.tsx`) for authentication state, component-level state via `useState`
- Mobile: React Context API (`/mobile/lib/auth/context.tsx`) for authentication, component-level state, AsyncStorage for persistence
- Cross-app: Supabase client manages session state and real-time subscriptions
- Server state: Stored in Supabase PostgreSQL with RLS policies enforcing row-level security

## Key Abstractions

**Authentication Context:**
- Purpose: Centralized authentication state management
- Examples: `/web/lib/auth/context.tsx`, `/mobile/lib/auth/context.tsx`
- Pattern: React Context Provider wraps entire app tree, provides user state and signOut function

**Supabase Client Wrapper:**
- Purpose: Singleton Supabase client instance with proper configuration
- Examples: `/web/lib/supabase/client.ts`, `/mobile/lib/supabase/client.ts`
- Pattern: Platform-specific storage adapters (cookies for web, SecureStore for mobile)

**API Route Handler Pattern:**
- Purpose: Standardized pattern for API endpoints with CORS, logging, error handling
- Examples: `/web/app/api/analyses/create/route.ts`, `/web/app/api/analyses/limit/route.ts`
- Pattern: Export OPTIONS, GET, POST, DELETE functions with request/response handling, comprehensive logging

**Protected Route Component:**
- Purpose: Wrapper for routes requiring authentication
- Examples: `/web/components/auth/ProtectedRoute.tsx`, `/web/components/auth/AdminProtectedRoute.tsx`
- Pattern: Checks authentication state, redirects to login if unauthenticated

**Subscription Gate Component:**
- Purpose: Restrict premium features to subscription holders
- Examples: `/web/components/auth/SubscriptionGate.tsx`, `/mobile/components/SubscriptionGate.tsx`
- Pattern: Checks subscription status, shows upgrade prompt or feature content conditionally

**Service Layer Functions:**
- Purpose: Encapsulate external service integrations and business logic
- Examples: `/web/lib/stripe`, `/web/lib/openai`, `/web/lib/analysis`, `/mobile/lib/revenuecat`
- Pattern: Pure functions or classes wrapping SDK calls, error handling, logging

## Entry Points

**Web Application:**
- Location: `/web/app/layout.tsx`
- Triggers: Browser loads web application
- Responsibilities: Sets up root providers (AuthProvider, ThemeProvider), loads fonts, renders layout with navigation

**Web API Endpoints:**
- Location: `/web/app/api/**/*.ts`
- Triggers: Client-side fetch requests from frontend or mobile app, webhooks from external services
- Responsibilities: Route-specific business logic, database operations, external service calls

**Mobile Application:**
- Location: `/mobile/App.tsx`
- Triggers: App launch or app state change
- Responsibilities: Sets up root providers (AuthProvider), initializes navigation stack, configures theme

**Homepage:**
- Location: `/web/app/page.tsx`
- Triggers: User navigates to root URL
- Responsibilities: Server-rendered public landing page with marketing content

**Dashboard (Web):**
- Location: `/web/app/dashboard/page.tsx`
- Triggers: Authenticated user navigates to dashboard
- Responsibilities: Main application UI showing analyses, stats, quick actions

**Dashboard (Mobile):**
- Location: `/mobile/screens/DashboardScreen.tsx`
- Triggers: Authenticated user opens app
- Responsibilities: Bottom-tab-based navigation hub with key metrics and navigation buttons

## Error Handling

**Strategy:** Multi-layered error handling with user-friendly messages and detailed server logging.

**Patterns:**
- Error Boundary components catch React render errors: `/web/components/ui/ErrorBoundary.tsx`, `/mobile/components/ErrorBoundary.tsx`
- API routes wrap logic in try-catch, return standardized error responses with HTTP status codes
- Supabase errors caught and transformed to client-friendly messages
- Comprehensive logging in API routes with request/response details for debugging
- Mobile app includes error handler utility: `/mobile/utils/errorHandler.ts`
- Failed operations show toast notifications or modal alerts to user

## Cross-Cutting Concerns

**Logging:**
- Web API: Detailed console logging in route handlers with context (request details, timestamps)
- Mobile: Error logging via Sentry (production only), error handler utility for consistency
- Pattern: Prepend context identifier to logs (e.g., `[Analysis API]`, `[Auth]`)

**Validation:**
- API routes validate request bodies and headers before processing
- Mobile/web clients perform client-side validation before submission
- Supabase RLS policies enforce row-level validation at database level

**Authentication:**
- JWT tokens managed by Supabase Auth
- Mobile and web use secure storage (SecureStore/cookies) for session persistence
- API routes extract user from Supabase server client using JWT token
- Protected route components check authentication context before rendering

**Rate Limiting:**
- Internal rate limit API at `/web/app/api/internal/rate-limit/route.ts`
- Upstash Redis used for distributed rate limiting on Vercel
- Analysis creation endpoint enforces per-user and global limits via `/web/lib/analysis/limits.ts`

**CORS:**
- API routes export OPTIONS handler with explicit CORS headers
- Mobile and web apps have different origin requirements handled per-route
- Credentials included in cross-origin requests to mobile app (`Access-Control-Allow-Credentials: true`)

---

*Architecture analysis: 2026-01-26*
