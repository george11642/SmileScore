# Codebase Structure

**Analysis Date:** 2026-01-26

## Directory Layout

```
SmileScore/
├── web/                         # Next.js web application
│   ├── app/                     # Next.js app directory (file-based routing)
│   │   ├── (auth)/              # Authentication routes (grouped route)
│   │   ├── admin/               # Admin dashboard and operations
│   │   ├── affiliate-program/   # Affiliate program landing
│   │   ├── api/                 # Serverless API endpoints
│   │   ├── dashboard/           # Main authenticated application
│   │   ├── features/            # Features marketing page
│   │   ├── learn/               # Educational content pages
│   │   ├── pricing/             # Pricing page
│   │   ├── ref/                 # Referral link handler
│   │   ├── support/             # Support page
│   │   ├── terms/               # Terms of service
│   │   └── privacy/             # Privacy policy
│   ├── components/              # Reusable React components
│   │   ├── ui/                  # Base UI components (Button, Card, Badge)
│   │   ├── auth/                # Auth-related components (ProtectedRoute, SessionSync)
│   │   ├── layout/              # Layout components (Navigation, Footer)
│   │   ├── analyses/            # Analysis display components
│   │   ├── achievements/        # Achievement-related components
│   │   ├── routines/            # Routine management components
│   │   ├── products/            # Product recommendation components
│   │   ├── progress/            # Progress tracking components
│   │   ├── share/               # Sharing feature components
│   │   ├── educational/         # Educational content components
│   │   ├── dentist/             # Dentist portal components
│   │   ├── notifications/       # Notification-related components
│   │   └── homepage/            # Homepage-specific components
│   ├── lib/                     # Shared utilities and service layer
│   │   ├── auth/                # Authentication utilities
│   │   ├── supabase/            # Supabase client instances and utilities
│   │   ├── analysis/            # Analysis logic and helpers
│   │   ├── openai/              # OpenAI integration
│   │   ├── stripe/              # Stripe payment integration
│   │   ├── notifications/       # Push notification utilities
│   │   ├── emails/              # Email service integration (Resend)
│   │   ├── achievements/        # Achievement calculation logic
│   │   ├── habits/              # Habit tracking logic
│   │   ├── routines/            # Routine generation and customization
│   │   ├── products/            # Product recommendation logic
│   │   ├── redis/               # Redis/Upstash utilities
│   │   ├── subscription/        # Subscription management
│   │   ├── educational/         # Educational content data
│   │   ├── resend/              # Email service client
│   │   └── utils/               # General utilities (referral tracking, helpers)
│   ├── public/                  # Static assets
│   ├── types/                   # TypeScript type definitions
│   └── next.config.ts           # Next.js configuration with Sentry

├── mobile/                      # React Native Expo application
│   ├── app/                     # Expo app directory
│   │   └── camera/              # Camera capture screen
│   ├── screens/                 # Main screen components
│   │   ├── DashboardScreen.tsx  # Main dashboard
│   │   ├── AnalysesScreen.tsx   # Analysis history
│   │   ├── RoutinesScreen.tsx   # Daily routine management
│   │   ├── HabitsScreen.tsx     # Habit tracking
│   │   ├── ProfileScreen.tsx    # User profile and settings
│   │   ├── PricingScreen.tsx    # Subscription options
│   │   ├── LoginScreen.tsx      # Authentication
│   │   ├── SignupScreen.tsx     # Account creation
│   │   ├── OnboardingScreen.tsx # User onboarding flow
│   │   ├── AchievementsScreen.tsx # Achievement view
│   │   ├── ProgressScreen.tsx   # Progress visualization
│   │   ├── LearnScreen.tsx      # Educational content
│   │   ├── DentistScreen.tsx    # Dentist referral features
│   │   └── [others]             # Specialized screens
│   ├── components/              # Reusable UI components
│   │   ├── ui/                  # Base components (buttons, inputs, custom UI)
│   │   ├── ErrorBoundary.tsx    # Error boundary wrapper
│   │   ├── AnalysisLoadingScreen.tsx # Loading state for analysis
│   │   ├── ShareCard.tsx        # Share result card
│   │   └── SubscriptionGate.tsx # Premium feature gate
│   ├── lib/                     # Shared utilities and service layer
│   │   ├── auth/                # Authentication and auth context
│   │   ├── supabase/            # Supabase client with secure storage
│   │   ├── notifications/       # Push notification handling
│   │   ├── revenuecat/          # RevenueCat subscription integration
│   │   ├── routines/            # Routine management logic
│   │   ├── ai/                  # AI-related utilities
│   │   ├── theme.ts             # Light/dark theme definitions
│   │   └── utils/               # General utilities
│   ├── utils/                   # Utility functions
│   │   ├── useResponsive.ts     # Responsive design hook
│   │   ├── responsiveStyles.ts  # Dynamic styling utilities
│   │   ├── errorHandler.ts      # Error handling utility
│   │   └── [others]             # Other utilities
│   ├── types/                   # TypeScript type definitions
│   ├── assets/                  # Images and static assets
│   ├── App.tsx                  # Root app component with navigation
│   └── index.ts                 # App entry point

├── supabase/                    # Database configuration
│   └── migrations/              # SQL migration files for schema

├── docs/                        # Documentation
├── scripts/                     # Build and utility scripts
└── .planning/codebase/          # GSD planning documents
```

