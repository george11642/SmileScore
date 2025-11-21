import { createClient } from '@/lib/supabase/server';
import { stripe } from '@/lib/stripe/client';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { tier, priceId, referralCode, isMobile } = body;
    
    // Detect mobile from user agent or explicit flag
    const userAgent = request.headers.get('user-agent') || '';
    const isMobileRequest = isMobile || /Mobile|Android|iPhone|iPad/i.test(userAgent);

    if (!tier || !priceId) {
      return NextResponse.json({ error: 'Missing tier or priceId' }, { status: 400 });
    }

    // Get or create Stripe customer
    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('id', user.id)
      .single();

    let customerId: string;

    // Check if user already has a Stripe customer ID
    const { data: existingSubscription } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('user_id', user.id)
      .limit(1)
      .single();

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

    // Handle referral code if provided
    const sessionMetadata: Record<string, string> = {
      supabase_user_id: user.id,
      tier,
    };

    if (referralCode) {
      // Verify referral code exists
      const { data: affiliate } = await supabase
        .from('affiliates')
        .select('id')
        .eq('referral_code', referralCode)
        .eq('is_active', true)
        .single();

      if (affiliate) {
        sessionMetadata.referral_code = referralCode;
        sessionMetadata.affiliate_id = affiliate.id;
      }
    }

    // Determine redirect URLs based on platform
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const successUrl = isMobileRequest
      ? `${baseUrl}/api/stripe/checkout-success?session_id={CHECKOUT_SESSION_ID}`
      : `${baseUrl}/dashboard/subscription?success=true`;
    const cancelUrl = isMobileRequest
      ? `${baseUrl}/api/stripe/checkout-cancel`
      : `${baseUrl}/pricing?canceled=true`;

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
      metadata: {
        ...sessionMetadata,
        is_mobile: isMobileRequest ? 'true' : 'false',
      },
    });

    return NextResponse.json({ sessionId: session.id, url: session.url });
  } catch (error: any) {
    console.error('Stripe checkout error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

