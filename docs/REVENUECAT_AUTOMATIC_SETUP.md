# RevenueCat Automatic Product Import and Price Sync Setup

This guide explains how to enable automatic product import and price synchronization between App Store Connect, Google Play Console, and RevenueCat. This eliminates the need to manually create products in RevenueCat and ensures price changes are automatically synced.

## Overview

RevenueCat can automatically:
- **Import products** from App Store Connect and Google Play Console
- **Sync price changes** automatically when you update prices in the stores
- **Keep products in sync** across all platforms

This significantly reduces manual configuration and ensures consistency across platforms.

## Prerequisites

- RevenueCat account (you are already logged in)
- Apple Developer account with App Store Connect access (you are already logged in)
- Google Play Developer account (you are already logged in)
- App Bundle ID: `com.smilescore.smilescore`

## Part 1: Connect App Store Connect to RevenueCat

### Step 1: Generate App Store Connect API Key

1. Navigate to [App Store Connect](https://appstoreconnect.apple.com) (you are already logged in)
2. Go to **Users and Access** → **Keys** tab
3. Click **+** to generate a new API key
4. Name it "RevenueCat Integration" or similar
5. Select **App Manager** or **Admin** role
6. Click **Generate**
7. **Important**: Download the `.p8` key file immediately (you can only download it once)
8. Note the **Key ID** and **Issuer ID** (shown on the same page)

### Step 2: Connect App Store Connect in RevenueCat

1. Navigate to [RevenueCat Dashboard](https://app.revenuecat.com) (you are already logged in)
2. Go to **Project Settings** → **Integrations** → **App Store Connect**
3. Click **Connect App Store Connect**
4. Enter the following information:
   - **Issuer ID**: From App Store Connect (found in Users and Access → Keys)
   - **Key ID**: From the API key you just created
   - **Private Key**: Upload the `.p8` file or paste its contents
5. Click **Connect**
6. RevenueCat will verify the connection and list your apps
7. Select **SmileScore** app (Bundle ID: `com.smilescore.smilescore`)
8. Click **Save**

### Step 3: Enable Automatic Product Import

1. In the App Store Connect integration settings, enable:
   - ✅ **Automatically import new products**
   - ✅ **Automatically sync price changes**
2. Click **Save**

## Part 2: Connect Google Play Console to RevenueCat

### Step 1: Create Google Play Service Account

1. Navigate to [Google Cloud Console](https://console.cloud.google.com)
2. Select your project (or create one if needed)
3. Go to **APIs & Services** → **Credentials**
4. Click **Create Credentials** → **Service Account**
5. Name it "RevenueCat Integration"
6. Click **Create and Continue**
7. Grant role: **Editor** (or **Owner**)
8. Click **Continue** → **Done**

### Step 2: Generate Service Account Key

1. Click on the service account you just created
2. Go to **Keys** tab
3. Click **Add Key** → **Create new key**
4. Select **JSON** format
5. Click **Create**
6. **Important**: Download the JSON file immediately (you can only download it once)
7. Keep this file secure

### Step 3: Link Service Account to Google Play

1. Navigate to [Google Play Console](https://play.google.com/console) (you are already logged in)
2. Go to **Setup** → **API access**
3. Find the service account you created (it should appear automatically)
4. Click **Grant access**
5. Select **SmileScore** app
6. Grant permissions:
   - ✅ **View app information and download bulk reports**
   - ✅ **Manage orders and subscriptions**
7. Click **Invite user**

### Step 4: Connect Google Play in RevenueCat

1. Navigate to [RevenueCat Dashboard](https://app.revenuecat.com) (you are already logged in)
2. Go to **Project Settings** → **Integrations** → **Google Play**
3. Click **Connect Google Play**
4. Upload the JSON service account key file you downloaded
5. Click **Connect**
6. RevenueCat will verify the connection and list your apps
7. Select **SmileScore** app (Package name: `com.smilescore.smilescore`)
8. Click **Save**

### Step 5: Enable Automatic Product Import

1. In the Google Play integration settings, enable:
   - ✅ **Automatically import new products**
   - ✅ **Automatically sync price changes**
2. Click **Save**

## Part 3: Create Products in App Stores (They Will Auto-Import)

Now that automatic import is enabled, you only need to create products in App Store Connect and Google Play Console. RevenueCat will automatically import them.

### iOS App Store Connect Setup

1. Navigate to [App Store Connect](https://appstoreconnect.apple.com) (you are already logged in)
2. Select **SmileScore** app
3. Go to **Features** → **In-App Purchases**
4. Click **+** to create new products

Create 2 Auto-Renewable Subscription products:

#### Pro Monthly
- **Product ID**: `smilescore_monthly` (must match exactly)
- **Type**: Auto-Renewable Subscription
- **Subscription Group**: Create new group "SmileScore Subscriptions" (or use existing)
- **Subscription Duration**: 1 Month
- **Price**: Set according to your pricing (e.g., $11.99/month)
- **Localizations**: Add display name and description

#### Pro Yearly
- **Product ID**: `smilescore_yearly` (must match exactly)
- **Type**: Auto-Renewable Subscription
- **Subscription Group**: Same group as above
- **Subscription Duration**: 1 Year
- **Price**: Set according to your pricing (e.g., $119.99/year)
- **Localizations**: Add display name and description

5. **Submit for Review**
   - Complete all required product information
   - Submit both in-app purchases for Apple review
   - **Note**: Products must be approved before they can be used in production

### Google Play Console Setup

1. Navigate to [Google Play Console](https://play.google.com/console) (you are already logged in)
2. Select **SmileScore** app
3. Go to **Monetize** → **Products** → **Subscriptions**
4. Click **Create subscription**

Create 2 subscription products:

#### Pro Monthly
- **Product ID**: `smilescore_monthly` (must match exactly)
- **Name**: "Pro Monthly"
- **Billing period**: Monthly
- **Price**: Set according to your pricing (e.g., $11.99/month)
- **Free trial**: Optional
- **Grace period**: Optional

#### Pro Yearly
- **Product ID**: `smilescore_yearly` (must match exactly)
- **Name**: "Pro Yearly"
- **Billing period**: Yearly
- **Price**: Set according to your pricing (e.g., $119.99/year)
- **Free trial**: Optional
- **Grace period**: Optional

5. **Activate Products**
   - Activate both subscription products
   - Products must be active before they can be used in the app

## Part 4: Verify Automatic Import in RevenueCat

After creating products in App Store Connect and Google Play Console:

1. Navigate to [RevenueCat Dashboard](https://app.revenuecat.com)
2. Go to **Products** section
3. You should see the products automatically imported:
   - `pro_monthly` (iOS)
   - `pro_yearly` (iOS)
   - `pro_monthly` (Android)
   - `pro_yearly` (Android)

**Note**: It may take a few minutes for products to appear after creation. If they don't appear automatically:
- Check the integration status in Project Settings → Integrations
- Verify the products are approved/active in their respective stores
- Try manually refreshing the products list

## Part 5: Configure Entitlements and Offerings

Even with automatic import, you still need to configure entitlements and offerings in RevenueCat:

### 1. Create Entitlement

1. Go to **Entitlements** in RevenueCat Dashboard
2. Create one entitlement:
   - **Name**: "Smile Score Pro"
   - **Identifier**: `Smile Score Pro` (or `pro` for backward compatibility)
3. Attach all 4 products to this entitlement:
   - `smilescore_monthly` (iOS)
   - `smilescore_yearly` (iOS)
   - `smilescore_monthly` (Android)
   - `smilescore_yearly` (Android)

### 2. Configure Offering

1. Go to **Offerings** in RevenueCat Dashboard
2. Create a new offering (name it "default" or "main")
3. Add 2 packages to this offering:
   - Package identifier: `$rc_monthly` (or custom like `smilescore_monthly`), Product: `smilescore_monthly`
   - Package identifier: `$rc_annual` (or custom like `smilescore_yearly`), Product: `smilescore_yearly`
   - **Note**: RevenueCat may auto-generate package identifiers like `$rc_monthly` and `$rc_annual`. The code searches by product identifier, so package identifiers can be flexible.
4. Set this offering as the "Current Offering"

## Part 6: Configure Webhook

1. In RevenueCat Dashboard, go to **Project Settings** → **Webhooks**
2. Add webhook URL: `https://your-production-domain.com/api/webhooks/revenuecat` (replace with actual domain)
3. Enable the following events:
   - `INITIAL_PURCHASE`
   - `RENEWAL`
   - `CANCELLATION`
   - `UNCANCELLATION`
   - `BILLING_ISSUE`
   - `EXPIRATION`
4. Copy the **Webhook Authorization Token** (you'll need this for `REVENUECAT_WEBHOOK_SECRET`)

## Part 7: Get API Keys

1. Go to **Project Settings** → **API Keys**
2. Copy the **Public API Key** for iOS (for `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS`)
3. Copy the **Public API Key** for Android (for `EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID`)
4. Save both keys securely

## Benefits of Automatic Setup

✅ **No Manual Product Creation**: Products are automatically imported from stores  
✅ **Automatic Price Sync**: Price changes in stores automatically sync to RevenueCat  
✅ **Consistency**: Ensures products match exactly between stores and RevenueCat  
✅ **Less Maintenance**: Future price changes happen automatically  
✅ **Fewer Errors**: Reduces risk of mismatched product IDs or prices  

## Price Change Workflow

When you need to change prices in the future:

1. **Update price in App Store Connect** or **Google Play Console**
2. RevenueCat will automatically sync the new price (usually within a few minutes)
3. No manual updates needed in RevenueCat!

## Troubleshooting

### Products Not Importing Automatically

**Problem**: Products created in stores don't appear in RevenueCat

**Solutions**:
- Verify integration is connected and active in Project Settings → Integrations
- Check that products are approved (iOS) or activated (Android) in stores
- Wait a few minutes - import can take 5-10 minutes
- Try manually refreshing products in RevenueCat Dashboard
- Verify app bundle ID/package name matches exactly: `com.smilescore.smilescore`

### Price Changes Not Syncing

**Problem**: Price changes in stores don't reflect in RevenueCat

**Solutions**:
- Verify "Automatically sync price changes" is enabled in integration settings
- Check integration status - it may need to be reconnected
- Price sync can take 15-30 minutes to propagate
- Verify the price change was actually saved in the store

### Integration Connection Issues

**Problem**: Can't connect App Store Connect or Google Play

**Solutions**:
- **App Store Connect**: Verify API key has correct permissions (App Manager or Admin)
- **Google Play**: Verify service account JSON key is valid and not expired
- **Google Play**: Ensure service account has been granted access in Play Console
- Check that you're using the correct app bundle ID/package name
- Try disconnecting and reconnecting the integration

## Verification Checklist

- [ ] App Store Connect API key created and downloaded
- [ ] App Store Connect connected in RevenueCat
- [ ] Automatic import enabled for App Store Connect
- [ ] Google Play service account created and JSON key downloaded
- [ ] Service account granted access in Google Play Console
- [ ] Google Play connected in RevenueCat
- [ ] Automatic import enabled for Google Play
- [ ] Products created in App Store Connect (`smilescore_monthly`, `smilescore_yearly`)
- [ ] Products created in Google Play Console (`smilescore_monthly`, `smilescore_yearly`)
- [ ] Products automatically imported in RevenueCat (verify in Products section)
- [ ] Entitlement created and products attached
- [ ] Offering created with packages
- [ ] Webhook configured
- [ ] API keys retrieved

## Next Steps

After completing this automatic setup:

1. ✅ Integrations connected
2. ✅ Automatic import enabled
3. ⏳ Create products in stores (they'll auto-import)
4. ⏳ Configure entitlements and offerings in RevenueCat
5. ⏳ Set up webhook
6. ⏳ Add environment variables
7. ⏳ Test purchases in sandbox/test environment
8. ⏳ Deploy to production

## Support Resources

- [RevenueCat App Store Connect Integration](https://docs.revenuecat.com/docs/app-store-connect)
- [RevenueCat Google Play Integration](https://docs.revenuecat.com/docs/google-play)
- [RevenueCat Automatic Product Import](https://docs.revenuecat.com/docs/products#automatic-product-import)
- [RevenueCat Price Sync](https://docs.revenuecat.com/docs/products#price-sync)

---

**Last Updated**: January 2025  
**App Bundle ID**: `com.smilescore.smilescore`  
**Products**: `smilescore_monthly`, `smilescore_yearly`

