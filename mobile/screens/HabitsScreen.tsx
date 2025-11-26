import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import {
  getIndividualHabits,
  getHabitCompletionHistory,
  calculateHabitImpact,
  getHabitInsights,
  IndividualHabit,
  HabitImpact,
  HabitInsight,
  HabitCompletionHistory,
} from '../lib/routines/habits';
import { TrendingUp, Flame, Award, Lightbulb, BarChart3 } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { PremiumCard } from '../components/ui/PremiumCard';
import { GlassView } from '../components/ui/GlassView';
import { MotiView } from 'moti';
import { AnimatedText } from '../components/ui/AnimatedText';

export default function HabitsScreen({ navigation }: any) {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  
  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }
  
  // Create scaling shortcuts for use in JSX
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;
  
  const [habits, setHabits] = useState<IndividualHabit[]>([]);
  const [habitImpacts, setHabitImpacts] = useState<HabitImpact[]>([]);
  const [insights, setInsights] = useState<HabitInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedHabit, setSelectedHabit] = useState<string | null>(null);
  const [habitHistory, setHabitHistory] = useState<HabitCompletionHistory[]>([]);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Load individual habits
      const habitsData = await getIndividualHabits(user.id);
      setHabits(habitsData);

      // Calculate impact for each habit
      const impacts: HabitImpact[] = [];
      for (const habit of habitsData) {
        const impact = await calculateHabitImpact(user.id, habit.name);
        impacts.push(impact);
      }
      // Sort by impact (high to low)
      impacts.sort((a, b) => {
        if (a.impactLevel === 'high' && b.impactLevel !== 'high') return -1;
        if (a.impactLevel !== 'high' && b.impactLevel === 'high') return 1;
        return b.scoreCorrelation - a.scoreCorrelation;
      });
      setHabitImpacts(impacts);

      // Get insights
      const insightsData = await getHabitInsights(user.id);
      setInsights(insightsData);
    } catch (error) {
      console.error('Error loading habit analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadHabitHistory = async (habitName: string) => {
    if (!user) return;
    const history = await getHabitCompletionHistory(user.id, habitName, 30);
    setHabitHistory(history);
  };

  const getImpactColor = (impactLevel: string) => {
    switch (impactLevel) {
      case 'high':
        return '#10b981'; // green
      case 'medium':
        return '#f59e0b'; // orange
      case 'low':
        return '#8b5cf6'; // purple
      default:
        return theme.colors.textSecondary;
    }
  };

  const renderMiniChart = (history: HabitCompletionHistory[], rs: (size: number) => number, rvs: (size: number) => number) => {
    if (history.length === 0) return null;

    const completedCount = history.filter(h => h.completed).length;
    const totalDays = history.length;
    const percentage = (completedCount / totalDays) * 100;

    // Simple bar representation
    const bars = Math.min(10, totalDays);
    const completedBars = Math.round((percentage / 100) * bars);

    return (
      <View style={styles.miniChart}>
        {Array.from({ length: bars }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.miniChartBar,
              {
                backgroundColor: i < completedBars
                  ? theme.colors.primary
                  : theme.colors.border,
                height: rvs(20),
                width: rs(3),
              },
            ]}
          />
        ))}
      </View>
    );
  };

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;

    return StyleSheet.create({
      container: {
        flex: 1,
      },
      scrollView: {
        flex: 1,
      },
      content: {
        paddingHorizontal: rs(20),
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
        marginBottom: rvs(8),
      },
      subtitle: {
        fontSize: rms(16),
        marginBottom: rvs(24),
      },
      statsRow: {
        flexDirection: 'row',
        gap: rs(12),
        marginBottom: rvs(24),
      },
      statCard: {
        flex: 1,
        borderRadius: responsiveBorderRadius(20),
        padding: rs(20),
        alignItems: 'center',
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(12),
          elevation: 5,
        }),
      },
      statValue: {
        fontSize: rms(24),
        fontWeight: '700',
        marginBottom: rvs(4),
      },
      statLabel: {
        fontSize: rms(12),
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      sectionTitle: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(16),
        marginTop: rvs(8),
      },
      impactCard: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(20),
        marginBottom: rvs(16),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(12),
          elevation: 5,
        }),
      },
      impactHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: rvs(8),
      },
      impactTitle: {
        fontSize: rms(18),
        fontWeight: '600',
        flex: 1,
      },
      impactBadge: {
        paddingHorizontal: rs(8),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(8),
      },
      impactBadgeText: {
        fontSize: rms(10),
        fontWeight: '600',
        color: '#fff',
        textTransform: 'uppercase',
      },
      impactDescription: {
        fontSize: rms(14),
        marginTop: rvs(4),
      },
      impactStats: {
        flexDirection: 'row',
        gap: rs(16),
        marginTop: rvs(8),
      },
      impactStat: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(4),
      },
      habitCard: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(20),
        marginBottom: rvs(16),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(12),
          elevation: 5,
        }),
      },
      habitHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: rvs(12),
      },
      habitName: {
        fontSize: rms(16),
        fontWeight: '600',
        flex: 1,
      },
      habitStats: {
        flexDirection: 'row',
        gap: rs(16),
        marginBottom: rvs(8),
      },
      habitStat: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(4),
      },
      habitStatLabel: {
        fontSize: rms(12),
      },
      habitStatValue: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      miniChart: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: rs(2),
        height: rvs(20),
        marginTop: rvs(8),
      },
      miniChartBar: {
        borderRadius: responsiveBorderRadius(2),
      },
      insightCard: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(20),
        marginBottom: rvs(16),
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: rs(16),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(12),
          elevation: 5,
        }),
      },
      insightIcon: {
        marginTop: rvs(2),
      },
      insightContent: {
        flex: 1,
      },
      insightTitle: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      insightDescription: {
        fontSize: rms(14),
        lineHeight: rms(20),
      },
      emptyCard: {
        borderRadius: responsiveBorderRadius(16),
        padding: rs(40),
        alignItems: 'center',
        marginTop: rvs(60),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.1,
          shadowRadius: rvs(4),
          elevation: 3,
        }),
      },
      emptyTitle: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(8),
      },
      emptyText: {
        fontSize: rms(14),
        textAlign: 'center',
        marginBottom: rvs(24),
        lineHeight: rms(20),
      },
      button: {
        borderRadius: responsiveBorderRadius(12),
        paddingVertical: rvs(14),
        paddingHorizontal: rs(24),
        alignItems: 'center',
      },
      buttonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      loadingText: {
        marginTop: rvs(16),
        fontSize: rms(14),
      },
    });
  }, [scaling, insets.bottom, theme]);

  // Calculate overall stats
  const totalHabits = habits.length;
  const avgCompletion = habits.length > 0
    ? Math.round(habits.reduce((sum, h) => sum + h.completionRate, 0) / habits.length)
    : 0;
  const bestHabit = habits.length > 0
    ? habits.reduce((best, current) =>
        current.completionRate > best.completionRate ? current : best
      )
    : null;

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + scaling.verticalScale(20), paddingBottom: insets.bottom + scaling.verticalScale(20) },
          ]}
        >
          <Skeleton width="100%" height={32} style={{ marginBottom: 16 }} />
          <Skeleton width="100%" height={20} style={{ marginBottom: 24 }} />
          <View style={styles.statsRow}>
            <Skeleton width="30%" height={120} borderRadius={responsiveBorderRadius(16)} />
            <Skeleton width="30%" height={120} borderRadius={responsiveBorderRadius(16)} />
            <Skeleton width="30%" height={120} borderRadius={responsiveBorderRadius(16)} />
          </View>
          <Skeleton width="100%" height={150} borderRadius={responsiveBorderRadius(16)} style={{ marginTop: 24 }} />
        </ScrollView>
      </View>
    );
  }

  if (habits.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + scaling.verticalScale(20), paddingBottom: insets.bottom + scaling.verticalScale(20) },
          ]}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>Habit Analytics</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Track and analyze your oral hygiene habits
          </Text>
          <EmptyState
            icon="📊"
            title="No Habits Tracked Yet"
            description="Start tracking your habits by setting up routines. Complete tasks daily to see analytics and insights about which habits have the most impact on your oral health scores."
            actionLabel="Set Up Routines"
            onAction={() => navigation.navigate('Routines')}
          />
        </ScrollView>
      </View>
    );
  }

  const topImpacts = habitImpacts.slice(0, 3);

  return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + scaling.verticalScale(20), paddingBottom: insets.bottom + scaling.verticalScale(20) },
          ]}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>Habit Analytics</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Discover which habits have the most impact on your scores
          </Text>

          {/* Overall Stats */}
          <View style={styles.statsRow}>
            <MotiView
              from={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', delay: 100 }}
            >
              <PremiumCard variant="default" style={{ flex: 1, alignItems: 'center' }}>
                <View style={[styles.iconContainer, { backgroundColor: theme.colors.primaryLight + '20', width: rs(48), height: rvs(48), borderRadius: responsiveBorderRadius(14), justifyContent: 'center', alignItems: 'center', marginBottom: rvs(12) }]}>
                  <BarChart3 size={24} color={theme.colors.primary} />
                </View>
                <AnimatedText
                  value={totalHabits}
                  style={[styles.statValue, { color: theme.colors.primary }]}
                />
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
                  Habits Tracked
                </Text>
              </PremiumCard>
            </MotiView>
            <MotiView
              from={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', delay: 200 }}
            >
              <PremiumCard variant="default" style={{ flex: 1, alignItems: 'center' }}>
                <View style={[styles.iconContainer, { backgroundColor: '#8b5cf6' + '20', width: rs(48), height: rvs(48), borderRadius: responsiveBorderRadius(14), justifyContent: 'center', alignItems: 'center', marginBottom: rvs(12) }]}>
                  <TrendingUp size={24} color="#8b5cf6" />
                </View>
                <AnimatedText
                  value={avgCompletion}
                  style={[styles.statValue, { color: '#8b5cf6' }]}
                  formatter={(val) => `${val}%`}
                />
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
                  Avg Completion
                </Text>
              </PremiumCard>
            </MotiView>
            <MotiView
              from={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', delay: 300 }}
            >
              <PremiumCard variant="default" style={{ flex: 1, alignItems: 'center' }}>
                {bestHabit && (
                  <>
                    <View style={[styles.iconContainer, { backgroundColor: theme.colors.accentLight, width: rs(48), height: rvs(48), borderRadius: responsiveBorderRadius(14), justifyContent: 'center', alignItems: 'center', marginBottom: rvs(12) }]}>
                      <Award size={24} color={theme.colors.accent} />
                    </View>
                    <Text
                      style={[styles.statLabel, { 
                        color: theme.colors.textSecondary, 
                        marginTop: rvs(4),
                        fontSize: rms(10),
                        textAlign: 'center',
                      }]}
                      numberOfLines={2}
                      adjustsFontSizeToFit={true}
                      minimumFontScale={0.7}
                    >
                      {bestHabit.normalizedName}
                    </Text>
                  </>
                )}
              </PremiumCard>
            </MotiView>
          </View>

          {/* Impact Analysis Section */}
          {topImpacts.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Top Impact Habits
              </Text>
              {topImpacts.map((impact, index) => (
                <MotiView
                  key={index}
                  from={{ opacity: 0, translateY: 20 }}
                  animate={{ opacity: 1, translateY: 0 }}
                  transition={{ type: 'timing', duration: 400, delay: index * 100 }}
                >
                  <PremiumCard variant="default" style={{ marginBottom: rvs(16) }}>
                  <View style={styles.impactHeader}>
                    <Text style={[styles.impactTitle, { color: theme.colors.text }]}>
                      {impact.normalizedName}
                    </Text>
                    <Badge 
                      variant={impact.impactLevel === 'high' ? 'success' : impact.impactLevel === 'medium' ? 'warning' : 'info'}
                      size="sm"
                    >
                      {impact.impactLevel} impact
                    </Badge>
                  </View>
                  <Text style={[styles.impactDescription, { color: theme.colors.textSecondary }]}>
                    {impact.description}
                  </Text>
                  <View style={styles.impactStats}>
                    <View style={styles.impactStat}>
                      <Text style={[styles.habitStatLabel, { color: theme.colors.textSecondary }]}>
                        Completion:
                      </Text>
                      <Text style={[styles.habitStatValue, { color: theme.colors.text }]}>
                        {impact.completionRate}%
                      </Text>
                    </View>
                    {impact.scoreCorrelation > 0 && (
                      <View style={styles.impactStat}>
                        <TrendingUp size={16} color={getImpactColor(impact.impactLevel)} />
                        <Text style={[styles.habitStatValue, { color: getImpactColor(impact.impactLevel) }]}>
                          +{impact.scoreCorrelation.toFixed(1)} pts
                        </Text>
                      </View>
                    )}
                  </View>
                  </PremiumCard>
                </MotiView>
              ))}
            </>
          )}

          {/* Individual Habit Cards */}
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            All Habits
          </Text>
          {habits.map((habit, index) => {
            const impact = habitImpacts.find(h => h.normalizedName === habit.normalizedName);
            return (
              <MotiView
                key={index}
                from={{ opacity: 0, translateY: 20 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: 'timing', duration: 400, delay: index * 50 }}
              >
                <PremiumCard variant="default" style={{ marginBottom: rvs(16) }}>
                <View style={styles.habitHeader}>
                  <Text style={[styles.habitName, { color: theme.colors.text }]}>
                    {habit.normalizedName}
                  </Text>
                  {impact && impact.impactLevel !== 'neutral' && (
                    <Badge 
                      variant={impact.impactLevel === 'high' ? 'success' : impact.impactLevel === 'medium' ? 'warning' : 'info'}
                      size="sm"
                    >
                      {impact.impactLevel}
                    </Badge>
                  )}
                </View>
                <View style={styles.habitStats}>
                  <View style={styles.habitStat}>
                    <Text style={[styles.habitStatLabel, { color: theme.colors.textSecondary }]}>
                      Completion:
                    </Text>
                    <Text style={[styles.habitStatValue, { color: theme.colors.text }]}>
                      {habit.completionRate}%
                    </Text>
                  </View>
                  <View style={styles.habitStat}>
                    <Flame size={16} color="#f59e0b" />
                    <Text style={[styles.habitStatValue, { color: '#f59e0b' }]}>
                      {habit.currentStreak} day{habit.currentStreak !== 1 ? 's' : ''}
                    </Text>
                  </View>
                  {impact && impact.scoreCorrelation > 0 && (
                    <View style={styles.habitStat}>
                      <TrendingUp size={16} color={getImpactColor(impact.impactLevel)} />
                      <Text style={[styles.habitStatValue, { color: getImpactColor(impact.impactLevel) }]}>
                        +{impact.scoreCorrelation.toFixed(1)}
                      </Text>
                    </View>
                  )}
                </View>
                {selectedHabit === habit.normalizedName && habitHistory.length > 0 && (
                  renderMiniChart(habitHistory, scaling.scale, scaling.verticalScale)
                )}
                </PremiumCard>
              </MotiView>
            );
          })}

          {/* Insights Section */}
          {insights.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Personalized Insights
              </Text>
              {insights.map((insight, index) => (
                <MotiView
                  key={index}
                  from={{ opacity: 0, translateX: -20 }}
                  animate={{ opacity: 1, translateX: 0 }}
                  transition={{ type: 'timing', duration: 400, delay: index * 100 }}
                >
                  <PremiumCard variant="default" style={{ marginBottom: rvs(16), flexDirection: 'row', alignItems: 'flex-start' }}>
                  <View style={[styles.insightIcon, { backgroundColor: theme.colors.accentLight, borderRadius: responsiveBorderRadius(12), padding: rs(10), marginRight: rs(12) }]}>
                    <Lightbulb size={24} color={theme.colors.accent} />
                  </View>
                  <View style={styles.insightContent}>
                    <Text style={[styles.insightTitle, { color: theme.colors.text }]}>
                      {insight.title}
                    </Text>
                    <Text style={[styles.insightDescription, { color: theme.colors.textSecondary }]}>
                      {insight.description}
                    </Text>
                  </View>
                  </PremiumCard>
                </MotiView>
              ))}
            </>
          )}
      </ScrollView>
    </View>
  );
}
