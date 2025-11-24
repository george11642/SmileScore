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
  
  console.log('toggleTaskCompletion called:', { userId, routineTemplateId, taskName, today });

  // Verify session is valid and user ID matches
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session) {
    console.error('No valid session for toggleTaskCompletion:', sessionError);
    return false;
  }
  
  // Use the session user ID to ensure RLS policy passes
  const authUserId = session.user.id;
  if (authUserId !== userId) {
    console.error('User ID mismatch:', { providedUserId: userId, authUserId });
    // Use auth user ID instead for RLS compliance
    userId = authUserId;
  }
  
  console.log('Session verified, auth user ID:', authUserId);

  // Check if already completed today - use maybeSingle to handle no rows gracefully
  const { data: existing, error: selectError } = await supabase
    .from('habit_logs')
    .select('id')
    .eq('user_id', userId)
    .eq('routine_template_id', routineTemplateId)
    .eq('task_name', taskName)
    .eq('date', today)
    .maybeSingle();

  console.log('Existing check result:', { existing, selectError });

  if (selectError) {
    console.error('Error checking existing task:', selectError);
  }

  if (existing) {
    // Remove completion
    console.log('Task exists, deleting...', existing.id);
    const { error: deleteError, count } = await supabase
      .from('habit_logs')
      .delete()
      .eq('user_id', userId)
      .eq('routine_template_id', routineTemplateId)
      .eq('task_name', taskName)
      .eq('date', today);
    
    console.log('Delete result:', { deleteError, count });
    
    if (deleteError) {
      console.error('Error deleting task:', deleteError);
      return false;
    }
    return true;
  } else {
    // Add completion with explicit timestamp for adaptive timing
    const completionTime = new Date().toISOString();
    console.log('Task does not exist, inserting...', { completionTime });
    
    const { data: insertedData, error: insertError } = await supabase
      .from('habit_logs')
      .insert({
        user_id: userId,
        routine_template_id: routineTemplateId,
        task_name: taskName,
        date: today,
        completed_at: completionTime,
      })
      .select('id')
      .single();

    console.log('Insert result:', { insertedData, insertError });

    // Handle race condition: if insert fails due to unique constraint,
    // another call likely created it. Verify it exists and treat as success.
    if (insertError) {
      console.error('Insert error:', insertError);
      
      // Check if it's a unique constraint violation (PostgreSQL error code 23505)
      const isUniqueViolation = 
        insertError.code === '23505' || 
        insertError.message?.includes('duplicate key') ||
        insertError.message?.includes('unique constraint');

      if (isUniqueViolation) {
        console.log('Unique constraint violation, checking if record exists...');
        // Verify the record exists now (created by concurrent call)
        const { data: verify } = await supabase
          .from('habit_logs')
          .select('id')
          .eq('user_id', userId)
          .eq('routine_template_id', routineTemplateId)
          .eq('task_name', taskName)
          .eq('date', today)
          .maybeSingle();
        
        console.log('Verify result:', verify);
        
        // If it exists, treat as success (race condition handled gracefully)
        if (verify) {
          return true;
        }
      }
      
      // For other errors, log and return false
      console.error('Error toggling task completion:', insertError);
      return false;
    }

    // Verify the insert actually created the record
    if (!insertedData) {
      console.error('Insert returned no data - record may not have been created');
      // Double check if it exists
      const { data: verifyInsert } = await supabase
        .from('habit_logs')
        .select('id')
        .eq('user_id', userId)
        .eq('routine_template_id', routineTemplateId)
        .eq('task_name', taskName)
        .eq('date', today)
        .maybeSingle();
      
      console.log('Verify insert result:', verifyInsert);
      return !!verifyInsert;
    }

    console.log('Task completion inserted successfully:', insertedData.id);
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

/**
 * Analytics Types
 */
export interface IndividualHabit {
  name: string;
  normalizedName: string;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
  totalCompletions: number;
  daysTracked: number;
}

export interface HabitImpact {
  habitName: string;
  normalizedName: string;
  completionRate: number;
  scoreCorrelation: number; // Points improvement when habit is completed
  impactLevel: 'high' | 'medium' | 'low' | 'neutral';
  description: string;
}

export interface HabitInsight {
  type: 'correlation' | 'completion' | 'streak' | 'pattern';
  title: string;
  description: string;
  habitName?: string;
}

export interface HabitCompletionHistory {
  date: string;
  completed: boolean;
}

/**
 * Extract unique habits from all user routines
 * Normalizes task names (removes custom routine prefixes, handles variations)
 */
export async function getIndividualHabits(userId: string): Promise<IndividualHabit[]> {
  try {
    // Get all habit logs for the user
    const { data: habitLogs, error } = await supabase
      .from('habit_logs')
      .select('task_name, date')
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (error || !habitLogs || habitLogs.length === 0) {
      return [];
    }

    // Normalize task names (remove custom routine prefixes, standardize variations)
    const normalizeTaskName = (taskName: string): string => {
      // Remove custom routine prefix if present
      let normalized = taskName.replace(/^custom_\w+:/, '');
      
      // Standardize common variations
      normalized = normalized.toLowerCase().trim();
      
      // Map common variations to standard names
      const variations: Record<string, string> = {
        'brush teeth': 'brush teeth',
        'brush': 'brush teeth',
        'brushing': 'brush teeth',
        'brush morning': 'brush teeth (morning)',
        'brush night': 'brush teeth (night)',
        'morning brush': 'brush teeth (morning)',
        'night brush': 'brush teeth (night)',
        'floss': 'floss',
        'flossing': 'floss',
        'mouthwash': 'mouthwash',
        'tongue cleaning': 'tongue cleaning',
        'tongue clean': 'tongue cleaning',
      };

      // Check for exact match or starts with
      for (const [variation, standard] of Object.entries(variations)) {
        if (normalized === variation || normalized.startsWith(variation)) {
          return standard;
        }
      }

      return normalized;
    };

    // Group by normalized name
    const habitMap = new Map<string, {
      name: string;
      normalizedName: string;
      dates: Set<string>;
      logs: Array<{ date: string }>;
    }>();

    habitLogs.forEach((log) => {
      const normalized = normalizeTaskName(log.task_name);
      const original = log.task_name;

      if (!habitMap.has(normalized)) {
        habitMap.set(normalized, {
          name: original,
          normalizedName: normalized,
          dates: new Set(),
          logs: [],
        });
      }

      const habit = habitMap.get(normalized)!;
      habit.dates.add(log.date);
      habit.logs.push({ date: log.date });
    });

    // Calculate stats for each habit
    const habits: IndividualHabit[] = [];
    const today = new Date();
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    for (const [normalizedName, data] of habitMap.entries()) {
      // Calculate completion rate (last 30 days)
      const recentLogs = data.logs.filter(log => {
        const logDate = new Date(log.date);
        return logDate >= thirtyDaysAgo;
      });
      const uniqueDays = new Set(recentLogs.map(log => log.date)).size;
      const completionRate = Math.round((uniqueDays / 30) * 100);

      // Calculate current streak
      const sortedDates = Array.from(data.dates).sort((a, b) => b.localeCompare(a));
      let currentStreak = 0;
      const todayStr = today.toISOString().split('T')[0];
      let checkDate = new Date(today);
      
      if (sortedDates.includes(todayStr)) {
        currentStreak = 1;
        checkDate.setDate(checkDate.getDate() - 1);
      }

      while (sortedDates.includes(checkDate.toISOString().split('T')[0])) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      }

      // Calculate longest streak
      let longestStreak = 0;
      let tempStreak = 0;
      let prevDate: Date | null = null;

      const sortedDatesAsc = sortedDates.sort((a, b) => a.localeCompare(b));
      for (const dateStr of sortedDatesAsc) {
        const logDate = new Date(dateStr);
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

      habits.push({
        name: data.name,
        normalizedName: data.normalizedName,
        completionRate,
        currentStreak,
        longestStreak,
        totalCompletions: data.dates.size,
        daysTracked: sortedDates.length > 0 
          ? Math.ceil((today.getTime() - new Date(sortedDates[sortedDates.length - 1]).getTime()) / (1000 * 60 * 60 * 24))
          : 0,
      });
    }

    return habits.sort((a, b) => b.completionRate - a.completionRate);
  } catch (error) {
    console.error('Error getting individual habits:', error);
    return [];
  }
}

/**
 * Get completion history for a specific habit over a number of days
 */
export async function getHabitCompletionHistory(
  userId: string,
  habitName: string,
  days: number = 30
): Promise<HabitCompletionHistory[]> {
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Get all habit logs for this habit (normalize name matching)
    const { data: habitLogs, error } = await supabase
      .from('habit_logs')
      .select('task_name, date')
      .eq('user_id', userId)
      .gte('date', startDate.toISOString().split('T')[0])
      .lte('date', endDate.toISOString().split('T')[0])
      .order('date', { ascending: true });

    if (error || !habitLogs) {
      return [];
    }

    // Normalize habit name for matching
    const normalizeTaskName = (taskName: string): string => {
      let normalized = taskName.replace(/^custom_\w+:/, '').toLowerCase().trim();
      const variations: Record<string, string> = {
        'brush teeth': 'brush teeth',
        'brush': 'brush teeth',
        'brush morning': 'brush teeth (morning)',
        'brush night': 'brush teeth (night)',
        'floss': 'floss',
        'mouthwash': 'mouthwash',
        'tongue cleaning': 'tongue cleaning',
      };
      for (const [variation, standard] of Object.entries(variations)) {
        if (normalized === variation || normalized.startsWith(variation)) {
          return standard;
        }
      }
      return normalized;
    };

    const normalizedHabitName = normalizeTaskName(habitName);
    const matchingLogs = habitLogs.filter(log => 
      normalizeTaskName(log.task_name) === normalizedHabitName
    );

    const completedDates = new Set(matchingLogs.map(log => log.date));

    // Generate history for all days in range
    const history: HabitCompletionHistory[] = [];
    const currentDate = new Date(startDate);
    
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];
      history.push({
        date: dateStr,
        completed: completedDates.has(dateStr),
      });
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return history;
  } catch (error) {
    console.error('Error getting habit completion history:', error);
    return [];
  }
}

