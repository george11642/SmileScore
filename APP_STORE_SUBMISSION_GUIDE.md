# 📱 SmileScore - App Store Submission Guide

**Status:** ✅ **READY TO SUBMIT**  
**Date:** November 24, 2025

---

## ✅ What's Been Completed

### 1. Production Builds ✅
- **iOS App (.ipa):** https://expo.dev/artifacts/eas/6K5aZkFaeJ1EcjbtazyLsx.ipa
- **Android App (.aab):** https://expo.dev/artifacts/eas/kRzSCf2W5mJLxcLyEmCVQM.aab
- **Web App:** https://smilescoreweb-o8pgjodo8-gandjbusiness.vercel.app

### 2. App Configuration ✅
- Bundle ID (iOS): `com.smilescore.smilescore`
- Package Name (Android): `com.smilescore.smilescore`
- Version: 1.0.0
- App Description: Added
- Privacy Policy: https://smile-score.com/privacy
- Permissions: Properly configured
- Medical Disclaimer: Included throughout app

### 3. Bug Fixes ✅
- Fixed onboarding loop issue
- Fixed analysis date display errors
- Fixed 400 Bad Request errors
- Fixed Supabase query issues
- All critical bugs resolved

---

## 📸 What You Need to Do: Screenshots

You need to capture screenshots of your app running on actual devices or simulators. Here's how:

### For iOS (Simulator):
```bash
# Install iOS simulator if needed
xcode-select --install

# Run the app on simulator
cd mobile
npx expo run:ios

# Take screenshots using Cmd+S in the simulator
# Or use: xcrun simctl io booted screenshot screenshot.png
```

### For Android (Emulator):
```bash
# Run the app on emulator
cd mobile
npx expo run:android

# Take screenshots in the emulator (Ctrl+S on Windows, Cmd+S on Mac)
```

### Recommended Screenshots (5-8 total):
1. **Home/Dashboard** - Shows SmileScore with recent analysis
2. **Camera Screen** - Taking a photo for analysis
3. **Analysis Results** - Detailed score with recommendations
4. **Progress Tracking** - Charts showing improvement over time
5. **Routines** - Daily/weekly oral health routines
6. **Habits Tracker** - Logging dental care habits
7. **Affiliate Dashboard** (optional) - For users who promote the app
8. **Settings/Profile** (optional) - Notification preferences

### Screenshot Specifications:

**iOS App Store:**
- **iPhone 6.5":** 1284 x 2778 pixels (REQUIRED - for iPhone 14 Pro Max, 15 Plus, etc.)
- **iPhone 5.5":** 1242 x 2208 pixels (optional but recommended)
- File format: PNG or JPEG
- No transparency
- 2-10 screenshots required

**Google Play Store:**
- **Phone:** Minimum 320px on shortest side, max 3840px
- **Recommended:** 1080 x 1920 pixels (portrait) or 1920 x 1080 (landscape)
- File format: PNG or JPEG  
- 2-8 screenshots required
- Feature graphic: 1024 x 500 pixels (REQUIRED)

---

## 📝 App Store Listing Copy

### App Name
**SmileScore**

### Subtitle (iOS) / Short Description (Android)
**AI-Powered Smile Analysis & Oral Health Tracking**

### Full Description
```
Track your oral health with AI-powered smile analysis. Get personalized dental care recommendations, monitor your progress with photo tracking, and maintain healthy habits with custom routines and reminders.

KEY FEATURES:
• AI-Powered Analysis - Get instant feedback on your oral health
• Photo Tracking - Monitor improvements with before/after comparisons
• Personalized Routines - Daily and weekly dental care plans
• Progress Charts - Visualize your oral health journey
• Habit Tracking - Log brushing, flossing, and more
• Smart Reminders - Never miss your dental care routine
• Dentist Reports - Share your progress with your dental professional
• Affiliate Program - Earn rewards for sharing the app

SUBSCRIPTION PLANS:
• Essential Plan ($7.99/month) - Core features and unlimited analyses
• Pro Plan ($14.99/month) - Advanced insights, comparison tools, and more

MEDICAL DISCLAIMER:
SmileScore is a wellness and tracking tool, not a substitute for professional dental care. Always consult with a licensed dentist for medical advice, diagnosis, or treatment.

Privacy Policy: https://smile-score.com/privacy
Terms of Service: https://smile-score.com/terms
Support: https://smile-score.com/support
```

### Keywords (iOS - max 100 characters)
```
oral health,dental care,smile,teeth,AI,tracking,dentist,hygiene,brush,floss
```

### Categories
- **Primary:** Health & Fitness
- **Secondary:** Medical (iOS only)

### Age Rating
- **iOS:** 4+ (Medical/Treatment Information)
- **Android:** Everyone

---

## 🚀 Submission Steps

### iOS App Store (App Store Connect)

1. **Login to App Store Connect**
   - Go to: https://appstoreconnect.apple.com
   - Sign in with your Apple Developer account

