import { supabase } from '../supabase/client';

export interface TaskStreak {
  task_name: string;
  routine_template_id: string;
  currentStreak: number;
  longestStreak: number;
}

/**
 * Toggle task completion for today
 */
export async function toggleTaskCompletion(
  userId: string,
  routineTemplateId: string,
  taskName: string
): Promise<boolean> {
  const today = new Date().toISOString().split('T')[0];

  // Check if already completed today
  const { data: existing } = await supabase
    .from('habit_logs')
    .select('id')
    .eq('user_id', userId)
    .eq('routine_template_id', routineTemplateId)
    .eq('task_name', taskName)
    .eq('date', today)
    .single();

  if (existing) {
    // Remove completion
    const { error } = await supabase
      .from('habit_logs')
      .delete()
      .eq('user_id', userId)
      .eq('routine_template_id', routineTemplateId)
      .eq('task_name', taskName)
      .eq('date', today);
    return !error;
  } else {
    // Add completion with explicit timestamp for adaptive timing
    const completionTime = new Date().toISOString();
    const { error } = await supabase.from('habit_logs').insert({
      user_id: userId,
      routine_template_id: routineTemplateId,
      task_name: taskName,
      date: today,
      completed_at: completionTime,
    });

    // Handle race condition: if insert fails due to unique constraint,
    // another call likely created it. Verify it exists and treat as success.
    if (error) {
      // Check if it's a unique constraint violation (PostgreSQL error code 23505)
      const isUniqueViolation = 
        error.code === '23505' || 
        error.message?.includes('duplicate key') ||
        error.message?.includes('unique constraint');

      if (isUniqueViolation) {
        // Verify the record exists now (created by concurrent call)
        const { data: verify } = await supabase
          .from('habit_logs')
          .select('id')
          .eq('user_id', userId)
          .eq('routine_template_id', routineTemplateId)
          .eq('task_name', taskName)
          .eq('date', today)
          .single();
        
        // If it exists, treat as success (race condition handled gracefully)
        if (verify) {
          return true;
        }
      }
      
      // For other errors, log and return false
      console.error('Error toggling task completion:', error);
      return false;
    }

    return true;
  }
}

/**
 * Get today's completed tasks
 */
export async function getTodayCompletedTasks(userId: string): Promise<
  Array<{
    routine_template_id: string;
    task_name: string;
  }>
> {
  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('habit_logs')
    .select('routine_template_id, task_name')
    .eq('user_id', userId)
    .eq('date', today);

  if (error) {
    console.error('Error fetching today\'s tasks:', error);
    return [];
  }

  return data || [];
}

/**
 * Check if a task is completed today
 */
export async function isTaskCompletedToday(
  userId: string,
  routineTemplateId: string,
  taskName: string
): Promise<boolean> {
  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('habit_logs')
    .select('id')
    .eq('user_id', userId)
    .eq('routine_template_id', routineTemplateId)
    .eq('task_name', taskName)
    .eq('date', today)
    .single();

  return !error && !!data;
}

/**
 * Calculate streaks for a specific task
 */
export async function calculateTaskStreak(
  userId: string,
  routineTemplateId: string,
  taskName: string
): Promise<TaskStreak> {
  // Get all completions for this task
  const { data: logs, error } = await supabase
    .from('habit_logs')
    .select('date')
    .eq('user_id', userId)
    .eq('routine_template_id', routineTemplateId)
    .eq('task_name', taskName)
    .order('date', { ascending: false });

  if (error || !logs || logs.length === 0) {
    return {
      task_name: taskName,
      routine_template_id: routineTemplateId,
      currentStreak: 0,
      longestStreak: 0,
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
    task_name: taskName,
    routine_template_id: routineTemplateId,
    currentStreak,
    longestStreak,
  };
}

/**
 * Get completion percentage for today
 */
export async function getTodayCompletionPercentage(
  userId: string,
  routines: Array<{
    id: string;
    tasks: Array<{ name: string; optional?: boolean }>;
  }>
): Promise<number> {
  const totalTasks = routines.reduce(
    (sum, routine) => sum + routine.tasks.filter((t) => !t.optional).length,
    0
  );

  if (totalTasks === 0) return 0;

  const today = new Date().toISOString().split('T')[0];
  let completedTasks = 0;

  for (const routine of routines) {
    const routineTemplateId = (routine as any).routine_template_id || routine.id;
    const isCustomRoutine = (routine as any)?.is_custom;
    const customRoutineId = (routine as any)?.custom_routine_id;
    
    for (const task of routine.tasks) {
      if (task.optional) continue;

      // For custom routines, prefix task name with custom_routine_id to match stored format
      const taskNameForLog = isCustomRoutine && customRoutineId 
        ? `custom_${customRoutineId}:${task.name}`
        : task.name;

      const { count } = await supabase
        .from('habit_logs')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('routine_template_id', routineTemplateId)
        .eq('task_name', taskNameForLog)
        .eq('date', today);

      if (count && count > 0) {
        completedTasks++;
      }
    }
  }

  return totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
}

/**
 * Get overall streak (consecutive days where all tasks completed)
 */
export async function getOverallStreak(
  userId: string,
  routines: Array<{
    id: string;
    tasks: Array<{ name: string; optional?: boolean }>;
  }>
): Promise<number> {
  if (routines.length === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split('T')[0];

  // Helper function to get task name for log query (handles custom routine prefix)
  const getTaskNameForLog = (routine: any, taskName: string): string => {
    const isCustomRoutine = routine?.is_custom;
    const customRoutineId = routine?.custom_routine_id;
    return isCustomRoutine && customRoutineId 
      ? `custom_${customRoutineId}:${taskName}`
      : taskName;
  };

  // Check if all tasks completed today
  let allCompleted = true;
  for (const routine of routines) {
    const routineTemplateId = (routine as any).routine_template_id || routine.id;
    for (const task of routine.tasks) {
      if (task.optional) continue;

      const taskNameForLog = getTaskNameForLog(routine, task.name);

      const { count } = await supabase
        .from('habit_logs')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('routine_template_id', routineTemplateId)
        .eq('task_name', taskNameForLog)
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

    for (const routine of routines) {
      const routineTemplateId = (routine as any).routine_template_id || routine.id;
      for (const task of routine.tasks) {
        if (task.optional) continue;

        const taskNameForLog = getTaskNameForLog(routine, task.name);

        const { count } = await supabase
          .from('habit_logs')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('routine_template_id', routineTemplateId)
          .eq('task_name', taskNameForLog)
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

