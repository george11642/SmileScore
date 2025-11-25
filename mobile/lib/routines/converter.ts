/**
 * Converts analysis recommendations into structured routine tasks
 */

export type TaskFrequency = 'daily' | 'weekly';

export interface RoutineTask {
  name: string;
  frequency: TaskFrequency;
  optional?: boolean;
}

/**
 * Converts analysis recommendations to routine tasks
 * @param recommendations - Analysis recommendations object with daily_routines and weekly_routines arrays
 * @returns Array of structured routine tasks
 */
export function convertRecommendationsToTasks(recommendations: {
  daily_routines?: string[];
  weekly_routines?: string[];
}): RoutineTask[] {
  const tasks: RoutineTask[] = [];

  // Convert daily routines
  if (recommendations.daily_routines && Array.isArray(recommendations.daily_routines)) {
    recommendations.daily_routines.forEach((routine) => {
      if (routine && typeof routine === 'string') {
        tasks.push({
          name: cleanTaskName(routine),
          frequency: 'daily',
          optional: isOptional(routine),
        });
      }
    });
  }

  // Convert weekly routines
  if (recommendations.weekly_routines && Array.isArray(recommendations.weekly_routines)) {
    recommendations.weekly_routines.forEach((routine) => {
      if (routine && typeof routine === 'string') {
        tasks.push({
          name: cleanTaskName(routine),
          frequency: 'weekly',
          optional: isOptional(routine),
        });
      }
    });
  }

  return tasks;
}

/**
 * Cleans task name by removing common prefixes and formatting
 */
function cleanTaskName(name: string): string {
  // Remove common prefixes
  let cleaned = name.trim();
  
  // Remove bullet points, dashes, numbers
  cleaned = cleaned.replace(/^[\d\s\-•\*\.]+/, '');
  
  // Capitalize first letter
  if (cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  
  return cleaned.trim();
}

/**
 * Determines if a task is optional based on keywords
 */
function isOptional(name: string): boolean {
  const optionalKeywords = ['optional', 'if needed', 'as needed', 'consider', 'try'];
  const lowerName = name.toLowerCase();
  return optionalKeywords.some((keyword) => lowerName.includes(keyword));
}

/**
 * Groups tasks by frequency
 */
export function groupTasksByFrequency(tasks: RoutineTask[]): {
  daily: RoutineTask[];
  weekly: RoutineTask[];
} {
  return {
    daily: tasks.filter((t) => t.frequency === 'daily'),
    weekly: tasks.filter((t) => t.frequency === 'weekly'),
  };
}

