import { supabase } from '../supabase/client';
import { normalizeTaskName, areTasksSimilar, getCanonicalTaskName } from './taskNormalization';

export type Task = {
  name: string;
  frequency?: 'daily' | 'every_other_day' | 'weekly' | 'custom';
  scheduled_time?: string;
  optional?: boolean;
};

export type RoutineCleanupResult = {
  routinesUpdated: number;
  tasksMerged: number;
  duplicatesFound: Array<{
    routineName: string;
    tasks: string[];
    mergedInto: string;
  }>;
};

/**
 * Automatically cleans up duplicate tasks within a single routine
 */
export async function cleanupRoutineDuplicates(
  userId: string,
  userRoutineId: string
): Promise<RoutineCleanupResult> {
  const result: RoutineCleanupResult = {
    routinesUpdated: 0,
    tasksMerged: 0,
    duplicatesFound: [],
  };

  try {
    // Load the routine
    const { data: userRoutine } = await supabase
      .from('user_routines')
      .select('routine_template_id, routine_template:routine_templates(*), customized_tasks')
      .eq('id', userRoutineId)
      .eq('user_id', userId)
      .single();

    if (!userRoutine) {
      return result;
    }

    const template = (userRoutine as any).routine_template;
    const customized = (userRoutine as any).customized_tasks;
    
    // Get current tasks
    let tasks: Task[] = template?.tasks || [];
    if (customized) {
      if (Array.isArray(customized)) {
        tasks = customized;
      } else if (customized.tasks && Array.isArray(customized.tasks)) {
        tasks = customized.tasks;
      }
    }

    if (tasks.length === 0) {
      return result;
    }

    // Group tasks by similarity (using areTasksSimilar for fuzzy matching)
    const taskGroups: Array<{ key: string; tasks: Task[] }> = [];
    
    for (const task of tasks) {
      if (!task.name) continue;
      
      // Try to find an existing group where this task is similar
      let foundGroup = false;
      for (const group of taskGroups) {
        // Check if this task is similar to any task in the group
        const isSimilar = group.tasks.some(existingTask => 
          areTasksSimilar(task.name, existingTask.name)
        );
        
        if (isSimilar) {
          group.tasks.push(task);
          foundGroup = true;
          break;
        }
      }
      
      // If no similar group found, create a new group
      if (!foundGroup) {
        const normalized = normalizeTaskName(task.name);
        taskGroups.push({
          key: normalized,
          tasks: [task]
        });
      }
    }

    // Find duplicates and merge them
    const mergedTasks: Task[] = [];
    const duplicates: Array<{ tasks: string[]; mergedInto: string }> = [];

    for (const group of taskGroups) {
      if (group.tasks.length > 1) {
        // Duplicate/similar tasks found - merge them
        const allNames = group.tasks.map(t => t.name);
        const canonicalName = getCanonicalTaskName(allNames);
        
        // Merge properties: keep the best of each
        const mergedTask: Task = {
          name: canonicalName,
          frequency: group.tasks.find(t => t.frequency)?.frequency || 'daily',
          scheduled_time: group.tasks.find(t => t.scheduled_time)?.scheduled_time,
          optional: group.tasks.every(t => t.optional !== false) ? true : false,
        };

        mergedTasks.push(mergedTask);
        duplicates.push({
          tasks: allNames,
          mergedInto: canonicalName,
        });
        result.tasksMerged += group.tasks.length - 1;
      } else {
        // No duplicate - keep as is
        mergedTasks.push(group.tasks[0]);
      }
    }

    // Only update if there were duplicates
    if (duplicates.length > 0) {
      // Update customized_tasks
      const { error } = await supabase
        .from('user_routines')
        .update({ customized_tasks: mergedTasks })
        .eq('id', userRoutineId)
        .eq('user_id', userId);

      if (!error) {
        result.routinesUpdated = 1;
        result.duplicatesFound = [{
          routineName: template?.name || 'My Routine',
          tasks: duplicates.flatMap(d => d.tasks),
          mergedInto: duplicates.map(d => d.mergedInto).join(', '),
        }];
      }
    }

    return result;
  } catch (error) {
    console.error('Error cleaning up routine duplicates:', error);
    return result;
  }
}

/**
 * Clean up duplicate tasks in a custom routine
 */
