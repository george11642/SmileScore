import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { supabase } from '../supabase/client';
import { getDefaultTimesForTask, parseTime } from './defaultTaskTimes';
import { normalizeTaskName, areTasksSimilar } from '../routines/taskNormalization';
import { getAdaptiveTimeForTask, detectMultiOccurrencePattern } from './adaptiveTiming';

const NOTIFICATION_IDS_KEY = '@smilescore_task_notification_ids';

type Task = {
  name: string;
  frequency?: 'daily' | 'every_other_day' | 'weekly' | 'custom';
  scheduled_time?: string;
  optional?: boolean;
};

type RoutineData = {
  id: string;
  name: string;
  tasks: Task[];
  days_of_week?: number[];
};

type NotificationPreferences = {
  enable_task_reminders?: boolean;
  quiet_hours_start?: string;
  quiet_hours_end?: string;
  adaptive_timing_enabled?: boolean;
};

/**
 * Check if a time falls within quiet hours
 */
function isInQuietHours(
  hours: number,
  minutes: number,
  quietHoursStart?: string,
  quietHoursEnd?: string
): boolean {
  if (!quietHoursStart || !quietHoursEnd) {
    return false;
  }

  const startTime = parseTime(quietHoursStart);
  const endTime = parseTime(quietHoursEnd);

  if (!startTime || !endTime) {
    return false;
  }

  const notificationMinutes = hours * 60 + minutes;
  const startMinutes = startTime.hours * 60 + startTime.minutes;
  const endMinutes = endTime.hours * 60 + endTime.minutes;

  // Handle quiet hours that span midnight (e.g., 22:00 to 08:00)
  if (startMinutes > endMinutes) {
    return notificationMinutes >= startMinutes || notificationMinutes < endMinutes;
  }

  return notificationMinutes >= startMinutes && notificationMinutes < endMinutes;
}

/**
 * Get notification preferences from user profile
 */
async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  try {
    const { data } = await supabase
      .from('profiles')
      .select('notification_preferences, quiet_hours_start, quiet_hours_end, adaptive_timing_enabled')
      .eq('id', userId)
      .single();

    if (!data) {
      return {
        enable_task_reminders: true,
        adaptive_timing_enabled: true, // Default to enabled
      };
    }

    const prefs = (data.notification_preferences as any) || {};
    return {
      enable_task_reminders: prefs.enable_task_reminders ?? true,
      quiet_hours_start: data.quiet_hours_start || '22:00',
      quiet_hours_end: data.quiet_hours_end || '08:00',
      adaptive_timing_enabled: data.adaptive_timing_enabled ?? true, // Default to enabled
    };
  } catch (error) {
    console.error('Error loading notification preferences:', error);
    return { 
      enable_task_reminders: true,
      adaptive_timing_enabled: true, // Default to enabled
    };
  }
}

/**
 * Load active routines for a user
 */
async function loadActiveRoutines(userId: string): Promise<RoutineData[]> {
  try {
    // First get user_routines with IDs
    const { data: userRoutines, error: userRoutinesError } = await supabase
      .from('user_routines')
      .select('id, routine_template_id, customized_tasks')
      .eq('user_id', userId)
      .eq('is_active', true);

    if (userRoutinesError || !userRoutines) {
      console.error('Error loading user routines:', userRoutinesError);
      return [];
    }

    // Then get routine templates for each
    const routines: RoutineData[] = [];
    for (const ur of userRoutines) {
      const customData = ur.customized_tasks || {};
      
      // If we have customized_tasks with tasks, use that
      if (customData.tasks && Array.isArray(customData.tasks) && customData.tasks.length > 0) {
        routines.push({
          id: ur.id,
          name: customData.name || 'My Routine',
          tasks: customData.tasks,
          days_of_week: customData.days_of_week || [0, 1, 2, 3, 4, 5, 6],
        });
        continue;
      }

      // Otherwise, fetch the template
      if (ur.routine_template_id) {
        const { data: template, error: templateError } = await supabase
          .from('routine_templates')
          .select('*')
          .eq('id', ur.routine_template_id)
          .single();

        if (templateError || !template) {
          console.error('Error loading template:', templateError);
          continue;
        }

        routines.push({
          id: ur.id,
          name: customData.name || template.name || 'My Routine',
          tasks: Array.isArray(template.tasks) ? template.tasks : [],
          days_of_week: customData.days_of_week || [0, 1, 2, 3, 4, 5, 6],
        });
      }
    }

    return routines;
  } catch (error) {
    console.error('Error loading routines:', error);
    return [];
  }
}

/**
 * Store notification IDs for later cancellation
 */
async function storeNotificationIds(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTIFICATION_IDS_KEY, JSON.stringify(ids));
  } catch (error) {
    console.error('Error storing notification IDs:', error);
  }
}

/**
 * Get stored notification IDs
 */
