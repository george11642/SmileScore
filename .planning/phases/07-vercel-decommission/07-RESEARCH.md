# Phase 7: Vercel Decommission - Research

**Researched:** 2026-01-28
**Domain:** Next.js Static Export, Direct Supabase Client Queries, API Route Migration
**Confidence:** HIGH

## Summary

Phase 7 completes the backend migration by removing all Vercel API routes and serverless functions, converting the web app to static-only hosting. The mobile app already uses Supabase edge functions directly (completed in Phase 2), so this phase focuses exclusively on migrating the web app from its current pattern of calling Vercel API routes to the same direct Supabase client query pattern the mobile app uses.

**Current State:** Web app has 31 API route files (~5,000 lines) calling Vercel serverless functions. Mobile app already queries Supabase directly with RLS-protected reads and edge function invocations for writes. Webhooks (Stripe, RevenueCat) and scheduled jobs (notification processing) still run on Vercel.

**Key Technical Shift:** Replace intermediate Vercel API layer with direct Supabase client queries from browser. Convert Next.js from dynamic serverless deployment to static HTML export. Migrate scheduled jobs from Vercel Cron to Supabase pg_cron. Remove all `/app/api/**` routes, leaving only static assets for Vercel CDN.

**Primary recommendation:** Use `output: 'export'` in next.config.ts for static HTML export, replace fetch('/api/*') calls with direct `supabase.from()` queries for reads and `supabase.functions.invoke()` for writes, migrate Vercel Cron to pg_cron + pg_net for scheduled edge function invocations, and rely on RLS policies for all data access control.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @supabase/ssr | v0.5+ | Next.js SSR/client Supabase integration | Official Supabase package for Next.js App Router, handles auth state in SSR |
| @supabase/supabase-js | v2.x | Direct database queries from client | Official client library with RLS support, already in project |
| Next.js App Router | 15+ | Static site generation framework | Project's current framework, supports `output: 'export'` for static builds |
| pg_cron | Built-in | Database-native scheduled jobs | Supabase extension, replacement for Vercel Cron |
| pg_net | Built-in | HTTP requests from database | Supabase extension, enables pg_cron to call edge functions |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Supabase Realtime | Built-in | Live database updates | Replace polling for analysis completion, profile changes |
| RLS Policies | N/A | Row-level authorization | Already implemented in Phase 1, secures all direct queries |
| Supabase Edge Functions | Deno | Write operations, complex logic | Already implemented in Phases 2-4, mobile app uses extensively |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Static export | Keep serverless functions | More expensive, defeats decommission goal, unnecessary complexity |
| Direct client queries | Proxy through new API layer | Just moves problem, violates architecture decision to use Supabase |
| pg_cron | External cron service | Adds third-party dependency, network latency, less integrated |
| Realtime subscriptions | Client-side polling | Higher latency, more API calls, wastes resources |

**Installation:**
```bash
# Already installed in project
# @supabase/ssr and @supabase/supabase-js present in web/package.json
# pg_cron and pg_net enabled via Supabase dashboard extensions
```

## Architecture Patterns

### Recommended Migration Structure
```
Phase 7 Migration Pattern:

BEFORE (Vercel API Routes):
web/app/
├── dashboard/page.tsx      → fetch('/api/analyses/limit')
├── api/
│   ├── analyses/
│   │   ├── create/route.ts → OpenAI processing
│   │   └── limit/route.ts  → Check subscription limits
│   ├── profile/update/route.ts
│   ├── webhooks/
│   │   ├── stripe/route.ts
│   │   └── revenuecat/route.ts
│   └── notifications/process/route.ts (Vercel Cron)

AFTER (Direct Supabase Queries):
web/app/
├── dashboard/page.tsx      → supabase.from('analyses').select()
├── lib/supabase/
│   ├── client.ts           → Browser client (already exists)
│   └── server.ts           → Server component client (already exists)

supabase/functions/
├── analysis-create/        → Already migrated (Phase 2)
├── stripe-webhook/         → Already migrated (Phase 3)
├── revenuecat-webhook/     → Already migrated (Phase 3)
└── send-push-notification/ → Already migrated (Phase 4)

Database:
└── pg_cron jobs            → Schedule edge function invocations
```