## Directory Purposes

**`/web/app`:**
- Purpose: Next.js app router directory defining all routes and API endpoints
- Contains: Page components, layout files, API route handlers
- Key files: `page.tsx` for main home page, `layout.tsx` for root layout

**`/web/app/api`:**
- Purpose: Serverless API endpoint definitions
- Contains: POST/GET/DELETE handlers for business operations
- Organization: Grouped by feature (analyses, stripe, notifications, admin, etc.)

**`/web/app/dashboard`:**
- Purpose: Authenticated user application routes
- Contains: All routes accessible after login (analyses, progress, routines, settings)
- Key files: `page.tsx` main dashboard, subdirectories for features

**`/web/components`:**
- Purpose: Shared, reusable React components
- Contains: Feature-specific components organized by domain
- Pattern: Each subdirectory corresponds to a feature area

**`/web/lib`:**
- Purpose: Core business logic, service integrations, and utilities
- Contains: Service classes/functions, API client wrappers, helper utilities
- Organization: One directory per domain/integration

**`/mobile/screens`:**
- Purpose: Full-screen components representing app pages
- Contains: Large, feature-complete components with navigation
- Key pattern: Each file is one screen, imports components from `/mobile/components`

**`/mobile/components`:**
- Purpose: Reusable UI and feature components for mobile
- Contains: Smaller components used within screens
- Key files: UI base components in `ui/` subdirectory

**`/mobile/lib`:**
- Purpose: Shared mobile utilities and service integration
- Contains: Supabase client setup, auth context, notification handlers
- Key file: `auth/context.tsx` for authentication state

**`/supabase/migrations`:**
- Purpose: Database schema evolution
- Contains: Timestamped SQL files defining database structure
- Key files: Initial schema, RLS policies, table definitions

## Key File Locations

**Entry Points:**

- `web/app/layout.tsx`: Root layout for web app, sets up providers
- `web/app/page.tsx`: Public homepage
- `web/app/dashboard/page.tsx`: Main authenticated dashboard
- `mobile/App.tsx`: Root component for mobile app, sets up navigation stacks
- `mobile/index.ts`: Mobile app entry point

**Configuration:**

- `web/next.config.ts`: Next.js configuration, Sentry setup, security headers
- `web/tsconfig.json`: TypeScript compiler options with path aliases
- `mobile/app.json`: Expo configuration
- `mobile/tsconfig.json`: TypeScript config for mobile
- `supabase/migrations/`: Database schema files

**Core Logic:**

- `web/lib/supabase/client.ts`: Browser Supabase client
- `web/lib/supabase/server.ts`: Server-side Supabase client
- `web/lib/auth/context.tsx`: Authentication context for web
- `mobile/lib/auth/context.tsx`: Authentication context for mobile
- `web/lib/analysis/limits.ts`: Analysis creation rate limiting
- `web/lib/openai/client.ts`: OpenAI API integration
- `web/lib/stripe/`: Stripe payment handling

**Testing:**

- No dedicated test directory detected; tests would be co-located with source files

## Naming Conventions

**Files:**
- React components: PascalCase with `.tsx` extension (e.g., `DashboardScreen.tsx`, `AnalysisCard.tsx`)
- Utilities and services: camelCase with `.ts` extension (e.g., `errorHandler.ts`, `useResponsive.ts`)
- API routes: lowercase with `.ts` extension in `app/api/` directory (e.g., `route.ts`)
- Constants/config files: camelCase or SCREAMING_SNAKE_CASE (e.g., `theme.ts`, `colors.ts`)

**Directories:**
- Feature-based organization: lowercase, plural when appropriate (e.g., `/components/analyses`, `/lib/notifications`)
- Protected route groups: parentheses syntax for Next.js (e.g., `(auth)`, `(dashboard)`)

