import { createClient } from '@/lib/supabase/client';

export type HabitCorrelationResult = {
  habit: string;
  correlation: number;
  impact: 'high' | 'medium' | 'low';
  description: string;
};

export async function calculateHabitCorrelation(
  userId: string
): Promise<HabitCorrelationResult[]> {
  const supabase = createClient();

  // Get all analyses with scores
  const { data: analyses } = await supabase
    .from('analyses')
    .select('id, score, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (!analyses || analyses.length < 2) {
    return [];
  }

  // Get habit logs
  const { data: habitLogs } = await supabase
    .from('habit_logs')
    .select('task_name, date, routine_template_id')
    .eq('user_id', userId)
    .order('date', { ascending: true });

  if (!habitLogs) {
    return [];
  }

  // Group habits by task name
  const habitGroups: Record<string, { dates: string[]; scores: number[] }> = {};

  analyses.forEach((analysis) => {
    const analysisDate = new Date(analysis.created_at).toISOString().split('T')[0];
    const daysBefore = 7; // Look at habits in the 7 days before analysis

    // Find habits completed in the days before this analysis
    const relevantHabits = habitLogs.filter((log) => {
      const logDate = new Date(log.date).getTime();
      const analysisTime = new Date(analysisDate).getTime();
      const daysDiff = (analysisTime - logDate) / (1000 * 60 * 60 * 24);
      return daysDiff >= 0 && daysDiff <= daysBefore;
    });

    // Group by task name
    const tasksCompleted: Record<string, number> = {};
    relevantHabits.forEach((habit) => {
      tasksCompleted[habit.task_name] = (tasksCompleted[habit.task_name] || 0) + 1;
    });

    // For each task, track completion frequency and corresponding scores
    Object.keys(tasksCompleted).forEach((taskName) => {
      if (!habitGroups[taskName]) {
        habitGroups[taskName] = { dates: [], scores: [] };
      }
      habitGroups[taskName].dates.push(analysisDate);
      habitGroups[taskName].scores.push(analysis.score);
    });
  });

  // Calculate correlation for each habit
  const correlations: HabitCorrelationResult[] = [];

  Object.entries(habitGroups).forEach(([habit, data]) => {
    if (data.scores.length < 3) return; // Need at least 3 data points

    // Simple correlation: compare average score when habit was done vs not done
    const avgScoreWithHabit = data.scores.reduce((sum, s) => sum + s, 0) / data.scores.length;

    // Find scores when habit was NOT done (simplified - compare to overall average)
    const allScores = analyses.map((a) => a.score);
    const overallAvg = allScores.reduce((sum, s) => sum + s, 0) / allScores.length;

    const scoreDifference = avgScoreWithHabit - overallAvg;
    const correlation = Math.min(1, Math.max(-1, scoreDifference / 20)); // Normalize to -1 to 1

    let impact: 'high' | 'medium' | 'low' = 'low';
    if (Math.abs(correlation) > 0.3) impact = 'high';
    else if (Math.abs(correlation) > 0.15) impact = 'medium';

    let description = '';
    if (correlation > 0.2) {
      description = `Completing this habit regularly is associated with ${Math.round(correlation * 100)}% higher scores`;
    } else if (correlation < -0.2) {
      description = `This habit may need attention - scores are lower when this habit is skipped`;
    } else {
      description = `This habit shows a neutral correlation with your scores`;
    }

    correlations.push({
      habit,
      correlation,
      impact,
      description,
    });
  });

  // Sort by absolute correlation value (highest impact first)
  return correlations.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));
}

