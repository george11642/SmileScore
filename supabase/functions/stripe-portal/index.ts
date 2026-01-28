// Stripe Billing Portal Session creation Edge Function
// Migrated from Next.js API route to Supabase Edge Function
// Creates Stripe billing portal sessions for subscription management

import { corsHeaders } from '../_shared/cors.ts';
import { createSupabaseClient, createServiceClient } from '../_shared/supabase.ts';
import { getStripeClient } from '../_shared/stripe.ts';

interface PortalRequest {
  returnUrl: string;
}

interface PortalResponse {
  url: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Only allow POST
  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Authenticate user via Supabase
    const supabaseClient = createSupabaseClient(req);
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const body: PortalRequest = await req.json();
    const { returnUrl } = body;

    if (!returnUrl) {
      return new Response(
        JSON.stringify({ error: 'Missing required parameter: returnUrl' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use service role client to access stripe_customer_id field
    const serviceClient = createServiceClient();

    // Get customer ID - filter by active status and Stripe payment provider
    const { data: subscription, error: subscriptionError } = await serviceClient
      .from('subscriptions')
      .select('stripe_customer_id, stripe_subscription_id, status, payment_provider, revenuecat_customer_id')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .eq('payment_provider', 'stripe')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (subscriptionError) {
      console.error('Error fetching subscription:', subscriptionError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch subscription' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!subscription) {
      return new Response(
        JSON.stringify({ error: 'No active Stripe subscription found. Please subscribe first.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if this is a RevenueCat subscription (mobile IAP) - should not happen with filters, but double-check
    if (subscription.payment_provider === 'revenuecat' || subscription.revenuecat_customer_id) {
      return new Response(
        JSON.stringify({
          error: 'This subscription was purchased through the mobile app. Please manage your subscription through your device\'s App Store or Google Play Store settings.',
          isRevenueCat: true,
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let customerId = subscription.stripe_customer_id;
    const stripe = getStripeClient();

    // If customer ID is missing, try to fetch it from Stripe using subscription ID
    if (!customerId && subscription.stripe_subscription_id) {
      try {
        console.log('Customer ID missing, fetching from Stripe using subscription ID:', subscription.stripe_subscription_id);
        const stripeSubscription = await stripe.subscriptions.retrieve(subscription.stripe_subscription_id);
        customerId = typeof stripeSubscription.customer === 'string'
          ? stripeSubscription.customer
          : stripeSubscription.customer.id;

        // Update the database record with the customer ID
        const { error: updateError } = await serviceClient
          .from('subscriptions')
          .update({ stripe_customer_id: customerId })
          .eq('user_id', user.id)
          .eq('stripe_subscription_id', subscription.stripe_subscription_id);

        if (updateError) {
          console.error('Error updating customer ID in database:', updateError);
        } else {
          console.log('Successfully fetched and saved customer ID:', customerId);
        }
      } catch (stripeError) {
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
            await serviceClient
              .from('subscriptions')
              .update({ stripe_customer_id: customerId })
              .eq('user_id', user.id)
              .eq('stripe_subscription_id', subscription.stripe_subscription_id);
          }
        }
      } catch (stripeError) {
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
      return new Response(
        JSON.stringify({
          error: 'Subscription found but no Stripe customer ID available. The webhook may still be processing. Please wait a moment and try again.',
          retryable: true,
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create portal session
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    const response: PortalResponse = {
      url: session.url,
    };

    return new Response(
      JSON.stringify(response),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Portal creation error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Failed to create portal session';

    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
