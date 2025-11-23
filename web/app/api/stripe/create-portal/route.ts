import { createClient } from '@/lib/supabase/server';
import { stripe } from '@/lib/stripe/client';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get customer ID - filter by active status and Stripe payment provider
    const { data: subscription, error: subscriptionError } = await supabase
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
      return NextResponse.json({ error: 'Failed to fetch subscription' }, { status: 500 });
    }

    if (!subscription) {
      return NextResponse.json({ error: 'No active Stripe subscription found. Please subscribe first.' }, { status: 404 });
    }

    // Check if this is a RevenueCat subscription (mobile IAP) - should not happen with filters, but double-check
    if (subscription.payment_provider === 'revenuecat' || subscription.revenuecat_customer_id) {
      return NextResponse.json({ 
        error: 'This subscription was purchased through the mobile app. Please manage your subscription through your device\'s App Store or Google Play Store settings.',
        isRevenueCat: true
      }, { status: 400 });
    }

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
        const { error: updateError } = await supabase
          .from('subscriptions')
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
            await supabase
              .from('subscriptions')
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
      return NextResponse.json({ 
        error: 'Subscription found but no Stripe customer ID available. The webhook may still be processing. Please wait a moment and try again.',
        retryable: true
      }, { status: 400 });
    }

    // Create portal session
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/subscription`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error: any) {
    console.error('Portal creation error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

