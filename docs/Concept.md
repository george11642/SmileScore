PROJECT CONCEPT - SmileScore
Overview

SmileScore is a mobile and web product focused on improving everyday oral hygiene with AI guidance. Users take multiple photos of their teeth from different angles inside the app. The backend sends all images to OpenAI vision models to generate a comprehensive, friendly, non medical summary of their visible oral hygiene and simple action steps for improvement.



The product is subscription only with two paid tiers and a built in affiliate program for subscribers. Admin tools support manual payouts to affiliates and management of affiliate accounts.

Core concept

User takes multiple guided photos of their teeth from different angles in the app (front view, left side, right side, and optionally top/bottom views).

The backend uses OpenAI vision models to analyze all photos together:

Assess visible tooth coloration, potential plaque, gum redness, surface staining, visible alignment issues, and overall cleanliness level across all angles.

Compute a comprehensive oral hygiene score from 0 to 100 based on the combined analysis of all photos.

Generate a friendly, non medical explanation of what the images suggest, taking into account findings from different angles.

Recommend simple daily and weekly routines the user can follow in the app.

Users follow routines, track habits, and compare scores over time.

Paid subscribers automatically become affiliates and can earn recurring commissions by referring others.

Admins manage affiliates, commissions, and manual payouts through an internal dashboard.

Main features
Onboarding and profile

Sign up and login with Supabase Auth using email and password.

Basic profile:

Name

Age range (for example: under 18, 18 to 24, 25 to 34, 35 to 44, etc)

Sensitivity concerns (for example sensitive teeth, gum bleeding, whitening sensitivity)

Goals:

Whiter teeth

Less bleeding

Fresher breath

Better brushing habits

Braces or aligner friendly care

Habit questionnaire:

Current habits:

How often do you brush? (1x per day, 2x per day, 3+ times per day)

Do you floss? (Daily, Weekly, Rarely, Never)

Do you use mouthwash? (Yes/No, and if yes, frequency)

Do you clean your tongue? (Yes/No)

When do you typically brush? (Morning, Night, After meals, Multiple times)

Equipment preferences:

Toothbrush type (Manual, Electric, Both)

Toothpaste preferences (Whitening, Sensitivity, Fluoride, Natural)

Lifestyle factors:

Coffee/tea consumption frequency

Smoking/vaping status

Snacking habits

The questionnaire data is used to:

Personalize initial routine recommendations

Set baseline for progress tracking

Suggest appropriate routine templates

Pre-populate routine preferences

Mandatory acceptance of terms of use and privacy policy.

Early and repeated display of disclaimer:

This is not a dentist

Not medical advice

For guidance only, see a dentist for diagnosis or treatment

Photo capture and AI analysis

Multi-angle guided camera flow for comprehensive teeth photos:

Guided sequence through multiple photo angles:
- Front view: Center smile/teeth in frame (primary view)
- Left side view: Turn head to show left side teeth and gums
- Right side view: Turn head to show right side teeth and gums
- Optional top/bottom views: For upper and lower teeth surfaces (if user wants more comprehensive analysis)

Each angle includes:
- Front facing camera with on screen framing guides specific to that angle.
- Clear instructions for positioning (e.g., "Turn your head to the left", "Show your upper teeth").
- Tips for lighting, with "too dark" detection where possible.
- Option to retake each photo before proceeding to the next angle.
- Progress indicator showing which angle is being captured (e.g., "Photo 2 of 3").

Users can skip optional angles if desired, but front and side views are recommended for best results.

All images stored securely in Supabase Storage and associated with the user and analysis session.

Backend process:

Receive uploaded photo references from Supabase Storage (multiple photos per analysis).

Call OpenAI vision model with all photos in a single request (or analyze separately and combine results).

The AI analyzes all photos together to provide a comprehensive assessment that considers:
- Different angles reveal different areas of the mouth
- Some issues may be visible from certain angles but not others
- Combined analysis provides more accurate overall assessment

Expected AI outputs:

Numeric oral hygiene score from 0 to 100 (comprehensive score based on all angles).

Short natural language summary that explains:

What looks good (across all angles analyzed)

What might need attention (may specify which angles showed particular concerns)

