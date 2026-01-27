import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../supabase/client';

// Constants for daily reminder storage and identification
const DAILY_REMINDER_KEY = '@daily_reminder_time';
const DAILY_REMINDER_NOTIFICATION_ID = 'daily-care-reminder';

export interface DailyReminderSettings {
  hour: number;
  minute: number;
  enabled: boolean;
}

/**
 * Schedule a daily care reminder at the specified time
 * Cancels any existing daily reminders before scheduling new one
 *
 * @param hour - Hour in 24-hour format (0-23)
 * @param minute - Minute (0-59)
 * @param userId - Optional user ID to sync to profile
 */
export async function scheduleDailyCareReminder(
  hour: number,
  minute: number,
  userId?: string
): Promise<void> {
  // Cancel existing daily reminders first
  await cancelDailyCareReminder(userId, false);

  try {
    // Schedule new daily reminder
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Time for your routine!",
        body: "Complete your daily oral care routine to maintain your streak",
        data: { type: 'daily_care_reminder' },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      } as Notifications.DailyTriggerInput,
    });

    // Save to AsyncStorage
    const settings: DailyReminderSettings = { hour, minute, enabled: true };
    await AsyncStorage.setItem(DAILY_REMINDER_KEY, JSON.stringify(settings));

    // Sync to Supabase profile if user ID provided
    if (userId) {
      await syncToProfile(userId, settings);
    }

    console.log(`[DailyReminder] Scheduled for ${hour}:${String(minute).padStart(2, '0')}`);
  } catch (error) {
    console.error('[DailyReminder] Error scheduling notification:', error);
    throw error;
  }
}

/**
 * Cancel all daily care reminders
 *
 * @param userId - Optional user ID to sync to profile
 * @param updateStorage - Whether to update AsyncStorage (default true)
 */
export async function cancelDailyCareReminder(
  userId?: string,
  updateStorage: boolean = true
): Promise<void> {
  try {
    // Get all scheduled notifications
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    // Filter for daily care reminders
    const dailyReminders = scheduled.filter(
      (notification) => notification.content.data?.type === 'daily_care_reminder'
    );

    // Cancel each daily reminder
    for (const reminder of dailyReminders) {
      await Notifications.cancelScheduledNotificationAsync(reminder.identifier);
    }

    if (updateStorage) {
      // Read existing settings to preserve hour/minute
      const existing = await getDailyReminderTime();

      // Update AsyncStorage with enabled: false
      const settings: DailyReminderSettings = existing
        ? { ...existing, enabled: false }
        : { hour: 9, minute: 0, enabled: false };

      await AsyncStorage.setItem(DAILY_REMINDER_KEY, JSON.stringify(settings));

      // Sync to Supabase profile if user ID provided
      if (userId) {
        await syncToProfile(userId, settings);
      }
    }

    console.log(`[DailyReminder] Cancelled ${dailyReminders.length} daily reminders`);
  } catch (error) {
    console.error('[DailyReminder] Error cancelling notifications:', error);
    throw error;
  }
}

/**
 * Get the current daily reminder time settings
 *
 * @returns Settings object or null if not set
 */
export async function getDailyReminderTime(): Promise<DailyReminderSettings | null> {
  try {
    const settingsJson = await AsyncStorage.getItem(DAILY_REMINDER_KEY);

    if (!settingsJson) {
      return null;
    }

    const settings: DailyReminderSettings = JSON.parse(settingsJson);
    return settings;
  } catch (error) {
    console.error('[DailyReminder] Error reading settings:', error);
    return null;
  }
}

/**
 * Initialize daily reminder from user's profile on app launch
 * Restores reminder if it was previously enabled
 *
 * @param userId - User ID to fetch profile from
 */
export async function initDailyReminderFromProfile(userId: string): Promise<void> {
  try {
    // Fetch notification preferences from profile
    const { data, error } = await supabase
      .from('profiles')
      .select('notification_preferences')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('[DailyReminder] Error fetching profile:', error);
      return;
    }

    const prefs = data?.notification_preferences as any;
    const dailyReminder = prefs?.daily_reminder as DailyReminderSettings | undefined;

    if (dailyReminder && dailyReminder.enabled) {
      // Schedule the reminder from profile data
      await scheduleDailyCareReminder(
        dailyReminder.hour,
        dailyReminder.minute,
        userId
      );

      console.log('[DailyReminder] Restored from profile:', dailyReminder);
    }
  } catch (error) {
    console.error('[DailyReminder] Error initializing from profile:', error);
  }
}

/**
 * Sync daily reminder settings to Supabase profile
 *
 * @param userId - User ID
 * @param settings - Reminder settings to sync
 */
async function syncToProfile(userId: string, settings: DailyReminderSettings): Promise<void> {
  try {
    // Fetch current notification preferences
    const { data: profile } = await supabase
      .from('profiles')
      .select('notification_preferences')
      .eq('id', userId)
      .single();

    const currentPrefs = (profile?.notification_preferences as any) || {};

    // Update with daily reminder settings
    const updatedPrefs = {
      ...currentPrefs,
      daily_reminder: settings,
    };

    // Save back to profile
    const { error } = await supabase
      .from('profiles')
      .update({ notification_preferences: updatedPrefs })
      .eq('id', userId);

    if (error) {
      console.error('[DailyReminder] Error syncing to profile:', error);
    } else {
      console.log('[DailyReminder] Synced to profile');
    }
  } catch (error) {
    console.error('[DailyReminder] Error syncing to profile:', error);
  }
}