async function getStoredNotificationIds(): Promise<string[]> {
  try {
    const data = await AsyncStorage.getItem(NOTIFICATION_IDS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error getting notification IDs:', error);
    return [];
  }
}

/**
 * Cancel all existing task notifications
 */
export async function cancelTaskNotifications(): Promise<void> {
  try {
    // Skip on web - not supported
    if (Platform.OS === 'web') {
      return;
    }

    const storedIds = await getStoredNotificationIds();
    
    // Cancel all stored notifications
    for (const id of storedIds) {
      try {
        await Notifications.cancelScheduledNotificationAsync(id);
      } catch (error) {
        // Notification might not exist, continue
      }
    }

    // Clear stored IDs
    await AsyncStorage.removeItem(NOTIFICATION_IDS_KEY);
  } catch (error) {
    console.error('Error canceling notifications:', error);
  }
}

/**
 * Schedule a single task notification
 */
async function scheduleSingleTaskNotification(
  routineId: string,
  routineName: string,
  task: Task,
  time: string,
  preferences: NotificationPreferences,
  dayOfWeek?: number
): Promise<string | null> {
  // Skip on web - not supported
  if (Platform.OS === 'web') {
    return null;
  }

  const timeParts = parseTime(time);
  if (!timeParts) {
    console.warn(`Invalid time format: ${time}`);
    return null;
  }

  const { hours, minutes } = timeParts;

  // Check quiet hours
  if (
    isInQuietHours(
      hours,
      minutes,
      preferences.quiet_hours_start,
      preferences.quiet_hours_end
    )
  ) {
    console.log(`Skipping notification for ${task.name} at ${time} (quiet hours)`);
    return null;
  }

  // Build trigger
  // expo-notifications weekday: 1 = Sunday, 2 = Monday, ..., 7 = Saturday
  // days_of_week: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const trigger: Notifications.NotificationTriggerInput = dayOfWeek !== undefined
    ? {
        hour: hours,
        minute: minutes,
        repeats: true,
        weekday: (dayOfWeek + 1) as Notifications.Weekday, // Convert 0-6 to 1-7
      }
    : {
        hour: hours,
        minute: minutes,
        repeats: true,
      };

  // Build notification content
  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: task.name,
      body: `Time to ${task.name.toLowerCase()}!`,
      sound: true,
      badge: true,
      data: {
        routineId,
        routineName,
        taskName: task.name,
        type: 'task_reminder',
      },
    },
    trigger,
  });

  return notificationId;
}

/**
 * Schedule notifications for all active routine tasks
 */
export async function scheduleTaskNotifications(userId: string): Promise<void> {
  try {
    // Skip notification scheduling on web - not supported
    if (Platform.OS === 'web') {
      console.log('Notification scheduling not supported on web platform');
      return;
    }

    // Check notification permissions
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      console.log('Notification permissions not granted, skipping scheduling');
      return;
    }

    // Get preferences
    const preferences = await getNotificationPreferences(userId);
    if (!preferences.enable_task_reminders) {
      console.log('Task reminders disabled in preferences');
      await cancelTaskNotifications();
      return;
    }

    // Cancel existing notifications first
    await cancelTaskNotifications();

    // Load active routines
    const routines = await loadActiveRoutines(userId);
    if (routines.length === 0) {
      console.log('No active routines found');
      return;
    }

    const notificationIds: string[] = [];
    const scheduledTaskNames = new Set<string>(); // Track normalized task names to prevent duplicates

    // Schedule notifications for each routine task
    for (const routine of routines) {
      for (const task of routine.tasks) {
        // Skip optional tasks (can be enhanced later)
        if (task.optional) {
          continue;
        }

        // Check for duplicate notifications using normalized task names
        const normalizedTaskName = normalizeTaskName(task.name);
        const isDuplicate = Array.from(scheduledTaskNames).some((scheduledName) =>
          areTasksSimilar(normalizedTaskName, scheduledName)
        );

        if (isDuplicate) {
          console.log(`Skipping duplicate notification for task: ${task.name}`);
          continue;
        }

        scheduledTaskNames.add(normalizedTaskName);

        // Get times for this task using adaptive timing if enabled
        let times: string[] = [];
        
        if (task.scheduled_time) {
          // User explicitly set a time - always use it (highest priority)
          times = [task.scheduled_time];
        } else {
          // Check for multi-occurrence pattern (e.g., brush teeth AM/PM)
          const multiOccurrenceTimes = preferences.adaptive_timing_enabled
            ? await detectMultiOccurrencePattern(userId, task.name)
            : [];

          if (multiOccurrenceTimes.length > 0) {
            // Use learned multi-occurrence times
            times = multiOccurrenceTimes;
          } else {
            // Single occurrence - use adaptive timing or default
            const defaultTime = getDefaultTimesForTask(task.name)[0] || '09:00';
            const adaptiveTime = preferences.adaptive_timing_enabled
              ? await getAdaptiveTimeForTask(
                  userId,
                  task.name,
                  task.scheduled_time,
                  defaultTime,
                  true, // adaptive timing enabled
                  preferences.quiet_hours_start,
                  preferences.quiet_hours_end
                )
              : defaultTime;
            times = [adaptiveTime];
          }
        }

        // Schedule based on frequency
        if (task.frequency === 'weekly') {
          // Weekly tasks: schedule for each day in days_of_week
          const daysToSchedule = routine.days_of_week && routine.days_of_week.length > 0
            ? routine.days_of_week
            : [0]; // Default to Sunday if no days specified
          
          for (const dayOfWeek of daysToSchedule) {
            for (const time of times) {
              const id = await scheduleSingleTaskNotification(
                routine.id,
                routine.name,
                task,
                time,
                preferences,
                dayOfWeek
              );
              if (id) notificationIds.push(id);
            }
          }
        } else if (task.frequency === 'every_other_day') {
          // Every other day: schedule daily but we'll need to handle skipping
          // For now, schedule daily (can be enhanced later)
          for (const time of times) {
            const id = await scheduleSingleTaskNotification(
              routine.id,
              routine.name,
              task,
              time,
              preferences
            );
            if (id) notificationIds.push(id);
          }
        } else {
          // Daily (default)
          for (const time of times) {
            const id = await scheduleSingleTaskNotification(
              routine.id,
              routine.name,
              task,
              time,
              preferences
            );
            if (id) notificationIds.push(id);
          }
        }
      }
    }

    // Store notification IDs
    await storeNotificationIds(notificationIds);

    console.log(`Scheduled ${notificationIds.length} task notifications`);
  } catch (error) {
    console.error('Error scheduling task notifications:', error);
  }
}

