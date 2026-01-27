---
phase: 06-analysis-ui-smart-notifications
plan: 04
subsystem: database
tags: [postgresql, notifications, triggers, behavior-tracking, streak-detection]

# Dependency graph
requires:
  - phase: 04-push-notification-infrastructure
    provides: scheduled_notifications table and push delivery system
provides:
  - Database functions for behavior-triggered notification scheduling
  - Automatic streak tracking on analysis creation
  - Deduplication logic to prevent notification spam
  - Enhanced notification content for user engagement
affects: [06-05-scheduled-job-runner]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Behavior detection via database functions"
    - "Automatic streak tracking with triggers"
    - "Deduplication using NOT EXISTS pattern"

key-files:
  created:
    - supabase/migrations/20250127200001_behavior_notification_functions.sql
  modified:
    - supabase/functions/_shared/expo-push.ts

key-decisions:
  - "48-hour window for streak continuation (not 24h) to account for different schedules"
  - "Milestone notifications at 7/14/30/60/90/180/365 day intervals"
  - "Re-engagement window of 7-30 days (don't spam long-inactive users)"
  - "Dynamic taskName for milestone notifications to show specific achievement"

patterns-established:
  - "SECURITY DEFINER with explicit search_path for secure function execution"
  - "Trigger-based automatic profile updates on analysis INSERT"
  - "Time-based deduplication using created_at > NOW() - INTERVAL"

# Metrics
duration: 1.5min
completed: 2026-01-27
---

# Phase 06 Plan 04: Behavior Notification Functions Summary

**Automatic behavior detection system that schedules smart notifications for streak risks, milestones, and re-engagement with deduplication**

## Performance

- **Duration:** 1.5 minutes
- **Started:** 2026-01-27T20:49:43Z
- **Completed:** 2026-01-27T20:51:16Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Created PostgreSQL functions for detecting three behavior patterns requiring notifications
- Implemented automatic streak tracking that updates on every analysis creation
- Added deduplication logic to prevent notification spam
- Enhanced notification content with more engaging, context-specific messaging

## Task Commits

Each task was committed atomically:

1. **Task 1: Create behavior notification database functions** - `c5d72567` (feat)
2. **Task 2: Enhance notification content for behavior types** - `3e6ca7f5` (feat)

## Files Created/Modified

- `supabase/migrations/20250127200001_behavior_notification_functions.sql` - Database functions for behavior-triggered notifications:
  - Adds current_streak and last_analysis_at columns to profiles
  - Creates update_streak_on_analysis() trigger function
  - Creates check_streak_at_risk() to detect users inactive 20+ hours
  - Creates check_milestones() to detect streak achievements
  - Creates check_inactive_users() for 7-30 day inactive users
  - All functions include NOT EXISTS deduplication

- `supabase/functions/_shared/expo-push.ts` - Enhanced notification content:
  - streak_reminder: "Your streak is at risk!" with urgency
  - motivational: "We miss your smile!" for re-engagement
  - milestone: Dynamic taskName support (e.g., "7 day streak!")

## Decisions Made

**1. 48-hour streak window instead of 24 hours**
- Rationale: Users have different schedules, strict 24h would be too punishing
- Implementation: `WHEN last_analysis_at > NOW() - INTERVAL '48 hours'`

**2. Milestone thresholds at 7/14/30/60/90/180/365 days**
- Rationale: Balanced frequency - frequent early, spaced later for long-term users
- Implementation: `milestone_days INT[] := ARRAY[7, 14, 30, 60, 90, 180, 365]`

**3. Re-engagement window: 7-30 days only**
- Rationale: Don't spam long-inactive users (>30 days), but catch lapsed regulars
- Implementation: `last_analysis_at < NOW() - INTERVAL '7 days' AND last_analysis_at > NOW() - INTERVAL '30 days'`

**4. Dynamic milestone notification with taskName**
- Rationale: Specific achievement text is more motivating than generic message
- Implementation: `task_name = p.current_streak::text || ' day streak!'`

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - SQL functions created as planned with proper deduplication logic.

## Next Phase Readiness

**Ready for 06-05 (scheduled job runner):**
- Three database functions ready to be invoked on schedule
- Deduplication prevents spam even if job runs multiple times
- Functions tested for SQL syntax validity

**Blockers:**
- None

**Concerns:**
- Functions need to be invoked by scheduled jobs (next plan handles this)
- Streak tracking trigger needs existing analyses to backfill current_streak (safe - defaults to 0)

---
*Phase: 06-analysis-ui-smart-notifications*
*Completed: 2026-01-27*
