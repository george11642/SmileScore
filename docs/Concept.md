PROJECT CONCEPT - SmileScore
Overview

SmileScore is a mobile and web product focused on improving everyday oral hygiene with AI guidance. Users take a clear selfie of their teeth or smile inside the app. The backend sends the image to OpenAI vision models to generate a friendly, non medical summary of their visible oral hygiene and simple action steps for improvement.

The app is not a replacement for a dentist. A clear disclaimer must always be visible in the product and marketing: the app does not provide medical advice, diagnosis, or treatment, and users should always see a licensed dentist for any concerns.

The product is subscription only with two paid tiers and a built in affiliate program for subscribers. Admin tools support manual payouts to affiliates and management of affiliate accounts.

Core concept

User takes guided teeth or smile photos in the app.

The backend uses OpenAI vision models to:

Assess visible tooth coloration, potential plaque, gum redness, surface staining, visible alignment issues, and overall cleanliness level.

Compute an oral hygiene score from 0 to 100.

Generate a friendly, non medical explanation of what the image suggests.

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

Mandatory acceptance of terms of use and privacy policy.

Early and repeated display of disclaimer:

This is not a dentist

Not medical advice

For guidance only, see a dentist for diagnosis or treatment

Photo capture and AI analysis

Guided camera flow for teeth or smile photos:

Front facing camera with on screen framing guides.

Tips for lighting, with "too dark" detection where possible.

Option to retake before upload.

Images stored securely in Supabase Storage and associated with the user.

Backend process:

Receive uploaded photo reference from Supabase Storage.

Call OpenAI vision model with the image.

Expected AI outputs:

Numeric oral hygiene score from 0 to 100.

Short natural language summary that explains:

What looks good

What might need attention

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

Persistent disclaimer that this is not medical advice.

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

Daily habit tracker:

Checklist interface for today.

Streaks per habit.

Overall streak and completion percentage.

Progress:

Simple charts for:

Oral hygiene score over time.

Routine completion percentage over time.

Ability to compare older and newer AI scores (for example last month versus this month).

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

Pricing is configured in Stripe. The product design must support at least these two distinct subscription tiers and allow adding more tiers later.

Payments via Stripe Checkout

All payments are handled through Stripe Checkout hosted payment pages.

Web flows:

Marketing site shows pricing and "Get started" buttons that create Stripe Checkout sessions.

Mobile flows:

Mobile app uses a webview or in app browser to open Stripe Checkout.

Native in app purchases are intentionally not used in v1 to reduce store fees.

Stripe Webhooks:

Listen for checkout completion and subscription events.

Update Supabase user records and subscription status.

Trigger Resend emails for confirmations and failures.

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

Marketing site

Public landing pages:

Hero section that explains the value.

How it works: take a photo, get an AI powered hygiene score, follow routines.

Privacy assurances and data handling summary.

Clear "not a dentist" disclaimer.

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

Push notifications and SMS are out of scope for v1, but API design should not block adding them later.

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

Supabase Storage for user images and generated share cards.

Payments:

Stripe Checkout for subscriptions.

Stripe Webhooks for subscription status sync.

Affiliates and payouts:

Affiliate logic stored in the app database.

Manual payout tracking in the admin dashboard.

Future extension path to Stripe Connect for automated payouts.

Emails:

Resend for transactional and lifecycle emails.

AI:

OpenAI API for image analysis and text generation.

