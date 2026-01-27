// Stripe webhook handler for subscription sync
// Migrated from Next.js API route to Supabase Edge Function

import Stripe from 'https://esm.sh/stripe@14?target=denonext';
import { createServiceClient } from '../_shared/supabase.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_API_KEY') as string, {
  apiVersion: '2024-11-20',
});

// Required for Deno's Web Crypto API
const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(async (request) => {
  const signature = request.headers.get('Stripe-Signature');

  if (!signature) {
    console.error('Stripe webhook error: Missing Stripe-Signature header');
    return new Response(
      JSON.stringify({ error: 'No signature' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // CRITICAL: Use .text() not .json() - verification requires raw body
  const body = await request.text();
  let event: Stripe.Event;

  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      Deno.env.get('STRIPE_WEBHOOK_SIGNING_SECRET')!,
      undefined,
      cryptoProvider
    );
  } catch (err) {
    console.error('Stripe webhook signature verification failed:', err.message);
    return new Response(
      JSON.stringify({ error: 'Invalid signature' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  console.log(`Stripe event received: ${event.id} (${event.type})`);

  const supabase = createServiceClient();

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id;

        if (!userId) {
          console.error('Stripe webhook error: No user ID in session metadata', event.id);
          return new Response(
            JSON.stringify({ error: 'Missing user ID' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }

        // Get subscription details from Stripe API
        const subscription = await stripe.subscriptions.retrieve(
          session.subscription as string
        );

        // Extract customer ID from session or subscription
        let customerId: string | null = null;
        if (session.customer) {
          if (typeof session.customer === 'string') {
            customerId = session.customer;
          } else if (typeof session.customer === 'object' && 'id' in session.customer) {
            customerId = session.customer.id;
          }
        }

        // Fallback to subscription customer if not in session
        if (!customerId && subscription.customer) {
          if (typeof subscription.customer === 'string') {
            customerId = subscription.customer;
          } else if (typeof subscription.customer === 'object' && 'id' in subscription.customer) {
            customerId = subscription.customer.id;
          }
        }

        if (!customerId) {
          console.error('Stripe webhook error: No customer ID found', event.id, {
            session_customer: session.customer,
            subscription_customer: subscription.customer,
          });
          // Continue anyway - the create-portal route will try to fetch it
        }

        // Build subscription data
        const subscriptionData: any = {
          user_id: userId,
          tier: 'pro', // Single pricing tier
          status: subscription.status === 'active' ? 'active' : 'trialing',
          stripe_subscription_id: subscription.id,
          payment_provider: 'stripe',
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          cancel_at_period_end: subscription.cancel_at_period_end || false,
        };

        // Only include customer_id if we have it
        if (customerId) {
          subscriptionData.stripe_customer_id = customerId;
        }

        // Upsert subscription record
        const { error: upsertError } = await supabase
          .from('subscriptions')
          .upsert(subscriptionData);

        if (upsertError) {
          console.error('Stripe webhook error:', event.id, upsertError.message);
          return new Response(
            JSON.stringify({ error: upsertError.message }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
          );
        }

        console.log(`Subscription upserted for user ${userId}`);
        break;
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;

        // Map Stripe status to our status enum
        const status =
          subscription.status === 'active' ? 'active' :
          subscription.status === 'canceled' ? 'canceled' :
          subscription.status === 'past_due' ? 'past_due' :
          subscription.status === 'trialing' ? 'trialing' : 'incomplete';

        // Update subscription by stripe_customer_id
        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({
            status,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            cancel_at_period_end: subscription.cancel_at_period_end || false,
          })
          .eq('stripe_customer_id', customerId);

        if (updateError) {
          console.error('Stripe webhook error:', event.id, updateError.message);
          return new Response(
            JSON.stringify({ error: updateError.message }),
            { status: 500, headers: { 'Content-Type': 'application/json' } }
          );
        }

        console.log(`Subscription ${subscription.id} updated to ${status}`);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = invoice.customer as string;

        // Update subscription status to past_due
        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({ status: 'past_due' })
          .eq('stripe_customer_id', customerId);

        if (updateError) {
          console.error('Stripe webhook error:', event.id, updateError.message);
        }

        console.log(`Payment failed for customer ${customerId}`);
        break;
      }

      default:
        console.log(`Unhandled Stripe event type: ${event.type}`);
    }

    return new Response(
      JSON.stringify({ received: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Stripe webhook error:', event.id, error instanceof Error ? error.message : String(error));
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