Any visible concerns to discuss with a dentist

Non medical recommendations:

Daily routine tips (brushing, flossing, mouthwash, tongue cleaning)

Weekly routine tips (whitening strips or products, deeper cleaning habits)

Suggestion to see a dentist if the model detects anything that might be concerning.

Results view:

Big score display with simple color coding.

"What looks good" section.

"What to improve" section.

Recommended routines or next steps, linked directly to built in routines.

Gallery view showing all photos captured for this analysis (users can review which angles were analyzed).

Persistent disclaimer that this is not medical advice.

Note: Multiple photos count as a single analysis for subscription limits. The system processes all photos together to generate one unified score and recommendation set.

Routines and habit tracking

Built in routine templates:

Basic hygiene routine.

Whitening focused routine.

Anti sensitivity routine.

Braces or aligner friendly routine.

Routine configuration:

Users can select one or multiple routines.

Each routine has tasks:

Brushing morning and night.

Flossing.

Mouthwash.

Tongue cleaning.

Optional tasks like whitening strips on certain days.

Smart routine suggestions:

Routines are not automatically created from every analysis to prevent clutter.

Routine suggestions appear conditionally based on:

First analysis: Always suggests creating an initial routine based on the user's profile and first analysis results.

New concerns detected: If a new oral health concern appears that wasn't present in previous analyses, the system suggests updating the routine to address it.

Declining trends: If scores have been consistently declining over 3+ consecutive analyses (dropped 5+ points), the system suggests reviewing and updating the routine.

Routine health tracking: If routine effectiveness drops below 60%, the system may suggest improvements.

Otherwise: If the routine is working well and no significant changes are detected, the system shows positive feedback without suggesting changes.

Routine health metrics:

The system tracks routine effectiveness over time, calculating:

Health score (0-100) based on score improvements and completion rates.

Effectiveness rating (excellent, good, fair, poor).

Score improvement trends.

Completion rate analysis.

Personalized insights about routine performance.

Historical metrics are stored to track routine effectiveness over time and identify trends.

Routine customization (Pro tier):

Adjust task times (for example brush at 7 AM, floss at 9 PM).

Add custom tasks to routines.

Set task frequencies (daily, every other day, weekly, custom schedules).

Create multiple routine sets (for example weekday routine vs weekend routine).

Modify existing routine templates to fit personal preferences.

Manual routine management:

Users can always access routine management independently of analysis viewing.

"Manage Routines" link is always available for users who want to update routines manually.

Users can create routines from any past analysis if desired.

Daily habit tracker:

Checklist interface for today.

Streaks per habit.

Overall streak and completion percentage.

Progress and analytics:

Simple charts for:

Oral hygiene score over time.

Routine completion percentage over time.

Ability to compare older and newer AI scores (for example last month versus this month).

Progress insights:

Score trends visualization showing improvement patterns over time.

Habit correlation analysis:

Shows relationships between habit completion and score improvements (for example "Your score improved 15 points since you started flossing daily").

Identifies which habits have the most impact on scores.

Personalized insights:

Completion rate analysis (for example "You complete morning tasks 90% of the time, but night tasks only 60%").

Score correlation with routine completion (for example "Your best scores come after completing all daily tasks").

Streak impact on scores.

Photo comparison tool:

Side by side comparison of analysis photos over time (showing all angles from each analysis session).

Timeline view showing progress visually across all photo angles.

Highlight improvements (whiter teeth, less visible plaque, etc) visible in different angles.

Visual progress indicators.

Ability to compare specific angles across time (e.g., compare front view from last month to front view this month).

Paid subscription only

There is no freemium model. Access to the core functionality requires a paid subscription.

Subscription tiers

Tier 1 "Essential"

Limited number of AI analyses per month.

Access to standard routines and habit tracking.

Basic charts and score history.

Tier 2 "Pro"

Higher or unlimited analyses within defined fair use limits.

Advanced and custom AI recommendations, for example:

More detailed breakdown of issues and trends.

Personalized routine tuning.

Deeper comparison tools and more detailed analytics views.

Enhanced share cards with more customization.

Priority support channel.

