import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { sendCommissionTierUpgradeEmail } from '@/lib/emails/send';

// This should be called when a subscription payment is received
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { subscriptionId, amount } = body; // amount is net revenue

    if (!subscriptionId || !amount) {
      return NextResponse.json({ error: 'Missing subscriptionId or amount' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Find subscription and user
    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('user_id')
      .eq('stripe_subscription_id', subscriptionId)
      .single();

    if (!subscription) {
      return NextResponse.json({ error: 'Subscription not found' }, { status: 404 });
    }

    // Find referral for this user
    const { data: referral } = await supabase
      .from('referrals')
      .select('affiliate_id, id')
      .eq('referred_user_id', subscription.user_id)
      .eq('is_converted', true)
      .eq('is_fraudulent', false)
      .single();

    if (!referral) {
      return NextResponse.json({ success: true, message: 'No referral found' });
    }

    // Get affiliate and calculate commission rate
    const { data: affiliate } = await supabase
      .from('affiliates')
      .select('id, commission_rate')
      .eq('id', referral.affiliate_id)
      .single();

    if (!affiliate) {
      return NextResponse.json({ error: 'Affiliate not found' }, { status: 404 });
    }

    // Calculate commission
    const commissionAmount = (amount * affiliate.commission_rate) / 100;

    // Get current period dates
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

    // Create commission record
    await supabase.from('commissions').insert({
      affiliate_id: affiliate.id,
      referral_id: referral.id,
      amount: commissionAmount,
      commission_rate: affiliate.commission_rate,
      subscription_revenue: amount,
      status: 'pending',
      period_start: periodStart,
      period_end: periodEnd,
    });

    // Update affiliate commission rate if tier changed
    const { data: activeReferrals } = await supabase
      .from('referrals')
      .select('id')
      .eq('affiliate_id', affiliate.id)
      .eq('is_converted', true)
      .eq('is_fraudulent', false);

    const activeCount = activeReferrals?.length || 0;
    let newTier = 'base';
    let newRate = 20.0;

    if (activeCount >= 50) {
      newTier = 'tier_2';
      newRate = 30.0;
    } else if (activeCount >= 10) {
      newTier = 'tier_1';
      newRate = 25.0;
    }

    if (newRate !== affiliate.commission_rate) {
      await supabase
        .from('affiliates')
        .update({
          tier: newTier,
          commission_rate: newRate,
        })
        .eq('id', affiliate.id);

      // Send tier upgrade email
      const { data: affiliateProfile } = await supabase
        .from('profiles')
        .select('email')
        .eq('id', affiliate.id)
        .single();

      if (affiliateProfile?.email) {
        try {
          await sendCommissionTierUpgradeEmail(affiliateProfile.email, newTier, newRate);
        } catch (emailError) {
          console.error('Failed to send tier upgrade email:', emailError);
        }
      }
    }

    return NextResponse.json({ success: true, commissionAmount });
  } catch (error: any) {
    console.error('Commission calculation error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

