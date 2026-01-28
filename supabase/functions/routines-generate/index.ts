// Routines Generate Edge Function
// Migrated from: web/app/api/routines/from-analysis/route.ts
// Runtime: Deno (Supabase Edge Functions)
// Purpose: Create routine templates and user_routines from analysis recommendations

import { corsHeaders } from '../_shared/cors.ts';
import { createSupabaseClient, createServiceClient } from '../_shared/supabase.ts';
import { createErrorResponse, handleError } from '../_shared/errors.ts';

type Task = {
  name: string;
  frequency?: 'daily' | 'every_other_day' | 'weekly' | 'custom';
  scheduled_time?: string;
  optional?: boolean;
};

interface RoutinesGenerateRequest {
  analysisId: string;
  update_existing?: boolean;
  merge_strategy?: 'smart' | 'merge_existing' | 'create_new';
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Only accept POST requests
    if (req.method !== 'POST') {
      return createErrorResponse('Method not allowed', 405);
    }

    // Create authenticated Supabase client
    const supabase = createSupabaseClient(req);

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return createErrorResponse('Unauthorized', 401);
    }

    // Parse request body
    const body: RoutinesGenerateRequest = await req.json();
    const { analysisId, update_existing = false, merge_strategy = 'smart' } = body;

    if (!analysisId) {
      return createErrorResponse('Missing analysisId', 400);
    }

    // Create service client for database operations (bypasses RLS)
    const adminSupabase = createServiceClient();

    // Get the analysis and verify ownership via RLS
    const { data: analysis, error: analysisError } = await supabase
      .from('analyses')
      .select('*')
      .eq('id', analysisId)
      .eq('user_id', user.id)
      .single();

    if (analysisError || !analysis) {
      return createErrorResponse('Analysis not found', 404);
    }

    if (!analysis.recommendations) {
      return createErrorResponse('No recommendations found in analysis', 400);
    }

    const recommendations = analysis.recommendations as {
      daily_routines?: string[];
      weekly_routines?: string[];
    };

    const createdRoutineIds: string[] = [];

    // Load existing active routines to check for duplicates
    const { data: existingUserRoutines } = await adminSupabase
      .from('user_routines')
      .select('routine_template_id, routine_template:routine_templates(*)')
      .eq('user_id', user.id)
      .eq('is_active', true);

    // Extract all existing tasks from active routines
    const existingTasks: Task[] = [];
    if (existingUserRoutines) {
      for (const ur of existingUserRoutines) {
        const template = ur.routine_template as any;
        if (template && Array.isArray(template.tasks)) {
          existingTasks.push(...template.tasks);
        }
      }
    }

    // If update_existing is true, deactivate old routines from previous analyses
    if (update_existing) {
      const { data: existingRoutines } = await adminSupabase
        .from('user_routines')
        .select('id')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .not('source_analysis_id', 'is', null);

      if (existingRoutines && existingRoutines.length > 0) {
        for (const routine of existingRoutines) {
          await adminSupabase
            .from('user_routines')
            .update({ is_active: false })
            .eq('id', routine.id);
        }
      }
    }

    // Convert recommendations to tasks
    const rawDailyTasks: Task[] = (recommendations.daily_routines || []).map((routine) => ({
      name: cleanTaskName(routine),
      frequency: 'daily' as const,
      optional: isOptional(routine),
    }));

    const rawWeeklyTasks: Task[] = (recommendations.weekly_routines || []).map((routine) => ({
      name: cleanTaskName(routine),
      frequency: 'weekly' as const,
      optional: isOptional(routine),
    }));

    // Simple deduplication (skip tasks that are already in existing routines)
    const dailyTasks = deduplicateTasks(rawDailyTasks, existingTasks);
    const weeklyTasks = deduplicateTasks(rawWeeklyTasks, existingTasks);

    // Handle daily routines
    if (dailyTasks.length > 0) {
      // Generate unique name with UUID to avoid UNIQUE constraint violation
      const uniqueId = crypto.randomUUID();
      const analysisDate = new Date(analysis.created_at).toLocaleDateString();

      const { data: dailyTemplate, error: dailyError } = await adminSupabase
        .from('routine_templates')
        .insert({
          name: `Daily Routine - ${analysisDate} - ${uniqueId.slice(0, 8)}`,
          type: 'basic_hygiene',
          description: 'Daily routine recommendations from your analysis',
          tasks: dailyTasks,
        })
        .select()
        .single();

      if (dailyError) {
        console.error('[Routines Generate] Error creating daily routine template:', dailyError);
        return createErrorResponse(
          `Failed to create daily routine: ${dailyError.message}`,
          500
        );
      }

      // Create user_routine link
      const { error: userRoutineError } = await adminSupabase
        .from('user_routines')
        .upsert({
          user_id: user.id,
          routine_template_id: dailyTemplate.id,
          is_active: true,
          source_analysis_id: analysis.id,
        });

      if (userRoutineError) {
        console.error('[Routines Generate] Error creating user routine:', userRoutineError);
      } else {
        createdRoutineIds.push(dailyTemplate.id);
      }
    }

    // Handle weekly routines
    if (weeklyTasks.length > 0) {
      // Generate unique name with UUID to avoid UNIQUE constraint violation
      const uniqueId = crypto.randomUUID();
      const analysisDate = new Date(analysis.created_at).toLocaleDateString();

      const { data: weeklyTemplate, error: weeklyError } = await adminSupabase
        .from('routine_templates')
        .insert({
          name: `Weekly Routine - ${analysisDate} - ${uniqueId.slice(0, 8)}`,
          type: 'basic_hygiene',
          description: 'Weekly routine recommendations from your analysis',
          tasks: weeklyTasks,
        })
        .select()
        .single();

      if (weeklyError) {
        console.error('[Routines Generate] Error creating weekly routine template:', weeklyError);
        return createErrorResponse(
          `Failed to create weekly routine: ${weeklyError.message}`,
          500
        );
      }

      // Create user_routine link
      const { error: userRoutineError } = await adminSupabase
        .from('user_routines')
        .upsert({
          user_id: user.id,
          routine_template_id: weeklyTemplate.id,
          is_active: true,
          source_analysis_id: analysis.id,
        });

      if (userRoutineError) {
        console.error('[Routines Generate] Error creating user routine:', userRoutineError);
      } else {
        createdRoutineIds.push(weeklyTemplate.id);
      }
    }

    if (createdRoutineIds.length === 0) {
      return createErrorResponse('No routines to create', 400);
    }

    console.log(`[Routines Generate] Created ${createdRoutineIds.length} routine(s) for user ${user.id} from analysis ${analysisId}`);

    return new Response(
      JSON.stringify({
        success: true,
        routine_ids: createdRoutineIds,
        message: `Created ${createdRoutineIds.length} routine(s) from analysis`,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('[Routines Generate] Unexpected error:', error);
    const message = handleError(error);
    return createErrorResponse(message, 500);
  }
});

/**
 * Cleans task name by removing common prefixes and formatting
 */
function cleanTaskName(name: string): string {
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
 * Simple deduplication - removes tasks that are exact or very similar to existing ones
 */
function deduplicateTasks(newTasks: Task[], existingTasks: Task[]): Task[] {
  const existingNormalized = new Set(
    existingTasks.map((t) => normalizeTaskName(t.name))
  );

  return newTasks.filter((task) => {
    const normalized = normalizeTaskName(task.name);
    return !existingNormalized.has(normalized);
  });
}

/**
 * Normalizes task name for comparison
 */
function normalizeTaskName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s]/g, '') // Remove punctuation
    .replace(/\s+/g, ' ') // Normalize spaces
    .trim();
}