Routine customization features (adjust times, add custom tasks, multiple routine sets).

Advanced progress insights and habit correlation analysis.

Photo comparison tools with timeline view.

Access to educational content library.

Product recommendations with affiliate links.

Pricing is configured in both Stripe (for web subscriptions) and RevenueCat (for mobile iOS/Android subscriptions). The product design must support at least these two distinct subscription tiers and allow adding more tiers later. Pricing tiers must be synchronized between both systems to ensure consistent subscription options across platforms.

Payments

The product uses different payment systems for web and mobile platforms to provide the best user experience on each platform.

Web payments:

Payments for web subscriptions are handled through Stripe Checkout hosted payment pages.

Marketing site shows pricing and "Get started" buttons that create Stripe Checkout sessions.

Stripe Webhooks:

Listen for checkout completion and subscription events.

Update Supabase user records and subscription status.

Trigger Resend emails for confirmations and failures.

Mobile payments (iOS and Android):

Payments for mobile subscriptions are handled through RevenueCat with native In-App Purchases (IAP).

RevenueCat manages the IAP purchase flows and subscription lifecycle on both iOS and Android platforms.

RevenueCat Webhooks:

Listen for purchase completion, subscription events, renewals, cancellations, and billing issues.

Update Supabase user records and subscription status to match the subscription state from RevenueCat.

Trigger Resend emails for confirmations and failures.

Both payment systems:

Both Stripe (web) and RevenueCat (mobile) update the same subscription status fields in Supabase, ensuring consistent subscription state across all platforms.

The affiliate system and commission tracking work with subscriptions from both payment methods.

Pricing tiers must be configured in both Stripe (for web) and RevenueCat (for mobile) with matching tier names and features.

Affiliate system

Any user with an active paid subscription (Tier 1 or Tier 2) automatically becomes an affiliate. Admins can also create special affiliate accounts manually.

Affiliate logic

Affiliate identity:

Each affiliate is tied to a user account in Supabase.

The system generates a unique referral code and referral URL per affiliate.

Referral tracking:

When someone visits the product from a referral link, the system logs a click with timestamp and affiliate id.

If that visitor signs up and purchases a subscription within a defined attribution window, they are tagged as "referred by" that affiliate.

The referral relationship persists for the life of the subscription.

Referral attribution works regardless of whether the user subscribes via web (Stripe Checkout) or mobile (RevenueCat/IAP). The system tracks referrals and applies commission calculations to subscription revenue from both payment sources.

Commission structure:

Base level:

20 percent revenue share on subscription payments from referred users.

After 10 successful active referrals:

Commission increases to 25 percent for future referred payments.

After 50 successful active referrals:

Commission increases to 30 percent for future referred payments.

A "successful active referral" is defined as:

A subscriber referred by the affiliate who currently has an active paid subscription.

Commission percentage is applied to net subscription revenue as defined in the business rules.

Affiliate dashboard (for affiliates)

Accessible from the logged in web app and optionally from mobile:

Overview:

Total referrals.

Number of active paying referrals.

Current commission tier and percentage.

Earnings:

Estimated commissions to date.

Breakdown by month.

Markers for paid out versus pending.

Referral tools:

Referral link and QR code.

Short explainer text the affiliate can copy.

Quick share buttons or prompts that integrate with the share card system.

Payout status:

Summary of payouts received.

Next estimated payout date or manual payout note (depending on payout process).

Viral and share features

Shareable progress cards:

Generated after an analysis or milestone.

Show:

Current score.

Previous score.

Improvement summary, for example "Score improved by +23 in 30 days."

Visual template:

Clean graphic with app branding.

No face or personal identity by default.

Option to include or hide first name or avatar if the user explicitly enables it.

Call to action:

Small tagline about the app.

Embedded referral link or QR code tied to the user's affiliate id.

Sharing:

Export share card as an image stored in Supabase Storage.

One tap "share" using the device share sheet so users can post on TikTok, Instagram, Snapchat, and other platforms.

Web marketing site and web app

Built with Next.js and hosted on Vercel.

Single domain architecture:

All web functionality is served from a single domain (configured via NEXT_PUBLIC_APP_URL environment variable). This ensures seamless authentication and user experience across the entire web platform.

