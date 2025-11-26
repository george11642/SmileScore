import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from '../supabase/client';

// Configure notification handler for foreground notifications
// This controls how notifications appear when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Re-export notification handler utilities for convenience
export { 
  setupNotificationListeners, 
  cleanupNotificationListeners,
  setNotificationNavigationRef,
  handleInitialNotification 
} from './notificationHandler';

/**
 * Register for push notifications and get the Expo push token
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  let token: string | null = null;

  // Configure Android notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  // Request permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Failed to get push token for push notification!');
    return null;
  }

  try {
    // Get push token - works for iOS, Android, and Web (with VAPID key configured)
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EXPO_PUBLIC_PROJECT_ID || '3be10a48-4c85-4d9e-be3a-5d596a7848a0',
    });
    token = tokenData.data;
    console.log('Push token registered successfully:', Platform.OS, token.substring(0, 20) + '...');
  } catch (error: any) {
    // On web, if VAPID key is not configured, skip silently
    // The Next.js web app uses native browser Push API instead
    if (Platform.OS === 'web') {
      console.log('Expo push notifications not available on web. Use native web push API for Next.js app.');
      return null;
    }
    console.error('Error getting push token:', error);
    return null;
  }

  return token;
}

/**
 * Save push token to user's profile in Supabase
 */
export async function savePushTokenToProfile(token: string, userId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('profiles')
      .update({ push_token: token })
      .eq('id', userId);

    if (error) {
      console.error('Error saving push token:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error saving push token:', error);
    return false;
  }
}

/**
 * Initialize push notifications for the current user
 * Call this when the app starts or when user logs in
 */
export async function initializePushNotifications(userId: string): Promise<string | null> {
  const token = await registerForPushNotificationsAsync();
  
  if (token) {
    await savePushTokenToProfile(token, userId);
    return token;
  }

  return null;
}

