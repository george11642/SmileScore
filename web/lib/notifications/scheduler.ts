import { createClient } from '@/lib/supabase/server';

export type NotificationType =
  | 'task_reminder'
  | 'streak_reminder'
  | 'analysis_reminder'
  | 'motivational'
  | 'milestone';

export async function scheduleTaskReminder(
  userId: string,
  taskName: string,
  scheduledTime: Date
): Promise<string | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('scheduled_notifications')
    .insert({
      user_id: userId,
      notification_type: 'task_reminder',
      scheduled_time: scheduledTime.toISOString(),
      task_name: taskName,
      status: 'pending',
    })
    .select()
    .single();

  if (error) {
    console.error('Error scheduling task reminder:', error);
    return null;
  }

  return data.id;
}

export async function scheduleStreakReminder(
  userId: string,
  scheduledTime: Date,
  streakDays: number
): Promise<string | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('scheduled_notifications')
    .insert({
      user_id: userId,
      notification_type: 'streak_reminder',
      scheduled_time: scheduledTime.toISOString(),
      status: 'pending',
    })
    .select()
    .single();

  if (error) {
    console.error('Error scheduling streak reminder:', error);
    return null;
  }

  return data.id;
}

export async function scheduleAnalysisReminder(userId: string, scheduledTime: Date): Promise<string | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('scheduled_notifications')
    .insert({
      user_id: userId,
      notification_type: 'analysis_reminder',
      scheduled_time: scheduledTime.toISOString(),
      status: 'pending',
    })
    .select()
    .single();

  if (error) {
    console.error('Error scheduling analysis reminder:', error);
    return null;
  }

  return data.id;
}

export async function getPendingNotifications(): Promise<any[]> {
  const supabase = await createClient();

  const now = new Date();
  const { data, error } = await supabase
    .from('scheduled_notifications')
    .select('*, profiles:user_id(push_token, notification_preferences, quiet_hours_start, quiet_hours_end)')
    .eq('status', 'pending')
    .lte('scheduled_time', now.toISOString());

  if (error) {
    console.error('Error fetching pending notifications:', error);
    return [];
  }

  return data || [];
}

export async function markNotificationSent(notificationId: string): Promise<void> {
  const supabase = await createClient();

  await supabase
    .from('scheduled_notifications')
    .update({ status: 'sent', sent_at: new Date().toISOString() })
    .eq('id', notificationId);
}

