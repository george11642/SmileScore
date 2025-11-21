import { createClient } from '@/lib/supabase/client';

export type PreVisitSummary = {
  recentScores: Array<{ date: string; score: number }>;
  trends: string[];
  questions: string[];
  habits: string[];
};

export async function generatePreVisitSummary(userId: string): Promise<PreVisitSummary> {
  const supabase = createClient();

  // Get recent analyses
  const { data: analyses } = await supabase
    .from('analyses')
    .select('score, created_at, summary')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(5);

  // Get recent habits
  const { data: habitLogs } = await supabase
    .from('habit_logs')
    .select('task_name, date')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .limit(30);

  const recentScores =
    analyses?.map((a) => ({
      date: new Date(a.created_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      score: a.score,
    })) || [];

  const trends: string[] = [];
  if (analyses && analyses.length >= 2) {
    const firstScore = analyses[analyses.length - 1].score;
    const lastScore = analyses[0].score;
    const change = lastScore - firstScore;

    if (change > 5) {
      trends.push(`Your score has improved by ${change} points over the past ${analyses.length} analyses`);
    } else if (change < -5) {
      trends.push(`Your score has decreased by ${Math.abs(change)} points - discuss with your dentist`);
    } else {
      trends.push('Your scores have remained relatively stable');
    }
  }

  const questions: string[] = [];
  if (analyses && analyses.length > 0) {
    const latest = analyses[0];
    const summary = latest.summary as any;

    if (summary?.needs_attention && summary.needs_attention.length > 0) {
      questions.push(
        `Based on my recent analysis, I noticed ${summary.needs_attention[0]}. What should I do about this?`
      );
    }

    if (latest.score < 50) {
      questions.push('My scores have been low. What can I do to improve my oral hygiene?');
    }

    questions.push('Are there any specific areas I should focus on based on my progress?');
    questions.push('Should I adjust my current oral hygiene routine?');
  }

  const uniqueHabits = new Set(habitLogs?.map((log) => log.task_name) || []);
  const habits = Array.from(uniqueHabits);

  return {
    recentScores,
    trends,
    questions,
    habits,
  };
}

