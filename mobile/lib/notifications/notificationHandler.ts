import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { NavigationContainerRef } from '@react-navigation/native';

// Store navigation ref for use in notification handler
let navigationRef: NavigationContainerRef<any> | null = null;

/**
 * Set the navigation reference for notification handling
 * Call this from App.tsx after NavigationContainer is mounted
 */
export function setNotificationNavigationRef(ref: NavigationContainerRef<any> | null) {
  navigationRef = ref;
}

/**
 * Get the current navigation ref
 */
export function getNotificationNavigationRef(): NavigationContainerRef<any> | null {
  return navigationRef;
}

/**
 * Handle notification response (when user taps on a notification)
 * Navigate to the appropriate screen based on notification type
 */
export function handleNotificationResponse(response: Notifications.NotificationResponse) {
  console.log('📱 [NotificationHandler] Notification tapped:', response);
  
  const data = response.notification.request.content.data;
  const notificationType = data?.type as string;
  const notificationId = data?.notificationId as string;
  
  console.log('📱 [NotificationHandler] Notification data:', { notificationType, notificationId, data });
  
  if (!navigationRef) {
    console.warn('📱 [NotificationHandler] Navigation ref not set, cannot navigate');
    return;
  }
  
  // Navigate based on notification type
  switch (notificationType) {
    case 'task_reminder':
      // Navigate to Routines tab to complete the task
      console.log('📱 [NotificationHandler] Navigating to Routines');
      navigationRef.navigate('MainTabs', { screen: 'Routines' });
      break;
      
    case 'streak_reminder':
      // Navigate to Habits tab to maintain streak
      console.log('📱 [NotificationHandler] Navigating to Habits');
      navigationRef.navigate('MainTabs', { screen: 'Habits' });
      break;
      
    case 'analysis_reminder':
      // Navigate to Camera to take a new analysis
      console.log('📱 [NotificationHandler] Navigating to Camera');
      navigationRef.navigate('Camera');
      break;
      
    case 'motivational':
      // Navigate to Dashboard for overview
      console.log('📱 [NotificationHandler] Navigating to Dashboard');
      navigationRef.navigate('MainTabs', { screen: 'Dashboard' });
      break;
      
    case 'milestone':
      // Navigate to Achievements to see the milestone
      console.log('📱 [NotificationHandler] Navigating to Achievements');
      navigationRef.navigate('Achievements');
      break;
      
    default:
      // Default: navigate to Dashboard
      console.log('📱 [NotificationHandler] Unknown type, navigating to Dashboard');
      navigationRef.navigate('MainTabs', { screen: 'Dashboard' });
      break;
  }
}

// Subscription reference for cleanup
let notificationResponseSubscription: Notifications.Subscription | null = null;
let notificationReceivedSubscription: Notifications.Subscription | null = null;

/**
 * Set up notification listeners
 * Call this once when the app starts
 */
export function setupNotificationListeners() {
  console.log('📱 [NotificationHandler] Setting up notification listeners');
  
  // Clean up any existing subscriptions
  cleanupNotificationListeners();
  
  // Listener for when a notification is received while app is in foreground
  notificationReceivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
    console.log('📱 [NotificationHandler] Notification received in foreground:', notification);
    // You can add custom handling here, like showing an in-app alert
    // The notification will still show as a banner/alert based on setNotificationHandler config
  });
  
  // Listener for when user taps on a notification
  notificationResponseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
    console.log('📱 [NotificationHandler] Notification response received');
    handleNotificationResponse(response);
  });
  
  console.log('📱 [NotificationHandler] Notification listeners set up successfully');
}

/**
 * Clean up notification listeners
 * Call this when the app is unmounting or user logs out
 */
export function cleanupNotificationListeners() {
  if (notificationResponseSubscription) {
    notificationResponseSubscription.remove();
    notificationResponseSubscription = null;
  }
  if (notificationReceivedSubscription) {
    notificationReceivedSubscription.remove();
    notificationReceivedSubscription = null;
  }
  console.log('📱 [NotificationHandler] Notification listeners cleaned up');
}

/**
 * Check if app was opened from a notification
 * Call this on app start to handle cold start from notification tap
 */
export async function checkInitialNotification(): Promise<Notifications.NotificationResponse | null> {
  // Notifications not available on web
  if (Platform.OS === 'web') {
    return null;
  }
  
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    if (response) {
      console.log('📱 [NotificationHandler] App opened from notification:', response);
      return response;
    }
  } catch (error) {
    console.error('📱 [NotificationHandler] Error checking initial notification:', error);
  }
  return null;
}

/**
 * Handle initial notification if app was opened from a notification tap
 * Call this after navigation is ready
 */
export async function handleInitialNotification() {
  // Skip on web - notifications not available
  if (Platform.OS === 'web') {
    return;
  }
  
  const response = await checkInitialNotification();
  if (response) {
    // Small delay to ensure navigation is fully ready
    setTimeout(() => {
      handleNotificationResponse(response);
    }, 500);
  }
}

