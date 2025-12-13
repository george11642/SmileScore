---
name: create-affiliate-login-screens
overview: Create separate affiliate login screens for mobile and web with different styling, add navigation routes, and implement auto-redirect for already-authenticated users with subscriptions.
todos: []
---

# Create Affiliate Login Screens

## Problem

Currently, affiliate users use the same login screen as regular users. We need:

1. Separate affiliate login screens (mobile and web) with different styling
2. Same authentication system (same credentials)
3. Auto-redirect if user is already logged in and has subscription
4. Access via both separate route AND button on regular login

## Solution

### 1. Create Mobile Affiliate Login Screen

Create `mobile/screens/AffiliateLoginScreen.tsx`:

- Different visual styling (affiliate-themed colors, branding)
- Same authentication logic as `LoginScreen.tsx`
- After successful login, check if user has subscription
- If subscription exists, navigate to `AffiliateDashboard`
- If no subscription, show message or redirect to pricing

### 2. Create Web Affiliate Login Page

Create `web/app/(auth)/affiliate/login/page.tsx`:

- Different visual styling (affiliate-themed)
- Same authentication logic as regular login
- Check if user is already authenticated on page load
- If authenticated and has subscription, redirect to `/dashboard/affiliate`
- If authenticated but no subscription, show message or redirect to pricing

### 3. Add Navigation Routes

**Mobile (`mobile/App.tsx`):**

- Add `AffiliateLogin` screen to `AuthStack`
- Route: `AffiliateLogin` → navigates to `AffiliateDashboard` after login (if subscription)

**Web:**

- Route already exists at `/app/(auth)/affiliate/login/page.tsx` (need to create)
- Add redirect logic for authenticated users

### 4. Add Links/Buttons to Regular Login

**Mobile (`mobile/screens/LoginScreen.tsx`):**

- Add "Affiliate Login" link/button at bottom
- Navigate to `AffiliateLogin` screen

**Web (`web/app/(auth)/login/page.tsx`):**

- Add "Affiliate Login" link
- Link to `/affiliate/login` or `/app/(auth)/affiliate/login`

### 5. Subscription Check Logic

Create utility function to check subscription:

- Mobile: Query `subscriptions` table for active subscription
- Web: Use existing `checkSubscription` from `web/lib/subscription/check.ts`
- Return boolean indicating if user has active subscription

### 6. Auto-Redirect Implementation

**Mobile:**

- In `AffiliateLoginScreen`, check auth state on mount
- If authenticated and has subscription → navigate to `AffiliateDashboard`
- If authenticated but no subscription → show message or navigate to `Pricing`

**Web:**

- In affiliate login page, use `useEffect` to check auth state
- If authenticated and has subscription → `router.push('/dashboard/affiliate')`
- If authenticated but no subscription → show message or redirect to pricing

## Implementation Details

### Mobile Affiliate Login Screen

```typescript
// Similar structure to LoginScreen but with:
// - Different gradient colors (affiliate theme: purple/violet)
// - Different branding text ("Affiliate Portal" instead of "SmileScore")
// - Same auth logic using useAuth().signIn()
// - After login, check subscription and navigate accordingly
```

### Web Affiliate Login Page

```typescript
// Similar structure to regular login but with:
// - Different gradient/colors (affiliate theme)
// - Different branding
// - useEffect to check existing auth + subscription
// - Redirect logic before showing form
```

### Subscription Check Pattern

```typescript
// Mobile: Check subscriptions table
const { data } = await supabase
  .from('subscriptions')
  .select('status')
  .eq('user_id', user.id)
  .eq('status', 'active')
  .single();

const hasSubscription = !!data;

// Web: Use existing checkSubscription function
const subscription = await checkSubscription(user.id);
const hasSubscription = !!subscription;
```

## Files to Create

- `mobile/screens/AffiliateLoginScreen.tsx` - New affiliate login screen
- `web/app/(auth)/affiliate/login/page.tsx` - New affiliate login page

## Files to Modify

- `mobile/App.tsx` - Add `AffiliateLogin` to `AuthStack`
- `mobile/screens/LoginScreen.tsx` - Add link to affiliate login
- `web/app/(auth)/login/page.tsx` - Add link to affiliate login

## Testing

1. Navigate to affiliate login → Should show different styling
2. Login with regular credentials → Should work (same auth)
3. If already logged in with subscription → Should auto-redirect to affiliate dashboard
4. If already logged in without subscription → Should show message or redirect
5. Links from regular login → Should navigate to affiliate login
6. After affiliate login → Should navigate to affiliate dashboard (if subscription exists)