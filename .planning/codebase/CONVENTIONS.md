# Coding Conventions

**Analysis Date:** 2026-01-26

## Naming Patterns

**Files:**
- Kebab-case for most files: `client.ts`, `routineHealth.ts`, `contentDelivery.ts`
- Component files: PascalCase (e.g., `ContextualTip.tsx`, `PersonalizedRoutineTuner.tsx`)
- Utility/library files: camelCase or kebab-case within domain folders
- Route files: All routes use `/route.ts` pattern (e.g., `/app/api/analyses/create/route.ts`, `/app/api/admin/grant-subscription/route.ts`)

**Functions:**
- camelCase for all functions: `createClient()`, `calculateRoutineHealth()`, `generateRecommendations()`
- Async functions use full naming: `async function checkRateLimitRedis()`, `async function enforceAnalysisLimit()`
- Event handlers in React: `loadSubscriptionTier()`, `generateRecommendations()` (no `on` prefix)
- Helper functions: `shouldUseTls()`, `normalizeTaskName()`, `areTasksSimilar()`

**Variables:**
- camelCase for all variables: `supabase`, `userId`, `healthScore`, `completionRate`
- Constants: UPPER_SNAKE_CASE: `ANALYSIS_LIMIT`, `FROM_EMAIL`
- State variables (React): `const [recommendations, setRecommendations]` (prefixed with set for setters)
- Booleans: `isMultiPhoto`, `isLocked`, `hasMore`, `allowRequest`

**Types:**
- PascalCase for all types: `ContextualTip`, `RoutineHealth`, `PersonalizedRecommendation`, `PreVisitSummary`
- Props types: Suffix with `Props`: `ContextualTipProps`, `PersonalizedRecommendationProps`
- Type/interface definitions at top of file or in separate type files
- Use `type` keyword over `interface`: `type ContextualTip = {...}` (see `/web/lib/educational/contentDelivery.ts`)

## Code Style

**Formatting:**
- Prettier configuration (`.prettierrc`):
  - semicolons: true
  - trailingComma: "es5"
  - singleQuote: true
  - printWidth: 100
  - tabWidth: 2
  - useTabs: false
- All files should be formatted with `npm run format`

**Linting:**
- ESLint with Next.js config (see `eslint.config.mjs`)
- Uses Next.js core web vitals and TypeScript configs
- Run with: `npm run lint`

**TypeScript:**
- Strict mode enabled in `tsconfig.json`
- Target: ES2017
- Module resolution: bundler
- jsx: react-jsx

## Import Organization

**Order:**
1. External packages: `import OpenAI from 'openai'`, `import { createClient } from '@supabase/ssr'`
2. Local imports with `@/` alias: `import { createClient } from '@/lib/supabase/server'`
3. React imports: `import { useState, useEffect } from 'react'`
4. Component imports: `import { Card } from '@/components/ui/Card'`
5. Type imports: `import type { SupabaseClient } from '@supabase/supabase-js'`

**Path Aliases:**
- `@/*` maps to root of project (next.js, web, or mobile directory)
- Use `@/lib/*` for utilities
- Use `@/components/*` for React components
- Use `@/app/*` for app routes

**Example:**
```typescript
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { openai } from '@/lib/openai/client';
import { enforceAnalysisLimit } from '@/lib/analysis/limits';
import { NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
```

## Error Handling

**Patterns:**
- Try-catch blocks for async operations (see `/app/api/analyses/create/route.ts` lines 58-945)
- Errors logged with context: `console.error('[Analysis API] Error message:', { details })`
- Errors returned as NextResponse with status codes:
  - 400: Bad request (invalid input)
  - 401: Unauthorized (auth failure)
  - 403: Forbidden (permission denied)
  - 404: Not found (user/resource not found)
  - 413: Payload too large (file size exceeded)
  - 500: Server error

**Error Logging Format:**
```typescript
console.error('[Module Name] Error description:', {
  error: error.message,
  code: error.code,
  details: error.details,
});
```

**Graceful Degradation:**
- When Redis fails, use in-memory fallback (see `/lib/redis/client.ts`)
- When Resend email fails, log but don't block operations (see `/lib/resend/client.ts`)
- When optional operations fail, catch and log without propagating (see `routineHealth.ts` line 139-141)

