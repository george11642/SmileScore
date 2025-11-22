import { supabase } from '../supabase/client';

// Get the API URL from environment or use default
const getApiUrl = () => {
  // For mobile, use the web app's API URL from environment (same pattern as other screens)
  const apiUrl = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:3000';
  
  return `${apiUrl}/api/ai/generate-task`;
};

/**
 * Generates a dental hygiene task using AI
 * @param userInput - User's description or empty string for auto-generation
 * @param existingTasks - Array of existing task names for context
 * @param userId - User ID for personalization
 * @returns Generated task name or null if generation fails
 */
export async function generateTaskWithAI(
  userInput: string,
  existingTasks: string[],
  userId: string
): Promise<string | null> {
  try {
    // Get user profile for context
    const { data: profile } = await supabase
      .from('profiles')
      .select('goals, sensitivity_concerns')
      .eq('id', userId)
      .single();

    // Build context for AI - pass all existing tasks to ensure uniqueness
    const context = {
      existingTasks: existingTasks, // Pass all tasks to prevent duplicates
      userGoals: profile?.goals || [],
      concerns: profile?.sensitivity_concerns || [],
    };

    // Get API URL
    const apiUrl = getApiUrl();

    // Get auth token from Supabase
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    if (!token) {
      throw new Error('Not authenticated');
    }

    // Call backend API endpoint for AI generation
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        userInput: userInput.trim(),
        context,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to generate task');
    }

    const data = await response.json();
    return data.taskName || null;
  } catch (error) {
    console.error('Error generating task with AI:', error);
    return null;
  }
}

/**
 * Validates that a generated task is appropriate for dental hygiene
 */
export function validateTaskName(taskName: string): boolean {
  if (!taskName || taskName.trim().length === 0) return false;
  if (taskName.length > 100) return false;

  // Check if it's related to dental hygiene
  const dentalKeywords = [
    'brush', 'floss', 'mouthwash', 'tongue', 'teeth', 'gum', 'oral',
    'rinse', 'whiten', 'clean', 'dental', 'hygiene', 'tooth', 'mouth',
    'water', 'fluoride', 'plaque', 'tartar', 'bacteria'
  ];

  const lowerTask = taskName.toLowerCase();
  return dentalKeywords.some(keyword => lowerTask.includes(keyword));
}

