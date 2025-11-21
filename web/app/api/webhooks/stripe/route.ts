import { stripe } from '@/lib/stripe/client';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import {
  sendSubscriptionConfirmation,
  sendReferralSuccessEmail,
  sendCommissionTierUpgradeEmail,
} from '@/lib/emails/send';

export async function POST(request: Request) {
  const body = await request.text();
  const signature = (await headers()).get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'No signature' }, { status: 400 });
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const supabase = createAdminClient();

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as any;
        const userId = session.metadata?.supabase_user_id;
        const tier = session.metadata?.tier;
        const referralCode = session.metadata?.referral_code;

        if (userId && tier) {
          // Get subscription details
          const subscription = await stripe.subscriptions.retrieve(
            session.subscription as string
          );

          // Get user email for email sending
          const { data: profile } = await supabase
            .from('profiles')
            .select('email, name')
            .eq('id', userId)
            .single();

          // Create or update subscription record
          await supabase.from('subscriptions').upsert({
            user_id: userId,
            tier: tier,
            status: subscription.status === 'active' ? 'active' : 'trialing',
            stripe_subscription_id: subscription.id,
            stripe_customer_id: session.customer as string,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            cancel_at_period_end: subscription.cancel_at_period_end || false,
          });

          // Send subscription confirmation email
          if (profile?.email) {
            const amount = subscription.items.data[0]?.price?.unit_amount
              ? `$${(subscription.items.data[0].price.unit_amount / 100).toFixed(2)}`
              : 'N/A';
            try {
              await sendSubscriptionConfirmation(profile.email, tier, amount);
            } catch (emailError) {
              console.error('Failed to send subscription confirmation email:', emailError);
            }
          }

          // Handle referral conversion if applicable
          if (referralCode) {
            const { data: affiliate } = await supabase
              .from('affiliates')
              .select('id, user_id')
              .eq('referral_code', referralCode)
              .single();

            if (affiliate) {
              // Mark referral as converted
              await supabase
                .from('referrals')
                .update({
                  referred_user_id: userId,
                  conversion_timestamp: new Date().toISOString(),
                  is_converted: true,
                })
                .eq('affiliate_id', affiliate.id)
                .is('referred_user_id', null)
                .order('click_timestamp', { ascending: false })
                .limit(1);

              // Send referral success email to affiliate
              const { data: affiliateProfile } = await supabase
                .from('profiles')
                .select('email')
                .eq('id', affiliate.user_id)
                .single();

              if (affiliateProfile?.email && profile?.name) {
                try {
                  await sendReferralSuccessEmail(affiliateProfile.email, profile.name);
                } catch (emailError) {
                  console.error('Failed to send referral success email:', emailError);
                }
              }

              // Create affiliate for new subscriber if they don't have one
              const { data: existingAffiliate } = await supabase
                .from('affiliates')
                .select('id')
                .eq('user_id', userId)
                .single();

              if (!existingAffiliate) {
                // Generate referral code
                const { data: codeData } = await supabase.rpc('generate_referral_code');
                const referralCode = codeData || Math.random().toString(36).substring(2, 10).toUpperCase();

                await supabase.from('affiliates').insert({
                  user_id: userId,
                  referral_code: referralCode,
                  tier: 'base',
                  commission_rate: 20.0,
                  is_active: true,
                });
              }
            }
          } else {
            // Auto-create affiliate for new subscriber
            const { data: existingAffiliate } = await supabase
              .from('affiliates')
              .select('id')
              .eq('user_id', userId)
              .single();

            if (!existingAffiliate) {
              const { data: codeData } = await supabase.rpc('generate_referral_code');
              const referralCode = codeData || Math.random().toString(36).substring(2, 10).toUpperCase();

              await supabase.from('affiliates').insert({
                user_id: userId,
                referral_code: referralCode,
                tier: 'base',
                commission_rate: 20.0,
                is_active: true,
              });
            }
          }
        }
        break;
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as any;
        const customerId = subscription.customer as string;

        // Find user by customer ID
        const { data: subRecord } = await supabase
          .from('subscriptions')
          .select('user_id')
          .eq('stripe_customer_id', customerId)
          .single();

        if (subRecord) {
          const status =
            subscription.status === 'active'
              ? 'active'
              : subscription.status === 'canceled'
              ? 'canceled'
              : subscription.status === 'past_due'
              ? 'past_due'
              : subscription.status === 'trialing'
              ? 'trialing'
              : 'incomplete';

          await supabase
            .from('subscriptions')
            .update({
              status,
              current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
              current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
              cancel_at_period_end: subscription.cancel_at_period_end || false,
            })
            .eq('stripe_subscription_id', subscription.id);
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as any;
        const customerId = invoice.customer as string;

        const { data: subRecord } = await supabase
          .from('subscriptions')
          .select('user_id')
          .eq('stripe_customer_id', customerId)
          .single();

        if (subRecord) {
          await supabase
            .from('subscriptions')
            .update({ status: 'past_due' })
            .eq('stripe_customer_id', customerId);
        }
        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('Webhook handler error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