**Functions:**
- Component names: PascalCase (e.g., `DashboardScreen`, `ErrorBoundary`)
- Hook names: camelCase starting with `use` (e.g., `useAuth`, `useResponsive`)
- Utility functions: camelCase (e.g., `enforceAnalysisLimit`, `handleError`)
- Event handlers: camelCase with prefix like `handle` or `on` (e.g., `handleImageCapture`, `onSubmit`)

**Variables:**
- Constants: SCREAMING_SNAKE_CASE (e.g., `CORS_HEADERS`, `MAX_IMAGE_SIZE`)
- State/regular variables: camelCase (e.g., `userId`, `isLoading`)
- Type/interface names: PascalCase (e.g., `AuthContextType`, `Profile`)

**Types:**
- Interfaces: PascalCase, often named `[Feature]Type` (e.g., `AuthContextType`, `ProfileData`)
- Type aliases: PascalCase (e.g., `User`, `Analysis`)
- Enums: PascalCase (e.g., `SubscriptionTier`)

## Where to Add New Code

**New Feature (End-to-End):**
- Web pages: `web/app/dashboard/[feature-name]/page.tsx`
- Mobile screens: `mobile/screens/[Feature]Screen.tsx`
- Components: Create feature subdirectory in `web/components/[feature]` and `mobile/components/`
- API endpoints: `web/app/api/[feature]/[action]/route.ts`
- Business logic: `web/lib/[feature]/` and/or `mobile/lib/[feature]/`
- Database schema: `supabase/migrations/[timestamp]_add_[feature].sql`
- Types: `web/types/[feature].ts` and/or `mobile/types/[feature].ts`

**New Component (Web):**
- If shared UI primitive: `web/components/ui/[ComponentName].tsx`
- If feature-specific: `web/components/[feature]/[ComponentName].tsx`
- Import with path alias: `import { ComponentName } from '@/components/[feature]/[ComponentName]'`

**New Component (Mobile):**
- If shared UI: `mobile/components/ui/[ComponentName].tsx`
- If screen component: `mobile/screens/[FeatureName]Screen.tsx`
- If feature component: `mobile/components/[ComponentName].tsx`
- Import with relative path: `import { ComponentName } from '../components/[ComponentName]'`

**New API Endpoint:**
- Location: `web/app/api/[category]/[action]/route.ts`
- Export functions: `OPTIONS` (CORS preflight), `GET`, `POST`, `DELETE` as needed
- Import utilities: Create service functions in `web/lib/[feature]/` for reuse
- Pattern: Start with CORS headers, user auth check, input validation, error handling

**Shared Utilities:**
- Generic helpers: `web/lib/utils/` or `mobile/utils/`
- Feature-specific: `web/lib/[feature]/helpers.ts`
- Hooks (React): `web/hooks/` or `mobile/hooks/` (create if needed)

**Environment Configuration:**
- Web: `.env.local` and `.env.example` in `/web`
- Mobile: `.env` and `env.example` in `/mobile`
- Both: Use NEXT_PUBLIC_ prefix (web) or EXPO_PUBLIC_ prefix (mobile) for client-side variables

## Special Directories

**`web/app/(auth)`:**
- Purpose: Authentication-related routes (login, signup, password reset)
- Generated: No
- Committed: Yes
- Pattern: Uses Next.js route groups to organize auth routes without affecting URL structure

**`web/public`:**
- Purpose: Static assets served directly by Next.js
- Generated: No
- Committed: Yes
- Contents: Images, icons, fonts

**`mobile/assets`:**
- Purpose: Image and static asset files for mobile app
- Generated: No
- Committed: Yes

**`web/.next`:**
- Purpose: Next.js build output
- Generated: Yes (created during build)
- Committed: No

**`mobile/.expo`:**
- Purpose: Expo CLI cache and build artifacts
- Generated: Yes (created by Expo)
- Committed: No

**`supabase/.temp`:**
- Purpose: Temporary files for Supabase CLI
- Generated: Yes (created by Supabase CLI)
- Committed: No

**`node_modules`:**
- Purpose: Installed dependencies
- Generated: Yes (created by npm/yarn)
- Committed: No

## Import Path Aliases

**Web:**
- `@/*`: Maps to `/web/` root for absolute imports
- Example: `import { Button } from '@/components/ui/Button'`

**Mobile:**
- Relative paths used throughout (no aliases configured)
- Example: `import { Button } from '../components/ui/Button'`

---

*Structure analysis: 2026-01-26*