## Logging

**Framework:** console (built-in)

**Patterns:**
- Module prefix in brackets: `[Analysis API]`, `[checkAnalysisLimit]`
- Log levels: `console.log()` for info, `console.error()` for errors, `console.warn()` for warnings
- Sensitive data redaction: truncate tokens to first 20-30 chars
- Structured logging with objects for complex data:
  ```typescript
  console.log('[Analysis API] Analysis result summary for ID', analysisId, {
    hasScore: !!analysisResult.score,
    whatLooksGoodCount: analysisResult.what_looks_good?.length || 0,
  });
  ```

**Examples:**
- Line 32-37 in `/app/api/analyses/create/route.ts`: request logging with headers
- Line 294-300: Limit check result logging
- Line 839-845: Error processing with context

## Comments

**When to Comment:**
- JSDoc for exported functions and types
- Complex business logic requiring explanation
- Workarounds or non-obvious decisions
- Parameter descriptions in JSDoc

**JSDoc/TSDoc:**
- Use JSDoc blocks for exported functions:
  ```typescript
  /**
   * Calculate routine effectiveness based on completion rates and score trends
   */
  export async function calculateRoutineHealth(
    userId: string,
    routineId: string
  ): Promise<RoutineHealth | null> {
  ```
- See `/lib/routines/routineHealth.ts` lines 11-13 for pattern
- Parameter types in function signature, not JSDoc
- Return type in function signature with `Promise<Type>`

**Inline Comments:**
- Use for non-obvious logic: `// Remove 'user-photos/' prefix if present` (line 385)
- Use for important notes: `// Score ends in 0 or 5, ALWAYS adjust it to end in a valid digit` (line 717)
- Minimal comments; code should be self-documenting via clear naming

## Function Design

**Size:** Functions typically 30-200 lines in this codebase. Larger functions break down operations:
- API routes: ~600 lines for `/app/api/analyses/create/route.ts` (acceptable for complex business logic)
- Library functions: 20-60 lines typical
- Component functions: 50-150 lines (including JSX)

**Parameters:**
- Use destructuring for object parameters: `{ userId, routineId }`
- Separate required and optional parameters
- Use type annotations: `userId: string`, `routineId: string`
- Default parameters for optional values: `limit: number = 30`

**Return Values:**
- Always specify return type: `Promise<RoutineHealth | null>`, `boolean`, `string[]`
- Return objects for multiple values: `{ allowed: boolean; shouldLock: boolean; message?: string }`
- Return null for "not found" cases rather than throwing
- Return `void` rarely; prefer returning status/result objects

**Example (from `/lib/analysis/limits.ts`):**
```typescript
export async function enforceAnalysisLimit(
  userId: string,
  supabaseClient?: SupabaseClient
): Promise<{
  allowed: boolean;
  shouldLock: boolean;
  message?: string;
}> {
  // implementation
}
```

## Module Design

**Exports:**
- Named exports for functions: `export function calculateRoutineHealth(...)`
- Named exports for types: `export type RoutineHealth = {...}`
- Single default export only in components: `export function ContextualTip(...)`
- Most files have 2-6 exported items (functions or types)

**Barrel Files:**
- Not extensively used; import directly from modules
- Example: `import { createClient } from '@/lib/supabase/server'` (direct import, not from index)

**Module Boundaries:**
- `/lib/supabase/`: Database client initialization (server, client, admin)
- `/lib/analysis/`: Analysis-related business logic (limits, calculations)
- `/lib/routines/`: Routine management and health calculations
- `/lib/openai/`: OpenAI API client setup
- `/lib/resend/`: Email client setup
- `/app/api/`: API routes (Next.js convention)

## Client vs Server Code

**'use client' directive:**
- React components that use hooks: `'use client'` at top (e.g., `PersonalizedRoutineTuner.tsx`)
- Components using browser APIs: `'use client'`

**'server-only' directive:**
- Email client: `import 'server-only'` in `/lib/resend/client.ts`
- Database admin operations: `import 'server-only'` in `/lib/supabase/admin.ts`

**Pattern:**
- Client components: hooks, state, browser APIs
- Server functions: database access, sensitive operations
- API routes: Server-side by default, use service role keys

---

*Convention analysis: 2026-01-26*
