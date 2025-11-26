import React, { useEffect, useState, useMemo } from 'react';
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
import { Trophy, Award, Target, Flame, CheckCircle2 } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { PremiumCard } from '../components/ui/PremiumCard';
import { GlassView } from '../components/ui/GlassView';
import { AnimatedText } from '../components/ui/AnimatedText';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';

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
  criteria: any;
  progress?: any;
  completed_at?: string;
  user_challenge_id?: string;
  is_joined?: boolean;
};

export default function AchievementsScreen() {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isDark = colorScheme === 'dark';
  
  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }
  
  // Pulse animation for trophy icon
  const trophyScale = useSharedValue(1);
  React.useEffect(() => {
    trophyScale.value = withRepeat(
      withTiming(1.05, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);
  
  const trophyAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: trophyScale.value }],
  }));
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

  const calculateChallengeProgress = async (userId: string, challenge: any) => {
    const criteria = challenge.criteria || {};
    const startDate = new Date(challenge.start_date);
    const endDate = new Date(challenge.end_date);
    const today = new Date();
    const now = today < endDate ? today : endDate;

    let current = 0;
    let target = 0;

    // Calculate based on challenge criteria
    if (criteria.task_completions) {
      // Count task completions in date range
      const { data: completions } = await supabase
        .from('habit_logs')
        .select('date')
        .eq('user_id', userId)
        .gte('date', challenge.start_date)
        .lte('date', challenge.end_date);

      current = completions?.length || 0;
      target = criteria.task_completions;
    } else if (criteria.daily_streak) {
      // Calculate consecutive days with task completions
      const { data: logs } = await supabase
        .from('habit_logs')
        .select('date')
        .eq('user_id', userId)
        .gte('date', challenge.start_date)
        .lte('date', challenge.end_date)
        .order('date', { ascending: true });

      if (logs && logs.length > 0) {
        const uniqueDates = Array.from(new Set(logs.map((l: any) => l.date))).sort();
        let maxStreak = 0;
        let currentStreak = 0;
        let lastDate: string | null = null;

        for (const date of uniqueDates) {
          const dateObj = new Date(date);
          if (lastDate) {
            const lastDateObj = new Date(lastDate);
            const daysDiff = Math.floor((dateObj.getTime() - lastDateObj.getTime()) / (1000 * 60 * 60 * 24));
            if (daysDiff === 1) {
              // Consecutive day
              currentStreak++;
            } else {
              // Streak broken
              maxStreak = Math.max(maxStreak, currentStreak);
              currentStreak = 1;
            }
          } else {
            currentStreak = 1;
          }
          lastDate = date;
        }
        maxStreak = Math.max(maxStreak, currentStreak);
        current = maxStreak;
      }
      target = criteria.daily_streak;
    } else if (criteria.weekly_tasks) {
      // Count weekly task completions
      const { data: completions } = await supabase
        .from('habit_logs')
        .select('date, task_name')
        .eq('user_id', userId)
        .gte('date', challenge.start_date)
        .lte('date', challenge.end_date);

      const weeklyTasks = new Set();
      completions?.forEach((c: any) => {
        // Check if task is weekly (would need to check routine templates)
        weeklyTasks.add(c.task_name);
      });
      current = weeklyTasks.size;
      target = criteria.weekly_tasks;
    } else if (criteria.analysis_count) {
      // Count analyses in date range
      const { data: analyses } = await supabase
        .from('analyses')
        .select('id')
        .eq('user_id', userId)
        .gte('created_at', startDate.toISOString())
        .lte('created_at', endDate.toISOString());

      current = analyses?.length || 0;
      target = criteria.analysis_count;
    }

    return {
      progress: { current, target, percentage: target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0 },
      current,
      target,
    };
  };

  const joinChallenge = async (challengeId: string) => {
    if (!user) return;

    try {
      const { error } = await supabase.from('user_challenges').insert({
        user_id: user.id,
        challenge_id: challengeId,
        progress: {},
      });

      if (error) {
        console.error('Error joining challenge:', error);
        return;
      }

      // Reload data
      await loadData();
    } catch (error) {
      console.error('Error joining challenge:', error);
    }
  };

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

      // Load challenges with user's challenge entries filtered
      const { data: challengesData } = await supabase
        .from('challenges')
        .select('*, user_challenges(id, progress, completed_at, user_id)')
        .eq('is_active', true)
        .order('start_date', { ascending: false })
        .limit(10);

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
        // Add null checks to prevent NaN values
        setPoints(pointsData.total_points ?? 0);
        setLevel(pointsData.current_level ?? 1);
      } else {
        // Initialize points for new user
        await supabase.from('user_points').insert({
          user_id: user.id,
          total_points: 0,
          current_level: 1,
        });
        // Set initial values
        setPoints(0);
        setLevel(1);
      }

      if (challengesData) {
        // Calculate progress for each challenge
        const formatted = await Promise.all(
          challengesData.map(async (c: any) => {
            // Filter user_challenges to only include the current user's entry
            const userChallenge = c.user_challenges?.find((uc: any) => uc.user_id === user.id);
            const isJoined = !!userChallenge;
            let progress = userChallenge?.progress || {};
            let currentProgress = 0;
            let targetProgress = 0;

            if (isJoined && c.criteria) {
              // Calculate actual progress based on criteria
              const calculatedProgress = await calculateChallengeProgress(user.id, c);
              progress = calculatedProgress.progress;
              currentProgress = calculatedProgress.current;
              targetProgress = calculatedProgress.target;

              // Check if challenge is completed and update if needed
              if (calculatedProgress.current >= calculatedProgress.target && !userChallenge?.completed_at) {
                // Mark as completed
                await supabase
                  .from('user_challenges')
                  .update({ completed_at: new Date().toISOString() })
                  .eq('id', userChallenge.id);
              }
            }

            return {
              ...c,
              progress,
              currentProgress,
              targetProgress,
              completed_at: userChallenge?.completed_at,
              user_challenge_id: userChallenge?.id,
              is_joined: isJoined,
            };
          })
        );
        setChallenges(formatted);
      }
    } catch (error) {
      console.error('Error loading achievements data:', error);
    } finally {
      setLoading(false);
    }
  };

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
      },
      content: {
        padding: rs(20),
      },
      pointsCard: {
        borderRadius: responsiveBorderRadius(16, scaling),
        padding: rs(20),
        marginBottom: rvs(24),
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(2) },
              shadowOpacity: 0.1,
              shadowRadius: rvs(4),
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
        fontSize: rms(36),
        fontWeight: '700',
      },
      pointsLabel: {
        fontSize: rms(14),
        marginTop: rvs(4),
      },
      levelInfo: {
        alignItems: 'center',
      },
      levelValue: {
        fontSize: rms(24),
        fontWeight: '700',
      },
      levelLabel: {
        fontSize: rms(12),
        marginTop: rvs(4),
      },
      section: {
        marginBottom: rvs(24),
      },
      sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(16),
        gap: rs(8),
      },
      sectionTitle: {
        fontSize: rms(20),
        fontWeight: '700',
        flex: 1,
      },
      badge: {
        paddingHorizontal: rs(12),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(12, scaling),
      },
      badgeText: {
        fontSize: rms(12),
        fontWeight: '600',
      },
      achievementsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: rs(12),
      },
      achievementCard: {
        alignItems: 'center',
        position: 'relative',
        minHeight: rvs(180),
      },
      achievementCardLocked: {
        opacity: 0.6,
      },
      achievementIcon: {
        fontSize: rms(48),
        marginBottom: rvs(8),
      },
      achievementName: {
        fontSize: rms(14),
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: rvs(4),
      },
      achievementDesc: {
        fontSize: rms(11),
        textAlign: 'center',
        marginBottom: rvs(8),
      },
      achievementPoints: {
        marginTop: rvs(4),
      },
      achievementPointsText: {
        fontSize: rms(12),
        fontWeight: '600',
      },
      earnedBadge: {
        position: 'absolute',
        top: rvs(8),
        right: rs(8),
        backgroundColor: '#10b981',
        paddingHorizontal: rs(8),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(8, scaling),
      },
      earnedBadgeText: {
        color: '#fff',
        fontSize: rms(10),
        fontWeight: '600',
      },
      challengeCard: {
        borderRadius: responsiveBorderRadius(12, scaling),
        padding: rs(16),
        marginBottom: rvs(12),
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(1) },
              shadowOpacity: 0.1,
              shadowRadius: rvs(2),
              elevation: 2,
            }),
      },
      challengeCardCompleted: {
        opacity: 0.8,
        borderWidth: 1,
        borderColor: '#10b981',
      },
      challengeHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: rvs(8),
      },
      challengeHeaderLeft: {
        flex: 1,
      },
      challengeName: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      challengeType: {
        fontSize: rms(12),
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      challengeDesc: {
        fontSize: rms(14),
        marginBottom: rvs(12),
        lineHeight: rms(20),
      },
      challengeDates: {
        fontSize: rms(12),
        marginTop: rvs(8),
      },
      progressContainer: {
        marginTop: rvs(8),
        marginBottom: rvs(8),
      },
      progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: rvs(6),
      },
      progressText: {
        fontSize: rms(12),
        fontWeight: '500',
      },
      progressPercentage: {
        fontSize: rms(12),
        fontWeight: '600',
      },
      progressBar: {
        height: rvs(8),
        borderRadius: responsiveBorderRadius(4, scaling),
        overflow: 'hidden',
      },
      progressFill: {
        height: '100%',
        borderRadius: responsiveBorderRadius(4, scaling),
        transition: 'width 0.3s ease',
      },
      completedBadge: {
        backgroundColor: '#10b981',
        paddingHorizontal: rs(10),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(8, scaling),
      },
      completedBadgeText: {
        color: '#fff',
        fontSize: rms(11),
        fontWeight: '600',
      },
      joinBadge: {
        paddingHorizontal: rs(12),
        paddingVertical: rvs(6),
        borderRadius: responsiveBorderRadius(8, scaling),
      },
      joinBadgeText: {
        color: '#fff',
        fontSize: rms(12),
        fontWeight: '600',
      },
      emptyText: {
        textAlign: 'center',
        padding: rs(20),
        fontSize: rms(14),
      },
    });
  }, [scaling, insets.top, insets.bottom]);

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
    <ScrollView 
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + scaling.verticalScale(20) }}
      showsVerticalScrollIndicator={false}
    >
      {/* Glass Header */}
      <GlassView
        intensity={isDark ? 20 : 15}
        style={{
          paddingTop: insets.top + 20,
          paddingBottom: 20,
          paddingHorizontal: scaling.scale(20),
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border + '40',
        }}
      >
        <MotiView
          from={{ opacity: 0, translateY: -10 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>Achievements</Text>
        </MotiView>
      </GlassView>

      <View style={[styles.content, { paddingTop: scaling.verticalScale(20) }]}>
        {/* Points Display */}
        <MotiView
          from={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'timing', duration: 600 }}
        >
          <PremiumCard
            gradientColors={['#f59e0b', '#d97706']}
            style={{ marginBottom: scaling.verticalScale(24) }}
          >
            <View style={styles.pointsHeader}>
              <Animated.View style={trophyAnimatedStyle}>
                <Trophy size={32} color="#fff" />
              </Animated.View>
              <View style={styles.pointsInfo}>
                <AnimatedText
                  value={Number.isNaN(points) || points === null || points === undefined ? 0 : points}
                  style={[styles.pointsValue, { color: '#fff' }]}
                  duration={1000}
                />
                <Text style={[styles.pointsLabel, { color: 'rgba(255,255,255,0.9)' }]}>Points</Text>
              </View>
              <View style={styles.levelInfo}>
                <Text style={[styles.levelValue, { color: '#fff' }]}>Level {Number.isNaN(level) || level === null || level === undefined ? 1 : level}</Text>
                <Text style={[styles.levelLabel, { color: 'rgba(255,255,255,0.9)' }]}>Current</Text>
              </View>
            </View>
          </PremiumCard>
        </MotiView>

        {/* Achievements */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 200 }}
          style={styles.section}
        >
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
            {achievements.map((achievement, index) => {
              const earned = !!userAchievements[achievement.id];
              return (
                <MotiView
                  key={achievement.id}
                  from={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'timing', duration: 400, delay: 300 + index * 50 }}
                  style={{ width: '48%' }}
                >
                  <PremiumCard
                    variant={earned ? 'default' : 'glass'}
                    gradientColors={earned ? ['#10b981', '#059669'] : undefined}
                    delay={index * 50}
                    style={[
                      styles.achievementCard,
                      !earned && styles.achievementCardLocked,
                    ]}
                  >
                    <Text style={styles.achievementIcon}>{achievement.badge_icon || '🏆'}</Text>
                    <Text style={[styles.achievementName, { color: earned ? '#fff' : theme.colors.text }]}>
                      {achievement.name}
                    </Text>
                    <Text style={[styles.achievementDesc, { color: earned ? 'rgba(255,255,255,0.9)' : theme.colors.textSecondary }]}>
                      {achievement.description}
                    </Text>
                    <View style={styles.achievementPoints}>
                      <Text style={[styles.achievementPointsText, { color: earned ? '#fff' : theme.colors.primary }]}>
                        +{achievement.points_value} pts
                      </Text>
                    </View>
                    {earned && (
                      <View style={styles.earnedBadge}>
                        <Text style={styles.earnedBadgeText}>✓ Earned</Text>
                      </View>
                    )}
                  </PremiumCard>
                </MotiView>
              );
            })}
          </View>
        </MotiView>

        {/* Challenges */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Target size={24} color={theme.colors.primary} />
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Challenges</Text>
          </View>
          {challenges.length > 0 ? (
            challenges.map((challenge) => {
              const progressPercentage = challenge.targetProgress > 0
                ? Math.min(100, Math.round((challenge.currentProgress / challenge.targetProgress) * 100))
                : 0;
              const isActive = new Date(challenge.end_date) >= new Date();
              const isCompleted = !!challenge.completed_at;

              return (
                <TouchableOpacity
                  key={challenge.id}
                  style={[
                    styles.challengeCard,
                    { backgroundColor: theme.colors.card },
                    isCompleted && styles.challengeCardCompleted,
                  ]}
                  onPress={() => {
                    if (!challenge.is_joined && isActive) {
                      joinChallenge(challenge.id);
                    }
                  }}
                >
                  <View style={styles.challengeHeader}>
                    <View style={styles.challengeHeaderLeft}>
                      <Text style={[styles.challengeName, { color: theme.colors.text }]}>
                        {challenge.name}
                      </Text>
                      <Text style={[styles.challengeType, { color: theme.colors.textSecondary }]}>
                        {challenge.challenge_type === 'monthly' ? 'Monthly' : 
                         challenge.challenge_type === 'personal' ? 'Personal' : 'Community'}
                      </Text>
                    </View>
                    {isCompleted && (
                      <View style={styles.completedBadge}>
                        <Text style={styles.completedBadgeText}>✓ Completed</Text>
                      </View>
                    )}
                    {!challenge.is_joined && isActive && (
                      <View style={[styles.joinBadge, { backgroundColor: theme.colors.primary }]}>
                        <Text style={styles.joinBadgeText}>Join</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.challengeDesc, { color: theme.colors.textSecondary }]}>
                    {challenge.description}
                  </Text>
                  {challenge.is_joined && challenge.targetProgress > 0 && (
                    <View style={styles.progressContainer}>
                      <View style={styles.progressHeader}>
                        <Text style={[styles.progressText, { color: theme.colors.text }]}>
                          Progress: {challenge.currentProgress} / {challenge.targetProgress}
                        </Text>
                        <Text style={[styles.progressPercentage, { color: theme.colors.primary }]}>
                          {progressPercentage}%
                        </Text>
                      </View>
                      <View style={[styles.progressBar, { backgroundColor: theme.colors.border }]}>
                        <View
                          style={[
                            styles.progressFill,
                            {
                              width: `${progressPercentage}%`,
                              backgroundColor: isCompleted ? theme.colors.success : theme.colors.primary,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  )}
                  <Text style={[styles.challengeDates, { color: theme.colors.textSecondary }]}>
                    {new Date(challenge.start_date).toLocaleDateString()} -{' '}
                    {new Date(challenge.end_date).toLocaleDateString()}
                  </Text>
                </TouchableOpacity>
              );
            })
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

