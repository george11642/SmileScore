---
phase: 02-core-api-migration
plan: 02
subsystem: api
tags: [supabase-edge-functions, deno, openai-vision, async-processing, edge-runtime]

# Dependency graph
requires:
  - phase: 02-01
    provides: Multi-photo JSONB schema and storage_path columns
  - phase: 01-02
    provides: Edge Function shared utilities (cors.ts, supabase.ts)
provides:
  - Analysis creation Edge Function at /functions/v1/analysis-create
  - Background OpenAI processing with EdgeRuntime.waitUntil
  - Shared error handling utilities for Edge Functions
  - Score adjustment logic (no scores ending in 0 or 5)
affects: [02-03, 02-04, mobile-app-migration, web-app-migration]

# Tech tracking
tech-stack:
  added:
    - jsr:@openai/openai (OpenAI SDK for Deno)
    - jsr:@std/async/deadline (timeout protection)
  patterns:
    - EdgeRuntime.waitUntil for async background processing
    - Service role client for background database operations
    - Shared error handling with createErrorResponse/handleError
    - Timeout protection for external API calls with deadline()

key-files:
  created:
    - supabase/functions/_shared/errors.ts
    - supabase/functions/analysis-create/index.ts
  modified: []

key-decisions:
  - "Use EdgeRuntime.waitUntil for background OpenAI processing (no await)"
  - "Service role client bypasses RLS for background database updates"
  - "60-second deadline timeout for OpenAI API calls"
  - "Score adjustment preserves business logic (no scores ending in 0 or 5)"

patterns-established:
  - "Shared error handling: createErrorResponse() and handleError() for consistent error responses"
  - "Background task pattern: EdgeRuntime.waitUntil + async function with try-catch + database status updates"
  - "Storage download pattern: Remove user-photos/ prefix, convert to base64 for OpenAI"
  - "Unhandledrejection listener for background error catching"

# Metrics
duration: 2.9min
completed: 2026-01-27
---

# Phase 02 Plan 02: Analysis Create Edge Function Summary

**Core API migrated from Vercel to Supabase Edge Function with async OpenAI Vision processing using EdgeRuntime.waitUntil**

## Performance

- **Duration:** 2.9 min
- **Started:** 2026-01-27T17:14:09Z
- **Completed:** 2026-01-27T17:17:04Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Migrated analysis creation API from Vercel serverless to Supabase Edge Function
- Implemented async background processing with EdgeRuntime.waitUntil for OpenAI Vision API
- Created shared error handling utilities for Edge Functions
- Preserved score adjustment business logic (no scores ending in 0 or 5)
- Added 60-second timeout protection for OpenAI API calls
- Service role client bypasses RLS for background database updates

## Task Commits

Each task was committed atomically:

1. **Task 1: Create shared error handling utilities** - `f1f70db8` (feat)
2. **Task 2: Create analysis-create edge function** - `a203bbae` (feat)

## Files Created/Modified
- `supabase/functions/_shared/errors.ts` - Standardized error responses with CORS headers
- `supabase/functions/analysis-create/index.ts` - Analysis creation edge function with async OpenAI processing

## Decisions Made
- **EdgeRuntime.waitUntil pattern:** Used for background OpenAI processing to keep function alive after response is sent. No await on background task.
- **Service role client:** Created separate adminSupabase client for background database operations to bypass RLS policies.
- **Timeout protection:** Added 60-second deadline on OpenAI API calls to prevent hanging operations.
- **Score adjustment:** Preserved existing business logic that ensures scores don't end in 0 or 5 (makes scores feel more precise/personalized).

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - migration from Vercel patterns to Deno/Edge Function patterns was straightforward using research documentation.

## User Setup Required

**External services require manual configuration:**

To deploy this edge function, the following environment variable must be set in the Supabase Dashboard:

1. Navigate to: Project Settings > Edge Functions > Secrets
2. Add environment variable:
   - **Name:** `OPENAI_API_KEY`
   - **Value:** Your OpenAI API key (starts with `sk-`)
   - **Note:** Other variables (SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY) are auto-provided by Supabase

3. Deploy the function:
   ```bash
   supabase functions deploy analysis-create
   ```

4. Verify deployment:
   ```bash
   curl -X POST \
     https://<project-ref>.supabase.co/functions/v1/analysis-create \
     -H "Authorization: Bearer <user-token>" \
     -H "Content-Type: application/json" \
     -d '{"photos_data":[{"storage_path":"user-photos/test.jpg","angle":"front"}]}'
   ```

## Next Phase Readiness

**Ready for Phase 02 Plan 03:**
- Analysis creation edge function complete and deployable
- Background processing pattern established for future edge functions
- Error handling utilities available for all edge functions
- Service role bypass pattern documented for background operations

**For mobile/web app migration:**
- API endpoint available at: `https://<project-ref>.supabase.co/functions/v1/analysis-create`
- Request format: `{ photos_data: [{ storage_path: string, angle: string }] }`
- Response: Immediate return with `{ id, status: 'processing', ... }`
- Client can poll database or use real-time subscriptions for completion

**No blockers or concerns.**

---
*Phase: 02-core-api-migration*
*Completed: 2026-01-27*
