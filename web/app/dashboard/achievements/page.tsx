'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { AchievementBadge } from '@/components/achievements/AchievementBadge';
import { PointsDisplay } from '@/components/achievements/PointsDisplay';
import { ChallengeCard } from '@/components/achievements/ChallengeCard';
import { motion } from 'framer-motion';
import { Trophy, Award, Target } from 'lucide-react';

type Achievement = {
  id: string;
  name: string;
  description: string;
  badge_icon: string;
  points_value: number;
  earned_at?: string;
};

type Challenge = {
  id: string;
  name: string;
  description: string;
  challenge_type: string;
  start_date: string;
  end_date: string;
  progress?: any;
  completed_at?: string;
};

export default function AchievementsPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [userAchievements, setUserAchievements] = useState<Record<string, string>>({});
  const [points, setPoints] = useState(0);
  const [level, setLevel] = useState(1);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    // Load achievements
    const { data: achievementsData } = await supabase
      .from('achievements')
      .select('*')
      .order('points_value', { ascending: false });

    // Load user achievements
    const { data: userAchievementsData } = await supabase
      .from('user_achievements')
      .select('achievement_id, earned_at')
      .eq('user_id', user.id);

    // Load points
    const { data: pointsData } = await supabase
      .from('user_points')
      .select('total_points, current_level')
      .eq('user_id', user.id)
      .single();

    // Load challenges
    const { data: challengesData } = await supabase
      .from('challenges')
      .select('*, user_challenges(progress, completed_at)')
      .eq('is_active', true)
      .order('start_date', { ascending: false })
      .limit(5);

    if (achievementsData) {
      setAchievements(achievementsData);
    }

    if (userAchievementsData) {
      const earnedMap: Record<string, string> = {};
      userAchievementsData.forEach((ua) => {
        earnedMap[ua.achievement_id] = ua.earned_at;
      });
      setUserAchievements(earnedMap);
    }

    if (pointsData) {
      setPoints(pointsData.total_points);
      setLevel(pointsData.current_level);
    } else {
      // Initialize points for new user
      await supabase.from('user_points').insert({
        user_id: user.id,
        total_points: 0,
        current_level: 1,
      });
    }

    if (challengesData) {
      const formatted = challengesData.map((c: any) => ({
        ...c,
        progress: c.user_challenges?.[0]?.progress || {},
        completed_at: c.user_challenges?.[0]?.completed_at,
      }));
      setChallenges(formatted);
    }

    setLoading(false);
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading achievements...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  const earnedCount = Object.keys(userAchievements).length;
  const totalAchievements = achievements.length;

  return (
    <ProtectedRoute>
      <SubscriptionGate>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
              Achievements
            </h1>
            <p className="text-gray-600">Track your achievements, points, and challenges</p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <PointsDisplay points={points} level={level} />
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card>
                <div className="flex items-center mb-4">
                  <Trophy className="w-6 h-6 text-yellow-600 mr-3" />
                  <h2 className="text-2xl font-bold text-gray-900">Achievements</h2>
                  <div className="ml-auto">
                    <Badge>{earnedCount} / {totalAchievements}</Badge>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {achievements.map((achievement) => (
                    <AchievementBadge
                      key={achievement.id}
                      achievement={achievement}
                      earned={!!userAchievements[achievement.id]}
                      earnedAt={userAchievements[achievement.id]}
                    />
                  ))}
                </div>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card>
                <div className="flex items-center mb-4">
                  <Target className="w-6 h-6 text-purple-600 mr-3" />
                  <h2 className="text-2xl font-bold text-gray-900">Challenges</h2>
                </div>
                <div className="space-y-4">
                  {challenges.length > 0 ? (
                    challenges.map((challenge) => (
                      <ChallengeCard key={challenge.id} challenge={challenge} />
                    ))
                  ) : (
                    <p className="text-center text-gray-500 py-8">No active challenges</p>
                  )}
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