### Pattern 1: Replace GET API Routes with Direct Queries
**What:** Client components query database directly using RLS
**When to use:** Reading user-scoped data (analyses, profiles, subscriptions)
**Example:**
```typescript
// BEFORE: web/app/api/analyses/limit/route.ts
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const limitInfo = await checkAnalysisLimit(user.id);
  return NextResponse.json(limitInfo);
}

// AFTER: Direct query in client component
'use client';
export default function DashboardPage() {
  const supabase = createClient();
  const { user } = useAuth();

  const [limitInfo, setLimitInfo] = useState(null);

  useEffect(() => {
    async function loadLimit() {
      // Query database directly - RLS ensures user only sees their data
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('tier, stripe_subscription_status')
        .eq('user_id', user.id)
        .single();

      const { count } = await supabase
        .from('analyses')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      // Calculate limit based on tier
      const limit = subscription?.tier === 'pro' ? Infinity : 3;
      setLimitInfo({
        allowed: count < limit,
        remaining: Math.max(0, limit - count),
        limit,
        tier: subscription?.tier
      });
    }

    if (user) loadLimit();
  }, [user]);

  return <div>Remaining analyses: {limitInfo?.remaining}</div>;
}
```

### Pattern 2: Replace POST API Routes with Edge Function Invocations
**What:** Client calls Supabase edge function instead of Vercel API route
**When to use:** Write operations, complex logic, OpenAI calls
**Example:**
```typescript
// BEFORE: fetch('/api/analyses/create', { body: photoData })
const response = await fetch('/api/analyses/create', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${session.access_token}`,
  },
  body: JSON.stringify({ photos_data })
});
const analysisData = await response.json();

// AFTER: Direct edge function invocation (mobile app already uses this)
const { data: analysisData, error } = await supabase.functions.invoke(
  'analysis-create',
  { body: { photos_data } }
);

if (error) throw error;
```

### Pattern 3: Real-time Subscriptions Replace Polling
**What:** Listen for database changes instead of polling API endpoints
**When to use:** Waiting for analysis completion, live updates
**Example:**
```typescript
// BEFORE: Poll /api/analyses/{id} every 2 seconds
const pollAnalysis = async (analysisId: string) => {
  const interval = setInterval(async () => {
    const response = await fetch(`/api/analyses/${analysisId}`);
    const analysis = await response.json();
    if (analysis.status === 'completed') {
      clearInterval(interval);
      showResults(analysis);
    }
  }, 2000);
};

// AFTER: Real-time subscription (zero polling overhead)
const { data: analysis } = await supabase
  .from('analyses')
  .select('*')
  .eq('id', analysisId)
  .single();

// Subscribe to changes
const subscription = supabase
  .channel(`analysis-${analysisId}`)
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'public',
    table: 'analyses',
    filter: `id=eq.${analysisId}`
  }, (payload) => {
    if (payload.new.status === 'completed') {
      showResults(payload.new);
      subscription.unsubscribe();
    }
  })
  .subscribe();
```

### Pattern 4: pg_cron Replaces Vercel Cron
**What:** Schedule edge function invocations from database
**When to use:** Recurring jobs (notification processing, cleanup tasks)
**Example:**
```sql
-- BEFORE: vercel.json cron configuration
{
  "crons": [{
    "path": "/api/notifications/process",
    "schedule": "3-58/5 * * * *"
  }]
}

-- AFTER: pg_cron + pg_net to invoke edge function
-- Enable extensions (already done in Supabase dashboard)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule edge function invocation every 5 minutes
SELECT cron.schedule(
  'process-notifications',           -- Job name
  '3-58/5 * * * *',                 -- Every 5 minutes (same schedule)
  $$
  SELECT net.http_post(
    url := 'https://[project-ref].supabase.co/functions/v1/process-notifications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer [anon-key]'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- View scheduled jobs
SELECT * FROM cron.job;

-- View job run history
SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;
```

### Pattern 5: Static HTML Export Configuration
**What:** Configure Next.js to generate static HTML only
**When to use:** Final deployment configuration to eliminate serverless functions
**Example:**
```typescript
// web/next.config.ts
const nextConfig: NextConfig = {
  // Enable static export - removes all serverless functions
  output: 'export',

  // Images must use loader for static export (Supabase handles this)
  images: {
    unoptimized: true, // Or use custom loader for Supabase storage
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: '**.supabase.in' },
    ],
  },

  // Remove API routes from build
  // (They'll error at build time if any remain)
};

