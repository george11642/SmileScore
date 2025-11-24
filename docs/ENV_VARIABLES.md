# 📋 SmileScore App - Environment Variables

Complete guide to all environment variables needed for the SmileScore application.

## 🗂️ **File Locations**

- **Web App**: `web/.env.local` (for Next.js)
- **Mobile App**: `mobile/.env` (for Expo/React Native)
- **Vercel**: Set in Vercel Dashboard > Project Settings > Environment Variables

---

## 🌐 **Web App Environment Variables** (`web/.env.local`)

### **Supabase Configuration**

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

### **Stripe Configuration** (Web Subscriptions)

```env
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
NEXT_PUBLIC_PRICE_MONTHLY=price_monthly_id
NEXT_PUBLIC_PRICE_YEARLY=price_yearly_id
```

### **RevenueCat Configuration** (Mobile IAP Webhooks)

```env
REVENUECAT_WEBHOOK_SECRET=your_revenuecat_webhook_authorization_token
```

### **OpenAI Configuration**

```env
OPENAI_API_KEY=your_openai_api_key
```

### **Resend Configuration** (Email Service)

```env
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=noreply@yourdomain.com
```

**Note**: `RESEND_FROM_EMAIL` is also used for VAPID web push contact email.

### **App Configuration**

```env
NEXT_PUBLIC_APP_URL=https://smile-score.com
NEXT_PUBLIC_APP_NAME=SmileScore
```

### **Web Push Notifications (VAPID)**

```env
VAPID_PRIVATE_KEY=your_vapid_private_key
```

### **Cron Job Configuration**

```env
CRON_SECRET=your-cron-secret-key-here
```

### **Database** (Optional - for direct DB access)

```env
DATABASE_URL=your_database_connection_string
```

---

## 📱 **Mobile App Environment Variables** (`mobile/.env`)

### **Supabase Configuration**

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### **RevenueCat Configuration** (for mobile IAP)

**Important**: All RevenueCat variables must be prefixed with `EXPO_PUBLIC_` to be accessible in the React Native app.

```env
EXPO_PUBLIC_REVENUECAT_API_KEY_IOS=appl_sNtFBQqgMtmgPNsqXmYQOQcWQBj
EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID=goog_PSMVDHrQMuMUCgmPyyDhfynxsbS
```

**Reference Info** (not used in code, but useful for documentation):
- iOS App ID: `app10e8a4fb6d`
- Android App ID: `app12f7efd1ea`
- Project Name: `Smile Score`
- Project ID: `eea6f328`
- Test API Key: `test_YpLdLrYtjxdYNvXfjeUeExpKSbG`

### **App Bundle IDs**

**Note**: Bundle IDs are configured in `app.json`, not environment variables. Listed here for reference:

- iOS Bundle ID: `com.smilescore.smilescore`
- Android Package Name: `com.smilescore.smilescore`

### **App Configuration**

```env
EXPO_PUBLIC_APP_URL=https://smile-score.com
EXPO_PUBLIC_APP_NAME=SmileScore
EXPO_PUBLIC_PROJECT_ID=your_expo_project_id
```

### **Stripe Configuration** (For Web Platform)

```env
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
```

### **Sentry Configuration** (Error Tracking)

```env
SENTRY_AUTH_TOKEN=your_sentry_auth_token
```

---

## 🍎 **iOS / App Store Connect Configuration**

### **App Store Connect API**

```env
APP_STORE_CONNECT_ISSUER_ID=a12f82ee-50de-476b-8a2f-a263cd17ac36
APP_STORE_CONNECT_KEY_ID=7H3W7XW22P
```

**Important**: You'll need to upload the P8 key file (`S6VL356N56.p8`) to your server/deployment. This file should be stored securely and never committed to Git.

**File Location**: Store securely on your server or use as `APP_STORE_CONNECT_KEY_PATH` pointing to the file location.

---

## 🤖 **Android / Google Play Configuration**

### **Google Cloud Project**

```env
GOOGLE_CLOUD_PROJECT_ID=smilescore
GOOGLE_CLOUD_PROJECT_NUMBER=225397283812
```

### **Service Account** (for backend/server use)

```env
GOOGLE_SERVICE_ACCOUNT_EMAIL=revenuecat@smilescore.iam.gserviceaccount.com
```

