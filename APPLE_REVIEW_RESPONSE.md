# App Review Response - In-App Purchase Location Instructions

**Submission ID**: e70a46b0-fe00-443a-8cba-d2153cd87c01  
**App Version**: 1.0.7  
**Date**: December 8, 2025

---

## In-App Purchase Product Information

Our app uses **RevenueCat** to manage in-app purchases. The following products are available:

### Product Identifiers:
- **Pro Monthly**: `smilescore_monthly`
- **Pro Yearly**: `smilescore_yearly`

Both products are configured as **Auto-Renewable Subscriptions** in App Store Connect and are available in the sandbox environment.

---

## Steps to Locate In-App Purchases

### Step 1: Launch the App
1. Open the **SmileScore** app on your test device
2. The app will display the login/signup screen

### Step 2: Create a Test Account (or Sign In)
1. Tap **"Sign Up"** to create a new account
   - You can use any email address (e.g., `test@example.com`)
   - Enter a password (minimum 6 characters)
   - Tap **"Sign Up"**
2. **OR** if you already have a test account, tap **"Sign In"** and enter credentials

### Step 3: Navigate to Pricing Screen
There are **three ways** to access the subscription options:

#### Option A: From Profile Tab (Recommended)
1. After signing in, you'll see the main app with bottom navigation tabs
2. Tap the **"Profile"** tab (rightmost tab with person icon)
3. Scroll down to find the **"Subscription"** or **"Manage Subscription"** card
4. Tap on it to navigate to the Pricing screen

#### Option B: From Subscription Gate
1. Try to access any premium feature (e.g., tap "Analyses" → try to create a new analysis)
2. A subscription gate screen will appear
3. Tap the **"View Plans"** button to navigate to the Pricing screen

#### Option C: Direct Navigation
1. From any screen, you can navigate directly to Pricing by accessing it through the navigation stack

### Step 4: View Subscription Options
On the **Pricing screen**, you will see:

1. **Two subscription options displayed as cards:**
   - **Annual Plan** (default selected) - Shows yearly price (e.g., $119.99/yr)
   - **Monthly Plan** - Shows monthly price (e.g., $11.99/mo)

2. **Features list** showing what's included:
   - Unlimited AI analyses
   - Personalized routines
   - Progress analytics
   - Priority support

3. **A "Continue" button** at the bottom to proceed with purchase

### Step 5: Test Purchase Flow
1. Select either **Annual** or **Monthly** plan by tapping on the card
2. Tap the **"Continue"** button
3. The native iOS StoreKit payment sheet will appear
4. **Sign in with a sandbox test account** when prompted
5. Complete the purchase flow

---

## Sandbox Testing Notes

### Sandbox Test Account Setup:
- Ensure you're using a **sandbox test account** (created in App Store Connect → Users and Access → Sandbox Testers)
- The sandbox account should be different from your App Store Connect account
- When prompted during purchase, use the sandbox test account credentials

### Expected Behavior:
- After tapping "Continue", the native iOS payment sheet should appear
- You'll see the subscription details (price, duration, renewal terms)
- After completing the purchase, you'll see a success message
- The subscription will be active in sandbox mode

---

## Product Configuration Details

### RevenueCat Integration:
- Our app uses **RevenueCat SDK** (react-native-purchases) to manage subscriptions
- Products are configured in RevenueCat Dashboard and linked to App Store Connect products
- The app fetches offerings from RevenueCat, which then displays native StoreKit purchase flows

### Product IDs in Code:
- Monthly: `smilescore_monthly`
- Yearly: `smilescore_yearly`

These match the Product IDs configured in App Store Connect.

---

## Troubleshooting

### If subscriptions don't appear:
1. **Check internet connection** - RevenueCat requires network access to fetch offerings
2. **Wait a few seconds** - The app may need a moment to load offerings from RevenueCat
3. **Verify sandbox mode** - Ensure you're testing in sandbox environment (not production)
4. **Check console logs** - The app logs available packages to help diagnose issues

### If purchase button is disabled:
- The button may be disabled while offerings are loading
- Wait a few seconds and try again
- Ensure you're signed in to the app

---

## Additional Information

### Account Requirements:
- **No paid subscription required** - Users can create a free account to view pricing
- **No special permissions needed** - Standard app permissions only
- **Works in sandbox** - All purchases are tested in Apple's sandbox environment

### App Flow:
1. User signs up/signs in → Main app loads
2. User navigates to Pricing screen → Sees subscription options
3. User selects plan → Native StoreKit payment sheet appears
4. User completes purchase → Subscription activated

---

## Contact Information

If you encounter any issues locating the in-app purchases, please let us know:
- The specific step where you encountered the issue
- Any error messages displayed
- Screenshots if possible

We're happy to provide additional assistance or clarification as needed.

---

**Thank you for reviewing our app. We appreciate your patience and are here to help with any questions.**

