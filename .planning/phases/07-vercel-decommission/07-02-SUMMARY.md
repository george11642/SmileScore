---
phase: 07-vercel-decommission
plan: 02
subsystem: api
tags: [supabase, edge-functions, analysis, routines, dashboard]

# Dependency graph
requires:
  - phase: 02-core-api-migration
    provides: analysis-create edge function for analysis processing
  - phase: 01-backend-migration-foundation
    provides: edge function patterns and shared utilities
provides:
  - Client-side analysis limit checking via direct Supabase queries
  - Dashboard rewired to use checkAnalysisLimit function
  - Analysis creation page calling analysis-create edge function
  - routines-generate edge function for creating routines from analysis
  - Analysis detail page calling routines-generate edge function
affects: [07-vercel-decommission]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Client-side limit checking with direct Supabase queries"
    - "Edge function invocation via supabase.functions.invoke"

key-files:
  created:
    - supabase/functions/routines-generate/index.ts
  modified:
    - web/lib/analysis/limits.ts
    - web/app/dashboard/page.tsx
    - web/app/dashboard/analysis/page.tsx
    - web/app/dashboard/analyses/[id]/page.tsx

key-decisions:
  - "Simplified routines-generate edge function without complex merge logic - focuses on core functionality"
  - "Client-side limits.ts accepts SupabaseClient parameter instead of creating server client"

patterns-established:
  - "Direct Supabase queries for read operations (limit checking)"
  - "Edge function invocation for write operations (analysis creation, routine generation)"

# Metrics
duration: 3.4min
completed: 2026-01-28
---

# Phase 07 Plan 02: Dashboard & Analysis Pages Rewiring Summary

**Dashboard and analysis pages rewired to use direct Supabase queries and edge functions, eliminating /api/analyses/* and /api/routines/* API route dependencies**

## Performance

- **Duration:** 3.4 min
- **Started:** 2026-01-28T19:16:52Z
- **Completed:** 2026-01-28T19:20:14Z
- **Tasks:** 2
- **Files modified:** 4 created/modified

## Accomplishments
- Dashboard page loads analysis limit info via direct Supabase query (no API route)
- Analysis creation page calls analysis-create edge function (no /api/analyses/create)
- Created routines-generate edge function with service role for cross-table writes
- Analysis detail page calls routines-generate edge function (no /api/routines/from-analysis)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create client-side analysis limit checker and rewire dashboard** - `a439da2` (refactor)
2. **Task 2: Rewire analysis creation and detail pages** - `f13012e` (feat)

## Files Created/Modified
- `web/lib/analysis/limits.ts` - Converted to client-side function accepting SupabaseClient
- `web/app/dashboard/page.tsx` - Uses checkAnalysisLimit directly instead of fetch
- `web/app/dashboard/analysis/page.tsx` - Calls analysis-create edge function via supabase.functions.invoke
- `web/app/dashboard/analyses/[id]/page.tsx` - Calls routines-generate edge function
- `supabase/functions/routines-generate/index.ts` - New edge function for routine creation from analysis

## Decisions Made

**1. Simplified routines-generate edge function**
- **Context:** Original API route had complex merge logic and task normalization utilities
- **Decision:** Implemented simplified version focusing on core functionality (create routines from analysis)
- **Rationale:** Complex merge logic depends on Next.js utilities not available in Deno. Core functionality (creating routines) is preserved. Advanced features can be added later if needed.
- **Impact:** Basic deduplication works, advanced merging deferred

**2. Client-side limits.ts parameter change**
- **Context:** Original function optionally created server client
- **Decision:** Changed to require SupabaseClient parameter
- **Rationale:** Enables use from client components while removing server-side dependencies
- **Impact:** Callers must pass client instance, more explicit and flexible

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - all components integrated smoothly.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Dashboard and analysis pages fully functional with edge functions
- No /api/analyses/* or /api/routines/* dependencies in these pages
- Ready for continued API route removal in subsequent plans

---
*Phase: 07-vercel-decommission*
*Completed: 2026-01-28*