export default nextConfig;
```

### Pattern 6: Webhook Migration to Edge Functions
**What:** Webhooks already migrated in Phase 3, just remove Vercel routes
**When to use:** This phase only removes the now-unused Vercel webhook routes
**Example:**
```typescript
// Phase 3 already created:
// - supabase/functions/stripe-webhook/index.ts
// - supabase/functions/revenuecat-webhook/index.ts

// Phase 7 action: Delete Vercel API routes
// DELETE: web/app/api/webhooks/stripe/route.ts
// DELETE: web/app/api/webhooks/revenuecat/route.ts

// Update webhook URLs in Stripe/RevenueCat dashboards (if not done in Phase 3):
// FROM: https://your-app.vercel.app/api/webhooks/stripe
// TO:   https://[project-ref].supabase.co/functions/v1/stripe-webhook
```

### Anti-Patterns to Avoid
- **Creating new API routes during migration:** Goes against decommission goal, use edge functions or direct queries
- **Using service role key in client code:** Major security risk, RLS exists to prevent this
- **Skipping RLS policy verification:** Direct queries require proper RLS policies (Phase 1 completed this)
- **Not enabling Realtime on tables:** Subscriptions fail silently if Realtime not enabled in Supabase dashboard
- **Forgetting to remove vercel.json:** Leaving cron config causes confusion about what's active
- **Missing static export validation:** Build succeeds but routes 404 at runtime if not properly static

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Scheduled jobs | Custom polling service | pg_cron + pg_net | Database-native, no external dependencies, integrated logging |
| Real-time updates | Polling intervals | Supabase Realtime | WebSocket-based, instant updates, no wasted requests |
| Authentication state | Custom auth middleware | @supabase/ssr createServerClient | Official package handles SSR cookies, session refresh automatically |
| API rate limiting | Custom middleware | RLS policies + function limits | Database enforces limits, edge functions have built-in quotas |
| Webhook verification | Manual signature checks | Edge function patterns from Phase 3 | Already implemented, tested, production-ready |
| CORS handling | Per-route headers | Edge function _shared/cors.ts | Consistent across all functions, already implemented |

**Key insight:** All building blocks exist from Phases 1-6. Phase 7 is removal and rewiring, not new infrastructure. The mobile app proves the pattern works—web app just needs to adopt the same approach.

## Common Pitfalls

### Pitfall 1: Static Export Breaks Dynamic Routes
**What goes wrong:** Build fails or pages 404 with dynamic segments like `[id]`
**Why it happens:** Static export requires pre-generating all dynamic routes at build time
**How to avoid:**
- Use `generateStaticParams()` for routes with known IDs
- Or convert to client-side routing (fetch data after load)
- Analysis details page: client-side fetch instead of SSR
**Warning signs:** Build errors about dynamic routes, 404s on detail pages
**Source:** [Next.js Static Exports Documentation](https://nextjs.org/docs/app/guides/static-exports)

### Pitfall 2: Realtime Subscriptions Not Enabled
**What goes wrong:** Subscriptions appear to work but never receive updates
**Why it happens:** Realtime must be enabled per-table in Supabase dashboard
**How to avoid:**
- Enable Realtime for tables: analyses, profiles, notifications
- Test subscriptions in development before deploying
- Check subscription status with `.subscribe()` callback
**Warning signs:** No errors but updates never fire, console shows "subscription not enabled"
**Source:** [Using Realtime with Next.js](https://supabase.com/docs/guides/realtime/realtime-with-nextjs)

### Pitfall 3: RLS Policies Block Direct Queries
**What goes wrong:** Client queries return empty arrays or "permission denied"
**Why it happens:** RLS policies not configured for direct client access pattern
**How to avoid:**
- Verify RLS policies allow SELECT for authenticated users
- Test queries with anon key (not service role) in development
- Use `auth.uid()` in policies to scope to current user
**Warning signs:** Queries work in API route but fail in client component
**Source:** [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

### Pitfall 4: Service Role Key Exposed in Client
**What goes wrong:** Major security breach, all RLS bypassed
**Why it happens:** Copying server-side patterns to client without understanding key differences
**How to avoid:**
- ONLY use `NEXT_PUBLIC_SUPABASE_ANON_KEY` in client code
- Service role key stays server-side (edge functions only)
- Never commit service role key to git
**Warning signs:** Key starts with `eyJ...` instead of shorter anon key
**Source:** [Supabase Best Practices](https://www.leanware.co/insights/supabase-best-practices)

### Pitfall 5: Webhooks Still Point to Vercel
**What goes wrong:** Webhooks fail after removing Vercel API routes
**Why it happens:** Webhook URLs not updated to point to edge functions
**How to avoid:**
- Update Stripe webhook URL to Supabase edge function
- Update RevenueCat webhook URL to Supabase edge function
- Test webhooks after URL change (Stripe CLI for local testing)
**Warning signs:** Subscriptions not updating, webhook logs show errors
**Source:** Phase 3 edge function implementations

### Pitfall 6: pg_cron Jobs Missing Authorization
**What goes wrong:** pg_cron calls edge function but gets 401 Unauthorized
**Why it happens:** Edge function requires Authorization header but pg_cron doesn't send it
**How to avoid:**
- Use `--no-verify-jwt` flag on edge functions called by pg_cron
- Or pass anon key in Authorization header via pg_net
- Document which functions are cron-callable vs user-callable
**Warning signs:** cron.job_run_details shows HTTP 401 errors
**Source:** [Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions)

### Pitfall 7: Vercel Deployment Still Uses Serverless
**What goes wrong:** API routes still deployed despite `output: 'export'` config
**Why it happens:** Build cache or incorrect vercel.json configuration
**How to avoid:**
- Remove or update vercel.json to match static export
- Clear Vercel build cache between deployments
- Verify deployment shows "Static" not "Serverless" in Vercel dashboard
**Warning signs:** Function invocations still showing usage in Vercel metrics
**Source:** [Next.js on Vercel](https://vercel.com/docs/frameworks/nextjs)

## Code Examples

Verified patterns from official sources and existing project:

### Complete Client Component with Direct Queries
```typescript
// Source: Adapted from mobile/app/camera/CameraScreen.tsx + Context7 @supabase/ssr examples
'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/lib/auth/context';

