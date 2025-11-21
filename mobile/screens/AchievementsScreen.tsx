import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { Trophy, Award, Target, Flame } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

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

export default function AchievementsScreen() {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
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

    try {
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
    } catch (error) {
      console.error('Error loading achievements data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  const earnedCount = Object.keys(userAchievements).length;
  const totalAchievements = achievements.length;

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        {/* Points Display */}
        <View style={[styles.pointsCard, { backgroundColor: theme.colors.card }]}>
          <View style={styles.pointsHeader}>
            <Trophy size={32} color="#f59e0b" />
            <View style={styles.pointsInfo}>
              <Text style={[styles.pointsValue, { color: theme.colors.text }]}>{points}</Text>
              <Text style={[styles.pointsLabel, { color: theme.colors.textSecondary }]}>Points</Text>
            </View>
            <View style={styles.levelInfo}>
              <Text style={[styles.levelValue, { color: theme.colors.text }]}>Level {level}</Text>
              <Text style={[styles.levelLabel, { color: theme.colors.textSecondary }]}>Current</Text>
            </View>
          </View>
        </View>

        {/* Achievements */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Award size={24} color={theme.colors.primary} />
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Achievements</Text>
            <View style={[styles.badge, { backgroundColor: theme.colors.primary + '20' }]}>
              <Text style={[styles.badgeText, { color: theme.colors.primary }]}>
                {earnedCount} / {totalAchievements}
              </Text>
            </View>
          </View>
          <View style={styles.achievementsGrid}>
            {achievements.map((achievement) => {
              const earned = !!userAchievements[achievement.id];
              return (
                <View
                  key={achievement.id}
                  style={[
                    styles.achievementCard,
                    { backgroundColor: theme.colors.card },
                    !earned && styles.achievementCardLocked,
                  ]}
                >
                  <Text style={styles.achievementIcon}>{achievement.badge_icon || '🏆'}</Text>
                  <Text style={[styles.achievementName, { color: theme.colors.text }]}>
                    {achievement.name}
                  </Text>
                  <Text style={[styles.achievementDesc, { color: theme.colors.textSecondary }]}>
                    {achievement.description}
                  </Text>
                  <View style={styles.achievementPoints}>
                    <Text style={[styles.achievementPointsText, { color: theme.colors.primary }]}>
                      +{achievement.points_value} pts
                    </Text>
                  </View>
                  {earned && (
                    <View style={styles.earnedBadge}>
                      <Text style={styles.earnedBadgeText}>✓ Earned</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Challenges */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Target size={24} color={theme.colors.primary} />
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Challenges</Text>
          </View>
          {challenges.length > 0 ? (
            challenges.map((challenge) => (
              <View
                key={challenge.id}
                style={[styles.challengeCard, { backgroundColor: theme.colors.card }]}
              >
                <Text style={[styles.challengeName, { color: theme.colors.text }]}>
                  {challenge.name}
                </Text>
                <Text style={[styles.challengeDesc, { color: theme.colors.textSecondary }]}>
                  {challenge.description}
                </Text>
                {challenge.completed_at ? (
                  <View style={styles.completedBadge}>
                    <Text style={styles.completedBadgeText}>Completed</Text>
                  </View>
                ) : (
                  <Text style={[styles.challengeDates, { color: theme.colors.textSecondary }]}>
                    {new Date(challenge.start_date).toLocaleDateString()} -{' '}
                    {new Date(challenge.end_date).toLocaleDateString()}
                  </Text>
                )}
              </View>
            ))
          ) : (
            <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
              No active challenges
            </Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
  },
  pointsCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 3,
        }),
  },
  pointsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  pointsInfo: {
    alignItems: 'center',
  },
  pointsValue: {
    fontSize: 36,
    fontWeight: '700',
  },
  pointsLabel: {
    fontSize: 14,
    marginTop: 4,
  },
  levelInfo: {
    alignItems: 'center',
  },
  levelValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  levelLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    flex: 1,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  achievementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  achievementCard: {
    width: '48%',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    position: 'relative',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.1,
          shadowRadius: 2,
          elevation: 2,
        }),
  },
  achievementCardLocked: {
    opacity: 0.6,
  },
  achievementIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  achievementName: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 4,
  },
  achievementDesc: {
    fontSize: 11,
    textAlign: 'center',
    marginBottom: 8,
  },
  achievementPoints: {
    marginTop: 4,
  },
  achievementPointsText: {
    fontSize: 12,
    fontWeight: '600',
  },
  earnedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#10b981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  earnedBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  challengeCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.1,
          shadowRadius: 2,
          elevation: 2,
        }),
  },
  challengeName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  challengeDesc: {
    fontSize: 14,
    marginBottom: 8,
  },
  challengeDates: {
    fontSize: 12,
  },
  completedBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
  },
  completedBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyText: {
    textAlign: 'center',
    padding: 20,
    fontSize: 14,
  },
});

