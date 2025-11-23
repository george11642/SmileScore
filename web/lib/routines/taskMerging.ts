import { createAdminClient } from '@/lib/supabase/admin';
import { normalizeTaskName, areTasksSimilar, getCanonicalTaskName } from './taskNormalization';

type Task = {
  name: string;
  frequency?: 'daily' | 'every_other_day' | 'weekly' | 'custom';
  scheduled_time?: string;
  optional?: boolean;
};

type RoutineTemplate = {
  id: string;
  name: string;
  tasks: Task[];
};

/**
 * Merges new tasks into an existing routine template
 * Skips tasks that are similar to existing ones, adds unique tasks
 */
export async function mergeTasksIntoExistingRoutine(
  userId: string,
  newTasks: Task[],
  routineType: 'daily' | 'weekly'
): Promise<{ routineId: string; addedTasks: number; skippedTasks: number }> {
  const adminSupabase = createAdminClient();

  // Find existing routine of the same type
  const { data: existingRoutines } = await adminSupabase
    .from('user_routines')
    .select('routine_template_id, routine_template:routine_templates(*)')
    .eq('user_id', userId)
    .eq('is_active', true);

  if (!existingRoutines || existingRoutines.length === 0) {
    throw new Error('No existing routine found to merge into');
  }

  // Find routine with matching type based on task frequency
  let targetRoutine: any = null;
  for (const ur of existingRoutines) {
    const template = (ur.routine_template as unknown) as RoutineTemplate;
    if (!template || !Array.isArray(template.tasks)) continue;

    // Check if routine matches type (daily routines have daily tasks, weekly have weekly)
    const hasMatchingType = template.tasks.some(
      (t) => (routineType === 'daily' && t.frequency === 'daily') ||
             (routineType === 'weekly' && t.frequency === 'weekly')
    );

    if (hasMatchingType) {
      targetRoutine = template;
      break;
    }
  }

  // If no matching routine found, use the first one
  if (!targetRoutine && existingRoutines.length > 0) {
    targetRoutine = existingRoutines[0].routine_template;
  }

  if (!targetRoutine) {
    throw new Error('No suitable routine found to merge into');
  }

  const existingTasks = Array.isArray(targetRoutine.tasks) ? targetRoutine.tasks : [];
  const existingTaskNames = existingTasks.map((t: Task) => normalizeTaskName(t.name));

  // Filter out tasks that are similar to existing ones
  const tasksToAdd: Task[] = [];
  const skippedTasks: string[] = [];

  for (const newTask of newTasks) {
    const normalizedNewName = normalizeTaskName(newTask.name);
    const isDuplicate = existingTaskNames.some((existingName: string) =>
      areTasksSimilar(normalizedNewName, existingName)
    );

    if (isDuplicate) {
      skippedTasks.push(newTask.name);
    } else {
      tasksToAdd.push(newTask);
    }
  }

  // If no new tasks to add, return early
  if (tasksToAdd.length === 0) {
    return {
      routineId: targetRoutine.id,
      addedTasks: 0,
      skippedTasks: skippedTasks.length,
    };
  }

  // Merge tasks into existing routine
  const mergedTasks = [...existingTasks, ...tasksToAdd];

  // Update the routine template
  const { error: updateError } = await adminSupabase
    .from('routine_templates')
    .update({ tasks: mergedTasks })
    .eq('id', targetRoutine.id);

  if (updateError) {
    throw new Error(`Failed to update routine: ${updateError.message}`);
  }

  return {
    routineId: targetRoutine.id,
    addedTasks: tasksToAdd.length,
    skippedTasks: skippedTasks.length,
  };
}

/**
 * Deduplicates tasks by removing similar ones, keeping the most descriptive name
 */
export function deduplicateTasks(newTasks: Task[], existingTasks: Task[] = []): Task[] {
  // Normalize all existing task names
  const existingNormalized = new Set(
    existingTasks.map((t) => normalizeTaskName(t.name))
  );

  // Group new tasks by normalized name
  const taskGroups = new Map<string, Task[]>();
  
  for (const task of newTasks) {
    const normalized = normalizeTaskName(task.name);
    
    // Skip if similar task already exists
    let isDuplicate = false;
    for (const existingNormalizedName of existingNormalized) {
      if (areTasksSimilar(normalized, existingNormalizedName)) {
        isDuplicate = true;
        break;
      }
    }
    
    if (isDuplicate) continue;

    // Group by normalized name
    if (!taskGroups.has(normalized)) {
      taskGroups.set(normalized, []);
    }
    taskGroups.get(normalized)!.push(task);
  }

  // For each group, keep the most canonical task
  const uniqueTasks: Task[] = [];
  for (const [normalized, tasks] of taskGroups.entries()) {
    if (tasks.length === 1) {
      uniqueTasks.push(tasks[0]);
    } else {
      // Multiple tasks with same normalized name - pick the best one
      const names = tasks.map((t) => t.name);
      const canonicalName = getCanonicalTaskName(names);
      
      // Find the task with the canonical name, or use the first one
      const canonicalTask = tasks.find((t) => t.name === canonicalName) || tasks[0];
      
      // Merge properties: keep scheduled_time if set, keep required if any is required
      const mergedTask: Task = {
        name: canonicalName,
        frequency: canonicalTask.frequency || 'daily',
        scheduled_time: tasks.find((t) => t.scheduled_time)?.scheduled_time || canonicalTask.scheduled_time,
        optional: tasks.every((t) => t.optional !== false) ? true : false,
      };
      
      uniqueTasks.push(mergedTask);
    }
  }

  return uniqueTasks;
}

