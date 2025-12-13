---
name: unified-web-session
overview: Make Expo web app use the same Supabase session cookies as Next.js, eliminating the need for users to sign in twice on the web platform.
todos: []
---

# Unified Web Session Authentication

## Overview

The Next.js marketing site uses `@supabase/ssr` which stores sessions in HTTP cookies, while the Expo web app uses localStorage. Since they're on the same domain, we should make the Expo web app read/write the same cookies so sessions are shared.

## Problem

- Next.js app: Uses `@supabase/ssr` → stores session in HTTP cookies
- Expo web app: Uses `@supabase/supabase-js` with localStorage → separate session storage
- Result: Users must sign in twice (once on marketing site, again in `/app`)

## Solution

Create a cookie-based storage adapter for Expo web that reads/writes the same Supabase auth cookies that Next.js uses.

## Implementation Plan

### 1. Create Cookie Storage Adapter

Create `mobile/lib/supabase/cookieStorage.ts`:

- Cookie-based storage adapter for web platform
- Reads/writes Supabase auth cookies (same format as `@supabase/ssr`)
- Cookie names: `sb-{project-ref}-auth-token` (Supabase's standard format)
- Extract project ref from `EXPO_PUBLIC_SUPABASE_URL`
- Use `document.cookie` API for reading/writing cookies
- Handle cookie parsing and setting with proper attributes (path, domain, sameSite, secure)

### 2. Update Supabase Client

Modify `mobile/lib/supabase/client.ts`:

- When `Platform.OS === 'web'`, use cookie storage adapter instead of localStorage
- Keep SecureStore for native platforms (iOS/Android)
- Ensure cookie adapter is used for all Supabase auth operations on web

### 3. Cookie Format

Supabase SSR uses cookies with this structure:

- Name: `sb-{project-ref}-auth-token`
- Value: JSON string containing `{ access_token, refresh_token, expires_at, ... }`
- Path: `/`
- SameSite: `lax` (for cross-site compatibility)
- Secure: `true` in production (HTTPS only)

### 4. Session Initialization

Update `mobile/lib/auth/context.tsx`:

- On web platform, session should automatically load from cookies
- No changes needed to auth flow - Supabase client will handle cookie reading
- Ensure `getSession()` reads from cookies on web

## Technical Details

### Cookie Storage Implementation

```typescript
// Parse Supabase URL to get project ref
const getProjectRef = (url: string) => {
  const match = url.match(/https:\/\/([^.]+)\.supabase\.co/);
  return match ? match[1] : null;
};

// Cookie storage adapter
const CookieStorageAdapter = {
  getItem: (key: string) => {
    // Read from document.cookie
    // Parse sb-{ref}-auth-token cookie
  },
  setItem: (key: string, value: string) => {
    // Write to document.cookie
    // Set sb-{ref}-auth-token cookie with proper attributes
  },
  removeItem: (key: string) => {
    // Delete cookie by setting expires in past
  }
};
```

### Cookie Attributes

- `path=/` - Available across entire domain
- `sameSite=lax` - Allows cross-site navigation while maintaining security
- `secure=true` in production - HTTPS only
- `maxAge` or `expires` - Based on token expiration

## Files to Modify

- `mobile/lib/supabase/cookieStorage.ts` (new file)
- `mobile/lib/supabase/client.ts` (update storage adapter selection)
- `mobile/lib/auth/context.tsx` (verify session loading works with cookies)

## Testing Considerations

- Test login flow: Sign in on marketing site → navigate to `/app` → should be authenticated
- Test logout: Sign out from either location → should sign out from both
- Test session refresh: Token refresh should update cookies
- Test cookie persistence: Session should persist across page refreshes