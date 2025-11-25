import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getPendingNotifications, markNotificationSent } from '@/lib/notifications/scheduler';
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
 * Generate notification title and body based on type
 */
function generateNotificationContent(
  notificationType: string,
  taskName?: string
): { title: string; body: string } {
  switch (notificationType) {
    case 'task_reminder':
      return {
        title: 'Time for your routine!',
        body: taskName
          ? `Don't forget to ${taskName.toLowerCase()}`
          : "It's time to complete your daily routine",
      };
    case 'streak_reminder':
      return {
        title: 'Keep your streak going! 🔥',
        body: "You're doing great! Don't break your streak - complete today's tasks",
      };
    case 'analysis_reminder':
      return {
        title: 'Time for your monthly check-in',
        body: "Track your progress with a new SmileScore analysis",
      };
    case 'motivational':
      return {
        title: 'You got this! 💪',
        body: "Keep up the great work with your oral hygiene routine",
      };
    case 'milestone':
      return {
        title: 'Congratulations! 🎉',
        body: "You've reached a new milestone!",
      };
    default:
      return {
        title: 'SmileScore Reminder',
        body: "Don't forget to complete your daily routine",
      };
  }
}

/**
 * GET /api/notifications/process
 * Process pending notifications and send them
 * This endpoint supports both GET (for Vercel cron) and POST
 * This should be called by a cron job or scheduled task
 */
export async function GET(request: NextRequest) {
  // Vercel cron jobs send GET requests, so handle them the same as POST
  return handleProcessRequest(request);
}

/**
 * POST /api/notifications/process
 * Process pending notifications and send them
 * This endpoint supports both GET (for Vercel cron) and POST
 * This should be called by a cron job or scheduled task
 */
export async function POST(request: NextRequest) {
  return handleProcessRequest(request);
}

async function handleProcessRequest(request: NextRequest) {
  try {
    // Verify this is called from a trusted source (e.g., cron job with secret)
    const authHeader = request.headers.get('authorization');
    const expectedSecret = process.env.CRON_SECRET;

    if (expectedSecret && authHeader !== `Bearer ${expectedSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = await createClient();
    const pendingNotifications = await getPendingNotifications();

    const results = {
      processed: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
    };

    for (const notification of pendingNotifications) {
      results.processed++;

      const profile = notification.profiles;
      if (!profile || !profile.push_token) {
        console.log(`Skipping notification ${notification.id}: no push token`);
        results.skipped++;
        continue;
      }

      // Check quiet hours
      if (profile.quiet_hours_start && profile.quiet_hours_end) {
        const now = new Date();
        const currentTime = now.toTimeString().slice(0, 5); // HH:MM format
        const quietStart = profile.quiet_hours_start;
        const quietEnd = profile.quiet_hours_end;

        // Handle quiet hours that span midnight
        if (quietStart > quietEnd) {
          // Quiet hours span midnight (e.g., 22:00 to 08:00)
          if (currentTime >= quietStart || currentTime < quietEnd) {
            console.log(`Skipping notification ${notification.id}: quiet hours`);
            results.skipped++;
            continue;
          }
        } else {
          // Normal quiet hours (e.g., 22:00 to 08:00)
          if (currentTime >= quietStart && currentTime < quietEnd) {
            console.log(`Skipping notification ${notification.id}: quiet hours`);
            results.skipped++;
            continue;
          }
        }
      }

      // Check notification preferences
      const prefs = (profile.notification_preferences as any) || {};
      const notificationType = notification.notification_type;

      if (
        (notificationType === 'task_reminder' && prefs.enable_task_reminders === false) ||
        (notificationType === 'streak_reminder' && prefs.enable_streak_reminders === false) ||
        (notificationType === 'analysis_reminder' && prefs.enable_analysis_reminders === false)
      ) {
        console.log(`Skipping notification ${notification.id}: user preference disabled`);
        results.skipped++;
        // Mark as sent to avoid retrying
        await markNotificationSent(notification.id);
        continue;
      }

      // Generate notification content
      const { title, body } = generateNotificationContent(
        notificationType,
        notification.task_name || undefined
      );

      // Determine if this is a web push token or Expo token and send accordingly
      let result: { success: boolean; error?: string };
      
      if (profile.push_token.startsWith('WebPushToken[')) {
        // Web push token - extract subscription JSON
        try {
          const tokenData = profile.push_token.replace('WebPushToken[', '').replace(']', '');
          const subscriptionJson = JSON.parse(Buffer.from(tokenData, 'base64').toString('utf-8'));
          result = await sendWebPushNotification(subscriptionJson, title, body, {
            notificationId: notification.id,
            type: notificationType,
          });
        } catch (error: any) {
          result = {
            success: false,
            error: `Invalid web push token format: ${error.message}`,
          };
        }
      } else {
        // Expo token (mobile: iOS/Android or Expo web)
        result = await sendExpoPushNotification(profile.push_token, title, body, {
          notificationId: notification.id,
          type: notificationType,
        });
      }

      if (result.success) {
        await markNotificationSent(notification.id);
        results.sent++;
      } else {
        // Mark as failed
        await supabase
          .from('scheduled_notifications')
          .update({
            status: 'failed',
            error_message: result.error,
          })
          .eq('id', notification.id);
        results.failed++;
        console.error(`Failed to send notification ${notification.id}:`, result.error);
      }
    }

    return NextResponse.json({
      success: true,
      results,
    });
  } catch (error: any) {
    console.error('Error processing notifications:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

