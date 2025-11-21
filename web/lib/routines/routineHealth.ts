import { createClient } from '@/lib/supabase/client';

export type RoutineHealth = {
  healthScore: number; // 0-100
  effectiveness: 'excellent' | 'good' | 'fair' | 'poor';
  insights: string[];
  scoreImprovement?: number;
  completionRate?: number;
};

/**
 * Calculate routine effectiveness based on completion rates and score trends
 */
export async function calculateRoutineHealth(
  userId: string,
  routineId: string
): Promise<RoutineHealth | null> {
  const supabase = createClient();

  // Get routine creation date and template ID
  const { data: userRoutine } = await supabase
    .from('user_routines')
    .select('created_at, source_analysis_id, routine_template_id')
    .eq('id', routineId)
    .eq('user_id', userId)
    .single();

  if (!userRoutine || !userRoutine.routine_template_id) return null;

  const routineCreatedAt = new Date(userRoutine.created_at);
  const routineTemplateId = userRoutine.routine_template_id;

  // Get analyses before and after routine creation
  const { data: allAnalyses } = await supabase
    .from('analyses')
    .select('score, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (!allAnalyses || allAnalyses.length === 0) return null;

  const beforeRoutine = allAnalyses.filter(
    (a) => new Date(a.created_at) < routineCreatedAt
  );
  const afterRoutine = allAnalyses.filter(
    (a) => new Date(a.created_at) >= routineCreatedAt
  );

  // Calculate score improvement
  let scoreImprovement = 0;
  if (beforeRoutine.length > 0 && afterRoutine.length > 0) {
    const avgBefore =
      beforeRoutine.reduce((sum, a) => sum + a.score, 0) / beforeRoutine.length;
    const avgAfter =
      afterRoutine.reduce((sum, a) => sum + a.score, 0) / afterRoutine.length;
    scoreImprovement = avgAfter - avgBefore;
  }

  // Calculate completion rate
  const { data: habitLogs } = await supabase
    .from('habit_logs')
    .select('date')
    .eq('user_id', userId)
    .eq('routine_template_id', routineTemplateId)
    .gte('date', routineCreatedAt.toISOString().split('T')[0]);

  // Get routine template to count total tasks
  const { data: routineTemplate } = await supabase
    .from('routine_templates')
    .select('tasks')
    .eq('id', routineTemplateId)
    .single();

  const totalTasks = Array.isArray(routineTemplate?.tasks)
    ? routineTemplate.tasks.filter((t: any) => !t.optional).length
    : 0;

  // Calculate days since routine creation
  const daysSinceCreation = Math.max(
    1,
    Math.floor((Date.now() - routineCreatedAt.getTime()) / (1000 * 60 * 60 * 24))
  );

  // Expected completions (assuming daily tasks)
  const expectedCompletions = totalTasks * daysSinceCreation;
  const actualCompletions = habitLogs?.length || 0;
  const completionRate =
    expectedCompletions > 0 ? (actualCompletions / expectedCompletions) * 100 : 0;

  // Calculate health score (weighted: 60% score improvement, 40% completion rate)
  const scoreComponent = Math.min(100, Math.max(0, 50 + scoreImprovement * 2)); // 50 base + 2 points per score improvement
  const completionComponent = Math.min(100, completionRate);
  const healthScore = scoreComponent * 0.6 + completionComponent * 0.4;

  // Determine effectiveness level
  let effectiveness: 'excellent' | 'good' | 'fair' | 'poor';
  if (healthScore >= 80) effectiveness = 'excellent';
  else if (healthScore >= 60) effectiveness = 'good';
  else if (healthScore >= 40) effectiveness = 'fair';
  else effectiveness = 'poor';

  // Generate insights
  const insights: string[] = [];
  if (scoreImprovement > 5) {
    insights.push(`Your routine is working! Scores improved by ${Math.round(scoreImprovement)} points.`);
  } else if (scoreImprovement < -5) {
    insights.push(`Scores have declined by ${Math.round(Math.abs(scoreImprovement))} points. Consider reviewing your routine.`);
  }

  if (completionRate >= 80) {
    insights.push(`Excellent completion rate: ${Math.round(completionRate)}%`);
  } else if (completionRate < 50) {
    insights.push(`Completion rate is ${Math.round(completionRate)}%. Try to be more consistent.`);
  }

  if (afterRoutine.length >= 3 && scoreImprovement > 0) {
    insights.push('Your consistency is paying off - keep it up!');
  }

  const result = {
    healthScore: Math.round(healthScore),
    effectiveness,
    insights,
    scoreImprovement: Math.round(scoreImprovement * 10) / 10,
    completionRate: Math.round(completionRate * 10) / 10,
  };

  // Save metrics to database for historical tracking
  try {
    await supabase.from('routine_health_metrics').insert({
      user_routine_id: routineId,
      health_score: result.healthScore,
      effectiveness: result.effectiveness,
      score_improvement: result.scoreImprovement,
      completion_rate: result.completionRate,
      insights: result.insights,
      calculated_at: new Date().toISOString(),
    });
  } catch (error) {
    // Log error but don't fail the function if saving metrics fails
    console.error('Error saving routine health metrics:', error);
  }

  return result;
}

/**
 * Get routine insights for display
 */
export async function getRoutineInsights(
  userId: string,
  routineId: string
): Promise<string[]> {
  const health = await calculateRoutineHealth(userId, routineId);
  return health?.insights || [];
}

/**
 * Get historical routine health metrics
 */
export async function getRoutineHealthHistory(
  userId: string,
  routineId: string,
  limit: number = 30
): Promise<RoutineHealth[]> {
  const supabase = createClient();

  // Verify the routine belongs to the user
  const { data: userRoutine } = await supabase
    .from('user_routines')
    .select('id')
    .eq('id', routineId)
    .eq('user_id', userId)
    .single();

  if (!userRoutine) return [];

  // Get historical metrics
  const { data: metrics } = await supabase
    .from('routine_health_metrics')
    .select('*')
    .eq('user_routine_id', routineId)
    .order('calculated_at', { ascending: false })
    .limit(limit);

  if (!metrics) return [];

  return metrics.map((m) => ({
    healthScore: m.health_score,
    effectiveness: m.effectiveness as 'excellent' | 'good' | 'fair' | 'poor',
    insights: (m.insights as string[]) || [],
    scoreImprovement: m.score_improvement ? Number(m.score_improvement) : undefined,
    completionRate: m.completion_rate ? Number(m.completion_rate) : undefined,
  }));
}

/**
 * Get the latest routine health metrics (from database, faster than recalculating)
 */
export async function getLatestRoutineHealth(
  userId: string,
  routineId: string
): Promise<RoutineHealth | null> {
  const supabase = createClient();

  // Verify the routine belongs to the user
  const { data: userRoutine } = await supabase
    .from('user_routines')
    .select('id')
    .eq('id', routineId)
    .eq('user_id', userId)
    .single();

  if (!userRoutine) return null;

  // Get the most recent metric
  const { data: metric } = await supabase
    .from('routine_health_metrics')
    .select('*')
    .eq('user_routine_id', routineId)
    .order('calculated_at', { ascending: false })
    .limit(1)
    .single();

  if (!metric) return null;

  return {
    healthScore: metric.health_score,
    effectiveness: metric.effectiveness as 'excellent' | 'good' | 'fair' | 'poor',
    insights: (metric.insights as string[]) || [],
    scoreImprovement: metric.score_improvement ? Number(metric.score_improvement) : undefined,
    completionRate: metric.completion_rate ? Number(metric.completion_rate) : undefined,
  };
}

