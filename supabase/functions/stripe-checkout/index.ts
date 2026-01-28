// Stripe Checkout Session creation Edge Function
// Migrated from Next.js API route to Supabase Edge Function
// Creates Stripe checkout sessions for subscription purchases

import { corsHeaders } from '../_shared/cors.ts';
import { createSupabaseClient, createServiceClient } from '../_shared/supabase.ts';
import { getStripeClient } from '../_shared/stripe.ts';

interface CheckoutRequest {
  priceId: string;
  successUrl: string;
  cancelUrl: string;
  tier?: string;
  referralCode?: string;
  isMobile?: boolean;
}

interface CheckoutResponse {
  sessionId: string;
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
    const body: CheckoutRequest = await req.json();
    let { priceId, successUrl, cancelUrl, tier, referralCode, isMobile } = body;

    // Clean priceId - remove any whitespace or newlines
    priceId = priceId?.trim().replace(/\s+/g, '');

    if (!priceId || !successUrl || !cancelUrl) {
      return new Response(
        JSON.stringify({ error: 'Missing required parameters: priceId, successUrl, cancelUrl' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use service role client for profile and subscription queries (may need stripe_customer_id access)
    const serviceClient = createServiceClient();

    // Get or create Stripe customer
    const { data: profile } = await serviceClient
      .from('profiles')
      .select('email')
      .eq('id', user.id)
      .single();

    let customerId: string;

    // Check if user already has a Stripe customer ID
    const { data: existingSubscription } = await serviceClient
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    const stripe = getStripeClient();

    if (existingSubscription?.stripe_customer_id) {
      customerId = existingSubscription.stripe_customer_id;
    } else {
      // Create new Stripe customer
      const customer = await stripe.customers.create({
        email: profile?.email || user.email || undefined,
        metadata: {
          supabase_user_id: user.id,
        },
      });
      customerId = customer.id;
    }

    // Build session metadata
    const sessionMetadata: Record<string, string> = {
      supabase_user_id: user.id,
      tier: tier || 'pro', // Single pricing tier - always 'pro'
    };

    // Handle referral code if provided
    if (referralCode) {
      const { data: affiliate } = await serviceClient
        .from('affiliates')
        .select('id')
        .eq('referral_code', referralCode)
        .eq('is_active', true)
        .maybeSingle();

      if (affiliate) {
        sessionMetadata.referral_code = referralCode;
        sessionMetadata.affiliate_id = affiliate.id;
      }
    }

    // Add mobile flag to metadata
    if (isMobile) {
      sessionMetadata.is_mobile = 'true';
    }

    // Create Stripe Checkout session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: sessionMetadata,
    });

    const response: CheckoutResponse = {
      sessionId: session.id,
      url: session.url || '',
    };

    return new Response(
      JSON.stringify(response),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Stripe checkout error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Failed to create checkout session';
    const errorDetails: any = {
      error: errorMessage,
    };

    // Add Stripe-specific error details if available
    if (error && typeof error === 'object' && 'type' in error) {
      errorDetails.type = (error as any).type;
      errorDetails.code = (error as any).code;
    }

    return new Response(
      JSON.stringify(errorDetails),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