Domain structure:

- Root domain (e.g., `yourdomain.com`): Next.js marketing pages, login, signup, and public pages
- `/app` route: Expo web app (mobile app UI running in browser)

Authentication and redirect flow:

- Users visit the marketing site at the root domain
- After login or signup, users are automatically redirected to `/app` which serves the Expo web app
- The Expo web app uses the same Supabase session (shared cookies), so authentication persists seamlessly
- All functionality remains on the same domain for consistent user experience

Expo web app integration:

- The Expo web app is built as static files and served from Next.js
- Build process: Expo web app is exported and copied to `web/public/app/` directory
- Next.js serves the static files from the `/app` route
- This allows the mobile app UI to run in the browser while maintaining the same domain as the marketing site

Marketing site

Public landing pages:

Hero section that explains the value.

How it works: take multiple photos from different angles, get a comprehensive AI powered hygiene score, follow routines.

Privacy assurances and data handling summary.

Clear "not a dentist" disclaimer.

"Try Web App" button that redirects to `/app` (Expo web app on same domain).

Pricing page:

Tier 1 Essential and Tier 2 Pro details.

Monthly and possibly yearly pricing options.

Link to Stripe Checkout flows.

Affiliate explanation page:

How the affiliate program works.

Commission tiers and examples.

Requirements and payout schedule.

Logged in web app

Analyses:

History list of AI analyses.

Detailed view per analysis.

Routines:

Manage active routines and daily checklist.

Subscription:

View current plan, renewal date, status.

Upgrade or downgrade between Tier 1 and Tier 2.

Affiliate dashboard:

Same affiliate features listed above for web.

Admin dashboard:

Restricted to admin role users, described in the next section.

Admin dashboard

An internal admin dashboard is available to users with an admin flag in Supabase.

Admin features for affiliates

Affiliate list:

Search and filter by email, name, referral counts, tier, status.

View key metrics per affiliate:

Total referrals.

Active paying referrals.

Lifetime commission earned.

Outstanding unpaid commission balance.

Affiliate detail view:

Full history of referred users and subscriptions.

Commission calculations and payout history.

Ability to:

Manually adjust commission tier (override automatic tier).

Apply adjustments or corrections to balances (credits or debits).

Mark referrals as fraudulent or invalid and remove them from counts.

Create and manage affiliates:

Ability to create an affiliate from an email address:

If the email belongs to an existing user, convert or flag them as an affiliate.

If the email is not yet a user, pre create an affiliate invitation so when they sign up they start as an affiliate.

Ability to disable or suspend an affiliate if needed.

Manual payout management

Payouts can be handled manually in v1, for example via PayPal, ACH, or other external systems. The app will track and record payouts, but the actual money transfer occurs outside the app.

Payout workflow:

Admin selects an affiliate and sees the unpaid commission balance.

Admin chooses a payout method (free text field or dropdown for bookkeeping).

Admin enters payout amount and optional notes (for example "Paid via PayPal on 2025-11-20").

System creates a payout record, subtracts the amount from the unpaid balance, and marks it as paid.

Payout history:

Per affiliate view of all past payouts with date, amount, and method.

Global payouts list for accounting.

Future Stripe Connect integration:

Design data model so a future upgrade to automated payouts via Stripe Connect or similar is possible:

Store external account identifiers.

Store payout preferences.

Keep payout records independent of the transport method.

Admin tools for content and configuration

Optional for v1 but good to design for:

Edit copy for routine templates and descriptions.

Edit affiliate program rules:

Commission percentages.

Referral thresholds.

View logs:

Basic view of webhook events.

AI analysis counts per user for monitoring and abuse detection.

Emails and notifications

Use Resend for transactional and lifecycle emails.

Transactional emails:

Welcome and account verification.

Password reset.

Subscription confirmation, renewal, cancellation, payment failure.

Affiliate related emails:

Referral success notification when a new referred user subscribes.

Commission tier upgrade notification when an affiliate crosses a threshold.

Payout notification when an admin records a manual payout.

Email structure:

Clean, simple templates with the app logo.

