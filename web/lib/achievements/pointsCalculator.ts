import { createClient } from '@/lib/supabase/client';

export async function calculatePointsForTaskCompletion(userId: string): Promise<number> {
  // Base points for completing a task
  return 10;
}

export async function calculatePointsForStreak(userId: string, streakDays: number): Promise<number> {
  // Bonus points for streaks
  if (streakDays >= 30) return 50;
  if (streakDays >= 7) return 25;
  if (streakDays >= 3) return 10;
  return 0;
}

export async function addPointsToUser(userId: string, points: number): Promise<void> {
  const supabase = createClient();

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

