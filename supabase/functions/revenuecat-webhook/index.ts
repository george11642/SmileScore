// RevenueCat webhook handler for Supabase Edge Function
// Migrated from Vercel Next.js API route
// Handles mobile in-app purchase subscription events

import { createServiceClient } from '../_shared/supabase.ts';

// RevenueCat webhook event types
type RevenueCatEvent = {
  event: {
    id: string;
    type: string;
    app_user_id: string;
    product_id: string;
    period_type: string;
    purchased_at_ms: number;
    expiration_at_ms: number | null;
    environment: string;
    entitlement_ids: string[];
    presented_offering_id?: string;
    transaction_id: string;
    original_transaction_id: string;
    is_family_share?: boolean;
    country_code?: string;
    currency?: string;
    price?: number;
    price_in_purchased_currency?: number;
    subscriber_attributes?: Record<string, any>;
  };
};

Deno.serve(async (req) => {
  // Only accept POST requests
  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Get expected webhook secret
  const expectedToken = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
  if (!expectedToken) {
    console.error('[RevenueCat Webhook] REVENUECAT_WEBHOOK_SECRET not configured in environment variables');
    return new Response(
      JSON.stringify({
        error: 'Webhook not configured',
        message: 'REVENUECAT_WEBHOOK_SECRET environment variable is missing.'
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Parse body first to check event type and environment
  let body: RevenueCatEvent;
  try {
    body = await req.json();
  } catch (error) {
    console.error('[RevenueCat Webhook] Failed to parse request body:', error);
    return new Response(
      JSON.stringify({ error: 'Invalid request body' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const event = body.event;
  const eventType = event?.type;
  const eventEnvironment = event?.environment || 'UNKNOWN';
  const appUserId = event?.app_user_id;

  console.log(`[RevenueCat Webhook] Received event: ${eventType} (environment: ${eventEnvironment}) for user: ${appUserId}`);

  // Check if this is a TEST or SANDBOX event
  const isTestEvent = eventType === 'TEST';
  const isSandboxEvent = eventEnvironment === 'SANDBOX';
  const isProductChangeEvent = eventType === 'PRODUCT_CHANGE';

  // Extract authorization token from header
  const authHeader = req.headers.get('Authorization');
  let token: string | null = null;

  if (authHeader) {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7); // Remove "Bearer " prefix
    } else {
      // RevenueCat might send the token directly without "Bearer " prefix
      token = authHeader;
    }
  }

  // For SANDBOX, TEST, and PRODUCT_CHANGE events, RevenueCat may not send Authorization headers
  // (known limitation for test/sandbox events)
  // Allow these events through but log a warning
  if ((isSandboxEvent || isTestEvent || isProductChangeEvent) && !token) {
    console.warn(`[RevenueCat Webhook] ${eventType} event (environment: ${eventEnvironment}) received without Authorization header. This is expected for RevenueCat test/sandbox events.`);
    // Continue processing without auth check
  } else if (!token) {
    // For PRODUCTION events, require authentication
    console.error('[RevenueCat Webhook] Missing Authorization header for PRODUCTION event');
    console.error('[RevenueCat Webhook] Event type:', eventType);
    console.error('[RevenueCat Webhook] Event environment:', eventEnvironment);
    return new Response(
      JSON.stringify({
        error: 'Unauthorized',
        message: `Missing Authorization header for PRODUCTION event (environment: ${eventEnvironment}). Please configure the Authorization Token in RevenueCat webhook settings.`
      }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  } else if (token !== expectedToken) {
    // Token provided but doesn't match
    console.error('[RevenueCat Webhook] Token mismatch');
    console.error('[RevenueCat Webhook] Event environment:', eventEnvironment);
    console.error('[RevenueCat Webhook] Expected token length:', expectedToken.length);
    console.error('[RevenueCat Webhook] Received token length:', token.length);
    console.error('[RevenueCat Webhook] Event type:', eventType);
    return new Response(
      JSON.stringify({
        error: 'Unauthorized',
        message: 'Invalid authorization token. Please verify the REVENUECAT_WEBHOOK_SECRET matches the token configured in RevenueCat.'
      }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Authorization passed (or exempted for TEST/SANDBOX)

  try {
    // For TEST and PRODUCT_CHANGE events, just acknowledge receipt
    if (isTestEvent || isProductChangeEvent) {
      console.log(`[RevenueCat Webhook] ${eventType} event (environment: ${eventEnvironment}) acknowledged (not processed)`);
      return new Response(
        JSON.stringify({
          received: true,
          message: `${eventType} event received successfully. Note: TEST/PRODUCT_CHANGE events are acknowledged but not processed.`
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Log sandbox events for visibility
    if (isSandboxEvent) {
      console.log(`[RevenueCat Webhook] Processing SANDBOX event: ${eventType} for user: ${appUserId}`);
    }

    // Determine tier from entitlements
    const entitlementIds = event.entitlement_ids || [];
    console.log('[RevenueCat Webhook] Entitlement IDs in event:', entitlementIds);

    let tier: 'essential' | 'pro' | null = null;
    if (entitlementIds.includes('Smile Score Pro') || entitlementIds.includes('pro')) {
      tier = 'pro';
      console.log('[RevenueCat Webhook] Matched pro tier from entitlements');
    } else if (entitlementIds.includes('essential')) {
      tier = 'essential';
      console.log('[RevenueCat Webhook] Matched essential tier from entitlements');
    }

    if (!tier) {
      console.log('[RevenueCat Webhook] No valid entitlement found in event:', eventType, 'Entitlement IDs:', entitlementIds);
      return new Response(
        JSON.stringify({ received: true }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Create service role client (bypasses RLS)
    const supabase = createServiceClient();

    // Verify user exists
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, email, name')
      .eq('id', appUserId)
      .single();

    if (profileError || !profile) {
      console.error('[RevenueCat Webhook] User not found for app_user_id:', appUserId, profileError);
      return new Response(
        JSON.stringify({ error: 'User not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const userId = profile.id;

    // Handle different event types
    switch (eventType) {
      case 'INITIAL_PURCHASE': {
        // New subscription purchase
        const expirationDate = event.expiration_at_ms
          ? new Date(event.expiration_at_ms).toISOString()
          : null;
        const purchaseDate = new Date(event.purchased_at_ms).toISOString();

        const { error: upsertError } = await supabase.from('subscriptions').upsert({
          user_id: userId,
          tier: tier,
          status: 'active',
          revenuecat_subscription_id: event.transaction_id,
          revenuecat_customer_id: appUserId,
          payment_provider: 'revenuecat',
          current_period_start: purchaseDate,
          current_period_end: expirationDate,
          cancel_at_period_end: false,
        });

        if (upsertError) {
          console.error('[RevenueCat Webhook] Failed to upsert subscription:', upsertError);
          throw upsertError;
        }

        console.log(`[RevenueCat Webhook] INITIAL_PURCHASE processed for user ${userId}, tier: ${tier}`);
        break;
      }

      case 'RENEWAL': {
        // Subscription renewal
        const expirationDate = event.expiration_at_ms
          ? new Date(event.expiration_at_ms).toISOString()
          : null;
        const purchaseDate = new Date(event.purchased_at_ms).toISOString();

        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({
            status: 'active',
            current_period_start: purchaseDate,
            current_period_end: expirationDate,
            cancel_at_period_end: false,
          })
          .eq('revenuecat_customer_id', appUserId)
          .eq('payment_provider', 'revenuecat');

        if (updateError) {
          console.error('[RevenueCat Webhook] Failed to update subscription on RENEWAL:', updateError);
          throw updateError;
        }

        console.log(`[RevenueCat Webhook] RENEWAL processed for user ${userId}`);
        break;
      }

      case 'CANCELLATION': {
        // Subscription cancelled - remains active until period end
        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({
            cancel_at_period_end: true,
          })
          .eq('revenuecat_customer_id', appUserId)
          .eq('payment_provider', 'revenuecat');

        if (updateError) {
          console.error('[RevenueCat Webhook] Failed to update subscription on CANCELLATION:', updateError);
          throw updateError;
        }

        console.log(`[RevenueCat Webhook] CANCELLATION processed for user ${userId}`);
        break;
      }

      case 'UNCANCELLATION': {
        // Subscription reactivated
        const expirationDate = event.expiration_at_ms
          ? new Date(event.expiration_at_ms).toISOString()
          : null;
        const purchaseDate = new Date(event.purchased_at_ms).toISOString();

        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({
            status: 'active',
            current_period_start: purchaseDate,
            current_period_end: expirationDate,
            cancel_at_period_end: false,
          })
          .eq('revenuecat_customer_id', appUserId)
          .eq('payment_provider', 'revenuecat');

        if (updateError) {
          console.error('[RevenueCat Webhook] Failed to update subscription on UNCANCELLATION:', updateError);
          throw updateError;
        }

        console.log(`[RevenueCat Webhook] UNCANCELLATION processed for user ${userId}`);
        break;
      }

      case 'BILLING_ISSUE': {
        // Payment failed
        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({
            status: 'past_due',
          })
          .eq('revenuecat_customer_id', appUserId)
          .eq('payment_provider', 'revenuecat');

        if (updateError) {
          console.error('[RevenueCat Webhook] Failed to update subscription on BILLING_ISSUE:', updateError);
          throw updateError;
        }

        console.log(`[RevenueCat Webhook] BILLING_ISSUE processed for user ${userId}`);
        break;
      }

      case 'EXPIRATION': {
        // Subscription expired
        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({
            status: 'canceled',
          })
          .eq('revenuecat_customer_id', appUserId)
          .eq('payment_provider', 'revenuecat');

        if (updateError) {
          console.error('[RevenueCat Webhook] Failed to update subscription on EXPIRATION:', updateError);
          throw updateError;
        }

        console.log(`[RevenueCat Webhook] EXPIRATION processed for user ${userId}`);
        break;
      }

      default:
        console.log('[RevenueCat Webhook] Unhandled event type:', eventType);
    }

    return new Response(
      JSON.stringify({ received: true }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('[RevenueCat Webhook] Handler error:', error);
    console.error('[RevenueCat Webhook] Event details:', {
      type: eventType,
      environment: eventEnvironment,
      app_user_id: appUserId
    });
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