Clear reminder that the service is not a dentist and not medical advice.

Push notifications and reminders:

Mobile Push Notifications are supported using Expo Notifications API.

Task reminders:

Morning brush reminder (customizable time per user).

Night brush reminder (customizable time per user).

Flossing reminder (configurable timing).

Weekly task reminders (for example whitening strips, deep cleaning).

Custom task reminders based on user's routine schedule.

Streak and motivation reminders:

Streak maintenance reminders (for example "You're on a 7 day streak! Keep it up!").

Motivational messages when streak is at risk (for example "Don't break your streak - complete today's tasks").

Celebration notifications for milestones (for example "Congratulations on 30 days!").

Analysis reminders:

Monthly check in reminders (for example "Time for your monthly analysis").

Score improvement notifications (for example "See how your score has improved since last month").

Smart notification features:

Learn from user behavior and adjust reminder times based on when tasks are typically completed.

Adaptive timing that optimizes for user's actual schedule.

Quiet hours settings to avoid notifications during sleep.

Notification preferences:

Users can enable/disable specific reminder types.

Granular control over notification frequency.

Opt out options while maintaining core functionality.

Notification storage:

User notification preferences stored in profiles table.

Push token management for device registration.

Background task scheduling for reliable delivery.

SMS is out of scope for v1.

Technical stack

Mobile app:

React Native or Expo, shipping to iOS and Android.

Web app and marketing site:

Next.js hosted on Vercel.

Backend:

Next.js API routes or Vercel serverless or edge functions.

Integrations with Supabase, Stripe, OpenAI, and Resend.

Database and auth:

Supabase Postgres and Supabase Auth for email and password sign in.

Storage:

Supabase Storage for user images (multiple photos per analysis) and generated share cards.

Payments:

Web: Stripe Checkout for subscriptions.

Mobile (iOS/Android): RevenueCat + native In-App Purchases (IAP) for subscriptions.

Both systems sync subscription status via webhooks to Supabase.

Stripe Webhooks for web subscription status sync.

RevenueCat Webhooks for mobile subscription status sync.

Affiliates and payouts:

Affiliate logic stored in the app database.

Manual payout tracking in the admin dashboard.

Future extension path to Stripe Connect for automated payouts.

Emails:

Resend for transactional and lifecycle emails.

AI:

OpenAI API for multi-image analysis and text generation. The system sends multiple photos per analysis to provide comprehensive assessment from different angles.

Additional features

Educational content library:

Short articles and videos covering:

Proper brushing technique.

Flossing tips and best practices.

Understanding your SmileScore.

When to see a dentist.

Oral hygiene basics and common questions.

Contextual tips:

Show educational content based on current score.

Display tips when adding new routines.

Provide guidance when scores plateau or decline.

Content delivery:

In app content viewer.

Links to external trusted sources when appropriate.

Regular content updates to keep information current.

Achievements (optional enhancement):

Achievement badges:

7 Day Streak Master.

Perfect Week (complete all tasks for 7 days).

Score Improver (increase score by 10+ points).

Habit Hero (maintain 30 day streak).

Points and levels system:

Earn points for completing tasks.

Level up based on consistency.

Visual progress indicators.

Challenges:

Monthly challenges (for example "Complete all tasks for 30 days").

Community challenges (optional, if social features added).

Personal challenges based on user goals.

Dentist integration features:

Export and share:

Generate PDF reports of analysis history.

Share analysis summaries with dentist.

Pre visit checklist preparation.

Dental appointment tracking:

Log upcoming appointments.

Set reminders for dental visits.

Track appointment history.

Pre visit preparation:

Generate summary of recent scores and trends.

List questions to ask dentist based on analysis insights.

Product recommendations (optional):

Contextual suggestions:

Recommend products based on current habits.

Suggest products for sensitivity concerns.

Recommendations aligned with user goals.

Product categories:

Toothbrushes (manual, electric).

Toothpaste (whitening, sensitivity, fluoride).

Floss and interdental cleaners.

Mouthwash options.

Whitening products.

Affiliate integration:

Product recommendation links can include affiliate tracking.

Revenue opportunity while helping users.

Clear disclosure of affiliate relationships.

