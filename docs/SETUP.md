# SmileScore Setup Guide

This guide will walk you through setting up all the services required for SmileScore.

## Step 1: Supabase Setup

1. **Create Supabase Project**
   - Go to https://supabase.com and create a new project
   - Note your project URL and anon key

2. **Run Database Migrations**
   - Navigate to SQL Editor in Supabase Dashboard
   - Run migrations in order:
     ```
     20250118000001_initial_schema.sql
     20250118000002_rls_policies.sql
     20250118000003_seed_routine_templates.sql
     ```

3. **Create Storage Bucket**
   - Go to Storage in Supabase Dashboard
   - Create bucket named `user-photos`
   - Set to public access
   - Configure RLS policies if needed

4. **Get Service Role Key**
   - Go to Settings > API
   - Copy the `service_role` key (keep this secret!)

## Step 2: Stripe Setup

1. **Create Stripe Account**
   - Sign up at https://stripe.com
   - Complete account setup

2. **Create Products and Prices**
   - Create product "Essential" with monthly and yearly prices
   - Create product "Pro" with monthly and yearly prices
   - Note the Price IDs (they start with `price_`)

3. **Update Price IDs in Code**
   - Edit `web/app/pricing/page.tsx`
   - Replace placeholder price IDs with your actual Stripe Price IDs

4. **Set Up Webhook**
   - Go to Developers > Webhooks
   - Add endpoint: `https://your-domain.com/api/webhooks/stripe`
   - Select events:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_failed`
   - Copy webhook signing secret

## Step 3: OpenAI Setup

1. **Get API Key**
   - Go to https://platform.openai.com
   - Create API key
   - Ensure you have credits/billing set up

## Step 4: Resend Setup

1. **Create Account**
   - Sign up at https://resend.com

2. **Verify Domain** (for production)
   - Add your domain
   - Verify DNS records
   - Use verified domain in `RESEND_FROM_EMAIL`

3. **Get API Key**
   - Go to API Keys section
   - Create new API key

## Step 5: Configure Environment Variables

Copy `web/env.example` to `web/.env.local` and fill in all values.

Copy `mobile/env.example` to `mobile/.env` and fill in all values.

## Step 6: Create Admin User

After running migrations, create an admin user:

```sql
UPDATE profiles 
SET is_admin = TRUE 
WHERE email = 'your-admin-email@example.com';
```

## Step 7: Test the Setup

1. Start web app: `cd web && npm run dev`
2. Sign up a test user
3. Complete onboarding
4. Test photo upload and analysis
5. Test subscription checkout (use Stripe test cards)
6. Verify webhook receives events

## Troubleshooting

### Database Errors
- Ensure all migrations ran successfully
- Check RLS policies are enabled
- Verify user has correct permissions

### Stripe Webhook Issues
- Verify webhook URL is accessible
- Check webhook secret matches
- Review webhook logs in Stripe Dashboard

### Storage Upload Fails
- Verify bucket exists and is public
- Check RLS policies allow uploads
- Verify service role key is correct

### Email Not Sending
- Check Resend API key
- Verify domain is verified (for production)
- Check email logs in Resend Dashboard

