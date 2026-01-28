// Send Notification Edge Function
// Purpose: Send push notifications to users (both web push via VAPID and mobile via Expo)
// Called by: Web dashboard for test notifications and admin actions

import { createSupabaseClient } from '../_shared/supabase.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { sendExpoPushNotification, type ExpoPushMessage } from '../_shared/expo-push.ts';

// VAPID keys for web push notifications
const VAPID_PUBLIC_KEY = 'BE4h8q16Flj0pvwT6MEKhZQ1XdAT3dfVB36szN-U5jAQPh9FkvN_-HkmDkaswXd25ODhiNZgMCcz71AsAnJ6NYc';
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')?.trim() || 'VaKY86eqPvJ3ic64TLAmFMRm_KgnMis92hvj14IF9Bo';
const VAPID_CONTACT_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') || 'noreply@yourdomain.com';
const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN');

interface RequestBody {
  userId: string;
  type?: string;
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
}

/**
 * Send web push notification using Web Push Protocol (VAPID)
 */
async function sendWebPushNotification(
  subscriptionJson: any,
  title: string,
  body: string,
  data?: any
): Promise<{ success: boolean; error?: string }> {
  try {
    // Import web-push library (Deno compatible)
    const webpush = await import('npm:web-push@3.6.7');

    // Configure VAPID
    webpush.setVapidDetails(
      `mailto:${VAPID_CONTACT_EMAIL}`,
      VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY
    );

    const payload = JSON.stringify({
      title,
      body,
      icon: '/icon.png',
      badge: '/icon.png',
      data: data || {},
    });

    await webpush.sendNotification(subscriptionJson, payload);
    return { success: true };
  } catch (error: any) {
    console.error('[SendNotification] Web push error:', error);
    return {
      success: false,
      error: error.message || 'Failed to send web push notification',
    };
  }
}

/**
 * Send push notification via Expo Push API (for mobile)
 */
async function sendExpoPush(
  pushToken: string,
  title: string,
  body: string,
  data?: any
): Promise<{ success: boolean; error?: string }> {
  if (!EXPO_ACCESS_TOKEN) {
    return {
      success: false,
      error: 'Expo access token not configured',
    };
  }

  try {
    const message: ExpoPushMessage = {
      to: pushToken,
      sound: 'default',
      title,
      body,
      data: data || {},
      priority: 'default',
      channelId: 'default',
    };

    const result = await sendExpoPushNotification(message, EXPO_ACCESS_TOKEN);
    const ticket = result.data[0];

    if (ticket.status === 'ok') {
      return { success: true };
    } else {
      return {
        success: false,
        error: ticket.message || ticket.details?.error || 'Unknown error sending notification',
      };
    }
  } catch (error: any) {
    console.error('[SendNotification] Expo push error:', error);
    return {
      success: false,
      error: error.message || 'Failed to send Expo notification',
    };
  }
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Only accept POST
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Authenticate user
    const supabase = createSupabaseClient(req);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const body: RequestBody = await req.json();
    const { userId, title, body: message, data } = body;

    if (!userId || !title || !message) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: userId, title, body' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user's push token
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: 'User not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!profile.push_token) {
      return new Response(
        JSON.stringify({ error: 'User has no push token registered' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let result: { success: boolean; error?: string };
    let sent = 0;
    const errors: string[] = [];

    // Determine token type and send notification
    if (profile.push_token.startsWith('WebPushToken[')) {
      // Web push token - extract subscription JSON
      try {
        const tokenData = profile.push_token.replace('WebPushToken[', '').replace(']', '');
        // Use atob for base64 decoding in Deno
        const subscriptionJson = JSON.parse(atob(tokenData));
        result = await sendWebPushNotification(subscriptionJson, title, message, data);

        if (result.success) {
          sent++;
        } else if (result.error) {
          errors.push(result.error);
        }
      } catch (error: any) {
        errors.push(`Invalid web push token format: ${error.message}`);
      }
    } else {
      // Expo token (mobile: iOS/Android or Expo web)
      result = await sendExpoPush(profile.push_token, title, message, data);

      if (result.success) {
        sent++;
      } else if (result.error) {
        errors.push(result.error);
      }
    }

    return new Response(
      JSON.stringify({ sent, errors }),
      {
        status: sent > 0 ? 200 : 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('[SendNotification] Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
