# Technology Stack

**Analysis Date:** 2026-01-26

## Languages

**Primary:**
- TypeScript 5.x - Used throughout both web and mobile applications
- JavaScript - Runtime scripts and utilities

**Secondary:**
- SQL - Supabase migrations and database operations

## Runtime

**Environment:**
- Node.js 18+ (web backend and scripts)
- React Native 0.81.5 (mobile app)
- Expo 54.0.25 (mobile development platform)

**Package Manager:**
- npm (used across monorepo)
- Lockfile: `package-lock.json` present in root

## Frameworks

**Core:**
- Next.js 16.0.3 - Web application framework (API routes, SSR, server components)
- React 19.2.0 - Web UI library
- React 19.1.0 - Mobile app UI library
- React Native 0.81.5 - Mobile app framework
- Expo 54.0.25 - React Native development and build platform

**Styling:**
- Tailwind CSS 4 - Web utility-first CSS framework
- TailwindCSS PostCSS 4 - PostCSS plugin
- Lucide React 0.554.0 - Web icon library
- Lucide React Native 0.554.0/0.555.0 - Mobile icon library

**UI Components & Motion:**
- Framer Motion 12.23.24 - Web animations and gestures
- Moti 0.30.0 - Mobile animations
- React Native Reanimated 4.1.1 - Mobile advanced animations
- Expo Linear Gradient 15.0.7 - Gradient support for mobile
- Expo Blur 15.0.7 - Blur effects for mobile

**Navigation (Mobile):**
- React Navigation 7.1.20 - Core navigation
- React Navigation Bottom Tabs 7.8.5 - Bottom tab navigator
- React Navigation Native Stack 7.6.3 - Stack navigator
- React Native Safe Area Context 5.6.0 - Safe area handling
- React Native Screens 4.16.0 - Native screen handling

**Testing:**
- No explicit testing framework detected in package.json

**Build/Dev:**
- ESLint 9 - Code linting (with next/eslint-config)
- Prettier 3.6.2 - Code formatting
- Babel 54.0.7 - JavaScript transpiler (mobile)
- Metro - React Native bundler (mobile)
- Node scripts - Custom build tooling (`build-expo-web.js`)

## Key Dependencies

**Critical - Database & Auth:**
- @supabase/supabase-js 2.83.0 - Supabase JavaScript SDK (web and mobile)
- @supabase/ssr 0.7.0 - Supabase SSR utilities (web)

**Critical - Payments & Subscriptions:**
- stripe 20.0.0 - Stripe SDK for payments (web backend)
- react-native-purchases 8.2.0 - RevenueCat SDK for in-app purchases (mobile)

**Critical - AI & Content:**
- openai 6.9.1 - OpenAI API client for Vision API integration
- canvas 3.2.0 - Canvas rendering for image processing
- jspdf 3.0.4 - PDF generation
- recharts 3.4.1 - Chart library for analytics visualization

**Infrastructure:**
- @upstash/redis 1.35.7 - Redis client for rate limiting
- @upstash/ratelimit 2.0.7 - Upstash rate limiting SDK
- ioredis 5.8.2 - Redis client (alternative)

**Email & Notifications:**
- resend 6.5.0 - Email sending service (web)
- web-push 3.6.7 - Web push notifications (web)
- expo-notifications 0.32.13 - Push notifications (mobile)
- @react-native-async-storage/async-storage 2.2.0 - Async storage for mobile

**QR Code & Sharing:**
- qrcode.react 4.2.0 - QR code generation (web)
- react-native-qrcode-svg 6.3.20 - QR code for mobile
- react-native-view-shot 4.0.3 - Screenshot capture (mobile)
- expo-sharing 14.0.7 - Share functionality (mobile)

**Media & Camera:**
- expo-image-picker 17.0.8 - Image selection (mobile)
- expo-camera 17.0.9 - Camera access (mobile)
- expo-file-system 19.0.19 - File system access (mobile)
- expo-print 15.0.7 - Print functionality (mobile)

**Security & Storage:**
- expo-secure-store 15.0.7 - Secure credential storage (mobile)
- @types/uuid 10.0.0 - UUID types
- uuid 13.0.0 - UUID generation