type Analysis = {
  id: string;
  score: number;
  status: 'processing' | 'completed' | 'failed';
  summary: any;
};

export default function AnalysisPage() {
  const supabase = createClient();
  const { user } = useAuth();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    // Direct query with RLS - only returns user's analyses
    async function loadAnalyses() {
      const { data, error } = await supabase
        .from('analyses')
        .select('id, score, status, summary, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Failed to load analyses:', error);
        return;
      }

      setAnalyses(data || []);
      setLoading(false);
    }

    loadAnalyses();

    // Subscribe to new analyses
    const subscription = supabase
      .channel('user-analyses')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'analyses',
        filter: `user_id=eq.${user.id}`
      }, (payload) => {
        setAnalyses(prev => [payload.new as Analysis, ...prev]);
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'analyses',
        filter: `user_id=eq.${user.id}`
      }, (payload) => {
        setAnalyses(prev => prev.map(a =>
          a.id === payload.new.id ? payload.new as Analysis : a
        ));
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [user]);

  const createAnalysis = async (photoData: any) => {
    // Call edge function (same pattern as mobile app)
    const { data, error } = await supabase.functions.invoke(
      'analysis-create',
      { body: { photos_data: photoData } }
    );

    if (error) {
      console.error('Analysis creation failed:', error);
      throw error;
    }

    // Analysis appears via real-time subscription, no manual state update needed
    return data;
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <h1>Your Analyses</h1>
      {analyses.map(analysis => (
        <div key={analysis.id}>
          Score: {analysis.score} - Status: {analysis.status}
        </div>
      ))}
    </div>
  );
}
```

### Server Component with SSR Queries
```typescript
// Source: Context7 @supabase/ssr examples
// web/app/dashboard/server-stats/page.tsx
import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';

