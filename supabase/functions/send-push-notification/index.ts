// Send Push Notification Edge Function
// Triggered by: Database webhook on scheduled_notifications INSERT
// Purpose: Deliver push notifications via Expo Push API

import { createServiceClient } from '../_shared/supabase.ts';
import { createErrorResponse, handleError } from '../_shared/errors.ts';
import { corsHeaders } from '../_shared/cors.ts';
import {
  sendExpoPushNotification,
  getNotificationContent,
  isDeviceNotRegistered,
  type ExpoPushMessage,
} from '../_shared/expo-push.ts';

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  record: {
    id: string;
    user_id: string;
    notification_type: string;
    scheduled_time: string;
    task_name?: string;
    status: string;
  };
  schema: string;
  old_record: null | Record<string, unknown>;
}

const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN');

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Only accept POST (webhook trigger)
    if (req.method !== 'POST') {
      return createErrorResponse('Method not allowed', 405);
    }

    // Verify Expo access token is configured
    if (!EXPO_ACCESS_TOKEN) {
      console.error('[SendPush] EXPO_ACCESS_TOKEN not configured');
      return createErrorResponse('Push notification service not configured', 500);
    }

    // Parse webhook payload
    const payload: WebhookPayload = await req.json();
    console.log('[SendPush] Received webhook:', {
      type: payload.type,
      table: payload.table,
      recordId: payload.record?.id,
      userId: payload.record?.user_id,
      notificationType: payload.record?.notification_type,
    });

    // Only process INSERT events on scheduled_notifications
    if (payload.type !== 'INSERT' || payload.table !== 'scheduled_notifications') {
      console.log('[SendPush] Ignoring non-INSERT event or wrong table');
      return new Response(JSON.stringify({ status: 'ignored' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Skip if notification is not pending
    if (payload.record.status !== 'pending') {
      console.log('[SendPush] Notification status is not pending:', payload.record.status);
      return new Response(JSON.stringify({ status: 'skipped' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const notificationId = payload.record.id;
    const userId = payload.record.user_id;

    // Create service client for database operations (bypasses RLS)
    const supabase = createServiceClient();

    // Get user's push token
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', userId)
      .single();

    if (profileError || !profile?.push_token) {
      console.log('[SendPush] No push token found for user:', userId);
      await supabase
        .from('scheduled_notifications')
        .update({
          status: 'failed',
          error_message: 'No push token registered for user',
        })
        .eq('id', notificationId);
      return new Response(JSON.stringify({ status: 'no_token' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Build notification content
    const { title, body } = getNotificationContent(
      payload.record.notification_type,
      payload.record.task_name
    );

    const message: ExpoPushMessage = {
      to: profile.push_token,
      sound: 'default',
      title,
      body,
      data: {
        notificationId: notificationId,
        type: payload.record.notification_type,
        taskName: payload.record.task_name,
      },
      priority: 'high',
    };

    console.log('[SendPush] Sending notification:', {
      notificationId,
      type: payload.record.notification_type,
      tokenPrefix: profile.push_token.substring(0, 25) + '...',
    });

    // Send via Expo Push API
    const result = await sendExpoPushNotification(message, EXPO_ACCESS_TOKEN);
    const ticket = result.data[0];

    console.log('[SendPush] Expo API response:', ticket);

    if (ticket.status === 'ok') {
      // Success - update notification status
      await supabase
        .from('scheduled_notifications')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
        })
        .eq('id', notificationId);

      console.log('[SendPush] Notification sent successfully:', notificationId);
      return new Response(JSON.stringify({ status: 'sent', ticketId: ticket.id }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } else {
      // Error - check if device unregistered
      if (isDeviceNotRegistered(ticket)) {
        console.log('[SendPush] Device not registered, removing token for user:', userId);
        // Remove invalid token from profile
        await supabase
          .from('profiles')
          .update({ push_token: null })
          .eq('id', userId);
      }

      // Mark notification as failed
      await supabase
        .from('scheduled_notifications')
        .update({
          status: 'failed',
          error_message: ticket.message || ticket.details?.error || 'Unknown error',
        })
        .eq('id', notificationId);

      console.log('[SendPush] Notification failed:', ticket.message || ticket.details?.error);
      return new Response(JSON.stringify({ status: 'failed', error: ticket.message }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  } catch (error) {
    console.error('[SendPush] Unexpected error:', error);
    const message = handleError(error);
    return createErrorResponse(message, 500);
  }
});
