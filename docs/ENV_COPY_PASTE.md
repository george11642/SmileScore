# 📋 Copy-Paste Environment Variables

## 🌐 **Web App** (`web/.env.local`)

Copy this entire block to `web/.env.local`:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Stripe Configuration
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
NEXT_PUBLIC_PRICE_MONTHLY=your_monthly_price_id
NEXT_PUBLIC_PRICE_YEARLY=your_yearly_price_id

# RevenueCat Configuration (for mobile IAP webhooks)
REVENUECAT_WEBHOOK_SECRET=your_revenuecat_webhook_authorization_token

# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key

# Resend Configuration
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=noreply@yourdomain.com

# App Configuration
NEXT_PUBLIC_APP_URL=https://smile-score.com
NEXT_PUBLIC_APP_NAME=SmileScore

# Web Push Notifications (VAPID)
VAPID_PRIVATE_KEY=your_vapid_private_key

# Cron Job Configuration
CRON_SECRET=your-cron-secret-key-here

# Database (Optional)
DATABASE_URL=your_database_connection_string
```

---

## 📱 **Mobile App** (`mobile/.env`)

Copy this entire block to `mobile/.env`:

```env
# Supabase Configuration
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# RevenueCat Configuration (for mobile IAP)
EXPO_PUBLIC_REVENUECAT_API_KEY_IOS=appl_sNtFBQqgMtmgPNsqXmYQOQcWQBj
EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID=goog_PSMVDHrQMuMUCgmPyyDhfynxsbS

# App Configuration
EXPO_PUBLIC_APP_URL=https://smile-score.com
EXPO_PUBLIC_APP_NAME=SmileScore
EXPO_PUBLIC_PROJECT_ID=3be10a48-4c85-4d9e-be3a-5d596a7848a0

# Stripe Configuration (for web platform)
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key

# Sentry Configuration (Error Tracking)
SENTRY_AUTH_TOKEN=your_sentry_auth_token
```

---

## ⚠️ **Important Notes**

1. **Replace placeholder values** starting with `your_` with your actual credentials
2. **Never commit** these files to Git (they're already in `.gitignore`)
3. **Restart your dev server** after adding/updating environment variables
4. **For production**: Set these in Vercel Dashboard (web) or Expo Dashboard (mobile)

---

## 🔑 **Values You Already Have**

These are already filled in with your actual values:

- ✅ `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS=appl_sNtFBQqgMtmgPNsqXmYQOQcWQBj`
- ✅ `EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID=goog_PSMVDHrQMuMUCgmPyyDhfynxsbS`
- ✅ `EXPO_PUBLIC_PROJECT_ID=3be10a48-4c85-4d9e-be3a-5d596a7848a0`
- ✅ `NEXT_PUBLIC_APP_URL=https://smile-score.com`
- ✅ `EXPO_PUBLIC_APP_URL=https://smile-score.com`
- ✅ `NEXT_PUBLIC_APP_NAME=SmileScore`
- ✅ `EXPO_PUBLIC_APP_NAME=SmileScore`

