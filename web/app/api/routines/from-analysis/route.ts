import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';

// CORS headers for development
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(request: Request) {
  try {
    // Check for Bearer token in Authorization header (for mobile app)
    const authHeader = request.headers.get('authorization');
    let supabase;
    let user;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      // Mobile app authentication - create client with token
      const token = authHeader.substring(7);
      const { createClient: createSupabaseClient } = await import('@supabase/supabase-js');
      const supabaseWithToken = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          global: {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        }
      );
      
      const { data: { user: tokenUser }, error: tokenError } = await supabaseWithToken.auth.getUser(token);
      if (tokenError || !tokenUser) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
      }
      user = tokenUser;
      supabase = supabaseWithToken;
    } else {
      // Web authentication - use server client with cookies
      supabase = await createClient();
      const {
        data: { user: cookieUser },
      } = await supabase.auth.getUser();

      if (!cookieUser) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
      }
      user = cookieUser;
    }

    const body = await request.json();
    const { analysis_id, update_existing } = body;

    if (!analysis_id) {
      return NextResponse.json({ error: 'Missing analysis_id' }, { status: 400, headers: corsHeaders });
    }

    // Get the analysis
    const { data: analysis, error: analysisError } = await supabase
      .from('analyses')
      .select('*')
      .eq('id', analysis_id)
      .eq('user_id', user.id)
      .single();

    if (analysisError || !analysis) {
      return NextResponse.json({ error: 'Analysis not found' }, { status: 404, headers: corsHeaders });
    }

    if (!analysis.recommendations) {
      return NextResponse.json({ error: 'No recommendations found in analysis' }, { status: 400, headers: corsHeaders });
    }

    const recommendations = analysis.recommendations as {
      daily_routines?: string[];
      weekly_routines?: string[];
    };

    const adminSupabase = createAdminClient();
    const createdRoutineIds: string[] = [];

    // If update_existing is true, check for existing routines from previous analyses
    if (update_existing) {
      const { data: existingRoutines } = await adminSupabase
        .from('user_routines')
        .select('id, routine_template_id, source_analysis_id')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .not('source_analysis_id', 'is', null);

      if (existingRoutines && existingRoutines.length > 0) {
        // Deactivate old routines
        for (const routine of existingRoutines) {
          await adminSupabase
            .from('user_routines')
            .update({ is_active: false })
            .eq('id', routine.id);
        }
      }
    }

    // Convert recommendations to tasks
    const dailyTasks = (recommendations.daily_routines || []).map((routine) => ({
      name: cleanTaskName(routine),
      frequency: 'daily' as const,
      optional: isOptional(routine),
    }));

    const weeklyTasks = (recommendations.weekly_routines || []).map((routine) => ({
      name: cleanTaskName(routine),
      frequency: 'weekly' as const,
      optional: isOptional(routine),
    }));

    // Create routine template for daily routines if they exist
    if (dailyTasks.length > 0) {
      // Generate unique name with UUID to avoid UNIQUE constraint violation
      const uniqueId = crypto.randomUUID();
      const { data: dailyTemplate, error: dailyError } = await adminSupabase
        .from('routine_templates')
        .insert({
          name: `Daily Routine - ${new Date(analysis.created_at).toLocaleDateString()} - ${uniqueId.slice(0, 8)}`,
          type: 'basic_hygiene',
          description: 'Daily routine recommendations from your analysis',
          tasks: dailyTasks,
        })
        .select()
        .single();

      if (dailyError) {
        console.error('Error creating daily routine template:', dailyError);
        return NextResponse.json(
          { 
            error: 'Failed to create daily routine',
            details: dailyError.message,
            code: dailyError.code,
            hint: dailyError.hint
          },
          { status: 500, headers: corsHeaders }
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
        console.error('Error creating user routine:', userRoutineError);
      } else {
        createdRoutineIds.push(dailyTemplate.id);
      }
    }

    // Create routine template for weekly routines if they exist
    if (weeklyTasks.length > 0) {
      // Generate unique name with UUID to avoid UNIQUE constraint violation
      const uniqueId = crypto.randomUUID();
      const { data: weeklyTemplate, error: weeklyError } = await adminSupabase
        .from('routine_templates')
        .insert({
          name: `Weekly Routine - ${new Date(analysis.created_at).toLocaleDateString()} - ${uniqueId.slice(0, 8)}`,
          type: 'basic_hygiene',
          description: 'Weekly routine recommendations from your analysis',
          tasks: weeklyTasks,
        })
        .select()
        .single();

      if (weeklyError) {
        console.error('Error creating weekly routine template:', weeklyError);
        return NextResponse.json(
          { 
            error: 'Failed to create weekly routine',
            details: weeklyError.message,
            code: weeklyError.code,
            hint: weeklyError.hint
          },
          { status: 500, headers: corsHeaders }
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
        console.error('Error creating user routine:', userRoutineError);
      } else {
        createdRoutineIds.push(weeklyTemplate.id);
      }
    }

    if (createdRoutineIds.length === 0) {
      return NextResponse.json({ error: 'No routines to create' }, { status: 400, headers: corsHeaders });
    }

    return NextResponse.json(
      {
        success: true,
        routine_ids: createdRoutineIds,
        message: `Created ${createdRoutineIds.length} routine(s) from analysis`,
      },
      { headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('Error converting analysis to routines:', error);
    return NextResponse.json({ error: error.message || 'Failed to convert analysis to routines' }, { status: 500, headers: corsHeaders });
  }
}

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