async function cleanupCustomRoutineDuplicates(
  userId: string,
  customRoutineId: string
): Promise<RoutineCleanupResult> {
  const result: RoutineCleanupResult = {
    routinesUpdated: 0,
    tasksMerged: 0,
    duplicatesFound: [],
  };

  try {
    // Load the custom routine
    const { data: customRoutine } = await supabase
      .from('custom_routines')
      .select('id, name, tasks')
      .eq('id', customRoutineId)
      .eq('user_id', userId)
      .eq('is_active', true)
      .single();

    if (!customRoutine) {
      return result;
    }

    let tasks: Task[] = [];
    
    // Handle different task formats
    if (Array.isArray(customRoutine.tasks)) {
      tasks = customRoutine.tasks;
    } else if (customRoutine.tasks && typeof customRoutine.tasks === 'object') {
      // Try to extract tasks from object format
      if (Array.isArray((customRoutine.tasks as any).tasks)) {
        tasks = (customRoutine.tasks as any).tasks;
      }
    }

    if (tasks.length === 0) {
      return result;
    }

    // Filter out invalid tasks
    tasks = tasks.filter(task => task && task.name && typeof task.name === 'string');

    if (tasks.length === 0) {
      return result;
    }

    // Group tasks by similarity (using areTasksSimilar for fuzzy matching)
    const taskGroups: Array<{ key: string; tasks: Task[] }> = [];
    console.log(`Processing ${tasks.length} tasks for routine ${customRoutine.name}`);
    
    for (const task of tasks) {
      if (!task.name) continue;
      
      // Try to find an existing group where this task is similar
      let foundGroup = false;
      for (const group of taskGroups) {
        // Check if this task is similar to any task in the group
        const isSimilar = group.tasks.some(existingTask => 
          areTasksSimilar(task.name, existingTask.name)
        );
        
        if (isSimilar) {
          group.tasks.push(task);
          foundGroup = true;
          console.log(`Task "${task.name}" is similar to "${group.tasks[0].name}" - grouping together`);
          break;
        }
      }
      
      // If no similar group found, create a new group
      if (!foundGroup) {
        const normalized = normalizeTaskName(task.name);
        taskGroups.push({
          key: normalized,
          tasks: [task]
        });
        console.log(`Task "${task.name}" -> normalized: "${normalized}" - new group`);
      }
    }
    
    console.log(`Found ${taskGroups.length} unique task groups (after similarity matching)`);

    // Find duplicates and merge them
    const mergedTasks: Task[] = [];
    const duplicates: Array<{ tasks: string[]; mergedInto: string }> = [];

    for (const group of taskGroups) {
      if (group.tasks.length > 1) {
        // Duplicate/similar tasks found - merge them
        const allNames = group.tasks.map(t => t.name);
        const canonicalName = getCanonicalTaskName(allNames);
        console.log(`Merging ${group.tasks.length} similar tasks:`, allNames, `-> "${canonicalName}"`);
        
        // Merge properties: keep the best of each
        const mergedTask: Task = {
          name: canonicalName,
          frequency: group.tasks.find(t => t.frequency)?.frequency || 'daily',
          scheduled_time: group.tasks.find(t => t.scheduled_time)?.scheduled_time,
          optional: group.tasks.every(t => t.optional !== false) ? true : false,
        };

        mergedTasks.push(mergedTask);
        duplicates.push({
          tasks: allNames,
          mergedInto: canonicalName,
        });
        result.tasksMerged += group.tasks.length - 1;
      } else {
        // No duplicate - keep as is
        mergedTasks.push(group.tasks[0]);
      }
    }
    
    console.log(`Total duplicates found: ${duplicates.length}, tasks to merge: ${result.tasksMerged}`);

    // Only update if there were duplicates
    if (duplicates.length > 0) {
      console.log(`Updating custom routine ${customRoutineId} with ${mergedTasks.length} deduplicated tasks (was ${tasks.length})`);
      // Update tasks in custom_routines
      const { error } = await supabase
        .from('custom_routines')
        .update({ tasks: mergedTasks })
        .eq('id', customRoutineId)
        .eq('user_id', userId);

      if (error) {
        console.error('Error updating custom routine:', error);
        throw error;
      }
      
      console.log(`Successfully updated custom routine ${customRoutineId}`);
      result.routinesUpdated = 1;
      result.duplicatesFound = [{
        routineName: customRoutine.name || 'Custom Routine',
        tasks: duplicates.flatMap(d => d.tasks),
        mergedInto: duplicates.map(d => d.mergedInto).join(', '),
      }];
    } else {
      console.log(`No duplicates found in routine ${customRoutine.name} (${tasks.length} tasks)`);
    }

    return result;
  } catch (error) {
    console.error('Error cleaning up custom routine duplicates:', error);
    return result;
  }
}

/**
 * Clean up all active routines for a user (both user_routines and custom_routines)
 */
