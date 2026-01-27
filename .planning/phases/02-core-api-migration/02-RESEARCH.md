# Phase 02: Core API Migration - Research

**Researched:** 2026-01-27
**Domain:** Supabase Edge Functions, Deno Runtime, Async Processing
**Confidence:** HIGH

## Summary

Phase 02 migrates the core smile analysis API from Vercel serverless (Node.js) to Supabase Edge Functions (Deno runtime). The primary challenge is handling long-running OpenAI Vision API calls within Edge Function timeout constraints while maintaining responsive user experience through async background processing.

**Current State:** Analysis API exists in `/web/app/api/analyses/create/route.ts` using Vercel's `waitUntil()` for background processing with OpenAI Vision API. Returns immediate response with processing status, updates database asynchronously.

**Key Technical Shift:** Vercel Node.js → Deno runtime with different async patterns, timeout handling, and module imports. Background processing moves from Vercel's `after()`/`waitUntil()` to Deno's `EdgeRuntime.waitUntil()`.

**Primary recommendation:** Use Deno's `EdgeRuntime.waitUntil()` for OpenAI processing, implement database webhooks for completion notifications, enable direct client queries with RLS, and leverage ephemeral storage (`/tmp`) for large file buffering to avoid memory limits.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Deno Runtime | Latest | Supabase Edge Functions execution environment | Official Supabase Edge Functions runtime, TypeScript-first, secure defaults |
| @supabase/supabase-js | v2 (npm:) | Database and Storage client | Official Supabase client, RLS-aware, works in Deno via npm: prefix |
| EdgeRuntime.waitUntil | Built-in | Background task processing | Only way to keep functions alive after response in Deno Deploy |
| pg_net extension | Built-in | Database webhooks | Async HTTP requests from database triggers, built into Supabase |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| OpenAI SDK | Latest (jsr:@openai/openai) | AI Vision API integration | Image analysis - use JSR import for Deno compatibility |
| @std/async | Latest (jsr:@std/async) | Timeout/deadline utilities | Async operation timeouts, retry logic with backoff |
| Deno.env | Built-in | Environment variable access | Secrets management (OPENAI_API_KEY, SUPABASE_SERVICE_ROLE_KEY) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| EdgeRuntime.waitUntil | Synchronous processing | Would exceed timeout limits for OpenAI Vision API calls |
| Database webhooks | Polling from client | Less efficient, higher latency, unnecessary API calls |
| Service role client | Anon key client | Service role bypasses RLS, needed for background operations |

**Installation:**
```bash
# Edge Functions use Deno, dependencies imported via URLs
# In edge function file:
import { createClient } from 'npm:@supabase/supabase-js@2'
import OpenAI from 'jsr:@openai/openai'
import { deadline } from 'jsr:@std/async/deadline'
```

## Architecture Patterns

### Recommended Project Structure
```
supabase/functions/
├── _shared/              # Shared utilities
│   ├── cors.ts          # CORS headers (already exists)
│   ├── supabase.ts      # Client factory (already exists)
│   └── errors.ts        # Error handling utilities
├── analysis-create/     # Create analysis endpoint
│   └── index.ts         # Main handler
└── analysis-webhook/    # Optional: webhook handler for notifications
    └── index.ts
```

### Pattern 1: Async Background Processing with Immediate Response
**What:** Return response immediately, process long operations in background
**When to use:** Operations exceeding 150s request timeout (OpenAI Vision API)
**Example:**
```typescript
// Source: https://supabase.com/docs/guides/functions/background-tasks
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req: Request) => {
  // Create analysis record with 'processing' status
  const { data: analysis } = await supabase
    .from('analyses')
    .insert({ status: 'processing', user_id, photo_url })
    .select()
    .single()

  // Background processing - no await!
  EdgeRuntime.waitUntil(
    processAnalysis(analysis.id, photoData)
  )

  // Return immediately
  return new Response(JSON.stringify(analysis), {
    headers: { 'Content-Type': 'application/json' }
  })
})

async function processAnalysis(analysisId: string, photoData: string) {
  try {
    // Call OpenAI Vision API
    const result = await openai.chat.completions.create({...})

    // Update database with results
    await supabase
      .from('analyses')
      .update({ status: 'completed', score, summary })
      .eq('id', analysisId)
  } catch (error) {
    // Mark as failed
    await supabase
      .from('analyses')
      .update({ status: 'failed', error_message: error.message })
      .eq('id', analysisId)
  }
}
```

