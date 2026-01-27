import * as Notifications from 'expo-notifications';
import * as Linking from 'expo-linking';

/**
 * Request notification permission with custom primer flow
 * Shows a primer UI before the system dialog to improve permission grant rate
 */
export async function requestNotificationPermissionWithPrimer(options: {
  showPrimer: (onAccept: () => void, onDecline: () => void) => void;
}): Promise<boolean> {
  // Check current permission status
  const currentStatus = await checkNotificationPermission();

  // If already granted, return true immediately
  if (currentStatus === 'granted') {
    return true;
  }

  // If permanently denied, cannot ask again
  if (currentStatus === 'denied') {
    return false;
  }

  // Status is undetermined - show primer before system dialog
  return new Promise((resolve) => {
    options.showPrimer(
      // On accept: request system permission
      async () => {
        try {
          const { status } = await Notifications.requestPermissionsAsync();
          const granted = status === 'granted';
          resolve(granted);
        } catch (error) {
          console.error('[permissionFlow] Error requesting permission:', error);
          resolve(false);
        }
      },
      // On decline: don't request, just return false
      () => {
        resolve(false);
      }
    );
  });
}

/**
 * Check current notification permission status
 * Maps Expo's complex status to simpler values
 */
export async function checkNotificationPermission(): Promise<
  'granted' | 'denied' | 'undetermined'
> {
  try {
    const { status } = await Notifications.getPermissionsAsync();

    if (status === 'granted') {
      return 'granted';
    } else if (status === 'denied') {
      return 'denied';
    } else {
      // 'undetermined' or any other status means we can ask
      return 'undetermined';
    }
  } catch (error) {
    console.error('[permissionFlow] Error checking permission:', error);
    return 'undetermined';
  }
}

/**
 * Open device settings for notification permissions
 * Used when permission is denied and user wants to enable it manually
 */
export async function openNotificationSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch (error) {
    console.error('[permissionFlow] Error opening settings:', error);
  }
}
