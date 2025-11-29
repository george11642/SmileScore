import { NextRequest, NextResponse } from 'next/server';
import { openai } from '@/lib/openai/client';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// CORS headers for development
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function POST(request: NextRequest) {
  try {
    // Check for Bearer token in Authorization header (for mobile app)
    const authHeader = request.headers.get('authorization');
    let user = null;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      // Mobile app authentication
      const token = authHeader.substring(7);
      const { data: { user: tokenUser }, error: tokenError } = await supabase.auth.getUser(token);
      if (tokenError || !tokenUser) {
        return NextResponse.json(
          { error: 'Unauthorized' },
          { status: 401, headers: corsHeaders }
        );
      }
      user = tokenUser;
    } else {
      // Web authentication - get user from session
      const { createClient: createServerClient } = await import('@/lib/supabase/server');
      const serverSupabase = await createServerClient();
      const { data: { user: sessionUser } } = await serverSupabase.auth.getUser();
      user = sessionUser;
    }

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: corsHeaders }
      );
    }

    const { userInput, context } = await request.json();

    // Build prompt for OpenAI
    let prompt = `You are a dental hygiene assistant. Generate a single, actionable dental hygiene task.

Requirements:
- Must be a specific, actionable task (e.g., "Brush teeth for 2 minutes", "Use fluoride mouthwash")
- Must be related to oral/dental hygiene
- Should be concise (under 50 words)
- Should complement existing tasks if provided
- MUST be completely unique and different from any existing tasks
`;

    if (context?.existingTasks && context.existingTasks.length > 0) {
      prompt += `\n\nCRITICAL: These tasks already exist in the routine - you MUST generate something completely different:\n${context.existingTasks.map((t: string, i: number) => `${i + 1}. ${t}`).join('\n')}`;
      prompt += `\n\nGenerate a task that is UNIQUE and does NOT duplicate or closely resemble any of the existing tasks above. The new task should be distinctly different in both action and purpose.`;
    }

    if (context?.userGoals && context.userGoals.length > 0) {
      prompt += `\n\nUser goals: ${context.userGoals.join(', ')}`;
      prompt += `\nConsider these goals when generating the task.`;
    }

    if (context?.concerns && context.concerns.length > 0) {
      prompt += `\n\nUser concerns: ${context.concerns.join(', ')}`;
      prompt += `\nEnsure the task is appropriate for these concerns.`;
    }

    if (userInput && userInput.trim().length > 0) {
      prompt += `\n\nUser request: "${userInput}"`;
      prompt += `\nConvert this into a proper dental hygiene task. If it's not dental-related, suggest an appropriate alternative.`;
    } else {
      prompt += `\n\nGenerate a useful daily dental hygiene task that would benefit most users.`;
    }

    prompt += `\n\nRespond with ONLY the task name, nothing else. Example: "Brush teeth for 2 minutes with fluoride toothpaste"`;

    // Call OpenAI with gpt-5-mini
    
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful dental hygiene assistant. Always respond with only the task name, no explanations or additional text. Generate unique, varied tasks that are different from existing ones.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      max_completion_tokens: 1000, // Sufficient for short task names; gpt-5-mini supports up to 128,000 output tokens
      // temperature parameter is not supported by gpt-5-mini
      // The model uses a fixed temperature optimized for balanced performance
    });

    const taskName = completion.choices[0]?.message?.content?.trim();

    if (!taskName) {
      return NextResponse.json(
        { error: 'Failed to generate task' },
        { status: 500, headers: corsHeaders }
      );
    }

    // Validate the generated task
    const dentalKeywords = [
      'brush', 'floss', 'mouthwash', 'tongue', 'teeth', 'gum', 'oral',
      'rinse', 'whiten', 'clean', 'dental', 'hygiene', 'tooth', 'mouth',
      'water', 'fluoride', 'plaque', 'tartar', 'bacteria'
    ];

    const lowerTask = taskName.toLowerCase();
    const isValid = dentalKeywords.some(keyword => lowerTask.includes(keyword));

    if (!isValid) {
      // If not valid, generate a fallback
      return NextResponse.json({
        taskName: 'Use fluoride mouthwash for 30 seconds',
      }, { headers: corsHeaders });
    }

    return NextResponse.json({ taskName }, { headers: corsHeaders });
  } catch (error: any) {
    console.error('Error generating task:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate task' },
      { status: 500, headers: corsHeaders }
    );
  }
}