/**
 * Calculate correlation between habit completion and score improvements
 */
export async function calculateHabitImpact(
  userId: string,
  habitName: string
): Promise<HabitImpact> {
  try {
    // Get analyses with scores
    const { data: analyses, error: analysesError } = await supabase
      .from('analyses')
      .select('score, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (analysesError || !analyses || analyses.length < 2) {
      return {
        habitName,
        normalizedName: habitName,
        completionRate: 0,
        scoreCorrelation: 0,
        impactLevel: 'neutral',
        description: 'Insufficient data to calculate impact',
      };
    }

    // Get habit completion history
    const history = await getHabitCompletionHistory(userId, habitName, 90);
    if (history.length === 0) {
      return {
        habitName,
        normalizedName: habitName,
        completionRate: 0,
        scoreCorrelation: 0,
        impactLevel: 'neutral',
        description: 'No completion data available',
      };
    }

    // Calculate completion rate
    const completedDays = history.filter(h => h.completed).length;
    const completionRate = Math.round((completedDays / history.length) * 100);

    // Calculate correlation: compare scores on days with vs without habit
    const analysisDates = new Set(
      analyses.map(a => new Date(a.created_at).toISOString().split('T')[0])
    );

    // Group analyses by periods with/without habit
    const periodsWithHabit: number[] = [];
    const periodsWithoutHabit: number[] = [];

    // For each analysis, check if habit was completed in the days leading up to it
    analyses.forEach((analysis, index) => {
      if (index === 0) return; // Skip first analysis (no baseline)

      const analysisDate = new Date(analysis.created_at);
      const daysBefore = 7; // Check 7 days before analysis
      const startCheck = new Date(analysisDate);
      startCheck.setDate(startCheck.getDate() - daysBefore);

      let habitCompleted = false;
      for (let i = 0; i < daysBefore; i++) {
        const checkDate = new Date(startCheck);
        checkDate.setDate(checkDate.getDate() + i);
        const dateStr = checkDate.toISOString().split('T')[0];
        const historyEntry = history.find(h => h.date === dateStr);
        if (historyEntry?.completed) {
          habitCompleted = true;
          break;
        }
      }

      const scoreChange = analysis.score - analyses[index - 1].score;
      
      if (habitCompleted) {
        periodsWithHabit.push(scoreChange);
      } else {
        periodsWithoutHabit.push(scoreChange);
      }
    });

    // Calculate average score change
    const avgWithHabit = periodsWithHabit.length > 0
      ? periodsWithHabit.reduce((sum, change) => sum + change, 0) / periodsWithHabit.length
      : 0;
    const avgWithoutHabit = periodsWithoutHabit.length > 0
      ? periodsWithoutHabit.reduce((sum, change) => sum + change, 0) / periodsWithoutHabit.length
      : 0;

    const scoreCorrelation = Math.round((avgWithHabit - avgWithoutHabit) * 10) / 10;

    // Determine impact level
    let impactLevel: 'high' | 'medium' | 'low' | 'neutral' = 'neutral';
    if (scoreCorrelation > 3) impactLevel = 'high';
    else if (scoreCorrelation > 1) impactLevel = 'medium';
    else if (scoreCorrelation > 0) impactLevel = 'low';

    let description = '';
    if (scoreCorrelation > 0) {
      description = `When you complete this habit, your scores improve by an average of ${Math.abs(scoreCorrelation).toFixed(1)} points`;
    } else if (scoreCorrelation < 0) {
      description = `Your scores are ${Math.abs(scoreCorrelation).toFixed(1)} points lower when this habit is skipped`;
    } else {
      description = 'No clear correlation with score changes yet';
    }

    return {
      habitName,
      normalizedName: habitName,
      completionRate,
      scoreCorrelation,
      impactLevel,
      description,
    };
  } catch (error) {
    console.error('Error calculating habit impact:', error);
    return {
      habitName,
      normalizedName: habitName,
      completionRate: 0,
      scoreCorrelation: 0,
      impactLevel: 'neutral',
      description: 'Error calculating impact',
    };
  }
}

