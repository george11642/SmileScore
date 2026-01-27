// Expo Push API utilities for Edge Functions
// Used by send-push-notification edge function

export interface ExpoPushMessage {
  to: string;
  sound?: 'default' | null;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  ttl?: number;
  expiration?: number;
  priority?: 'default' | 'normal' | 'high';
  channelId?: string;
}

export interface ExpoPushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: {
    error?: 'DeviceNotRegistered' | 'MessageTooBig' | 'MessageRateExceeded' | 'InvalidCredentials' | 'ExpoError';
  };
}

export interface ExpoPushResponse {
  data: ExpoPushTicket[];
}

/**
 * Send push notification via Expo Push API
 * @param message - The push message to send
 * @param accessToken - Expo access token for authentication
 * @returns The push ticket response
 */
export async function sendExpoPushNotification(
  message: ExpoPushMessage,
  accessToken: string
): Promise<ExpoPushResponse> {
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify(message),
  });

  if (!response.ok) {
    throw new Error(`Expo Push API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Get notification content based on notification type
 */
export function getNotificationContent(
  notificationType: string,
  taskName?: string
): { title: string; body: string } {
  switch (notificationType) {
    case 'task_reminder':
      return {
        title: 'Time for your routine!',
        body: taskName ? `Time to ${taskName.toLowerCase()}` : 'Check your oral care routine',
      };
    case 'streak_reminder':
      return {
        title: 'Your streak is at risk!',
        body: 'Complete a smile check today to keep your streak going',
      };
    case 'analysis_reminder':
      return {
        title: 'Time for your smile check!',
        body: 'Track your progress with a new analysis',
      };
    case 'motivational':
      return {
        title: 'We miss your smile!',
        body: 'Come back and see how your oral health is progressing',
      };
    case 'milestone':
      return {
        title: 'Milestone reached!',
        body: taskName || 'You\'ve hit a new streak milestone! Keep it up!',
      };
    default:
      return {
        title: 'SmileScore',
        body: 'Open SmileScore to see more',
      };
  }
}

/**
 * Check if push ticket indicates token is no longer valid
 */
export function isDeviceNotRegistered(ticket: ExpoPushTicket): boolean {
  return ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered';
}
