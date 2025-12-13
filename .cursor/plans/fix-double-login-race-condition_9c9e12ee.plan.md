---
name: fix-double-login-race-condition
overview: Fix the double login issue by ensuring session sync happens before AuthProvider initializes, and verify the cookie storage adapter correctly reads the @supabase/ssr cookie format.
todos: []
---

# Fix Double Login Race Condition

## Problem

Users still need to log in twice because:

1. **Race condition**: `AuthProvider` calls `supabase.auth.getSession()` immediately on mount, but session sync runs later in a `useEffect` after fonts load
2. **Timing issue**: By the time session sync runs, `AuthProvider` has already checked for a session and found none
3. **Cookie format verification**: Need to ensure the cookie storage adapter correctly reads the cookie format from `@supabase/ssr`

## Root Cause

The `AuthProvider` in `mobile/lib/auth/context.tsx` calls `supabase.auth.getSession()` synchronously in a `useEffect` on mount (line 32). The session sync in `App.tsx` runs asynchronously after fonts load, creating a race condition where the session check happens before the sync completes.

## Solution

### 1. Sync Session Before AuthProvider Initializes

Move session sync to run **before** the `AuthProvider` renders. We'll:

- Create a synchronous session sync that runs immediately on web
- Use a state flag to delay `AuthProvider` initialization until sync completes on web
- Ensure the sync happens before any `getSession()` calls

### 2. Verify Cookie Storage Adapter

The cookie storage adapter should work, but we need to verify:

- The cookie name matches exactly (`sb-{project-ref}-auth-token`)
- The cookie value format matches what Supabase JS client expects (JSON string with `access_token`, `refresh_token`, etc.)
- The adapter is being used correctly when `getSession()` is called

### 3. Add Session Sync to AuthProvider

As a fallback, also add session sync logic directly in `AuthProvider` on web platform:

- Check for cookie session before calling `getSession()`
- If cookie exists but no session, sync it first
- This ensures session is available even if the initial sync missed

## Implementation Details

### Step 1: Create Synchronous Session Sync Hook

Create `mobile/lib/auth/useSessionSync.ts`:

- Returns a loading state while syncing
- Runs synchronously on web platform
- Can be called before AuthProvider renders

### Step 2: Update App.tsx

Modify `App.tsx` to:

- Call session sync synchronously before rendering `AuthProvider`
- Wait for sync to complete on web before rendering children
- This ensures session is synced before any auth checks

### Step 3: Enhance AuthProvider

Update `mobile/lib/auth/context.tsx`:

- On web, check for cookie session before calling `getSession()`
- If cookie exists but no session found, sync it first
- This provides a fallback if the initial sync didn't work

### Step 4: Add Debug Logging

Add comprehensive logging to:

- Cookie storage adapter (what keys are requested, what values are found)
- Session sync (when it runs, what it finds, what it sets)
- AuthProvider (when it checks for session, what it finds)

## Files to Modify

- `mobile/App.tsx` - Run session sync before AuthProvider renders
- `mobile/lib/auth/context.tsx` - Add session sync check in AuthProvider on web
- `mobile/lib/auth/syncSession.ts` - Ensure it can be called synchronously
- `mobile/lib/supabase/cookieStorage.ts` - Add more debug logging

## Testing

1. Sign in on marketing site → Navigate to `/app` → Should be authenticated immediately
2. Refresh `/app` page → Session should persist
3. Check browser console → Should see session sync logs
4. Check cookies → Should see `sb-{project-ref}-auth-token` cookie