import { createClient } from '@/lib/supabase/server';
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
    const { customerInfo } = body;

    if (!customerInfo || !customerInfo.originalAppUserId) {
      return NextResponse.json({ error: 'Invalid customer info' }, { status: 400 });
    }

    // Verify the app user ID matches the authenticated user
    if (customerInfo.originalAppUserId !== user.id) {
      return NextResponse.json({ error: 'User ID mismatch' }, { status: 403 });
    }

    // Get active entitlements
    const activeEntitlements = customerInfo.entitlements?.active || {};
    const entitlementKeys = Object.keys(activeEntitlements);

    console.log('[RevenueCat Sync] Active entitlement keys:', entitlementKeys);

    // Determine tier from entitlements
    // RevenueCat entitlement identifier: "Smile Score Pro"
    let tier: 'essential' | 'pro' | null = null;
    if (entitlementKeys.includes('Smile Score Pro') || entitlementKeys.includes('pro')) {
      tier = 'pro';
      console.log('[RevenueCat Sync] Matched pro tier from entitlements');
    } else if (entitlementKeys.includes('essential')) {
      tier = 'essential';
      console.log('[RevenueCat Sync] Matched essential tier from entitlements');
    }

    if (!tier) {
      // No active subscription
      return NextResponse.json({ synced: true, message: 'No active subscription' });
    }

    // Get the active entitlement for period dates
    const activeEntitlement = activeEntitlements[tier] || Object.values(activeEntitlements)[0];
    const expirationDate = activeEntitlement?.expirationDate
      ? new Date(activeEntitlement.expirationDate).toISOString()
      : null;
    const purchaseDate = activeEntitlement?.purchaseDate
      ? new Date(activeEntitlement.purchaseDate).toISOString()
      : new Date().toISOString();

    // Get transaction ID from active subscriptions
    const transactionId = customerInfo.activeSubscriptions?.[0] || null;

    // Upsert subscription record
    const { error } = await supabase.from('subscriptions').upsert({
      user_id: user.id,
      tier: tier,
      status: 'active',
      revenuecat_subscription_id: transactionId,
      revenuecat_customer_id: customerInfo.originalAppUserId,
      payment_provider: 'revenuecat',
      current_period_start: purchaseDate,
      current_period_end: expirationDate,
      cancel_at_period_end: false,
    }, {
      onConflict: 'user_id,status',
    });

    if (error) {
      console.error('Error syncing subscription:', error);
      return NextResponse.json({ error: 'Failed to sync subscription' }, { status: 500 });
    }

    return NextResponse.json({ synced: true, tier });
  } catch (error: any) {
    console.error('RevenueCat sync error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

