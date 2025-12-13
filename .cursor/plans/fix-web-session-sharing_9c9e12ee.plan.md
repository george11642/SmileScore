---
name: fix-web-session-sharing
overview: Fix session sharing between Next.js and Expo web app by improving the cookie adapter to handle Supabase's storage key format correctly, and adding a session sync mechanism on /app page load as a fallback.
todos:
  - id: fix-cookie-adapter
    content: Fix cookie storage adapter to properly map Supabase storage keys to cookie names
    status: completed
  - id: create-sync-function
    content: Create session sync function to read cookies and set Supabase session
    status: completed
  - id: add-sync-on-load
    content: Add session sync on /app page load in App.tsx
    status: completed
---

# Fix Web Session Sharing

## Problem

Login redirects to `/app` but users still need to sign in again. The cookie storage adapter isn't properly reading/writing Supabase session cookies because Supabase JS client uses internal storage keys that don't match the cookie name format.

## Root Cause

Supabase JS client with custom storage adapter receives keys like `sb-{project-ref}-auth-token` (the storage key), but the cookie adapter needs to map this to the actual cookie name. The current implementation may not be handling this mapping correctly.

## Solution

### 1. Fix Cookie Storage Adapter

Update `mobile/lib/supabase/cookieStorage.ts`:

- Supabase JS client uses storage keys like `sb-{project-ref}-auth-token`
- Map this storage key directly to the cookie name (they should match)
- Ensure getItem/setItem/removeItem all use the same cookie name
- Add debug logging to see what keys are being requested

### 2. Add Session Sync on /app Load

Create `mobile/lib/auth/syncSession.ts`:

- Function to sync session from cookies to Supabase client
- Reads cookie, parses session data, calls `supabase.auth.setSession()`
- Runs once when Expo web app loads on `/app` route

### 3. Initialize Session Sync

Update `mobile/App.tsx` or create initialization hook:

- On web platform, check for existing cookie session on mount
- If cookie exists but Supabase client doesn't have session, sync it
- This ensures session is available immediately when /app loads

## Implementation Details

### Cookie Adapter Fix

The key insight: Supabase JS client passes the storage key (e.g., `sb-abc123-auth-token`) to the adapter, and we should use that exact key as the cookie name. No mapping needed - they should match.

### Session Sync Function

```typescript
export async function syncSessionFromCookies() {
  if (Platform.OS !== 'web') return;
  
  // Get cookie name
  const cookieName = getAuthCookieName();
  const cookieValue = getCookie(cookieName);
  
  if (cookieValue) {
    try {
      const sessionData = JSON.parse(cookieValue);
      if (sessionData.access_token && sessionData.refresh_token) {
        await supabase.auth.setSession({
          access_token: sessionData.access_token,
          refresh_token: sessionData.refresh_token,
        });
      }
    } catch (error) {
      console.error('Error syncing session from cookie:', error);
    }
  }
}
```

## Files to Modify

- `mobile/lib/supabase/cookieStorage.ts` - Fix key mapping
- `mobile/lib/auth/syncSession.ts` - New sync function
- `mobile/App.tsx` - Call sync on web platform mount

## Testing

- Sign in on marketing site → Navigate to /app → Should be authenticated
- Refresh /app page → Session should persist
- Sign out from either location → Should sign out everywhere