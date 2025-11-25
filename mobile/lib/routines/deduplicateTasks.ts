import { supabase } from '../supabase/client';
import { normalizeTaskName, areTasksSimilar, getCanonicalTaskName } from './taskNormalization';

export type Task = {
  name: string;
  frequency?: 'daily' | 'every_other_day' | 'weekly' | 'custom';
  scheduled_time?: string;
  optional?: boolean;
};

export type RoutineWithTasks = {
  id: string;
  name: string;
  tasks: Task[];
};

export type DuplicateGroup = {
  normalizedName: string;
  canonicalName: string;
  tasks: Array<{
    task: Task;
    routineId: string;
    routineName: string;
  }>;
};

/**
 * Finds duplicate/similar tasks across routines
 */
export function findDuplicateTasks(routines: RoutineWithTasks[]): DuplicateGroup[] {
  const taskMap = new Map<string, DuplicateGroup>();

  // Group tasks by normalized name
  for (const routine of routines) {
    if (!Array.isArray(routine.tasks)) continue;

    for (const task of routine.tasks) {
      const normalized = normalizeTaskName(task.name);

      if (!taskMap.has(normalized)) {
        const canonicalName = getCanonicalTaskName([task.name]);
        taskMap.set(normalized, {
          normalizedName: normalized,
          canonicalName,
          tasks: [],
        });
      }

      taskMap.get(normalized)!.tasks.push({
        task,
        routineId: routine.id,
        routineName: routine.name,
      });
    }
  }

  // Filter to only return groups with duplicates (2+ tasks)
  const duplicates: DuplicateGroup[] = [];
  for (const group of taskMap.values()) {
    if (group.tasks.length > 1) {
      // Update canonical name based on all task names in group
      const allNames = group.tasks.map((t) => t.task.name);
      group.canonicalName = getCanonicalTaskName(allNames);
      duplicates.push(group);
    }
  }

  return duplicates;
}

/**
 * Merges duplicate tasks, keeping the canonical name and updating all routines
 */
export async function mergeDuplicateTasks(
  userId: string,
  duplicateGroups: DuplicateGroup[]
): Promise<{ merged: number; updated: number }> {
  let mergedCount = 0;
  let updatedRoutines = new Set<string>();

  for (const group of duplicateGroups) {
    // Get all unique routine IDs that need updating
    const routineIds = [...new Set(group.tasks.map((t) => t.routineId))];

    for (const routineId of routineIds) {
      // Load the routine
      const { data: userRoutine } = await supabase
        .from('user_routines')
        .select('routine_template_id, routine_template:routine_templates(*), customized_tasks')
        .eq('id', routineId)
        .eq('user_id', userId)
        .single();

      if (!userRoutine) continue;

      const template = (userRoutine as any).routine_template;
      const customData = (userRoutine as any).customized_tasks || {};
      const tasks = customData.tasks || template?.tasks || [];

      // Find tasks in this routine that match the duplicate group
      const tasksToMerge = group.tasks
        .filter((t) => t.routineId === routineId)
        .map((t) => t.task);

      if (tasksToMerge.length <= 1) continue;

      // Merge: keep canonical name, preserve best properties
      const mergedTask: Task = {
        name: group.canonicalName,
        frequency: tasksToMerge.find((t) => t.frequency)?.frequency || 'daily',
        scheduled_time: tasksToMerge.find((t) => t.scheduled_time)?.scheduled_time,
        optional: tasksToMerge.every((t) => t.optional !== false) ? true : false,
      };

      // Remove old tasks and add merged one
      const normalizedGroupName = group.normalizedName;
      const updatedTasks = tasks
        .filter((t: Task) => {
          const normalized = normalizeTaskName(t.name);
          return normalized !== normalizedGroupName;
        })
        .concat(mergedTask);

      // Update customized_tasks
      const updatedCustomData = {
        ...customData,
        tasks: updatedTasks,
      };

      const { error } = await supabase
        .from('user_routines')
        .update({ customized_tasks: updatedCustomData })
        .eq('id', routineId)
        .eq('user_id', userId);

      if (!error) {
        mergedCount += tasksToMerge.length - 1; // Number of duplicates merged
        updatedRoutines.add(routineId);
      }
    }
  }

  return {
    merged: mergedCount,
    updated: updatedRoutines.size,
  };
}

