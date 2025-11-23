/**
 * Web push notification registration for Next.js web app
 * Uses native browser Push API with VAPID keys (not Expo notifications)
 */

const VAPID_PUBLIC_KEY = 'BE4h8q16Flj0pvwT6MEKhZQ1XdAT3dfVB36szN-U5jAQPh9FkvN_-HkmDkaswXd25ODhiNZgMCcz71AsAnJ6NYc';

/**
 * Convert VAPID key from base64url to ArrayBuffer
 */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Register for web push notifications using native browser Push API
 * Returns a WebPushToken that can be used with web-push library
 */
export async function registerWebPushNotifications(): Promise<string | null> {
  if (typeof window === 'undefined') {
    console.log('Web push notifications only work in browser');
    return null;
  }

  // For Next.js web app, we use native browser Push API
  // Expo notifications require app.json configuration which Next.js doesn't have
  // So we skip Expo notifications and use native web push API directly

  if (!('serviceWorker' in navigator)) {
    console.log('Service workers not supported');
    return null;
  }

  if (!('PushManager' in window)) {
    console.log('Push notifications not supported');
    return null;
  }

  try {
    // Request notification permission
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.log('Notification permission denied');
      return null;
    }

    // Register service worker (required for web push)
    let registration: ServiceWorkerRegistration;
    try {
      registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });
      await navigator.serviceWorker.ready;
    } catch (swError) {
      console.error('Service worker registration failed:', swError);
      // Try to get existing registration
      registration = await navigator.serviceWorker.ready;
    }

    // Subscribe to push notifications
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
    });

    // For Expo Push API, we need to format the subscription as an Expo token
    // Expo expects web push tokens in a specific format
    const subscriptionJson = subscription.toJSON();
    
    if (!subscriptionJson.keys) {
      throw new Error('Subscription keys not available');
    }

    // Store the full subscription JSON as the token
    // We'll use this to send web push notifications directly via web-push library
    // Format: WebPushToken[base64encoded_subscription_json]
    const subscriptionJsonString = JSON.stringify(subscriptionJson);
    const tokenData = btoa(subscriptionJsonString);
    const webPushToken = `WebPushToken[${tokenData}]`;

    console.log('Web push token registered (native API):', webPushToken.substring(0, 50) + '...');
    return webPushToken;
  } catch (error: any) {
    console.error('Error registering web push notifications:', error);
    return null;
  }
}

/**
 * Check if web push notifications are supported
 */
export function isWebPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'serviceWorker' in navigator && 'PushManager' in window;
}

/**
 * Check notification permission status
 */
export async function getNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined') return 'default';
  return Notification.permission;
}