/**
 * Generate personalized insights about habit effectiveness
 */
export async function getHabitInsights(userId: string): Promise<HabitInsight[]> {
  const insights: HabitInsight[] = [];

  try {
    // Get all habits
    const habits = await getIndividualHabits(userId);
    if (habits.length === 0) {
      return insights;
    }

    // Get analyses
    const { data: analyses } = await supabase
      .from('analyses')
      .select('score, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (!analyses || analyses.length < 2) {
      insights.push({
        type: 'pattern',
        title: 'Need More Data',
        description: 'Complete more analyses to see personalized insights about your habits',
      });
      return insights;
    }

    // Insight: Best performing habit
    const bestHabit = habits.reduce((best, current) => 
      current.completionRate > best.completionRate ? current : best
    );
    if (bestHabit.completionRate > 70) {
      insights.push({
        type: 'completion',
        title: 'Most Consistent Habit',
        description: `${bestHabit.normalizedName} has a ${bestHabit.completionRate}% completion rate - keep it up!`,
        habitName: bestHabit.normalizedName,
      });
    }

    // Insight: Longest streak
    const longestStreakHabit = habits.reduce((best, current) =>
      current.currentStreak > best.currentStreak ? current : best
    );
    if (longestStreakHabit.currentStreak >= 7) {
      insights.push({
        type: 'streak',
        title: 'Impressive Streak!',
        description: `You've completed ${longestStreakHabit.normalizedName} for ${longestStreakHabit.currentStreak} days in a row`,
        habitName: longestStreakHabit.normalizedName,
      });
    }

    // Insight: Score improvement correlation
    const recentScore = analyses[analyses.length - 1].score;
    const firstScore = analyses[0].score;
    const scoreImprovement = recentScore - firstScore;

    if (scoreImprovement > 5 && habits.length > 0) {
      const avgCompletion = habits.reduce((sum, h) => sum + h.completionRate, 0) / habits.length;
      if (avgCompletion > 60) {
        insights.push({
          type: 'correlation',
          title: 'Habits Are Working!',
          description: `Your score improved ${scoreImprovement} points since you started tracking. Your ${Math.round(avgCompletion)}% average completion rate is making a difference!`,
        });
      }
    }

    // Insight: Completion rate patterns
    const lowCompletionHabits = habits.filter(h => h.completionRate < 50);
    if (lowCompletionHabits.length > 0 && habits.length > 1) {
      insights.push({
        type: 'pattern',
        title: 'Room for Improvement',
        description: `${lowCompletionHabits.length} habit${lowCompletionHabits.length > 1 ? 's' : ''} have completion rates below 50%. Focus on building consistency.`,
      });
    }

    return insights;
  } catch (error) {
    console.error('Error generating habit insights:', error);
    return insights;
  }
}