export default async function ServerStatsPage() {
  const cookieStore = await cookies();

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          // Server components are read-only for cookies
        }
      }
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Direct query in server component - rendered at build or request time
  const { data: analyses } = await supabase
    .from('analyses')
    .select('score')
    .eq('user_id', user.id);

  const avgScore = analyses && analyses.length > 0
    ? Math.round(analyses.reduce((sum, a) => sum + a.score, 0) / analyses.length)
    : 0;

  return (
    <div>
      <h1>Welcome {user.email}</h1>
      <p>Average Score: {avgScore}</p>
    </div>
  );
}
```

### pg_cron Job for Scheduled Notifications
```sql
-- Source: https://supabase.com/docs/guides/functions/schedule-functions + project vercel.json
-- Run in Supabase SQL Editor

-- Enable extensions (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule notification processing every 5 minutes
-- Matches current vercel.json schedule: "3-58/5 * * * *"
SELECT cron.schedule(
  'process-notifications-job',      -- Job name
  '3-58/5 * * * *',                 -- Cron expression (every 5 minutes)
  $$
  SELECT net.http_post(
    url := 'https://[PROJECT-REF].supabase.co/functions/v1/send-push-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', concat('Bearer ', current_setting('app.settings.anon_key'))
    ),
    body := jsonb_build_object(
      'type', 'scheduled_batch',
      'triggered_by', 'pg_cron'
    )
  ) AS request_id;
  $$
);

-- Schedule daily cleanup job (example for future use)
SELECT cron.schedule(
  'cleanup-old-analyses',
  '0 2 * * *',                      -- 2 AM daily
  $$
  DELETE FROM analyses
  WHERE status = 'failed'
    AND created_at < NOW() - INTERVAL '30 days';
  $$
);

-- View all scheduled jobs
SELECT
  jobid,
  schedule,
  command,
  nodename,
  nodeport,
  database,
  username,
  active
FROM cron.job
ORDER BY jobid;

-- View recent job runs with status
SELECT
  jr.jobid,
  j.jobname,
  jr.runid,
  jr.start_time,
  jr.end_time,
  jr.status,
  jr.return_message
FROM cron.job_run_details jr
JOIN cron.job j ON j.jobid = jr.jobid
ORDER BY jr.start_time DESC
LIMIT 20;

-- Unschedule job if needed
SELECT cron.unschedule('process-notifications-job');
```

### Static Export next.config.ts
```typescript
// Source: https://nextjs.org/docs/app/guides/static-exports
// web/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable static HTML export
  output: 'export',

  // Required: disable features incompatible with static export
  images: {
    unoptimized: true, // Or use custom loader
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.in',
      },
    ],
  },

  // Keep security headers (work in static export)
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },

  // Keep rewrites for Expo web app
  async rewrites() {
    return [
      { source: '/_expo/:path*', destination: '/app/_expo/:path*' },
      { source: '/assets/:path*', destination: '/app/assets/:path*' },
      { source: '/app', destination: '/app/index.html' },
      {
        source: '/app/:path((?!_expo|assets|index\\.html).*)',
        destination: '/app/index.html',
      },
    ];
  },
};

export default nextConfig;
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Next.js API Routes | Direct Supabase queries + Edge Functions | 2024-2025 | Simplified architecture, removed intermediate layer |
| Vercel Cron | pg_cron + pg_net | 2025 | Database-native scheduling, no external service |
| Polling for updates | Realtime subscriptions | 2023+ | Instant updates, reduced API calls |
| output: 'standalone' | output: 'export' | Next.js 13+ | Eliminates serverless entirely for static sites |
| @supabase/auth-helpers-* | @supabase/ssr | 2024 | Unified package for all SSR frameworks |
| Custom webhook routes | Edge function webhooks | 2024+ | Closer to database, consistent patterns |

**Deprecated/outdated:**
- `@supabase/auth-helpers-nextjs`: Replaced by `@supabase/ssr` (unified package)
- `next export` command: Use `output: 'export'` in config instead
- Vercel serverless functions for database access: Direct client queries with RLS preferred
- Manual cookie handling: `@supabase/ssr` handles this automatically

## Open Questions