export async function cleanupAllRoutines(userId: string): Promise<RoutineCleanupResult> {
  const result: RoutineCleanupResult = {
    routinesUpdated: 0,
    tasksMerged: 0,
    duplicatesFound: [],
  };

  try {
    // Clean up user_routines
    const { data: routines } = await supabase
      .from('user_routines')
      .select('id')
      .eq('user_id', userId)
      .eq('is_active', true);

    if (routines) {
      // Clean up each routine
      for (const routine of routines) {
        const routineResult = await cleanupRoutineDuplicates(userId, routine.id);
        result.routinesUpdated += routineResult.routinesUpdated;
        result.tasksMerged += routineResult.tasksMerged;
        result.duplicatesFound.push(...routineResult.duplicatesFound);
      }
    }

    // Clean up custom_routines
    try {
      const { data: customRoutines, error: customRoutinesError } = await supabase
        .from('custom_routines')
        .select('id')
        .eq('user_id', userId)
        .eq('is_active', true);

      if (customRoutinesError) {
        console.warn('Error fetching custom_routines:', customRoutinesError);
      } else if (customRoutines && customRoutines.length > 0) {
        console.log(`Found ${customRoutines.length} custom routines to clean`);
        // Clean up each custom routine
        for (const customRoutine of customRoutines) {
          try {
            const customResult = await cleanupCustomRoutineDuplicates(userId, customRoutine.id);
            result.routinesUpdated += customResult.routinesUpdated;
            result.tasksMerged += customResult.tasksMerged;
            result.duplicatesFound.push(...customResult.duplicatesFound);
          } catch (error) {
            console.error(`Error cleaning custom routine ${customRoutine.id}:`, error);
            // Continue with other routines even if one fails
          }
        }
      }
    } catch (error) {
      // custom_routines table might not exist for some users, ignore
      console.warn('Error cleaning custom_routines (table may not exist):', error);
    }

    return result;
  } catch (error) {
    console.error('Error cleaning up all routines:', error);
    return result;
  }
}

/**
 * Find similar routines that could be consolidated
 */
export async function findConsolidatableRoutines(userId: string): Promise<Array<{
  routineIds: string[];
  routineNames: string[];
  similarity: number;
  suggestion: string;
}>> {
  try {
    const { data: routines } = await supabase
      .from('user_routines')
      .select('id, routine_template:routine_templates(*), customized_tasks')
      .eq('user_id', userId)
      .eq('is_active', true);

    if (!routines || routines.length < 2) {
      return [];
    }

    const suggestions: Array<{
      routineIds: string[];
      routineNames: string[];
      similarity: number;
      suggestion: string;
    }> = [];

    // Compare all pairs of routines
    for (let i = 0; i < routines.length; i++) {
      for (let j = i + 1; j < routines.length; j++) {
        const r1 = routines[i];
        const r2 = routines[j];

        const template1 = (r1 as any).routine_template;
        const template2 = (r2 as any).routine_template;
        
        const customized1 = (r1 as any).customized_tasks;
        const customized2 = (r2 as any).customized_tasks;

        let tasks1: Task[] = template1?.tasks || [];
        let tasks2: Task[] = template2?.tasks || [];

        if (customized1) {
          if (Array.isArray(customized1)) {
            tasks1 = customized1;
          } else if (customized1.tasks) {
            tasks1 = customized1.tasks;
          }
        }

        if (customized2) {
          if (Array.isArray(customized2)) {
            tasks2 = customized2;
          } else if (customized2.tasks) {
            tasks2 = customized2.tasks;
          }
        }

        // Calculate similarity based on task overlap
        const normalized1 = new Set(tasks1.map(t => normalizeTaskName(t.name)));
        const normalized2 = new Set(tasks2.map(t => normalizeTaskName(t.name)));

        const intersection = new Set([...normalized1].filter(x => normalized2.has(x)));
        const union = new Set([...normalized1, ...normalized2]);
        
        const similarity = union.size > 0 ? intersection.size / union.size : 0;

        // If routines are more than 70% similar, suggest consolidation
        if (similarity >= 0.7) {
          suggestions.push({
            routineIds: [r1.id, r2.id],
            routineNames: [template1?.name || 'Routine 1', template2?.name || 'Routine 2'],
            similarity: Math.round(similarity * 100),
            suggestion: `These routines have ${Math.round(similarity * 100)}% similar tasks. Consider merging them into one routine.`,
          });
        }
      }
    }

    return suggestions.sort((a, b) => b.similarity - a.similarity);
  } catch (error) {
    console.error('Error finding consolidatable routines:', error);
    return [];
  }
}

