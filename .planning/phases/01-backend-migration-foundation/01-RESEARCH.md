# Phase 1: Backend Migration Foundation - Research

**Researched:** 2026-01-26
**Domain:** Supabase Edge Functions (Deno), PostgreSQL Row Level Security (RLS), Backend Migration
**Confidence:** HIGH

## Summary

Phase 1 focuses on securing database access with Row Level Security (RLS) and establishing proven patterns for migrating from Vercel Node.js serverless functions to Supabase Edge Functions (Deno runtime).

The current SmileScore architecture uses Next.js API routes deployed on Vercel (Node.js runtime) with direct database access via Supabase client SDK. The migration strategy involves:
1. Ensuring all user-facing tables have comprehensive RLS policies with performance-optimized indexes
2. Proving the Node.js → Deno migration pattern by converting at least one representative edge function
3. Establishing security testing patterns to validate RLS policies block unauthorized access

The research confirms that Supabase's approach of direct client-to-database access with RLS is production-ready and performant when properly implemented. RLS policies must be enabled from day one, with appropriate indexes on filtered columns, and validated through automated testing with non-privileged user accounts.

**Primary recommendation:** Enable and test comprehensive RLS policies before migrating any edge functions. The security foundation must be proven before changing the backend runtime.

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Supabase | Latest | PostgreSQL database with built-in RLS, Auth, Storage | Industry standard for PostgreSQL-backed applications, official Row Level Security support |
| Supabase JS Client | v2.58.0+ | Client SDK for database access | Official client library, supports direct database access with RLS |
| Deno Runtime | 2.x | Runtime for Supabase Edge Functions | Required by Supabase Edge Functions, backwards compatible with Node.js/npm |
| PostgreSQL | 15+ | Database engine with native RLS support | Built into Supabase, native RLS since PostgreSQL 9.5 |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| pgTAP | Latest | PostgreSQL unit testing framework | Automated RLS policy testing |
| Supabase CLI | Latest | Local development, migrations, function deployment | Required for edge function deployment and local testing |
| @supabase/supabase-js | 2.x | Supabase client for Edge Functions | Use in Deno Edge Functions with `npm:` prefix |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Supabase Edge Functions | Keep Vercel API Routes | Edge Functions are globally distributed (lower latency), use Deno (better security model), but require migration effort |
| RLS | Application-layer auth checks | RLS provides database-level enforcement (can't be bypassed), but requires more upfront design |
| Direct client access | Traditional REST API | Direct access is faster (no API layer), but requires bulletproof RLS policies |

**Installation:**
```bash
# Supabase CLI
npm install -g supabase

# In Deno Edge Functions (imports handled automatically)
import { createClient } from 'npm:@supabase/supabase-js@2'

# For testing locally
npm install --save-dev @supabase/supabase-js
```

## Architecture Patterns

### Recommended Project Structure
```
supabase/
├── migrations/              # Database schema migrations
│   ├── *_rls_policies.sql  # RLS policy definitions
│   └── *_indexes.sql       # Performance indexes
├── functions/              # Edge Functions (Deno runtime)
│   ├── _shared/           # Shared utilities
│   └── function-name/     # Individual functions
│       └── index.ts       # Deno TypeScript
└── tests/                 # RLS policy tests (pgTAP)
```

### Pattern 1: RLS Policy with Performance Index

**What:** Every RLS policy that filters by user_id must have a corresponding B-tree index to avoid performance degradation.

**When to use:** Always, for any policy using auth.uid() or user_id columns.

**Example:**
```sql
-- Source: https://supabase.com/docs/guides/auth/row-level-security

-- 1. Create the RLS policy
CREATE POLICY "Users can view their own analyses"
    ON public.analyses FOR SELECT
    USING ((select auth.uid()) = user_id);

-- 2. Add performance index on filtered column
CREATE INDEX idx_analyses_user_id
    ON public.analyses
    USING btree (user_id);
```

**Performance impact:** Adding indexes can improve query performance by **100x or more** on large tables. Without indexes, RLS policies force sequential scans.

### Pattern 2: Wrapping Functions in SELECT for Optimization

**What:** Wrap auth.uid() and auth.jwt() calls with SELECT to enable PostgreSQL query planner caching.

**When to use:** In all RLS policies to allow the optimizer to cache function results per statement instead of calling per row.

**Example:**
```sql
-- Source: https://supabase.com/docs/guides/auth/row-level-security

-- ✅ GOOD: Wrapped with SELECT
CREATE POLICY "rls_optimized" ON test_table
TO authenticated
USING ((select auth.uid()) = user_id);

-- ❌ BAD: Direct call (runs per row)
CREATE POLICY "rls_slow" ON test_table
TO authenticated
USING (auth.uid() = user_id);
```

### Pattern 3: Edge Function with Auth Context

**What:** Initialize Supabase client in Edge Functions with the Authorization header from the request to respect RLS policies.

**When to use:** Always, in every Edge Function that accesses the database.

**Example:**
```typescript
// Source: https://supabase.com/docs/guides/functions/auth-legacy-jwt

import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req: Request) => {
  const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    {
      global: {
        headers: { Authorization: req.headers.get('Authorization')! },
      },
    }
  );

  // Database operations now respect user's RLS policies
  const { data, error } = await supabaseClient
    .from('analyses')
    .select('*');

  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' }
  });
})
```

### Pattern 4: Node.js Package Imports in Deno

**What:** Use `npm:` prefix to import Node.js packages and `node:` prefix for Node.js built-in modules.

**When to use:** When migrating Node.js serverless functions to Deno Edge Functions.

**Example:**
```typescript
// Source: https://docs.deno.com/runtime/manual/node

// NPM packages
import { createClient } from 'npm:@supabase/supabase-js@2'
import OpenAI from 'npm:openai'

// Node.js built-in modules
import path from 'node:path'
import crypto from 'node:crypto'
```

**Compatibility:** Deno 2.x provides backwards compatibility with Node.js and npm, supporting over 2 million npm modules including complex packages like Prisma, gRPC, and native addons.

### Pattern 5: Testing RLS Policies with Non-Privileged Users

**What:** Test RLS policies by creating dedicated test users without superuser privileges, since superusers bypass RLS.

**When to use:** Always, during development and in automated tests.

**Example:**
```sql
-- Source: https://www.permit.io/blog/postgres-rls-implementation-guide

-- 1. Create test user without BYPASSRLS privilege
CREATE USER test_user;
GRANT app_user TO test_user;

-- 2. Connect as test user
SET ROLE test_user;

-- 3. Verify RLS policies work
SELECT * FROM analyses; -- Should only return user's own data

-- 4. Return to original role
RESET ROLE;
```

### Anti-Patterns to Avoid

- **Never use service_role key in client code:** Service role keys bypass ALL RLS policies and grant god-mode database access. Only use server-side.
- **Don't rely on user_metadata in RLS policies:** The `user_metadata` JWT claim can be modified by authenticated users via `supabase.auth.update()`. Use `app_metadata` instead for authorization data.
- **Avoid table self-references in RLS policies:** PostgreSQL will fail at query time with "infinite recursion" errors. Design policies to avoid circular references.
- **Don't enable RLS without policies:** Enabling RLS without creating policies means "deny all access by default" - even authenticated users will be blocked.
- **Don't test RLS with superuser accounts:** Superusers and roles with BYPASSRLS always bypass RLS, making tests pass incorrectly.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Authentication state management | Custom JWT validation in Edge Functions | Supabase Auth context via Authorization header | Built-in, respects RLS, handles token refresh |
| RLS policy testing | Manual SQL testing | pgTAP + dedicated test users | Automated, repeatable, catches regressions |
| Database migrations | Manual SQL scripts | Supabase CLI migrations | Version controlled, tracks state, rollback support |
| Edge Function deployment | Custom deployment scripts | Supabase CLI (`supabase functions deploy`) | Handles bundling, env vars, global distribution |
| Function permission checks | Application-level if/else authorization | RLS policies at database level | Can't be bypassed, enforced at query level |

**Key insight:** RLS provides database-level security enforcement that cannot be bypassed by API bugs or client-side manipulation. Application-layer authorization can be circumvented if there's a code path that skips the check - RLS is always enforced.

## Common Pitfalls

### Pitfall 1: RLS Performance Degradation Without Indexes

**What goes wrong:** RLS policies that filter by user_id without indexes force sequential scans on every query, causing **exponential performance degradation** as tables grow.

**Why it happens:** Developers create RLS policies but forget that the database needs indexes to efficiently filter rows. PostgreSQL must check every row against the policy without an index.

**How to avoid:**
- Add B-tree indexes on ALL columns used in RLS policy filters
- Index the user_id column for any policy using `auth.uid() = user_id`
- Test query performance with EXPLAIN ANALYZE on tables with 10k+ rows

**Warning signs:**
- Queries slow down dramatically as user base grows
- Database CPU usage spikes during queries
- EXPLAIN shows "Seq Scan" on tables with RLS policies

**Example:**
```sql
-- Always pair policies with indexes
CREATE POLICY "user_access" ON table USING (auth.uid() = user_id);
CREATE INDEX idx_table_user_id ON table USING btree (user_id);
```

### Pitfall 2: Exposing Service Role Keys (CVE-2025-48757)

**What goes wrong:** Service role keys bypass ALL RLS policies. If exposed in client code, attackers gain full database access. In January 2025, **170+ Lovable-built apps** exposed databases by including service keys in client code.

**Why it happens:**
- Confusion between `anon` key (safe to expose) and `service_role` key (never expose)
- Copy-pasting server-side code to client-side
- Storing secrets in version control or frontend environment variables

**How to avoid:**
- **NEVER** use `SUPABASE_SERVICE_ROLE_KEY` in client code (mobile/web)
- Use `SUPABASE_ANON_KEY` for clients - it respects RLS
- Keep service role keys server-side only (Edge Functions, API routes)
- Add git hooks to prevent committing service keys

**Warning signs:**
- Environment variables with "SERVICE_ROLE" in client config
- Service key in .env files committed to git
- Direct database queries succeeding without user context

### Pitfall 3: Enabling RLS Without Policies

**What goes wrong:** Enabling RLS on a table without creating any policies means **"deny all access by default"**. No users can access data - not even authenticated users - causing complete feature breakage.

**Why it happens:**
- Developers enable RLS as a security measure but forget to create policies
- Misunderstanding that RLS requires explicit policies to allow access

**How to avoid:**
- Always create policies immediately after enabling RLS
- Start with a basic policy, then refine it
- Test with a non-admin user account after enabling RLS

**Warning signs:**
- Features work in development (testing as admin) but fail in production
- "Row-level security violation" errors in client applications
- Empty query results for authenticated users

**Example:**
```sql
-- ❌ BAD: RLS enabled, no policies
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
-- Users can't access ANY data now!

-- ✅ GOOD: RLS enabled with policy
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own analyses"
    ON analyses FOR SELECT
    USING ((select auth.uid()) = user_id);
```

### Pitfall 4: Using Non-LEAKPROOF Functions in RLS Policies

**What goes wrong:** Non-LEAKPROOF functions in RLS policies prevent index usage, causing catastrophic performance issues and potentially leaking data through error messages.

**Why it happens:** Custom functions are not marked LEAKPROOF by default. PostgreSQL must execute RLS policies after applying function logic, which prevents optimization.

**How to avoid:**
- Use built-in functions (auth.uid(), auth.jwt()) which are LEAKPROOF
- Mark custom functions as STABLE and LEAKPROOF when safe
- Avoid complex subqueries in RLS policies

**Warning signs:**
- EXPLAIN shows "SubPlan" nodes for every row
- Query time scales exponentially with row count
- Unable to use indexes despite having them

### Pitfall 5: Testing with Superuser Accounts

**What goes wrong:** Superusers and table owners with BYPASSRLS privilege **always bypass RLS policies**, even when RLS is enabled. Tests pass, but production fails.

**Why it happens:** Default PostgreSQL user (postgres) is a superuser. Developers test with this account and assume RLS is working.

**How to avoid:**
- Create dedicated test users without BYPASSRLS privilege
- Use `SET ROLE test_user` to test as non-privileged user
- Add FORCE ROW LEVEL SECURITY on tables to enforce even for owners

**Warning signs:**
- RLS appears to work in development but fails in production
- Test queries return all data regardless of user context
- No RLS-related errors during testing

**Example:**
```sql
-- Force RLS even for table owner
ALTER TABLE sensitive_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensitive_data FORCE ROW LEVEL SECURITY;

-- Create test user
CREATE USER test_user;
GRANT app_user TO test_user;
SET ROLE test_user;
-- Now RLS will actually be enforced
```

### Pitfall 6: Deno Import Confusion During Migration

**What goes wrong:** Using Node.js import syntax (CommonJS require) in Deno Edge Functions causes runtime errors. Forgetting `npm:` prefix for packages or `node:` for built-ins.

**Why it happens:** Developers copy Node.js serverless function code directly without adapting imports.

**How to avoid:**
- Use ES modules (import/export), never CommonJS (require)
- Add `npm:` prefix for npm packages: `import pkg from 'npm:package'`
- Add `node:` prefix for Node.js built-ins: `import fs from 'node:fs'`
- Review Deno compatibility docs before migration

**Warning signs:**
- "Cannot find module" errors in Edge Functions
- "require is not defined" errors
- Import statements failing at runtime

**Example:**
```typescript
// ❌ BAD: Node.js style
const express = require('express');
const path = require('path');

// ✅ GOOD: Deno style
import express from 'npm:express'
import path from 'node:path'
```

## Code Examples

Verified patterns from official sources:

### Creating Comprehensive RLS Policies for User-Facing Tables

```sql
-- Source: https://supabase.com/docs/guides/database/postgres/row-level-security

-- Enable RLS
ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;

-- SELECT policy
CREATE POLICY "Users can view their own analyses"
    ON public.analyses FOR SELECT
    USING ((select auth.uid()) = user_id);

-- INSERT policy
CREATE POLICY "Users can insert their own analyses"
    ON public.analyses FOR INSERT
    WITH CHECK ((select auth.uid()) = user_id);

-- UPDATE policy
CREATE POLICY "Users can update their own analyses"
    ON public.analyses FOR UPDATE
    USING ((select auth.uid()) = user_id)
    WITH CHECK ((select auth.uid()) = user_id);

-- DELETE policy
CREATE POLICY "Users can delete their own analyses"
    ON public.analyses FOR DELETE
    USING ((select auth.uid()) = user_id);

-- Service role bypass (for admin operations in Edge Functions)
CREATE POLICY "Service role can manage all analyses"
    ON public.analyses FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Performance index (CRITICAL)
CREATE INDEX idx_analyses_user_id ON public.analyses USING btree (user_id);
```

### Admin Policies Using app_metadata

```sql
-- Source: https://supabase.com/docs/guides/auth/row-level-security

-- Admins can view all profiles using immutable app_metadata
CREATE POLICY "Admins can view all profiles"
    ON public.profiles FOR SELECT
    USING (
        (select auth.jwt() -> 'app_metadata' -> 'is_admin')::boolean = true
    );
```

### Storage RLS Policies

```sql
-- Source: Current project storage_rls_policies.sql

-- Users can only upload to their own folder
CREATE POLICY "Users can upload to their own folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'user-photos' AND
  (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- Users can only read their own files
CREATE POLICY "Users can read their own files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'user-photos' AND
  (storage.foldername(name))[1] = (select auth.uid()::text)
);
```

### Edge Function with OpenAI Integration (Node.js → Deno Migration Pattern)

```typescript
// Source: Current project analyses/create/route.ts adapted for Deno

import { createClient } from 'npm:@supabase/supabase-js@2'
import OpenAI from 'npm:openai'

Deno.serve(async (req: Request) => {
  // 1. Initialize Supabase client with user's auth context
  const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    {
      global: {
        headers: { Authorization: req.headers.get('Authorization')! },
      },
    }
  );

  // 2. Verify user is authenticated
  const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // 3. Parse request body
  const { photo_storage_path } = await req.json();

  // 4. Use service role for storage access (not exposed to client)
  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  // 5. Download photo from storage
  const { data: fileData, error: downloadError } = await adminClient.storage
    .from('user-photos')
    .download(photo_storage_path);

  if (downloadError) {
    return new Response(JSON.stringify({ error: 'Failed to download photo' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // 6. Call OpenAI (npm package works in Deno)
  const openai = new OpenAI({ apiKey: Deno.env.get('OPENAI_API_KEY') });
  const arrayBuffer = await fileData.arrayBuffer();
  const base64Image = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [{
      role: 'user',
      content: [{
        type: 'image_url',
        image_url: { url: `data:image/jpeg;base64,${base64Image}` }
      }]
    }],
    response_format: { type: 'json_object' }
  });

  const result = JSON.parse(completion.choices[0].message.content || '{}');

  // 7. Insert analysis (RLS ensures user can only insert their own)
  const { data: analysis, error: dbError } = await supabaseClient
    .from('analyses')
    .insert({
      user_id: user.id,
      photo_storage_path,
      score: result.score,
      summary: result.summary,
      recommendations: result.recommendations
    })
    .select()
    .single();

  if (dbError) {
    return new Response(JSON.stringify({ error: dbError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  return new Response(JSON.stringify(analysis), {
    headers: { 'Content-Type': 'application/json' }
  });
});
```

### Testing RLS Policies with pgTAP

```sql
-- Source: https://blair-devmode.medium.com/testing-row-level-security-rls-policies-in-postgresql-with-pgtap-a-supabase-example-b435c1852602

BEGIN;
SELECT plan(3);

-- Create test users
SELECT tests.create_supabase_user('user1');
SELECT tests.create_supabase_user('user2');

-- Insert test data as user1
SELECT tests.authenticate_as('user1');
INSERT INTO analyses (user_id, photo_url, score, summary)
VALUES (tests.get_supabase_uid('user1'), 'photo.jpg', 85, '{}');

-- Test 1: User1 can see their own analysis
SELECT ok(
    (SELECT count(*) FROM analyses) = 1,
    'User1 can see their own analysis'
);

-- Test 2: User2 cannot see User1's analysis
SELECT tests.authenticate_as('user2');
SELECT ok(
    (SELECT count(*) FROM analyses) = 0,
    'User2 cannot see User1 analysis'
);

-- Test 3: User2 cannot insert with User1's ID
SELECT throws_ok(
    $$ INSERT INTO analyses (user_id, photo_url, score, summary)
       VALUES (tests.get_supabase_uid('user1'), 'hack.jpg', 99, '{}') $$,
    'RLS blocks User2 from inserting with User1 ID'
);

SELECT * FROM finish();
ROLLBACK;
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Application-layer auth checks | Database-level RLS enforcement | PostgreSQL 9.5+ (2015) | Cannot bypass security via API bugs, enforced at query level |
| Traditional REST APIs | Direct client-to-database with RLS | Supabase/Firebase popularized (2020+) | Eliminates API layer latency, reduces backend code |
| Node.js serverless | Deno Edge Runtime | Supabase Edge Functions (2022) | Better security model, native TypeScript, npm compatibility |
| Vercel Functions (Node.js) | Supabase Edge Functions (Deno) | Migration recommended for Supabase-first apps | Global distribution, lower cold starts, tight Supabase integration |
| Manual npm install | Native npm: imports in Deno | Deno 1.28+ (2022), stable in 2.0+ (2024) | No package.json required, 2M+ npm packages available |

**Deprecated/outdated:**
- **Service role keys in client code:** Never acceptable, but CVE-2025-48757 shows it's still happening. Always use anon key with RLS.
- **Testing RLS with superuser accounts:** Creates false positives. Use dedicated test users.
- **Skipping RLS during prototyping:** 170+ apps were compromised in 2025. Enable RLS from day one.

## Open Questions

1. **Cold start performance for Edge Functions vs Vercel**
   - What we know: Edge Functions have "fast cold starts" according to docs, Deno 2.x optimized startup
   - What's unclear: Actual latency comparison for SmileScore's OpenAI-heavy workload
   - Recommendation: Benchmark first migrated function with real workload before full migration

2. **Edge Function timeout for long OpenAI calls**
   - What we know: OpenAI vision API can take 30-60 seconds for multi-image analysis
   - What's unclear: Supabase Edge Function timeout limits for long-running operations
   - Recommendation: Review Supabase Edge Function timeout documentation, may need async processing pattern

3. **RLS policy performance with complex queries**
   - What we know: Simple user_id filtering is fast with indexes
   - What's unclear: Performance for admin queries joining multiple tables with RLS (affiliate dashboard)
   - Recommendation: Test admin queries with EXPLAIN ANALYZE after RLS migration, may need denormalization

4. **Migration rollback strategy**
   - What we know: Edge Functions and Vercel API routes can coexist
   - What's unclear: Best practice for gradual rollout with fallback to Vercel
   - Recommendation: Migrate one function at a time, keep Vercel routes as fallback during transition

## Sources

### Primary (HIGH confidence)

- **/websites/supabase** - Row Level Security best practices, Edge Functions architecture, performance optimization
- **/websites/deno** - Deno runtime, Node.js compatibility, npm imports
- **Supabase CLI documentation** - Function deployment, local development
- **Current project migrations** - Existing schema and RLS policies (20250118000001_initial_schema.sql, 20250118000002_rls_policies.sql, 20250126000001_storage_rls_policies.sql)

### Secondary (MEDIUM confidence)

- [Row Level Security | Supabase Docs](https://supabase.com/docs/guides/database/postgres/row-level-security) - RLS fundamentals and examples
- [Best Practices for Supabase | Security, Scaling & Maintainability](https://www.leanware.co/insights/supabase-best-practices) - Production security recommendations
- [Postgres RLS Implementation Guide - Best Practices, and Common Pitfalls](https://www.permit.io/blog/postgres-rls-implementation-guide) - PostgreSQL RLS deep dive
- [Testing Row-Level Security (RLS) Policies in PostgreSQL with pgTAP](https://blair-devmode.medium.com/testing-row-level-security-rls-policies-in-postgresql-with-pgtap-a-supabase-example-b435c1852602) - Automated testing strategies
- [Node and npm Compatibility | Deno Docs](https://docs.deno.com/runtime/fundamentals/node/) - Migration guide for Node.js to Deno

### Tertiary (LOW confidence - security incidents)

- [Supabase Security Flaw: 170+ Apps Exposed by Missing RLS](https://byteiota.com/supabase-security-flaw-170-apps-exposed-by-missing-rls/) - CVE-2025-48757 incident (January 2025)
- [Common Postgres Row-Level-Security footguns](https://www.bytebase.com/blog/postgres-row-level-security-footguns/) - Real-world RLS mistakes

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official Supabase and Deno documentation, verified in Context7
- Architecture: HIGH - Patterns verified in Context7 official docs and current project code
- Pitfalls: HIGH - CVE-2025-48757 and multiple authoritative sources confirm common mistakes

**Research date:** 2026-01-26
**Valid until:** 60 days (stable technologies, but Edge Functions evolving rapidly)

**Tables requiring RLS policies (from schema analysis):**
- ✅ profiles (has policies)
- ✅ subscriptions (has policies)
- ✅ analyses (has policies)
- ✅ routine_templates (has policies)
- ✅ user_routines (has policies)
- ✅ habit_logs (has policies)
- ✅ affiliates (has policies)
- ✅ referrals (has policies)
- ✅ commissions (has policies)
- ✅ payouts (has policies)
- ✅ custom_routines (has policies)
- ⚠️ scheduled_notifications (needs RLS policies - MISSING)
- ✅ storage.objects (user-photos bucket has policies)

**Edge Function Migration Candidates (from API routes analysis):**
- `/api/analyses/create` - Most complex, good migration pattern proof (OpenAI, storage, database)
- `/api/profile/update` - Simple CRUD, easy migration
- `/api/notifications/schedule` - Medium complexity
- Recommended first: `/api/profile/update` (proves pattern) then `/api/analyses/create` (proves complex integrations)
