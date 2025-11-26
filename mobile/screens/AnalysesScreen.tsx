import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Platform,
  ScrollView,
} from 'react-native';
import Svg, { Path, Circle, Line, G, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { handleError } from '../utils/errorHandler';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { PremiumCard } from '../components/ui/PremiumCard';
import { HapticButton } from '../components/ui/HapticButton';
import { GlassView } from '../components/ui/GlassView';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import { TrendingUp, TrendingDown, BarChart3, Award, Target } from 'lucide-react-native';

type Analysis = {
  id: string;
  score: number;
  created_at: string;
};

export default function AnalysesScreen({ navigation }: any) {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user) {
      loadAnalyses();
    }
  }, [user]);

  const loadAnalyses = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('analyses')
        .select('id, score, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (data) {
        setAnalyses(data);
      }
    } catch (error) {
      handleError(error, 'loadAnalyses');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadAnalyses();
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return theme.colors.success;
    if (score >= 50) return theme.colors.accent;
    return theme.colors.notification;
  };

  const getScoreGradient = (score: number): readonly string[] => {
    if (score >= 70) return ['#10b981', '#059669'];
    if (score >= 50) return ['#f59e0b', '#d97706'];
    return ['#ef4444', '#dc2626'];
  };

  // Calculate stats
  const stats = useMemo(() => {
    if (analyses.length === 0) {
      return {
        total: 0,
        average: 0,
        best: 0,
        improvement: 0,
        hasImprovement: false,
      };
    }

    const sortedByDate = [...analyses].sort((a, b) => 
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const firstScore = sortedByDate[0].score;
    const latestScore = sortedByDate[sortedByDate.length - 1].score;
    const average = Math.round(analyses.reduce((sum, a) => sum + a.score, 0) / analyses.length);
    const best = Math.max(...analyses.map(a => a.score));
    const improvement = latestScore - firstScore;

    return {
      total: analyses.length,
      average,
      best,
      improvement,
      hasImprovement: improvement > 0,
    };
  }, [analyses]);

  // Get recent scores for sparkline (last 10, sorted by date)
  const recentScores = useMemo(() => {
    if (analyses.length === 0) return [];
    const sorted = [...analyses].sort((a, b) => 
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    return sorted.slice(-10).map(a => a.score);
  }, [analyses]);

  const isDark = colorScheme === 'dark';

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
      title: {
        fontSize: rms(28),
        fontWeight: 'bold',
      },
      list: {
        padding: rs(16),
        paddingBottom: insets.bottom + rvs(20),
      },
      card: {
        borderRadius: responsiveBorderRadius(12),
        marginBottom: rvs(12),
        borderWidth: 1,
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
      cardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: rs(16),
      },
      scoreCircle: {
        width: rs(60),
        height: rvs(60),
        borderRadius: responsiveBorderRadius(30),
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: rs(16),
        overflow: 'hidden',
      },
      scoreText: {
        fontSize: rms(24),
        fontWeight: 'bold',
      },
      cardInfo: {
        flex: 1,
      },
      dateText: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      timeText: {
        fontSize: rms(14),
      },
      emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: rs(40),
        marginTop: rvs(60),
      },
      emptyIcon: {
        fontSize: rms(64),
        marginBottom: rvs(16),
      },
      emptyText: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(8),
        textAlign: 'center',
      },
      emptySubtext: {
        fontSize: rms(14),
        textAlign: 'center',
        lineHeight: rms(20),
        marginBottom: rvs(24),
      },
      emptyButton: {
        borderRadius: responsiveBorderRadius(12),
        paddingVertical: rvs(16),
        paddingHorizontal: rs(32),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.15,
          shadowRadius: rvs(8),
          elevation: 4,
        }),
      },
      emptyButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      statsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        paddingVertical: rvs(20),
        paddingHorizontal: rs(16),
        marginBottom: rvs(12),
      },
      statCard: {
        alignItems: 'center',
        flex: 1,
      },
      statValue: {
        fontSize: rms(24),
        fontWeight: '700',
        marginBottom: rvs(4),
      },
      statLabel: {
        fontSize: rms(12),
        fontWeight: '500',
      },
      sparklineContainer: {
        height: rvs(40),
        marginTop: rvs(8),
        marginBottom: rvs(12),
      },
      trendBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: rs(8),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(12),
        marginTop: rvs(4),
      },
      trendText: {
        fontSize: rms(12),
        fontWeight: '600',
        marginLeft: rs(4),
      },
    });
  }, [scaling, insets.bottom]);

  const renderSparkline = () => {
    if (recentScores.length < 2) return null;

    const width = scaling.scale(300);
    const height = scaling.verticalScale(40);
    const padding = scaling.scale(8);
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;

    const minScore = Math.min(...recentScores);
    const maxScore = Math.max(...recentScores);
    const scoreRange = maxScore - minScore || 1;

    const points = recentScores.map((score, index) => {
      const x = padding + (index / (recentScores.length - 1)) * chartWidth;
      const y = padding + chartHeight - ((score - minScore) / scoreRange) * chartHeight;
      return { x, y, score };
    });

    const pathData = points
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' ');

    return (
      <View style={styles.sparklineContainer}>
        <Svg width={width} height={height}>
          <Defs>
            <SvgLinearGradient id="sparklineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={theme.colors.primary} stopOpacity="0.8" />
              <Stop offset="100%" stopColor={theme.colors.primary} stopOpacity="0.3" />
            </SvgLinearGradient>
          </Defs>
          <Path
            d={pathData}
            stroke={theme.colors.primary}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d={`${pathData} L ${points[points.length - 1].x} ${height} L ${padding} ${height} Z`}
            fill="url(#sparklineGradient)"
            opacity="0.2"
          />
          {points.map((point, index) => (
            <Circle
              key={index}
              cx={point.x}
              cy={point.y}
              r={index === points.length - 1 ? 4 : 2}
              fill={theme.colors.primary}
            />
          ))}
        </Svg>
      </View>
    );
  };

  const renderItem = ({ item, index }: { item: Analysis; index: number }) => {
    const scoreColor = getScoreColor(item.score);
    const gradientColors = getScoreGradient(item.score);
    
    // Calculate score change from previous analysis
    const sortedAnalyses = [...analyses].sort((a, b) => 
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const currentIndex = sortedAnalyses.findIndex(a => a.id === item.id);
    const previousAnalysis = currentIndex > 0 ? sortedAnalyses[currentIndex - 1] : null;
    const scoreChange = previousAnalysis ? item.score - previousAnalysis.score : null;
    
    return (
      <MotiView
        from={{ opacity: 0, translateY: 20 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ type: 'timing', duration: 400, delay: index * 50 }}
      >
        <PremiumCard
          onPress={() => navigation.navigate('AnalysisDetail', { id: item.id })}
          delay={index * 50}
          gradientColors={gradientColors}
          style={{ marginBottom: scaling.verticalScale(12) }}
        >
          <View style={styles.cardContent}>
            <View style={[styles.scoreCircle, { borderColor: scoreColor, borderWidth: 3 }]}>
              <LinearGradient
                colors={gradientColors}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <Text style={[styles.scoreText, { color: '#fff' }]}>
                {item.score}
              </Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={[styles.dateText, { color: theme.colors.text }]}>
                {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Date not available'}
              </Text>
              <Text style={[styles.timeText, { color: theme.colors.textSecondary }]}>
                {item.created_at ? new Date(item.created_at).toLocaleTimeString() : ''}
              </Text>
              {scoreChange !== null && (
                <View style={[
                  styles.trendBadge,
                  {
                    backgroundColor: scoreChange > 0 
                      ? theme.colors.success + '20' 
                      : scoreChange < 0 
                      ? theme.colors.notification + '20'
                      : theme.colors.backgroundSecondary,
                    alignSelf: 'flex-start',
                  }
                ]}>
                  {scoreChange > 0 ? (
                    <TrendingUp size={14} color={theme.colors.success} />
                  ) : scoreChange < 0 ? (
                    <TrendingDown size={14} color={theme.colors.notification} />
                  ) : null}
                  <Text style={[
                    styles.trendText,
                    {
                      color: scoreChange > 0 
                        ? theme.colors.success 
                        : scoreChange < 0 
                        ? theme.colors.notification
                        : theme.colors.textSecondary,
                    }
                  ]}>
                    {scoreChange > 0 ? '+' : ''}{scoreChange}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </PremiumCard>
      </MotiView>
    );
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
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
          <Text style={[styles.title, { color: theme.colors.text }]}>Analysis History</Text>
        </MotiView>
      </GlassView>
      
      {analyses.length === 0 ? (
        <MotiView
          from={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'timing', duration: 600 }}
          style={styles.emptyContainer}
        >
          <Text style={styles.emptyIcon}>📸</Text>
          <Text style={[styles.emptyText, { color: theme.colors.text }]}>No analyses yet</Text>
          <Text style={[styles.emptySubtext, { color: theme.colors.textSecondary }]}>
            Start tracking your oral health by taking your first photo analysis
          </Text>
          <HapticButton
            title="Take Your First Analysis"
            onPress={() => navigation.navigate('Camera')}
            size="lg"
          />
        </MotiView>
      ) : (
        <>
          {/* Stats Header */}
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500 }}
          >
            <PremiumCard variant="default" style={{ margin: scaling.scale(16), marginBottom: scaling.verticalScale(12) }}>
              <View style={styles.statsContainer}>
                <View style={styles.statCard}>
                  <Text style={[styles.statValue, { color: theme.colors.text }]}>{stats.total}</Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Total</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statValue, { color: getScoreColor(stats.average) }]}>{stats.average}</Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Average</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statValue, { color: theme.colors.success }]}>{stats.best}</Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Best</Text>
                </View>
                <View style={styles.statCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                    {stats.improvement !== 0 && (
                      stats.hasImprovement ? (
                        <TrendingUp size={20} color={theme.colors.success} />
                      ) : (
                        <TrendingDown size={20} color={theme.colors.notification} />
                      )
                    )}
                    <Text style={[
                      styles.statValue,
                      {
                        color: stats.hasImprovement ? theme.colors.success : stats.improvement < 0 ? theme.colors.notification : theme.colors.textSecondary,
                        marginLeft: stats.improvement !== 0 ? scaling.scale(4) : 0,
                      }
                    ]}>
                      {stats.improvement > 0 ? '+' : ''}{stats.improvement}
                    </Text>
                  </View>
                  <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Change</Text>
                </View>
              </View>
              
              {/* Mini Sparkline Chart */}
              {recentScores.length >= 2 && (
                <View style={{ alignItems: 'center', marginTop: scaling.verticalScale(8) }}>
                  {renderSparkline()}
                </View>
              )}
            </PremiumCard>
          </MotiView>

          <FlatList
            data={analyses}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          />
        </>
      )}
    </View>
  );
}


