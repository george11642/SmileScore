import { createClient } from '@supabase/supabase-js';
import { stripe } from '@/lib/stripe/client';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// CORS headers for mobile app requests
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

/**
 * API route for mobile apps to create Stripe customer portal session
 * Accepts Bearer token authentication (from Supabase session)
 */
export async function POST(request: Request) {
  try {
    // Get Authorization header
    const authHeader = request.headers.get('authorization');
    let user = null;
    let supabase: ReturnType<typeof createClient>;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      // Mobile app authentication - verify token
      const token = authHeader.substring(7);
      supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY! // Use service role to verify user tokens
      );
      
      const { data: { user: tokenUser }, error: tokenError } = await supabase.auth.getUser(token);
      if (tokenError || !tokenUser) {
        return NextResponse.json(
          { error: 'Unauthorized - Invalid token' },
          { status: 401, headers: corsHeaders }
        );
      }
      user = tokenUser;
    } else {
      // Web authentication - get user from session (cookie-based)
      const { createClient: createServerClient } = await import('@/lib/supabase/server');
      const serverSupabase = await createServerClient();
      const { data: { user: sessionUser } } = await serverSupabase.auth.getUser();
      user = sessionUser;
      
      // Create service role client for database queries
      supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
    }

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: corsHeaders }
      );
    }

    // Get request body for returnUrl
    const body = await request.json().catch(() => ({}));
    const returnUrl = body.returnUrl || `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/dashboard/subscription`;

    // Get customer ID - filter by active status and Stripe payment provider
    const { data, error: subscriptionError } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id, stripe_subscription_id, status, payment_provider, revenuecat_customer_id')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .eq('payment_provider', 'stripe')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    
    // Type assertion needed because database types don't include payment_provider field yet
    const subscription = data as any;

    if (subscriptionError) {
      console.error('Error fetching subscription:', subscriptionError);
      return NextResponse.json(
        { error: 'Failed to fetch subscription' },
        { status: 500, headers: corsHeaders }
      );
    }

    if (!subscription) {
      return NextResponse.json(
        { 
          error: 'No active Stripe subscription found. Please subscribe first.',
          code: 'NO_SUBSCRIPTION'
        },
        { status: 404, headers: corsHeaders }
      );
    }

    // Note: We already filtered by payment_provider = 'stripe' above, so this is a Stripe subscription

    let customerId = subscription.stripe_customer_id;

    // If customer ID is missing, try to fetch it from Stripe using subscription ID
    if (!customerId && subscription.stripe_subscription_id) {
      try {
        console.log('Customer ID missing, fetching from Stripe using subscription ID:', subscription.stripe_subscription_id);
        const stripeSubscription = await stripe.subscriptions.retrieve(subscription.stripe_subscription_id);
        customerId = typeof stripeSubscription.customer === 'string' 
          ? stripeSubscription.customer 
          : stripeSubscription.customer.id;

        // Update the database record with the customer ID
        const { error: updateError } = await (supabase
          .from('subscriptions') as any)
          .update({ stripe_customer_id: customerId })
          .eq('user_id', user.id)
          .eq('stripe_subscription_id', subscription.stripe_subscription_id);

        if (updateError) {
          console.error('Error updating customer ID in database:', updateError);
        } else {
          console.log('Successfully fetched and saved customer ID:', customerId);
        }
      } catch (stripeError: any) {
        console.error('Error fetching customer ID from Stripe:', stripeError);
        // Continue to fallback logic below
      }
    }

    // Fallback: If still no customer ID, try to find it from Stripe customers by metadata
    if (!customerId) {
      try {
        console.log('Customer ID still missing, searching Stripe customers by metadata...');
        // Use search API to find customers by metadata
        const customers = await stripe.customers.search({
          query: `metadata['supabase_user_id']:'${user.id}'`,
          limit: 100,
        });

        if (customers.data.length > 0) {
          // Use the most recent customer
          customerId = customers.data[0].id;
          console.log('Found customer ID from Stripe customers:', customerId);

          // Update database if we have subscription_id
          if (subscription.stripe_subscription_id) {
            await (supabase
              .from('subscriptions') as any)
              .update({ stripe_customer_id: customerId })
              .eq('user_id', user.id)
              .eq('stripe_subscription_id', subscription.stripe_subscription_id);
          }
        }
      } catch (stripeError: any) {
        console.error('Error searching Stripe customers:', stripeError);
      }
    }

    if (!customerId) {
      console.error('No customer ID found. Subscription data:', {
        has_subscription_id: !!subscription.stripe_subscription_id,
        has_customer_id: !!subscription.stripe_customer_id,
        status: subscription.status,
        payment_provider: subscription.payment_provider,
      });
      return NextResponse.json(
        { 
          error: 'Subscription found but no Stripe customer ID available. The webhook may still be processing. Please wait a moment and try again.',
          retryable: true,
          code: 'MISSING_CUSTOMER_ID'
        },
        { status: 400, headers: corsHeaders }
      );
    }

    // Create portal session
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    return NextResponse.json({ url: session.url }, { headers: corsHeaders });
  } catch (error: any) {
    console.error('Portal creation error:', error);
    return NextResponse.json(
      { 
        error: error.message || 'Failed to create portal session',
        code: 'INTERNAL_ERROR'
      },
      { status: 500, headers: corsHeaders }
    );
  }
}