### Pattern 2: RLS-Aware Client Creation
**What:** Pass Authorization header to respect RLS policies
**When to use:** User-scoped database operations
**Example:**
```typescript
// Source: https://supabase.com/docs/guides/functions/auth-legacy-jwt
export function createSupabaseClient(req: Request) {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    {
      global: {
        headers: { Authorization: req.headers.get('Authorization')! },
      },
    }
  )
}

export function createServiceClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )
}
```

### Pattern 3: Storage Integration with RLS Bypass
**What:** Upload/download from Storage using service role in edge functions
**When to use:** Background processing needs to access user files
**Example:**
```typescript
// Source: https://supabase.com/docs/guides/functions/storage-caching
const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
)

// Download user's photo
const { data: fileData, error } = await supabaseAdmin.storage
  .from('user-photos')
  .download(storagePath)

// Convert to base64 for OpenAI
const arrayBuffer = await fileData.arrayBuffer()
const buffer = Buffer.from(arrayBuffer)
const base64Image = buffer.toString('base64')
```

### Pattern 4: Database Webhook for Notifications
**What:** Trigger edge function when analysis completes
**When to use:** Send push notifications on completion
**Example:**
```sql
-- Source: https://supabase.com/docs/guides/database/webhooks
-- Create webhook via Supabase Dashboard or SQL:
-- Table: analyses
-- Event: UPDATE
-- Condition: new.status = 'completed' AND old.status = 'processing'
-- Endpoint: https://<project-ref>.supabase.co/functions/v1/analysis-webhook
```

### Pattern 5: Ephemeral Storage for Large Files
**What:** Use /tmp directory to buffer large files
**When to use:** Processing files that might exceed memory limits
**Example:**
```typescript
// Source: https://supabase.com/docs/guides/functions/ephemeral-storage
const filepath = `/tmp/${crypto.randomUUID()}.jpg`

// Write to ephemeral storage
await Deno.writeFile(filepath, photoBuffer)

// Process from disk instead of memory
const file = await Deno.open(filepath, { read: true })

// Clean up after processing
await Deno.remove(filepath)
```

### Pattern 6: Timeout Protection for OpenAI Calls
**What:** Wrap OpenAI calls with deadline to prevent hanging
**When to use:** All external API calls with unpredictable latency
**Example:**
```typescript
// Source: https://docs.deno.com/runtime/reference/std/async
import { deadline } from 'jsr:@std/async/deadline'

try {
  const completion = await deadline(
    openai.chat.completions.create({...}),
    60_000 // 60 second timeout
  )
} catch (error) {
  if (error.name === 'TimeoutError') {
    // Handle timeout
    throw new Error('OpenAI API call timed out')
  }
  throw error
}
```

### Anti-Patterns to Avoid
- **Buffering entire files in memory:** Use streams or ephemeral storage instead. Edge Functions have 256MB memory limit
- **Synchronous OpenAI processing:** Will exceed 150s request timeout. Always use background tasks
- **Using await on background tasks:** Background tasks must NOT be awaited, or they block the response
- **Missing unhandledrejection listener:** Background errors can fail silently without proper error handling
- **Using Node.js imports:** Use npm: prefix for npm packages, jsr: for Deno modules, or https: for URLs
- **Hardcoded environment values:** Always use Deno.env.get() for secrets

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Background task management | Custom queue system | EdgeRuntime.waitUntil() | Built into Deno Deploy, handles worker lifecycle automatically |
| Request timeout handling | Manual timeout tracking | @std/async deadline() | Properly cancels operations, prevents memory leaks |
| CORS handling | Manual header setting per route | Shared cors.ts module | Already implemented in _shared, consistent across functions |
| Supabase client creation | New client per operation | Shared factory functions | Auth context management, prevents duplicate code |
| Database webhooks | Custom polling mechanism | pg_net extension + webhooks | Async, non-blocking, built into Supabase |
| Image buffering | Custom streaming | Ephemeral storage (/tmp) | Prevents memory exhaustion, handles large files |

