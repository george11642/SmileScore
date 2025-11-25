import { createClient } from '@/lib/supabase/client';

export async function calculateStreaks(
  userId: string,
  routineTemplateId: string,
  taskName: string
): Promise<{
  currentStreak: number;
  longestStreak: number;
  lastCompletedDate: string | null;
}> {
  const supabase = createClient();

  // Get all completions for this task
  const { data: logs } = await supabase
    .from('habit_logs')
    .select('date')
    .eq('user_id', userId)
    .eq('routine_template_id', routineTemplateId)
    .eq('task_name', taskName)
    .order('date', { ascending: false });

  if (!logs || logs.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedDate: null,
    };
  }

  // Calculate current streak
  let currentStreak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let checkDate = new Date(today);
  let foundToday = false;

  // Check if completed today
  const todayStr = today.toISOString().split('T')[0];
  if (logs.some((log) => log.date === todayStr)) {
    foundToday = true;
    currentStreak = 1;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // Count consecutive days backwards
  const logDates = new Set(logs.map((log) => log.date));
  while (logDates.has(checkDate.toISOString().split('T')[0])) {
    currentStreak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // Calculate longest streak
  let longestStreak = 0;
  let tempStreak = 0;
  let prevDate: Date | null = null;

  const sortedLogs = [...logs].sort((a, b) => a.date.localeCompare(b.date));

  for (const log of sortedLogs) {
    const logDate = new Date(log.date);
    if (prevDate) {
      const daysDiff = Math.floor(
        (logDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysDiff === 1) {
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    } else {
      tempStreak = 1;
    }
    prevDate = logDate;
  }
  longestStreak = Math.max(longestStreak, tempStreak);

  return {
    currentStreak,
    longestStreak,
    lastCompletedDate: logs[0]?.date || null,
  };
}

export async function getOverallStreak(userId: string): Promise<number> {
  const supabase = createClient();

  // Get all active routines
  const { data: routines } = await supabase
    .from('user_routines')
    .select('routine_template_id')
    .eq('user_id', userId)
    .eq('is_active', true);

  if (!routines || routines.length === 0) {
    return 0;
  }

  // Get all unique tasks
  const { data: templates } = await supabase
    .from('routine_templates')
    .select('id, tasks')
    .in(
      'id',
      routines.map((r) => r.routine_template_id)
    );

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split('T')[0];

  // Check if all tasks completed today
  let allCompleted = true;
  for (const template of templates || []) {
    if (!Array.isArray(template.tasks)) continue;
    for (const task of template.tasks) {
      if (task.optional) continue;

      const { count } = await supabase
        .from('habit_logs')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('routine_template_id', template.id)
        .eq('task_name', task.name)
        .eq('date', todayStr);

      if (!count || count === 0) {
        allCompleted = false;
        break;
      }
    }
    if (!allCompleted) break;
  }

  if (!allCompleted) {
    return 0; // Streak broken if not all tasks completed today
  }

  // Count consecutive days where all tasks completed
  let streak = 1;
  let checkDate = new Date(today);
  checkDate.setDate(checkDate.getDate() - 1);

  while (true) {
    const checkDateStr = checkDate.toISOString().split('T')[0];
    let dayCompleted = true;

    for (const template of templates || []) {
      if (!Array.isArray(template.tasks)) continue;
      for (const task of template.tasks) {
        if (task.optional) continue;

        const { count } = await supabase
          .from('habit_logs')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('routine_template_id', template.id)
          .eq('task_name', task.name)
          .eq('date', checkDateStr);

        if (!count || count === 0) {
          dayCompleted = false;
          break;
        }
      }
      if (!dayCompleted) break;
    }

    if (!dayCompleted) break;

    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return streak;
}