**Important**: You'll need to store the service account JSON file (`smilescore-95f9e3220050.json`) securely on your server or use it as `GOOGLE_APPLICATION_CREDENTIALS` path.

**File Location**: Store securely on your server or use as `GOOGLE_APPLICATION_CREDENTIALS=/path/to/smilescore-95f9e3220050.json`

---

## 🔐 **Security Best Practices**

### **Never Commit These Files:**

1. **`.env.local`** (web app)
2. **`.env`** (mobile app)
3. **`S6VL356N56.p8`** (App Store Connect API key)
4. **`smilescore-95f9e3220050.json`** (Google Cloud service account)

### **Where to Store Secrets:**

1. **Local Development**:
   - `.env.local` (web) - automatically ignored by Git
   - `.env` (mobile) - add to `.gitignore`

2. **Production/Deployment**:
   - **Vercel**: Project Settings > Environment Variables
   - **Expo EAS**: `eas secret:create` or Expo Dashboard
   - **AWS Secrets Manager**: For server-side secrets
   - **Google Secret Manager**: For GCP deployments

3. **Service Account Files**:
   - Store on secure server
   - Use environment variable pointing to file path
   - Never expose to client-side code

---

## 📝 **Platform-Specific Notes**

### **For React Native/Expo Apps:**

- Use the **iOS API key** when running on iOS devices
- Use the **Android API key** when running on Android devices
- Initialize RevenueCat SDK with the appropriate key based on platform
- All `EXPO_PUBLIC_*` variables are exposed to the client bundle

### **For Next.js Web App:**

- All `NEXT_PUBLIC_*` variables are exposed to the client bundle
- Server-only variables (without `NEXT_PUBLIC_`) are only available in API routes and server components

---

## 🔄 **Environment Variable Naming Conventions**

- **`NEXT_PUBLIC_*`**: Exposed to browser/client (Next.js web app)
- **`EXPO_PUBLIC_*`**: Exposed to mobile app bundle (Expo/React Native)
- **No prefix**: Server-only, never exposed to client

---

## ✅ **Verification Checklist**

After setting up environment variables, verify:

- [ ] Supabase connection works (test login/signup)
- [ ] Stripe checkout works (test with test cards)
- [ ] RevenueCat webhooks are receiving events
- [ ] OpenAI API calls succeed
- [ ] Email sending works (test welcome email)
- [ ] Mobile app can connect to backend
- [ ] RevenueCat purchases work on iOS/Android

---

## 🆘 **Troubleshooting**

### **Missing Environment Variables**

If you see errors about missing variables:
1. Check `.env.local` (web) or `.env` (mobile) exists
2. Verify variable names match exactly (case-sensitive)
3. Restart development server after adding variables
4. For production, check Vercel/Expo environment variables

### **RevenueCat Not Working**

- Verify correct API key for platform (iOS vs Android
- Check webhook secret matches RevenueCat dashboard
- Verify bundle ID/package name matches app configuration

### **Stripe Issues**

- Verify publishable key starts with `pk_`
- Verify secret key starts with `sk_`
- Check webhook endpoint is accessible
- Verify webhook secret matches Stripe dashboard

---

## 📚 **Related Documentation**

- [Setup Guide](./SETUP.md) - Initial setup instructions
- [RevenueCat IAP Configuration](./REVENUECAT_IAP_CONFIGURATION.md) - Detailed RevenueCat setup
- [RevenueCat Automatic Setup](./REVENUECAT_AUTOMATIC_SETUP.md) - Automatic product import setup

---

## 🔑 **Current Configuration Values**

### **RevenueCat**

- **Project Name**: Smile Score
- **Project ID**: eea6f328
- **iOS App ID**: app10e8a4fb6d
- **Android App ID**: app12f7efd1ea

### **App Identifiers**

- **Bundle ID (iOS)**: `com.smilescore.smilescore`
- **Package Name (Android)**: `com.smilescore.smilescore`

### **Google Cloud**

- **Project ID**: smilescore
- **Project Number**: 225397283812
- **Service Account**: revenuecat@smilescore.iam.gserviceaccount.com

### **App Store Connect**

- **Issuer ID**: a12f82ee-50de-476b-8a2f-a263cd17ac36
- **Key ID**: 7H3W7XW22P
- **Key File**: S6VL356N56.p8

---

**⚠️ Important**: Never commit actual API keys or secrets to Git. Always use `.env.local` or `.env` files that are excluded from version control.

