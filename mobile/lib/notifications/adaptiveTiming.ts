import { supabase } from '../supabase/client';
import { getDefaultTimesForTask, parseTime } from './defaultTaskTimes';

/**
 * Completion time data for analysis
 */
type CompletionTimeData = {
  completed_at: string;
  date: string;
};

/**
 * Analyze completion patterns and calculate optimal notification time
 * Uses statistical analysis to find the best time to remind users
 */
export async function calculateOptimalNotificationTime(
  userId: string,
  taskName: string,
  defaultTime: string,
  quietHoursStart?: string,
  quietHoursEnd?: string
): Promise<string> {
  try {
    // Get completion history (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const { data: completions, error } = await supabase
      .from('habit_logs')
      .select('completed_at, date')
      .eq('user_id', userId)
      .eq('task_name', taskName)
      .gte('completed_at', thirtyDaysAgo.toISOString())
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false });

    if (error) {
      console.error('Error fetching completion history:', error);
      return defaultTime;
    }

    if (!completions || completions.length < 5) {
      // Not enough data (need at least 5 completions for reliable pattern)
      return defaultTime;
    }

    // Extract completion times and convert to minutes since midnight
    const completionMinutes = completions
      .map((c) => {
        const date = new Date(c.completed_at);
        return date.getHours() * 60 + date.getMinutes();
      })
      .filter((m) => m !== null && m !== undefined);

    if (completionMinutes.length < 5) {
      return defaultTime;
    }

    // Remove outliers (beyond 2 standard deviations)
    const mean = completionMinutes.reduce((a, b) => a + b, 0) / completionMinutes.length;
    const variance = completionMinutes.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / completionMinutes.length;
    const stdDev = Math.sqrt(variance);
    
    const filteredMinutes = completionMinutes.filter(
      (m) => Math.abs(m - mean) <= 2 * stdDev
    );

    if (filteredMinutes.length < 3) {
      // Too many outliers, use default
      return defaultTime;
    }

    // Calculate median (more robust to outliers than mean)
    const sorted = [...filteredMinutes].sort((a, b) => a - b);
    const medianMinutes = sorted.length % 2 === 0
      ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
      : sorted[Math.floor(sorted.length / 2)];

    // Subtract 5-15 minutes for "reminder buffer" (remind slightly before typical completion)
    // Use 10 minutes as default buffer, but adjust based on consistency
    const consistency = stdDev < 30 ? 10 : 15; // More consistent = smaller buffer
    const notificationMinutes = Math.max(0, medianMinutes - consistency);

    // Round to nearest 15-minute interval for cleaner notifications
    const roundedMinutes = Math.round(notificationMinutes / 15) * 15;
    
    // Convert back to hours and minutes
    const hours = Math.floor(roundedMinutes / 60) % 24;
    const minutes = roundedMinutes % 60;

    // Format as HH:MM
    const learnedTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

    // Check if learned time is in quiet hours
    if (isInQuietHours(hours, minutes, quietHoursStart, quietHoursEnd)) {
      // If learned time is in quiet hours, adjust to just before quiet hours start
      if (quietHoursStart) {
        const quietStart = parseTime(quietHoursStart);
        if (quietStart) {
          // Set notification 5 minutes before quiet hours start
          const quietStartMinutes = quietStart.hours * 60 + quietStart.minutes;
          const adjustedMinutes = quietStartMinutes - 5;
          const adjHours = Math.floor(adjustedMinutes / 60) % 24;
          const adjMins = adjustedMinutes % 60;
          return `${String(adjHours).padStart(2, '0')}:${String(adjMins).padStart(2, '0')}`;
        }
      }
      // Fallback to default if we can't adjust
      return defaultTime;
    }

    return learnedTime;
  } catch (error) {
    console.error('Error calculating optimal notification time:', error);
    return defaultTime;
  }
}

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
 * Get adaptive time for a task, considering user's completion patterns
 * Priority: 1) User-set scheduled_time, 2) Adaptive learned time, 3) Default time
 */
