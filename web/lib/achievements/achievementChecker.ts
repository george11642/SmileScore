import { createClient } from '@/lib/supabase/client';

export async function checkAndAwardAchievements(userId: string): Promise<string[]> {
  const supabase = createClient();
  const newlyEarned: string[] = [];

  // Get all achievements
  const { data: achievements } = await supabase.from('achievements').select('*');

  if (!achievements) return newlyEarned;

  // Get user's existing achievements
  const { data: userAchievements } = await supabase
    .from('user_achievements')
    .select('achievement_id')
    .eq('user_id', userId);

  const earnedIds = new Set(userAchievements?.map((ua) => ua.achievement_id) || []);

  for (const achievement of achievements) {
    if (earnedIds.has(achievement.id)) continue; // Already earned

    const criteria = achievement.criteria as any;
    let shouldAward = false;

    // Check 7 Day Streak Master
    if (achievement.name === '7 Day Streak Master' && criteria.streak_days) {
      const streak = await getCurrentStreak(userId);
      if (streak >= criteria.streak_days) {
        shouldAward = true;
      }
    }

    // Check Perfect Week
    if (achievement.name === 'Perfect Week' && criteria.perfect_days) {
      const perfectDays = await getPerfectDays(userId, 7);
      if (perfectDays >= criteria.perfect_days) {
        shouldAward = true;
      }
    }

    // Check Score Improver
    if (achievement.name === 'Score Improver' && criteria.score_increase) {
      const scoreIncrease = await getScoreIncrease(userId);
      if (scoreIncrease >= criteria.score_increase) {
        shouldAward = true;
      }
    }

    // Check Habit Hero
    if (achievement.name === 'Habit Hero' && criteria.streak_days) {
      const streak = await getCurrentStreak(userId);
      if (streak >= criteria.streak_days) {
        shouldAward = true;
      }
    }

    if (shouldAward) {
      // Award achievement
      await supabase.from('user_achievements').insert({
        user_id: userId,
        achievement_id: achievement.id,
      });

      // Add points
      await addPoints(userId, achievement.points_value);

      newlyEarned.push(achievement.id);
    }
  }

  return newlyEarned;
}

async function getCurrentStreak(userId: string): Promise<number> {
  const supabase = createClient();
  const { data: logs } = await supabase
    .from('habit_logs')
    .select('date')
    .eq('user_id', userId)
    .order('date', { ascending: false });

  if (!logs || logs.length === 0) return 0;

  const dates = [...new Set(logs.map((l) => l.date))].sort().reverse();
  let streak = 0;
  const today = new Date().toISOString().split('T')[0];

  for (let i = 0; i < dates.length; i++) {
    const expectedDate = new Date();
    expectedDate.setDate(expectedDate.getDate() - i);
    const expectedDateStr = expectedDate.toISOString().split('T')[0];

    if (dates[i] === expectedDateStr || dates[i] === today) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

async function getPerfectDays(userId: string, days: number): Promise<number> {
  const supabase = createClient();
  const { data: routines } = await supabase
    .from('user_routines')
    .select('routine_template_id')
    .eq('user_id', userId)
    .eq('is_active', true);

  if (!routines || routines.length === 0) return 0;

  const { data: logs } = await supabase
    .from('habit_logs')
    .select('date, routine_template_id')
    .eq('user_id', userId)
    .gte('date', new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

  // Count days where all routines were completed
  const logsByDate: Record<string, Set<string>> = {};
  logs?.forEach((log) => {
    if (!logsByDate[log.date]) logsByDate[log.date] = new Set();
    logsByDate[log.date].add(log.routine_template_id);
  });

  let perfectDays = 0;
  Object.values(logsByDate).forEach((completedRoutines) => {
    if (completedRoutines.size === routines.length) {
      perfectDays++;
    }
  });

  return perfectDays;
}

async function getScoreIncrease(userId: string): Promise<number> {
  const supabase = createClient();
  const { data: analyses } = await supabase
    .from('analyses')
    .select('score, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (!analyses || analyses.length < 2) return 0;

  const firstScore = analyses[0].score;
  const lastScore = analyses[analyses.length - 1].score;

  return lastScore - firstScore;
}

async function addPoints(userId: string, points: number): Promise<void> {
  const supabase = createClient();

  // Get current points
  const { data: current } = await supabase
    .from('user_points')
    .select('total_points, current_level')
    .eq('user_id', userId)
    .single();

  const newTotal = (current?.total_points || 0) + points;
  const newLevel = Math.floor(newTotal / 1000) + 1;

  await supabase
    .from('user_points')
    .upsert({
      user_id: userId,
      total_points: newTotal,
      current_level: newLevel,
    });
}

