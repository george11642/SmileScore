import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import webpush from 'web-push';

// VAPID keys for web push notifications
const VAPID_PUBLIC_KEY = 'BE4h8q16Flj0pvwT6MEKhZQ1XdAT3dfVB36szN-U5jAQPh9FkvN_-HkmDkaswXd25ODhiNZgMCcz71AsAnJ6NYc';
const VAPID_PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || 'VaKY86eqPvJ3ic64TLAmFMRm_KgnMis92hvj14IF9Bo').trim();
// VAPID requires a contact email (for identification, not sending) - use RESEND_FROM_EMAIL
const VAPID_CONTACT_EMAIL = process.env.RESEND_FROM_EMAIL || 'noreply@yourdomain.com';

// Configure web-push with VAPID keys (lazy initialization to avoid build-time errors)
let vapidConfigured = false;
function configureVapid() {
  if (!vapidConfigured) {
    try {
      webpush.setVapidDetails(
        `mailto:${VAPID_CONTACT_EMAIL}`, // Contact email (required by VAPID spec, uses RESEND_FROM_EMAIL)
        VAPID_PUBLIC_KEY,
        VAPID_PRIVATE_KEY
      );
      vapidConfigured = true;
    } catch (error) {
      console.error('Failed to configure VAPID details:', error);
      throw error;
    }
  }
}

/**
 * Send web push notification using web-push library
 */
async function sendWebPushNotification(
  subscriptionJson: any,
  title: string,
  body: string,
  data?: any
): Promise<{ success: boolean; error?: string }> {
  try {
    configureVapid();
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
    console.error('Error sending web push notification:', error);
    return {
      success: false,
      error: error.message || 'Failed to send web push notification',
    };
  }
}

/**
 * Send push notification via Expo Push API (for mobile)
 */
async function sendExpoPushNotification(
  pushToken: string,
  title: string,
  body: string,
  data?: any
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: pushToken,
        sound: 'default',
        title,
        body,
        data: data || {},
        priority: 'default',
        channelId: 'default',
      }),
    });

    const result = await response.json();

    if (result.data && result.data.status === 'ok') {
      return { success: true };
    } else {
      return {
        success: false,
        error: result.data?.message || 'Unknown error sending notification',
      };
    }
  } catch (error: any) {
    console.error('Error sending Expo push notification:', error);
    return {
      success: false,
      error: error.message || 'Failed to send notification',
    };
  }
}

/**
 * POST /api/notifications/send
 * Send a push notification to a user
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { userId, title, body: message, data } = body;

    if (!userId || !title || !message) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, title, body' },
        { status: 400 }
      );
    }

    // Get user's push token
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('push_token, notification_preferences')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (!profile.push_token) {
      return NextResponse.json(
        { error: 'User has no push token registered' },
        { status: 400 }
      );
    }

    // Check notification preferences
    const prefs = (profile.notification_preferences as any) || {};
    // You can add preference checks here if needed

    // Determine if this is a web push token or Expo token
    let result: { success: boolean; error?: string };
    
    if (profile.push_token.startsWith('WebPushToken[')) {
      // Web push token - extract subscription JSON
      try {
        const tokenData = profile.push_token.replace('WebPushToken[', '').replace(']', '');
        // Use Buffer for Node.js (server-side)
        const subscriptionJson = JSON.parse(Buffer.from(tokenData, 'base64').toString('utf-8'));
        result = await sendWebPushNotification(subscriptionJson, title, message, data);
      } catch (error: any) {
        result = {
          success: false,
          error: `Invalid web push token format: ${error.message}`,
        };
      }
    } else {
      // Expo token (mobile: iOS/Android or Expo web)
      result = await sendExpoPushNotification(profile.push_token, title, message, data);
    }

    if (result.success) {
      return NextResponse.json({ success: true, message: 'Notification sent' });
    } else {
      return NextResponse.json(
        { error: result.error || 'Failed to send notification' },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error('Error in send notification endpoint:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

