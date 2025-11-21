import { createClient } from '@/lib/supabase/client';

export type Insight = {
  type: 'completion_rate' | 'score_correlation' | 'streak_impact' | 'time_analysis';
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  recommendation?: string;
};

export async function generatePersonalizedInsights(userId: string): Promise<Insight[]> {
  const supabase = createClient();
  const insights: Insight[] = [];

  // Get habit logs
  const { data: habitLogs } = await supabase
    .from('habit_logs')
    .select('task_name, date, completed_at')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .limit(100);

  // Get analyses
  const { data: analyses } = await supabase
    .from('analyses')
    .select('score, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (!habitLogs || habitLogs.length === 0) {
    insights.push({
      type: 'completion_rate',
      title: 'Start Tracking Habits',
      description: 'Begin completing your daily routines to unlock personalized insights.',
      priority: 'high',
      recommendation: 'Complete at least one task from your routines to get started.',
    });
    return insights;
  }

  // Analyze completion rates by time of day
  const morningTasks = habitLogs.filter((log) => {
    const hour = new Date(log.completed_at).getHours();
    return hour >= 6 && hour < 12;
  });
  const nightTasks = habitLogs.filter((log) => {
    const hour = new Date(log.completed_at).getHours();
    return hour >= 18 || hour < 6;
  });

  const morningRate = morningTasks.length / (habitLogs.length || 1);
  const nightRate = nightTasks.length / (habitLogs.length || 1);

  if (morningRate > 0.8 && nightRate < 0.5) {
    insights.push({
      type: 'time_analysis',
      title: 'Morning Consistency',
      description: `You complete morning tasks ${Math.round(morningRate * 100)}% of the time, but night tasks only ${Math.round(nightRate * 100)}% of the time.`,
      priority: 'high',
      recommendation: 'Consider setting a reminder for your evening routine to maintain consistency.',
    });
  } else if (nightRate > 0.8 && morningRate < 0.5) {
    insights.push({
      type: 'time_analysis',
      title: 'Night Consistency',
      description: `You complete night tasks ${Math.round(nightRate * 100)}% of the time, but morning tasks only ${Math.round(morningRate * 100)}% of the time.`,
      priority: 'high',
      recommendation: 'Try adding a morning routine reminder to balance your daily habits.',
    });
  }

  // Analyze score correlation with routine completion
  if (analyses && analyses.length >= 2) {
    const recentScores = analyses.slice(0, 3).map((a) => a.score);
    const avgRecentScore = recentScores.reduce((sum, s) => sum + s, 0) / recentScores.length;

    // Check if scores improved after completing habits
    const recentHabits = habitLogs.filter((log) => {
      const logDate = new Date(log.date);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return logDate >= weekAgo;
    });

    if (recentHabits.length > 0 && avgRecentScore > 70) {
      insights.push({
        type: 'score_correlation',
        title: 'Great Progress!',
        description: `Your recent scores average ${Math.round(avgRecentScore)}, and you've been completing ${recentHabits.length} habits in the past week.`,
        priority: 'medium',
        recommendation: 'Keep up the excellent work! Your consistency is paying off.',
      });
    }
  }

  // Analyze streaks
  const dates = [...new Set(habitLogs.map((log) => log.date))].sort();
  let currentStreak = 0;
  let maxStreak = 0;
  let tempStreak = 0;

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  for (let i = dates.length - 1; i >= 0; i--) {
    const date = dates[i];
    const expectedDate = new Date();
    expectedDate.setDate(expectedDate.getDate() - (dates.length - 1 - i));
    const expectedDateStr = expectedDate.toISOString().split('T')[0];

    if (date === expectedDateStr || date === today || date === yesterdayStr) {
      tempStreak++;
      if (i === dates.length - 1 || date === today || date === yesterdayStr) {
        currentStreak = tempStreak;
      }
      maxStreak = Math.max(maxStreak, tempStreak);
    } else {
      tempStreak = 0;
    }
  }

  if (currentStreak >= 7) {
    insights.push({
      type: 'streak_impact',
      title: 'Impressive Streak!',
      description: `You're on a ${currentStreak}-day streak! Maintaining consistency is key to improving your oral hygiene.`,
      priority: 'high',
      recommendation: 'Keep it up! Your streak is helping build lasting habits.',
    });
  } else if (currentStreak === 0 && dates.length > 0) {
    insights.push({
      type: 'streak_impact',
      title: 'Rebuild Your Streak',
      description: 'You had a good run, but your streak has been broken. Time to start a new one!',
      priority: 'medium',
      recommendation: 'Complete your tasks today to start a new streak.',
    });
  }

  return insights;
}