1. **Dynamic Analysis Detail Routes**
   - What we know: `/dashboard/analyses/[id]` is dynamic, needs static params or client-side fetch
   - What's unclear: Best UX pattern—pre-generate IDs (slow) or client-side load (flash)
   - Recommendation: Client-side fetch after page load, show skeleton during load

2. **Image Optimization with Static Export**
   - What we know: `output: 'export'` requires `unoptimized: true` or custom loader
   - What's unclear: Best practice for Supabase Storage images without Next.js Image optimization
   - Recommendation: Use `unoptimized: true`, Supabase Storage URL patterns already optimized

3. **Webhook Latency After Migration**
   - What we know: Webhooks currently hit Vercel (fast), will hit Supabase edge functions
   - What's unclear: Performance impact of edge function cold starts for webhook processing
   - Recommendation: Monitor webhook processing times in Phase 7 verification, edge functions typically 50-200ms cold start

4. **pg_cron Error Handling**
   - What we know: Can view job run history in `cron.job_run_details`
   - What's unclear: Best practice for alerting on failed cron jobs
   - Recommendation: Create monitoring query that checks for failed jobs, integrate with existing error tracking

5. **Realtime Connection Limits**
   - What we know: Supabase has connection limits for Realtime channels
   - What's unclear: Practical limits for production web app with multiple concurrent users
   - Recommendation: Monitor connection count, implement connection pooling if needed, close subscriptions on unmount

## Sources

### Primary (HIGH confidence)
- [Next.js Static Exports Documentation](https://nextjs.org/docs/app/guides/static-exports) - Static export configuration
- [Supabase SSR Package](https://context7.com/supabase/ssr/llms.txt) - Official Next.js integration patterns via Context7
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) - Direct query security
- [Using Realtime with Next.js](https://supabase.com/docs/guides/realtime/realtime-with-nextjs) - Subscription patterns
- [Scheduling Edge Functions with pg_cron](https://supabase.com/docs/guides/functions/schedule-functions) - Cron replacement
- [Supabase pg_cron Extension](https://supabase.com/docs/guides/database/extensions/pg_cron) - Scheduling syntax and examples
- Project codebase: mobile/lib/supabase/functions.ts - Proven edge function invocation pattern
- Project codebase: web/lib/supabase/client.ts & server.ts - Existing Supabase client setup

### Secondary (MEDIUM confidence)
- [Use Supabase with Next.js](https://supabase.com/docs/guides/getting-started/quickstarts/nextjs) - Integration guide
- [Next.js 15 + Supabase Edge Functions Configuration](https://gist.github.com/findmory/178d4cf3b22e87bf58416bbb5d3298d0) - Real-world configuration example
- [Building Real-time Magic: Supabase Subscriptions in Next.js 15](https://dev.to/lra8dev/building-real-time-magic-supabase-subscriptions-in-nextjs-15-2kmp) - Subscription best practices
- [Supabase Best Practices](https://www.leanware.co/insights/supabase-best-practices) - Security, scaling, maintainability
- [How to Reduce Serverless Execution on Vercel](https://vercel.com/kb/guide/how-can-i-reduce-my-serverless-execution-usage-on-vercel) - Static export benefits

### Tertiary (LOW confidence)
- Community discussions on Supabase GitHub - Edge function patterns, use for ideas only
- Medium articles on Next.js + Supabase - Verify patterns against official docs

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official Supabase/Next.js documentation, existing project implementation
- Architecture: HIGH - Patterns proven in mobile app (Phase 2), official SSR package examples
- Pitfalls: HIGH - Official troubleshooting docs, documented in Context7, verified in community

**Research date:** 2026-01-28
**Valid until:** 2026-02-28 (30 days - stable stack, well-documented patterns)

**Key Constraints from Phase Context:**
- Mobile app already uses this pattern (Phases 2-4), web just needs to catch up
- RLS policies complete (Phase 1), all tables ready for direct queries
- Edge functions exist: analysis-create, stripe-webhook, revenuecat-webhook, send-push-notification
- Scheduled job: notification processing runs on Vercel Cron ("3-58/5 * * * *" schedule)
- Success criteria: Vercel deployment contains only static files, no serverless functions at all
- This phase is REMOVAL and REWIRING, not building new infrastructure
