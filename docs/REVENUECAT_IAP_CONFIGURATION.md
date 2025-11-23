# RevenueCat and IAP Configuration Guide

This guide provides step-by-step instructions for configuring RevenueCat with native In-App Purchases (IAP) for iOS and Android in the SmileScore mobile app.

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Database Migration](#database-migration)
4. [RevenueCat Dashboard Setup](#revenucat-dashboard-setup)
5. [iOS App Store Connect Setup](#ios-app-store-connect-setup)
6. [Google Play Console Setup](#google-play-console-setup)
7. [Environment Variables](#environment-variables)
8. [Native Dependencies Installation](#native-dependencies-installation)
9. [Testing](#testing)
10. [Troubleshooting](#troubleshooting)

## Overview

SmileScore uses a dual payment system:
- **Web**: Stripe Checkout (existing, unchanged)
- **Mobile (iOS/Android)**: RevenueCat + Native IAP (new implementation)

Both payment methods sync to the same Supabase `subscriptions` table, ensuring consistent subscription state across all platforms. The affiliate system works with subscriptions from both payment methods.

## Prerequisites

- RevenueCat account (sign up at https://www.revenuecat.com)
- Apple Developer account (for iOS)
- Google Play Developer account (for Android)
- Access to Supabase project
- Access to Vercel/production environment variables

## Database Migration

✅ **Migration Applied**: The database migration has been successfully applied to your Supabase project.

The migration adds the following fields to the `subscriptions` table:
- `revenuecat_subscription_id` (TEXT, nullable)
- `revenuecat_customer_id` (TEXT, nullable)
- `payment_provider` (TEXT, default: 'stripe', values: 'stripe' | 'revenuecat')

**Verification**: You can verify the migration was applied by checking your Supabase dashboard:
1. Go to Table Editor → `subscriptions` table
2. Verify the new columns exist
3. Check that existing subscriptions have `payment_provider = 'stripe'`

## RevenueCat Dashboard Setup

### 1. Create RevenueCat Project

1. Log in to [RevenueCat Dashboard](https://app.revenuecat.com)
2. Create a new project or select your existing project
3. Note your project's API keys (you'll need these later)

### 2. Configure Products

You need to create 8 products total (4 for iOS, 4 for Android):

#### iOS Products (App Store Connect Product IDs)
- `essential_monthly` - Essential Monthly Subscription
- `essential_yearly` - Essential Yearly Subscription
- `pro_monthly` - Pro Monthly Subscription
- `pro_yearly` - Pro Yearly Subscription

#### Android Products (Google Play Product IDs)
- `essential_monthly` - Essential Monthly Subscription
- `essential_yearly` - Essential Yearly Subscription
- `pro_monthly` - Pro Monthly Subscription
- `pro_yearly` - Pro Yearly Subscription

**Note**: Product IDs must match exactly between RevenueCat, App Store Connect, and Google Play Console.

### 3. Configure Entitlements

Create two entitlements:

1. **Essential** (`essential`)
   - Attach: `essential_monthly`, `essential_yearly` (both iOS and Android)

2. **Pro** (`pro`)
   - Attach: `pro_monthly`, `pro_yearly` (both iOS and Android)

### 4. Configure Offerings

Create an offering (e.g., "default") with the following packages:

- **Essential Monthly**: `essential_monthly` product, identifier: `essential_monthly`
- **Essential Yearly**: `essential_yearly` product, identifier: `essential_yearly`
- **Pro Monthly**: `pro_monthly` product, identifier: `pro_monthly`
- **Pro Yearly**: `pro_yearly` product, identifier: `pro_yearly`

Set this offering as the "Current Offering" in RevenueCat.

### 5. Configure Webhook

1. In RevenueCat Dashboard, go to **Project Settings** → **Webhooks**
2. Add webhook URL: `https://your-domain.com/api/webhooks/revenuecat`
3. Enable the following events:
   - `INITIAL_PURCHASE`
   - `RENEWAL`
   - `CANCELLATION`
   - `UNCANCELLATION`
   - `BILLING_ISSUE`
   - `EXPIRATION`
4. Copy the **Webhook Authorization Token** (you'll need this for `REVENUECAT_WEBHOOK_SECRET`)

### 6. Get API Keys

1. Go to **Project Settings** → **API Keys**
2. Copy the **Public API Key** for iOS
3. Copy the **Public API Key** for Android
4. These will be used for `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS` and `EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID`

## iOS App Store Connect Setup

### 1. Create In-App Purchase Products

1. Log in to [App Store Connect](https://appstoreconnect.apple.com)
2. Select your app(SmileScore)
3. Go to **Features** → **In-App Purchases**
4. Click **+** to create new products

Create 4 subscription products:

#### Essential Monthly
- **Product ID**: `essential_monthly`
- **Type**: Auto-Renewable Subscription
- **Subscription Group**: Create new group (e.g., "SmileScore Subscriptions")
- **Subscription Duration**: 1 Month
- **Price**: Set according to your pricing (e.g., $9.99/month)
- **Localizations**: Add display name and description

#### Essential Yearly
- **Product ID**: `essential_yearly`
- **Type**: Auto-Renewable Subscription
- **Subscription Group**: Same as above
- **Subscription Duration**: 1 Year
- **Price**: Set according to your pricing (e.g., $99.99/year)
- **Localizations**: Add display name and description

#### Pro Monthly
- **Product ID**: `pro_monthly`
- **Type**: Auto-Renewable Subscription
- **Subscription Group**: Same as above
- **Subscription Duration**: 1 Month
- **Price**: Set according to your pricing (e.g., $19.99/month)
- **Localizations**: Add display name and description

#### Pro Yearly
- **Product ID**: `pro_yearly`
- **Type**: Auto-Renewable Subscription
- **Subscription Group**: Same as above
- **Subscription Duration**: 1 Year
- **Price**: Set according to your pricing (e.g., $199.99/year)
- **Localizations**: Add display name and description

### 2. Configure Subscription Group

1. Set up subscription tiers within the group
2. Essential should be the base tier
3. Pro should be a higher tier (users can upgrade/downgrade)

### 3. Submit for Review

1. Complete all product information
2. Add screenshots if required
3. Submit the in-app purchases for review
4. **Important**: Products must be approved before they can be used in production

## Google Play Console Setup

### 1. Create Subscription Products

1. Log in to [Google Play Console](https://play.google.com/console)
2. Select your app
3. Go to **Monetize** → **Products** → **Subscriptions**
4. Click **Create subscription**

Create 4 subscription products:

#### Essential Monthly
- **Product ID**: `essential_monthly`
- **Name**: Essential Monthly
- **Billing period**: Monthly
- **Price**: Set according to your pricing (e.g., $9.99/month)
- **Free trial**: Optional
- **Grace period**: Optional

#### Essential Yearly
- **Product ID**: `essential_yearly`
- **Name**: Essential Yearly
- **Billing period**: Yearly
- **Price**: Set according to your pricing (e.g., $99.99/year)
- **Free trial**: Optional
- **Grace period**: Optional

#### Pro Monthly
- **Product ID**: `pro_monthly`
- **Name**: Pro Monthly
- **Billing period**: Monthly
- **Price**: Set according to your pricing (e.g., $19.99/month)
- **Free trial**: Optional
- **Grace period**: Optional

#### Pro Yearly
- **Product ID**: `pro_yearly`
- **Name**: Pro Yearly
- **Billing period**: Yearly
- **Price**: Set according to your pricing (e.g., $199.99/year)
- **Free trial**: Optional
- **Grace period**: Optional

### 2. Configure Base Plans

1. For each subscription, configure base plans
2. Set up upgrade/downgrade paths if needed
3. Configure grace periods and free trials as desired

### 3. Activate Products

1. Activate all subscription products
2. Products must be active before they can be used in the app

## Environment Variables

### Mobile App (`.env` file in `mobile/` directory)

Create a `.env` file in the `mobile/` directory (copy from `env.example`):

```bash
# Supabase Configuration
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Stripe Configuration (for web checkout - still used for web platform)
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key

# RevenueCat Configuration (for mobile IAP)
EXPO_PUBLIC_REVENUECAT_API_KEY_IOS=your_revenuecat_ios_api_key
EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID=your_revenuecat_android_api_key

# App Configuration
EXPO_PUBLIC_APP_URL=https://your-app-domain.com
EXPO_PUBLIC_APP_NAME=SmileScore

# Expo Configuration
EXPO_PUBLIC_PROJECT_ID=your_expo_project_id
```

**Where to find values:**
- `EXPO_PUBLIC_SUPABASE_URL`: Supabase Dashboard → Project Settings → API → Project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: Supabase Dashboard → Project Settings → API → anon/public key
- `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS`: RevenueCat Dashboard → Project Settings → API Keys → iOS Public Key
- `EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID`: RevenueCat Dashboard → Project Settings → API Keys → Android Public Key
- `EXPO_PUBLIC_APP_URL`: Your production domain (e.g., `https://smilescore.com`)

### Web App (Vercel Environment Variables)

Add the following environment variable to your Vercel project:

```bash
REVENUECAT_WEBHOOK_SECRET=your_revenuecat_webhook_authorization_token
```

**Where to find:**
- RevenueCat Dashboard → Project Settings → Webhooks → Authorization Token

**To add in Vercel:**
1. Go to your Vercel project dashboard
2. Navigate to **Settings** → **Environment Variables**
3. Add `REVENUECAT_WEBHOOK_SECRET` with the value from RevenueCat
4. Make sure it's available for **Production**, **Preview**, and **Development** environments
5. Redeploy your application after adding the variable

## Native Dependencies Installation

### 1. Install NPM Dependencies

✅ **Dependencies Installed**: The `react-native-purchases` package has been installed.

If you need to reinstall:

```bash
cd mobile
npm install
```

### 2. iOS Setup

For iOS, you need to install CocoaPods dependencies:

```bash
cd mobile
cd ios
pod install
cd ..
```

**Note**: If you don't have an `ios/` directory yet, you'll need to:
1. Run `npx expo prebuild` to generate native iOS project
2. Then run `pod install` in the `ios/` directory

### 3. Android Setup

Android dependencies are automatically linked. No additional steps required.

### 4. Rebuild Native Apps

After installing dependencies, rebuild your native apps:

**iOS:**
```bash
cd mobile
npx expo run:ios
```

**Android:**
```bash
cd mobile
npx expo run:android
```

## Testing

### 1. Sandbox Testing (iOS)

1. Create a sandbox tester account in App Store Connect:
   - App Store Connect → Users and Access → Sandbox Testers
   - Create a new tester with a unique email

2. Test on a physical iOS device (IAP doesn't work in simulator):
   - Build and install the app on your device
   - Sign out of your Apple ID in Settings → App Store
   - Open the app and attempt a purchase
   - Sign in with the sandbox tester account when prompted

3. Verify subscription in App Store Connect:
   - Check that the subscription appears in Sales and Trends
   - Verify webhook events in RevenueCat dashboard

### 2. Test Account Testing (Android)

1. Create a test account in Google Play Console:
   - Google Play Console → Settings → License Testing
   - Add test account email addresses

2. Test on a physical Android device or emulator:
   - Build and install the app
   - Sign in with a test account
   - Attempt a purchase (test purchases are free)

3. Verify subscription in Google Play Console:
   - Check that the subscription appears in Orders
   - Verify webhook events in RevenueCat dashboard

### 3. Webhook Testing

1. Check RevenueCat Dashboard → Events:
   - Verify that webhook events are being received
   - Check for any errors

2. Check Supabase Database:
   - Verify that subscription records are being created/updated
   - Check that `payment_provider = 'revenuecat'` for mobile subscriptions

3. Test webhook endpoint manually (optional):
   ```bash
   curl -X POST https://your-domain.com/api/webhooks/revenuecat \
     -H "Authorization: Bearer YOUR_WEBHOOK_SECRET" \
     -H "Content-Type: application/json" \
     -d '{"event": {...}}'
   ```

### 4. End-to-End Testing Checklist

- [ ] User can view pricing plans in mobile app
- [ ] User can purchase Essential Monthly subscription
- [ ] User can purchase Essential Yearly subscription
- [ ] User can purchase Pro Monthly subscription
- [ ] User can purchase Pro Yearly subscription
- [ ] Subscription status appears correctly in Subscription screen
- [ ] User can restore purchases
- [ ] Subscription syncs to Supabase correctly
- [ ] Webhook events are received and processed
- [ ] Affiliate attribution works with RevenueCat subscriptions
- [ ] Subscription features (Pro tier) are unlocked correctly
- [ ] Subscription cancellation works
- [ ] Subscription renewal works

## Troubleshooting

### Common Issues

#### 1. "RevenueCat API key not found" Error

**Problem**: App can't find RevenueCat API key

**Solution**:
- Verify `.env` file exists in `mobile/` directory
- Check that environment variables are prefixed with `EXPO_PUBLIC_`
- Restart Expo development server after adding environment variables
- For production builds, ensure environment variables are set in your build environment

#### 2. "Product not found" Error

**Problem**: App can't find subscription products

**Solution**:
- Verify product IDs match exactly between RevenueCat, App Store Connect, and Google Play Console
- Check that products are approved/active in their respective stores
- Ensure the current offering in RevenueCat includes all products
- Verify product identifiers in `PricingScreen.tsx` match RevenueCat package identifiers

#### 3. Webhook Not Receiving Events

**Problem**: RevenueCat webhooks not being received

**Solution**:
- Verify webhook URL is correct and publicly accessible
- Check that `REVENUECAT_WEBHOOK_SECRET` is set correctly in Vercel
- Verify webhook is enabled in RevenueCat dashboard
- Check Vercel function logs for errors
- Test webhook endpoint manually with a valid signature

#### 4. Subscription Not Syncing to Supabase

**Problem**: Purchases complete but subscription doesn't appear in database

**Solution**:
- Check webhook handler logs for errors
- Verify user ID matches between RevenueCat `app_user_id` and Supabase `user_id`
- Check that migration was applied correctly
- Verify webhook events are being processed (check RevenueCat dashboard)

#### 5. "Purchase was cancelled" Error (False Positive)

**Problem**: User sees cancellation error even though purchase succeeded

**Solution**:
- This is expected behavior if user cancels the purchase dialog
- Check RevenueCat dashboard to verify actual purchase status
- Implement better error handling to distinguish between cancellation and other errors

#### 6. iOS: "This In-App Purchase has already been bought"

**Problem**: User tries to purchase but gets "already bought" error

**Solution**:
- User needs to restore purchases first
- Check if subscription is already active in RevenueCat
- Verify subscription status in App Store Connect

#### 7. Android: "Item already owned"

**Problem**: Similar to iOS, purchase already exists

**Solution**:
- User needs to restore purchases
- Check subscription status in Google Play Console
- Verify subscription in RevenueCat dashboard

### Debugging Tips

1. **Enable RevenueCat Debug Logging**:
   Add to your app initialization:
   ```typescript
   import Purchases from 'react-native-purchases';
   Purchases.setLogLevel(Purchases.LOG_LEVEL.DEBUG);
   ```

2. **Check RevenueCat Dashboard**:
   - View customer info for test users
   - Check event timeline
   - Verify entitlements are active

3. **Check Supabase Logs**:
   - View database changes in Supabase dashboard
   - Check for RLS policy issues
   - Verify user permissions

4. **Check Vercel Logs**:
   - View function logs for webhook handler
   - Check for errors in API routes
   - Verify environment variables are set

5. **Test with RevenueCat Test Mode**:
   - Use RevenueCat's test mode for development
   - Test purchases don't charge real money
   - Useful for development and testing

## Product ID Reference

For reference, here are the expected product identifiers:

### iOS (App Store Connect)
- `essential_monthly`
- `essential_yearly`
- `pro_monthly`
- `pro_yearly`

### Android (Google Play Console)
- `essential_monthly`
- `essential_yearly`
- `pro_monthly`
- `pro_yearly`

### RevenueCat Package Identifiers
- `essential_monthly`
- `essential_yearly`
- `pro_monthly`
- `pro_yearly`

**Important**: These identifiers must match exactly across all three platforms (App Store Connect, Google Play Console, and RevenueCat).

## Support Resources

- [RevenueCat Documentation](https://docs.revenuecat.com/)
- [RevenueCat React Native SDK](https://docs.revenuecat.com/docs/react-native)
- [Apple In-App Purchase Guide](https://developer.apple.com/in-app-purchase/)
- [Google Play Billing](https://developer.android.com/google/play/billing)

## Next Steps

After completing this configuration:

1. ✅ Database migration applied
2. ✅ Dependencies installed
3. ⏳ Configure RevenueCat dashboard (follow steps above)
4. ⏳ Set up products in App Store Connect
5. ⏳ Set up products in Google Play Console
6. ⏳ Add environment variables
7. ⏳ Test purchases in sandbox/test environment
8. ⏳ Deploy to production

---

**Last Updated**: January 2025
**Migration Status**: ✅ Applied
**Dependencies Status**: ✅ Installed