export async function getAdaptiveTimeForTask(
  userId: string,
  taskName: string,
  userScheduledTime: string | undefined,
  defaultTime: string,
  adaptiveTimingEnabled: boolean,
  quietHoursStart?: string,
  quietHoursEnd?: string
): Promise<string> {
  // Priority 1: User explicitly set a time - always use it
  if (userScheduledTime) {
    return userScheduledTime;
  }

  // Priority 2: Adaptive timing (if enabled)
  if (adaptiveTimingEnabled) {
    const learnedTime = await calculateOptimalNotificationTime(
      userId,
      taskName,
      defaultTime,
      quietHoursStart,
      quietHoursEnd
    );
    return learnedTime;
  }

  // Priority 3: Default time
  return defaultTime;
}

/**
 * Detect if a task is completed multiple times per day
 * Returns array of typical completion times (e.g., ['08:00', '20:00'] for morning/evening)
 */
export async function detectMultiOccurrencePattern(
  userId: string,
  taskName: string
): Promise<string[]> {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: completions } = await supabase
      .from('habit_logs')
      .select('completed_at, date')
      .eq('user_id', userId)
      .eq('task_name', taskName)
      .gte('completed_at', thirtyDaysAgo.toISOString())
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false });

    if (!completions || completions.length < 10) {
      return []; // Not enough data
    }

    // Group completions by date
    const completionsByDate: { [date: string]: Date[] } = {};
    completions.forEach((c) => {
      const date = c.date;
      if (!completionsByDate[date]) {
        completionsByDate[date] = [];
      }
      completionsByDate[date].push(new Date(c.completed_at));
    });

    // Count how many days have multiple completions
    const multiCompletionDays = Object.values(completionsByDate).filter(
      (dayCompletions) => dayCompletions.length > 1
    ).length;

    // If more than 50% of days have multiple completions, it's a multi-occurrence task
    if (multiCompletionDays / Object.keys(completionsByDate).length < 0.5) {
      return []; // Not a multi-occurrence pattern
    }

    // Separate AM and PM completions
    const amCompletions: number[] = [];
    const pmCompletions: number[] = [];

    completions.forEach((c) => {
      const date = new Date(c.completed_at);
      const minutes = date.getHours() * 60 + date.getMinutes();
      if (date.getHours() < 12) {
        amCompletions.push(minutes);
      } else {
        pmCompletions.push(minutes);
      }
    });

    const times: string[] = [];

    // Calculate optimal AM time
    if (amCompletions.length >= 5) {
      const amSorted = [...amCompletions].sort((a, b) => a - b);
      const amMedian = amSorted.length % 2 === 0
        ? (amSorted[amSorted.length / 2 - 1] + amSorted[amSorted.length / 2]) / 2
        : amSorted[Math.floor(amSorted.length / 2)];
      const amHours = Math.floor(amMedian / 60);
      const amMins = Math.round((amMedian % 60) / 15) * 15;
      times.push(`${String(amHours).padStart(2, '0')}:${String(amMins).padStart(2, '0')}`);
    }

    // Calculate optimal PM time
    if (pmCompletions.length >= 5) {
      const pmSorted = [...pmCompletions].sort((a, b) => a - b);
      const pmMedian = pmSorted.length % 2 === 0
        ? (pmSorted[pmSorted.length / 2 - 1] + pmSorted[pmSorted.length / 2]) / 2
        : pmSorted[Math.floor(pmSorted.length / 2)];
      const pmHours = Math.floor(pmMedian / 60);
      const pmMins = Math.round((pmMedian % 60) / 15) * 15;
      times.push(`${String(pmHours).padStart(2, '0')}:${String(pmMins).padStart(2, '0')}`);
    }

    return times;
  } catch (error) {
    console.error('Error detecting multi-occurrence pattern:', error);
    return [];
  }
}