**Utilities:**
- axios 1.13.2 - HTTP client
- next-themes 0.4.6 - Theme management
- tailwind-merge 3.4.0 - Tailwind class merging
- expo-web-browser 15.0.9 - Browser opening (both platforms)
- expo-haptics 15.0.7 - Haptic feedback (mobile)
- expo-linking 8.0.9 - Deep linking (mobile)
- expo-font 14.0.9 - Font loading (mobile)
- @react-native-community/datetimepicker 8.4.4 - Date picker (mobile)

**Monitoring:**
- @sentry/react-native ~7.2.0 - Error tracking (mobile) [Optional]

**Fonts:**
- @expo-google-fonts/plus-jakarta-sans 0.4.2 - Google Font (mobile)

## Configuration

**Environment:**
- Web (.env variables):
  - `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase public API key
  - `SUPABASE_SERVICE_ROLE_KEY` - Supabase admin key (server-only)
  - `STRIPE_SECRET_KEY` - Stripe secret for server-side operations
  - `OPENAI_API_KEY` - OpenAI API key
  - `RESEND_API_KEY` - Resend email service key
  - `RESEND_FROM_EMAIL` - From email address (default: noreply@smilescore.com)
  - `REDIS_URL` / `smilescore_REDIS_URL` - Redis connection URL (optional, for rate limiting)
  - `STRIPE_WEBHOOK_SECRET` - Webhook signature verification
  - `REVENUECAT_WEBHOOK_SECRET` - RevenueCat webhook authorization
  - `VAPID_PRIVATE_KEY` - Web push notification key
  - `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` - Sentry error tracking (optional)
  - `SENTRY_ORG` / `SENTRY_PROJECT` - Sentry project identifiers
  - `NEXT_PUBLIC_APP_URL` - App base URL
  - `NEXT_PUBLIC_EXPO_WEB_URL` - Expo web app URL
  - `NEXT_PUBLIC_PRICE_MONTHLY` / `NEXT_PUBLIC_PRICE_YEARLY` - Pricing display
  - `CRON_SECRET` - Cron job authentication

- Mobile (.env variables):
  - `EXPO_PUBLIC_SUPABASE_URL` - Supabase project URL
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY` - Supabase public API key
  - `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS` - RevenueCat iOS API key
  - `EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID` - RevenueCat Android API key
  - `EXPO_PUBLIC_APP_URL` - Backend base URL
  - `EXPO_PUBLIC_EMAIL_REDIRECT` - Email verification redirect
  - `EXPO_PUBLIC_PROJECT_ID` - Expo project ID
  - `APPLE_SHARED_SECRET` - Apple In-App Purchase shared secret

**Build Configuration:**
- `web/tsconfig.json` - TypeScript config with path alias `@/*`
- `web/next.config.ts` - Next.js config with Sentry integration, image optimization
- `web/eslint.config.mjs` - ESLint rules
- `web/postcss.config.mjs` - PostCSS configuration
- `mobile/tsconfig.json` - Mobile TypeScript config
- `mobile/babel.config.js` - Babel configuration for Expo
- `mobile/metro.config.js` - Metro bundler configuration

**Database Schema:**
- `web/types/database.ts` - Supabase auto-generated TypeScript types

## Platform Requirements

**Development:**
- Node.js 18 or higher
- npm package manager
- Expo CLI for mobile development
- EAS CLI for Expo build/submit
- Supabase CLI (for local migrations)

**Production - Web:**
- Vercel (Next.js deployment platform)
- Supabase (PostgreSQL database hosting)
- Stripe (payment processing)
- OpenAI API (AI vision processing)
- Resend (email service)
- Upstash (Redis for rate limiting)
- RevenueCat (subscription management webhook)
- Sentry (optional error tracking)

**Production - Mobile:**
- iOS App Store (iOS deployment)
- Google Play Store (Android deployment)
- Supabase (user authentication and data)
- RevenueCat (in-app purchases for iOS and Android)
- Apple In-App Purchase and Google Play Billing

---

*Stack analysis: 2026-01-26*
