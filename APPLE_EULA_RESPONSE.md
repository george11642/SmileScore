# App Review Response - Terms of Use (EULA) Link

**Submission ID**: e70a46b0-fe00-443a-8cba-d2153cd87c01  
**App Version**: 1.0.7  
**Date**: December 9, 2025

---

## Terms of Use (EULA) Link Information

Thank you for your feedback. We have ensured that functional Terms of Use (EULA) links are included in the app as required by Guideline 3.1.2.

### In-App Subscription Screen (Pricing Screen)

Our subscription screen displays all required information per Apple Guideline 3.1.2:

1. **Title of auto-renewing subscription**: 
   - "SmileScore Pro Monthly" (for monthly subscription)
   - "SmileScore Pro Annual" (for annual subscription)

2. **Length of subscription**:
   - Monthly: "Subscription Length: 1 Month"
   - Annual: "Subscription Length: 1 Year"

3. **Price of subscription**:
   - Monthly: Displays price per month (e.g., "$11.99")
   - Annual: Displays price per year (e.g., "$119.99") with monthly equivalent shown

4. **Functional links to Privacy Policy and Terms of Use (EULA)**:
   - **Terms of Use link**: Displayed prominently above the "Continue" button with text "By continuing, you agree to our Terms of Use (EULA) and Privacy Policy"
   - **Privacy Policy link**: Also displayed in the same location
   - Both links are functional and open the respective pages in a web browser
   - Additional footer links are also available at the bottom of the screen

### Link Locations in App

**Terms of Use (EULA) links are available in multiple locations:**

1. **Pricing Screen** (Primary subscription screen):
   - Prominent link above the purchase button: "By continuing, you agree to our Terms of Use (EULA) and Privacy Policy"
   - Footer link: "Terms of Use (EULA)" at the bottom of the screen

2. **Profile Screen**:
   - Menu item: "Terms of Use (EULA)" in the Legal & Support section

### Link Functionality

All Terms of Use links are functional and open the Terms of Use page at:
- **URL**: `https://www.smile-score.com/terms`

The link opens in the device's default web browser using React Native's `Linking.openURL()` API, ensuring full functionality.

### App Store Connect Metadata

We understand that the Terms of Use (EULA) link must also be included in App Store Connect metadata. We will add the following to the App Description in App Store Connect:

**To be added to App Description:**
"Terms of Use (EULA): https://www.smile-score.com/terms"

Alternatively, if a custom EULA field is available in App Store Connect, we will add the Terms of Use content there.

---

## Subscription Information Display

The app's subscription screen (Pricing Screen) clearly displays:

- **Subscription Title**: "SmileScore Pro Monthly" or "SmileScore Pro Annual"
- **Subscription Length**: "1 Month" or "1 Year" (explicitly stated)
- **Price**: Full price displayed (e.g., "$11.99" or "$119.99")
- **Price per unit**: Monthly equivalent shown for annual plan
- **Auto-renewal information**: "Cancel anytime" text displayed
- **Links**: Functional links to both Privacy Policy and Terms of Use (EULA)

All information is displayed before the user taps the "Continue" button to initiate the purchase flow.

---

## Verification Steps

To verify the Terms of Use link functionality:

1. Open the SmileScore app
2. Navigate to the Pricing screen (tap "Pricing" tab in bottom navigation, or "Subscription" in Profile)
3. Scroll to see the subscription options
4. Above the "Continue" button, you will see: "By continuing, you agree to our Terms of Use (EULA) and Privacy Policy"
5. Tap on "Terms of Use (EULA)" - it will open the Terms of Use page in your browser
6. Alternatively, scroll to the footer and tap "Terms of Use (EULA)" link

The Terms of Use page is accessible at: https://www.smile-score.com/terms

---

## Next Steps

We will update the App Store Connect metadata to include the Terms of Use (EULA) link in the App Description field as required.

Thank you for reviewing our app. We appreciate your guidance and are committed to full compliance with Apple's guidelines.