**Key insight:** Deno Deploy and Supabase provide purpose-built solutions for async processing, timeout management, and webhooks. Custom implementations add complexity and miss edge cases (worker termination, memory cleanup, error propagation).

## Common Pitfalls

### Pitfall 1: Memory Limit Exceeded (EF005)
**What goes wrong:** Edge function crashes with "Memory Limit Exceeded" when processing large images
**Why it happens:** Loading entire base64 images into memory, or creating multiple copies during processing. Edge Functions have 256MB memory limit.
**How to avoid:**
- Use ephemeral storage (`/tmp`) for files > 10MB
- Stream data instead of buffering
- Clean up variables after use
- Process images one at a time, not in parallel
**Warning signs:** Edge function logs show memory usage climbing, crashes on certain image sizes
**Source:** [Supabase Edge Functions EF005](https://drdroid.io/stack-diagnosis/supabase-edge-functions-ef005--memory-limit-exceeded)

### Pitfall 2: Wall Clock Time Limit Reached
**What goes wrong:** Function terminates with "wall clock time limit reached" before completing
**Why it happens:** Total execution time exceeds 400s (paid) or 150s (free). Includes waiting for external APIs.
**How to avoid:**
- Use EdgeRuntime.waitUntil() for any operation > 30s
- Return response immediately, process in background
- Set deadlines on external API calls
- Monitor processing time via logs
**Warning signs:** Functions work locally but fail in production, timeout errors in logs
**Source:** [Edge Function timeout troubleshooting](https://supabase.com/docs/guides/troubleshooting/edge-function-wall-clock-time-limit-reached-Nk38bW)

### Pitfall 3: Background Task Fails Silently
**What goes wrong:** Background processing fails but no error is logged or visible
**Why it happens:** Unhandled promise rejections in background tasks are not caught
**How to avoid:**
- Add `addEventListener('unhandledrejection', ...)` to catch errors
- Wrap background task in try-catch
- Update database with error status on failure
- Log errors before throwing
**Warning signs:** Analysis records stuck in "processing" status, no error logs
**Source:** [Background Tasks docs](https://supabase.com/docs/guides/functions/background-tasks)

### Pitfall 4: RLS Policy Prevents Background Operations
**What goes wrong:** Background task fails to update database with "permission denied" error
**Why it happens:** Using anon key client in background task - RLS policies block the update
**How to avoid:**
- Create service role client for background operations
- Keep separate clients: anon for auth, service for background work
- Test with actual user tokens, not just service role
**Warning signs:** "new row violates row-level security policy" errors in function logs
**Source:** [RLS Error in Edge Functions](https://github.com/orgs/supabase/discussions/37611)

### Pitfall 5: CORS Preflight Failures
**What goes wrong:** Mobile app can't call edge function, gets CORS errors
**Why it happens:** OPTIONS requests not handled, or missing CORS headers on error responses
**How to avoid:**
- Handle OPTIONS method explicitly
- Add CORS headers to ALL responses (success and error)
- Use consistent CORS header object from _shared
**Warning signs:** Preflight requests fail, browser console shows CORS errors
**Source:** Project's existing implementation in `_shared/cors.ts`

### Pitfall 6: Module Import Errors
**What goes wrong:** Function fails to deploy with "module not found" or import errors
**Why it happens:** Using Node.js import syntax instead of Deno conventions
**How to avoid:**
- Use npm: prefix for npm packages (`npm:@supabase/supabase-js@2`)
- Use jsr: prefix for Jsr packages (`jsr:@openai/openai`)
- Use https: for URL imports
- Never use node: prefix (not available in Deno Deploy)
**Warning signs:** Deployment fails, import errors in build logs
**Source:** [Edge Functions documentation](https://supabase.com/docs/guides/functions)

## Code Examples

Verified patterns from official sources:

### Complete Analysis Creation Edge Function
```typescript
// Source: Adapted from Context7 examples + existing profile-update pattern
import { corsHeaders } from '../_shared/cors.ts'
import { createSupabaseClient, createServiceClient } from '../_shared/supabase.ts'
import OpenAI from 'jsr:@openai/openai'

const openai = new OpenAI({
  apiKey: Deno.env.get('OPENAI_API_KEY'),
})

interface AnalysisRequest {
  photos_data: Array<{
    storage_path: string
    angle: string
  }>
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Only accept POST requests
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Create authenticated client for user verification
    const supabase = createSupabaseClient(req)

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Parse request body
    const body: AnalysisRequest = await req.json()
    const { photos_data } = body

    if (!photos_data || photos_data.length === 0) {
      return new Response(
        JSON.stringify({ error: 'At least one photo required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Create service client for database operations
    const adminSupabase = createServiceClient()

    // Create analysis record with processing status
    const { data: analysisRecord, error: createError } = await adminSupabase
      .from('analyses')
      .insert({
        user_id: user.id,
        photo_url: photos_data[0].storage_path,
        photo_storage_path: photos_data[0].storage_path,
        photos: photos_data,
        score: 0,
        summary: { what_looks_good: [], needs_attention: [], concerns: [] },
        recommendations: { daily_routines: [], weekly_routines: [] },
        status: 'processing',
        processing_stage: 'uploading',
      })
      .select()
      .single()

    if (createError) {
      return new Response(
        JSON.stringify({ error: createError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Process analysis in background - NO AWAIT!
    EdgeRuntime.waitUntil(
      processAnalysis(analysisRecord.id, photos_data, adminSupabase)
    )

    // Return immediately
    return new Response(
      JSON.stringify(analysisRecord),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})

async function processAnalysis(
  analysisId: string,
  photos: Array<{ storage_path: string; angle: string }>,
  supabase: any
) {
  try {
    // Download images from storage
    const imageData = []
    for (const photo of photos) {
      const { data: fileData, error } = await supabase.storage
        .from('user-photos')
        .download(photo.storage_path.replace('user-photos/', ''))

      if (error) throw error

      const arrayBuffer = await fileData.arrayBuffer()
      const base64 = Buffer.from(arrayBuffer).toString('base64')
      imageData.push({
        type: 'image_url',
        image_url: { url: `data:image/jpeg;base64,${base64}` },
      })
    }

    // Update to analyzing stage
    await supabase
      .from('analyses')
      .update({ processing_stage: 'analyzing' })
      .eq('id', analysisId)

    // Call OpenAI with timeout protection
    const { deadline } = await import('jsr:@std/async/deadline')
    const completion = await deadline(
      openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are an oral hygiene assistant...',
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Analyze these smile photos...' },
              ...imageData,
            ],
          },
        ],
        response_format: { type: 'json_object' },
      }),
      60_000 // 60 second timeout
    )

    const result = JSON.parse(completion.choices[0].message.content || '{}')

    // Update with results
    await supabase
      .from('analyses')
      .update({
        score: result.score,
        summary: result,
        recommendations: result.recommendations,
        status: 'completed',
        processing_stage: 'completed',
      })
      .eq('id', analysisId)
  } catch (error) {
    console.error('Analysis processing failed:', error)
    await supabase
      .from('analyses')
      .update({
        status: 'failed',
        error_message: error.message,
      })
      .eq('id', analysisId)
  }
}

// Catch unhandled promise rejections
addEventListener('unhandledrejection', (ev) => {
  console.log('unhandledrejection', ev.reason)
  ev.preventDefault()
})
```

### Client-Side Direct Query Pattern
```typescript
// Source: Phase 01 decisions + Supabase best practices
// Mobile/web client queries database directly with RLS
import { supabase } from '@/lib/supabase'

// Create analysis (calls edge function)
const { data: analysis } = await supabase.functions.invoke('analysis-create', {
  body: { photos_data }
})

// Poll for completion (direct database query with RLS)
const { data } = await supabase
  .from('analyses')
  .select('*')
  .eq('id', analysis.id)
  .single()

// Listen for real-time updates (optional)
const subscription = supabase
  .channel('analysis-updates')
  .on('postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'analyses',
      filter: `id=eq.${analysis.id}`
    },
    (payload) => {
      if (payload.new.status === 'completed') {
        // Update UI with completed analysis
      }
    }
  )
  .subscribe()
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Vercel waitUntil() | EdgeRuntime.waitUntil() | 2026 migration | Different API, similar concept. Deno requires EdgeRuntime prefix |
| Node.js Buffer | Deno Buffer (from std) | Deno runtime | Use Buffer from arrayBuffer, same API |
| import from 'package' | import from 'npm:package' | Deno modules | All npm imports need npm: prefix in Deno |
| process.env | Deno.env.get() | Deno runtime | Environment variable access differs |
| 4.5MB Vercel payload limit | 256MB Edge Function memory | Platform limits | More memory but different constraint model |
| Next.js after() fallback | EdgeRuntime.waitUntil() only | Edge Functions | No fallback needed, waitUntil is standard |

**Deprecated/outdated:**
- `Deno.deploy` namespace: Old Deno Deploy API - use `EdgeRuntime` instead
- Direct database connections in Edge Functions: While possible, Supabase client is preferred for RLS
- Polling for analysis completion: Use database webhooks or real-time subscriptions instead

## Open Questions

1. **Database Webhook Authentication**
   - What we know: Webhooks can call edge functions, pg_net sends HTTP requests
   - What's unclear: Best practice for authenticating webhook → edge function calls
   - Recommendation: Use function URL with secret token in query params or verify webhook signature

2. **OpenAI Vision API Timeout Behavior**
   - What we know: Can take 12s+ for initial requests, 6s for cached. Reports of 180s timeouts exist
   - What's unclear: Exact timeout behavior under load, retry strategies
   - Recommendation: Set 60s deadline with @std/async, mark as failed if exceeded, allow manual retry

3. **Mobile Client Polling vs Real-time**
   - What we know: Can poll database or use real-time subscriptions
   - What's unclear: Performance impact of real-time subscriptions at scale
   - Recommendation: Start with polling every 2s, migrate to real-time if needed

4. **Ephemeral Storage Cleanup**
   - What we know: /tmp is available and has space limits
   - What's unclear: Automatic cleanup timing, manual cleanup best practices
   - Recommendation: Always clean up /tmp files in finally blocks, don't rely on automatic cleanup

## Sources

### Primary (HIGH confidence)
- [Supabase Edge Functions Documentation](https://supabase.com/docs/guides/functions) - Core patterns, architecture
- [Supabase Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control) - RLS integration
- [Supabase Database Webhooks](https://supabase.com/docs/guides/database/webhooks) - Notification triggers
- [Deno Runtime Documentation](https://docs.deno.com/runtime/reference/std/async) - Timeout handling
- Context7: /websites/supabase - Edge Functions, Storage, Background Tasks examples
- Context7: /websites/deno - Async patterns, error handling
- [Edge Function Limits](https://supabase.com/docs/guides/functions/limits) - Memory, timeout, CPU constraints

### Secondary (MEDIUM confidence)
- [Marmelab: Transactions and RLS in Edge Functions](https://marmelab.com/blog/2025/12/08/supabase-edge-function-transaction-rls.html) - RLS patterns verified
- [Leanware: Supabase Best Practices](https://www.leanware.co/insights/supabase-best-practices) - Security patterns
- [OpenAI Vision API Guide](https://platform.openai.com/docs/guides/images-vision) - Best practices
- [Edge Function Shutdown Reasons](https://supabase.com/docs/guides/troubleshooting/edge-function-shutdown-reasons-explained) - Error diagnosis

### Tertiary (LOW confidence)
- GitHub Discussions: Edge Function timeouts, RLS bypass patterns - Community patterns, verify in testing
- Stack Overflow: Deno async patterns - Use for ideas, verify with official docs

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official Supabase/Deno documentation, verified in Context7
- Architecture: HIGH - Examples from official docs, existing patterns in project
- Pitfalls: HIGH - Official troubleshooting docs, verified error patterns

**Research date:** 2026-01-27
**Valid until:** 2026-02-27 (30 days - stable platform, well-documented)

**Key Constraints from Phase Context:**
- Must handle OpenAI Vision API calls within edge function constraints
- Must support immediate response with async processing
- Must enable direct client queries with RLS for reads
- Must trigger notifications on completion
- Existing _shared patterns must be reused (cors.ts, supabase.ts)
- Already implemented: RLS policies, storage policies, auth passthrough pattern
