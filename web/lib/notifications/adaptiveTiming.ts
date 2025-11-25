import { createClient } from '@/lib/supabase/client';

export async function calculateAdaptiveTiming(
  userId: string,
  taskName: string
): Promise<Date | null> {
  const supabase = createClient();

  // Get historical completion times for this task
  const { data: habitLogs } = await supabase
    .from('habit_logs')
    .select('completed_at')
    .eq('user_id', userId)
    .eq('task_name', taskName)
    .order('completed_at', { ascending: false })
    .limit(10);

  if (!habitLogs || habitLogs.length < 3) {
    // Not enough data, return null to use default time
    return null;
  }

  // Calculate average completion time
  const times = habitLogs
    .map((log) => {
      const date = new Date(log.completed_at);
      return date.getHours() * 60 + date.getMinutes(); // Convert to minutes since midnight
    })
    .filter((time) => !isNaN(time));

  if (times.length === 0) return null;

  const avgMinutes = times.reduce((sum, time) => sum + time, 0) / times.length;
  const hours = Math.floor(avgMinutes / 60);
  const minutes = Math.round(avgMinutes % 60);

  // Create date for today with the calculated time
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(hours, minutes, 0, 0);

  return tomorrow;
}

export function isWithinQuietHours(
  date: Date,
  quietHoursStart?: string | null,
  quietHoursEnd?: string | null
): boolean {
  if (!quietHoursStart || !quietHoursEnd) return false;

  const [startHour, startMin] = quietHoursStart.split(':').map(Number);
  const [endHour, endMin] = quietHoursEnd.split(':').map(Number);

  const notificationHour = date.getHours();
  const notificationMin = date.getMinutes();

  const notificationTime = notificationHour * 60 + notificationMin;
  const startTime = startHour * 60 + startMin;
  const endTime = endHour * 60 + endMin;

  // Handle quiet hours that span midnight
  if (startTime > endTime) {
    return notificationTime >= startTime || notificationTime <= endTime;
  }

  return notificationTime >= startTime && notificationTime <= endTime;
}

export function adjustForQuietHours(
  date: Date,
  quietHoursStart?: string | null,
  quietHoursEnd?: string | null
): Date {
  if (!isWithinQuietHours(date, quietHoursStart, quietHoursEnd)) {
    return date;
  }

  // Move notification to after quiet hours end
  if (quietHoursEnd) {
    const [endHour, endMin] = quietHoursEnd.split(':').map(Number);
    const adjusted = new Date(date);
    adjusted.setHours(endHour, endMin, 0, 0);
    return adjusted;
  }

  return date;
}