2. **Create New App**
   - Click "My Apps" → "+" → "New App"
   - Platform: iOS
   - Name: SmileScore
   - Primary Language: English (U.S.)
   - Bundle ID: com.smilescore.smilescore
   - SKU: smilescore-ios-001

3. **App Information**
   - Subtitle: AI-Powered Smile Analysis & Oral Health Tracking
   - Privacy Policy URL: https://smile-score.com/privacy
   - Category: Health & Fitness
   - Secondary Category: Medical

4. **Pricing and Availability**
   - Price: Free (with in-app purchases)
   - Availability: All countries
   - App Store licensing: Yes

5. **Prepare for Submission**
   - Add app description (see above)
   - Add keywords
   - Upload screenshots (1284 x 2778px for 6.5" display)
   - Upload app icon (1024 x 1024px - should auto-fill from app)
   - Add promotional text (optional)
   - Set age rating: 4+

6. **Upload Build**
   - Download .ipa: https://expo.dev/artifacts/eas/6K5aZkFaeJ1EcjbtazyLsx.ipa
   - Use Transporter app or Xcode to upload
   - Wait for processing (5-15 minutes)
   - Select the build in App Store Connect

7. **Submit for Review**
   - Complete App Review Information
   - Add demo account if needed (for testing)
   - Submit for review
   - **Review time:** Typically 24-48 hours

---

### Android Play Store (Google Play Console)

1. **Login to Google Play Console**
   - Go to: https://play.google.com/console
   - Sign in with your Google Play Developer account

2. **Create New App**
   - Click "Create app"
   - App name: SmileScore
   - Default language: English (United States)
   - App or game: App
   - Free or paid: Free

3. **Set Up App**
   - Complete the app declaration forms
   - Provide store listing details

4. **Store Listing**
   - Short description: AI-Powered Smile Analysis & Oral Health Tracking
   - Full description: (see above)
   - App icon: 512 x 512px PNG
   - Feature graphic: 1024 x 500px (REQUIRED - create a banner)
   - Phone screenshots: Upload 2-8 (1080 x 1920px recommended)
   - Tablet screenshots: Optional
   - App category: Health & Fitness
   - Contact details: Your support email and website

5. **Content Rating**
   - Complete the content rating questionnaire
   - Select: Health & Fitness app
   - Answer questions honestly
   - Rating should be: Everyone or Teen

6. **App Content**
   - Privacy Policy: https://smile-score.com/privacy
   - Ads: No (unless you add ads)
   - In-app purchases: Yes
   - Target audience: Ages 13+

7. **Upload Build**
   - Go to "Release" → "Production"
   - Click "Create new release"
   - Upload .aab: https://expo.dev/artifacts/eas/kRzSCf2W5mJLxcLyEmCVQM.aab
   - Add release notes
   - Set rollout percentage (start with 100%)

8. **Review and Publish**
   - Complete all required sections
   - Submit for review
   - **Review time:** Typically 1-3 days

---

## 📋 Pre-Submission Checklist

### Required Assets
- [ ] App screenshots (2-10 for iOS, 2-8 for Android)
- [ ] Feature graphic for Android (1024 x 500px)
- [ ] App description and keywords
- [ ] Privacy policy live at https://smile-score.com/privacy
- [ ] Support page live at https://smile-score.com/support

### Account Setup
- [ ] Apple Developer Account ($99/year)
- [ ] Google Play Developer Account ($25 one-time)
- [ ] Stripe account for in-app purchases (already configured)

### App Testing
- [ ] Test the downloaded .ipa on a physical iOS device
- [ ] Test the downloaded .aab on a physical Android device
- [ ] Verify all subscriptions work correctly
- [ ] Test all camera permissions
- [ ] Test notification permissions

### Legal
- [ ] Privacy policy is accurate and complete
- [ ] Terms of service are finalized
- [ ] Medical disclaimer is visible and clear
- [ ] Copyright and trademark notices

---

## 🎯 Post-Submission

### After Approval:
1. **Monitor Reviews** - Respond to user feedback
2. **Track Analytics** - Monitor downloads and engagement
3. **Fix Bugs** - Release updates as needed
4. **Marketing** - Promote on social media and your website
5. **Support** - Set up email support system

### Update Process:
- iOS: Build new version → Upload → Submit for review
- Android: Build new .aab → Upload to Play Console → Submit

### Build Commands (for future updates):
```bash
# Update version in mobile/app.json first
cd mobile
eas build --platform all --profile production
```

---

## 📞 Support

If you encounter any issues during submission:
- **EAS Build Issues:** https://expo.dev/accounts/smilescore/projects/smilescore
- **Vercel Deployment:** https://vercel.com/gandjbusiness/smilescoreweb
- **App Store Connect:** https://developer.apple.com/support
- **Play Console:** https://support.google.com/googleplay/android-developer

---

## 🎉 You're Ready!

Everything is built and configured. The only thing missing is screenshots. Once you have those, you can submit to both app stores and should see approval within a few days!

**Good luck with your launch! 🚀**

