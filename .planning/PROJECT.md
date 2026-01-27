# SmileScore

## What This Is

An oral hygiene improvement app that uses AI to analyze users' smiles and provide personalized recommendations. Available on iOS, Android, and web. Users take photos of their smile, get AI-powered analysis and scores, and receive routines/habits to improve their oral health.

## Core Value

Users get hooked on improving their smile through engaging analysis and clear progress tracking — they should be ready to pay before they even create an account.

## Requirements

### Validated

- ✓ User authentication via Supabase — existing
- ✓ AI-powered smile analysis via OpenAI Vision — existing
- ✓ Analysis history and progress tracking — existing
- ✓ Subscription payments (Stripe web, RevenueCat mobile) — existing
- ✓ Routines and habits generation from analysis — existing
- ✓ Cross-platform sync (web + mobile) — existing
- ✓ Referral system — existing
- ✓ Dashboard with metrics and quick actions — existing

### Active

- [ ] Immersive onboarding with value-first story
- [ ] Scan-before-signup flow with paywalled results
- [ ] Optional account creation (anonymous usage after purchase)
- [ ] Categorized smile analysis UI (looksmaxing-style breakdown)
- [ ] Oral hygiene-specific analysis categories
- [ ] Working push notifications (currently broken)
- [ ] Daily reminder notifications
- [ ] Progress update notifications
- [ ] Streak motivation notifications
- [ ] Re-engagement notifications
- [ ] Backend migration from Vercel serverless to Supabase edge functions
- [ ] Row-level security (RLS) for all data access
- [ ] Vercel reduced to static web hosting only

### Out of Scope

- Generic looksmaxing features (face shape, jawline, etc.) — oral hygiene specific only
- Social features — not core to value prop
- Web-based camera scanning — mobile-first experience

## Context

**Current state:**
- Monorepo with `/web` (Next.js), `/mobile` (Expo), `/supabase`
- API layer in Next.js API routes on Vercel serverless
- Supabase for database and auth
- Push notifications exist but are not functioning
- Onboarding currently asks for signup early, users drop off

**Technical environment:**
- TypeScript throughout
- Next.js 16, React 19, Expo 54, React Native 0.81
- Supabase, Stripe, RevenueCat, OpenAI integrations
- Tailwind CSS (web), custom styling (mobile)

**User feedback themes:**
- Signup friction kills conversion
- Not enough "why" before asking for commitment
- Analysis results feel flat, want more detail

## Constraints

- **Platform**: Must maintain iOS, Android, and web support
- **Payments**: Keep RevenueCat for mobile, Stripe for web (existing infrastructure)
- **AI**: Continue using OpenAI Vision API for analysis
- **Migration**: Supabase edge functions must handle all current API functionality

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Value-first onboarding | Users drop off at early signup, need to be hooked first | — Pending |
| Scan → paywall → optional signup | Reduce friction, let users commit action before account | — Pending |
| Supabase-only backend | Cost, simplicity, performance — consolidate infrastructure | — Pending |
| Oral hygiene-specific categories | Differentiate from generic looksmaxing, focus on core value | — Pending |

---
*Last updated: 2026-01-26 after initialization*
