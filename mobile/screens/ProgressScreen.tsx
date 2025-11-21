import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  Platform,
  Image,
  FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Line, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Calendar,
  Award,
  Target,
  ImageIcon,
  ArrowRight,
} from 'lucide-react-native';
import { getTodayCompletionPercentage, getOverallStreak } from '../lib/routines/habits';

const { width } = Dimensions.get('window');

type AnalysisData = {
  id: string;
  score: number;
  created_at: string;
  photos?: Array<{ url: string; angle: string }>;
  photo_url?: string;
};

type HabitCorrelation = {
  habit: string;
  impact: number;
  description: string;
};

type Insight = {
  type: 'completion_rate' | 'score_correlation' | 'streak_impact';
  title: string;
  description: string;
  value?: string | number;
};

export default function ProgressScreen({ navigation }: any) {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [analyses, setAnalyses] = useState<AnalysisData[]>([]);
  const [routines, setRoutines] = useState<any[]>([]);
  const [completionPercentage, setCompletionPercentage] = useState(0);
  const [overallStreak, setOverallStreak] = useState(0);
  const [habitCorrelations, setHabitCorrelations] = useState<HabitCorrelation[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [selectedComparison, setSelectedComparison] = useState<'month' | 'all' | null>(null);
  const [photoComparisonMode, setPhotoComparisonMode] = useState<'side-by-side' | 'timeline'>('side-by-side');

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    try {
      // Load analyses
      const { data: analysesData } = await supabase
        .from('analyses')
        .select('id, score, created_at, photos, photo_url')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      if (analysesData) {
        setAnalyses(analysesData);
      }

      // Load routines
      const { data: routinesData } = await supabase
        .from('user_routines')
        .select('routine_template:routine_templates(*)')
        .eq('user_id', user.id)
        .eq('is_active', true);

      let routinesList: any[] = [];
      if (routinesData) {
        routinesList = routinesData.map((r: any) => r.routine_template).filter(Boolean);
        setRoutines(routinesList);

        // Calculate completion percentage
        const percentage = await getTodayCompletionPercentage(user.id, routinesList);
        setCompletionPercentage(percentage);

        // Calculate overall streak
        const streak = await getOverallStreak(user.id, routinesList);
        setOverallStreak(streak);
      }

      // Calculate habit correlations
      await calculateHabitCorrelations(analysesData || []);

      // Generate insights
      await generateInsights(analysesData || [], routinesList);

    } catch (error) {
      console.error('Error loading progress data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateHabitCorrelations = async (analysesData: AnalysisData[]) => {
    if (!user || analysesData.length < 2) return;

    try {
      // Get habit logs
      const { data: habitLogs } = await supabase
        .from('habit_logs')
        .select('task_name, date, routine_template_id')
        .eq('user_id', user.id)
        .order('date', { ascending: true });

      if (!habitLogs || habitLogs.length === 0) return;

      // Group analyses by time periods
      const recentAnalyses = analysesData.slice(-3);
      const olderAnalyses = analysesData.slice(0, Math.max(0, analysesData.length - 3));

      if (olderAnalyses.length === 0) return;

      const recentAvg = recentAnalyses.reduce((sum, a) => sum + a.score, 0) / recentAnalyses.length;
      const olderAvg = olderAnalyses.reduce((sum, a) => sum + a.score, 0) / olderAnalyses.length;
      const scoreChange = recentAvg - olderAvg;

      // Analyze which habits were most consistent
      const habitFrequency: Record<string, number> = {};
      habitLogs.forEach((log) => {
        habitFrequency[log.task_name] = (habitFrequency[log.task_name] || 0) + 1;
      });

      const correlations: HabitCorrelation[] = [];
      const totalDays = Math.ceil(
        (new Date().getTime() - new Date(habitLogs[0].date).getTime()) / (1000 * 60 * 60 * 24)
      );

      Object.entries(habitFrequency).forEach(([habit, count]) => {
        const frequency = count / totalDays;
        if (frequency > 0.5 && scoreChange > 0) {
          // Habit done more than 50% of days and score improved
          const impact = Math.round((frequency * scoreChange) / 2);
          correlations.push({
            habit,
            impact,
            description: `Your score improved ${Math.round(scoreChange)} points since you started ${habit.toLowerCase()} regularly`,
          });
        }
      });

      correlations.sort((a, b) => b.impact - a.impact);
      setHabitCorrelations(correlations.slice(0, 3));
    } catch (error) {
      console.error('Error calculating habit correlations:', error);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return '#10b981'; // green
    if (score >= 50) return '#f59e0b'; // orange
    return '#ef4444'; // red
  };

  const generateInsights = async (analysesData: AnalysisData[], routinesList: any[]) => {
    if (!user) return;

    const insightsList: Insight[] = [];

    try {
      // Completion rate analysis
      const { data: habitLogs } = await supabase
        .from('habit_logs')
        .select('task_name, date, routine_template_id')
        .eq('user_id', user.id);

      if (habitLogs && routinesList.length > 0) {
        const morningTasks = ['Brush morning', 'Morning brush', 'Brush teeth (morning)'];
        const nightTasks = ['Brush night', 'Night brush', 'Brush teeth (night)', 'Floss'];

        const morningCompletions = habitLogs.filter((log) =>
          morningTasks.some((task) => log.task_name.toLowerCase().includes(task.toLowerCase()))
        ).length;
        const nightCompletions = habitLogs.filter((log) =>
          nightTasks.some((task) => log.task_name.toLowerCase().includes(task.toLowerCase()))
        ).length;

        const totalDays = Math.ceil(
          (new Date().getTime() - new Date(habitLogs[0]?.date || new Date().toISOString()).getTime()) /
            (1000 * 60 * 60 * 24)
        ) || 1;

        const morningRate = Math.round((morningCompletions / (totalDays * morningTasks.length)) * 100);
        const nightRate = Math.round((nightCompletions / (totalDays * nightTasks.length)) * 100);

        if (morningRate !== nightRate) {
          insightsList.push({
            type: 'completion_rate',
            title: 'Completion Rate Analysis',
            description: `You complete morning tasks ${morningRate}% of the time, but night tasks only ${nightRate}% of the time`,
            value: `${morningRate}% vs ${nightRate}%`,
          });
        }
      }

      // Score correlation with routine completion
      if (analysesData.length >= 2 && routinesList.length > 0) {
        const recentScores = analysesData.slice(-5).map((a) => a.score);
        const avgRecentScore = recentScores.reduce((sum, s) => sum + s, 0) / recentScores.length;

        insightsList.push({
          type: 'score_correlation',
          title: 'Score Trend',
          description: `Your average score over the last ${recentScores.length} analyses is ${Math.round(avgRecentScore)}`,
          value: Math.round(avgRecentScore),
        });
      }

      // Streak impact
      if (overallStreak > 0) {
        insightsList.push({
          type: 'streak_impact',
          title: 'Current Streak',
          description: `You're on a ${overallStreak}-day streak! Keep it up to maintain your progress.`,
          value: `${overallStreak} days`,
        });
      }

      setInsights(insightsList);
    } catch (error) {
      console.error('Error generating insights:', error);
    }
  };

  const renderScoreChart = () => {
    if (analyses.length < 2) {
      return (
        <View style={[styles.chartContainer, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Score Over Time</Text>
          <Text style={[styles.emptyChartText, { color: theme.colors.textSecondary }]}>
            Complete at least 2 analyses to see your progress chart
          </Text>
        </View>
      );
    }

    const chartData = analyses.map((a) => ({
      date: new Date(a.created_at),
      score: a.score,
    }));

    const maxScore = Math.max(...chartData.map((d) => d.score), 100);
    const minScore = Math.min(...chartData.map((d) => d.score), 0);
    const range = maxScore - minScore || 100;
    const chartHeight = 220;
    const chartPadding = 20;
    const yAxisWidth = 50;
    const xAxisHeight = 30;
    const chartContentWidth = Math.max(width - 40 - yAxisWidth - chartPadding * 2, 200);
    const svgWidth = chartContentWidth;
    const svgHeight = chartHeight;

    // Calculate points with padding
    const points = chartData.map((point, index) => {
      const x = (index / Math.max(chartData.length - 1, 1)) * svgWidth;
      const y = svgHeight - ((point.score - minScore) / range) * svgHeight;
      return { x, y, score: point.score, date: point.date };
    });

    // Build smooth path
    const buildPath = () => {
      if (points.length < 2) return '';
      
      let path = `M ${points[0].x} ${points[0].y}`;
      
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const next = points[i + 1];
        
        if (next) {
          // Use smooth curve with control points
          const cp1x = prev.x + (curr.x - prev.x) * 0.5;
          const cp1y = prev.y;
          const cp2x = curr.x - (next.x - curr.x) * 0.5;
          const cp2y = curr.y;
          path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${curr.x} ${curr.y}`;
        } else {
          // Last point - straight line
          path += ` L ${curr.x} ${curr.y}`;
        }
      }
      
      return path;
    };

    const pathString = buildPath();

    // Build gradient segments for color-coded lines
    const buildGradientSegments = () => {
      const segments = [];
      for (let i = 0; i < points.length - 1; i++) {
        const start = points[i];
        const end = points[i + 1];
        const startColor = getScoreColor(start.score);
        const endColor = getScoreColor(end.score);
        
        segments.push({
          start,
          end,
          startColor,
          endColor,
        });
      }
      return segments;
    };

    const lineSegments = buildGradientSegments();

    return (
      <View style={[styles.chartContainer, { backgroundColor: theme.colors.card }]}>
        <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Score Over Time</Text>
        
        <View style={styles.chartWrapper}>
          {/* Y-axis labels */}
          <View style={[styles.yAxis, { width: yAxisWidth, height: svgHeight }]}>
            <Text style={[styles.axisLabel, { color: theme.colors.textSecondary }]}>{maxScore}</Text>
            <Text style={[styles.axisLabel, { color: theme.colors.textSecondary }]}>
              {Math.round((maxScore + minScore) / 2)}
            </Text>
            <Text style={[styles.axisLabel, { color: theme.colors.textSecondary }]}>{minScore}</Text>
          </View>

          {/* SVG Chart */}
          <View style={[styles.svgChartContainer, { width: svgWidth, height: svgHeight }]}>
            <Svg width={svgWidth} height={svgHeight} style={styles.svg}>
              <Defs>
                {/* Gradients for color transitions */}
                {lineSegments.map((segment, index) => {
                  if (segment.startColor !== segment.endColor) {
                    return (
                      <LinearGradient key={`grad-${index}`} id={`gradient-${index}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <Stop offset="0%" stopColor={segment.startColor} stopOpacity="1" />
                        <Stop offset="100%" stopColor={segment.endColor} stopOpacity="1" />
                      </LinearGradient>
                    );
                  }
                  return null;
                })}
              </Defs>

              {/* Grid lines */}
              <G>
                {[0, 1, 2].map((i) => {
                  const yPos = (svgHeight / 3) * i;
                  return (
                    <Line
                      key={`grid-${i}`}
                      x1="0"
                      y1={yPos}
                      x2={svgWidth}
                      y2={yPos}
                      stroke={theme.colors.border}
                      strokeWidth="1"
                      strokeDasharray="4,4"
                      opacity={0.3}
                    />
                  );
                })}
              </G>

              {/* Color-coded line segments - properly connected */}
              <G>
                {lineSegments.map((segment, index) => {
                  const { start, end, startColor, endColor } = segment;
                  const isGradient = startColor !== endColor;
                  
                  if (isGradient) {
                    return (
                      <Line
                        key={`segment-${index}`}
                        x1={start.x}
                        y1={start.y}
                        x2={end.x}
                        y2={end.y}
                        stroke={`url(#gradient-${index})`}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  } else {
                    return (
                      <Line
                        key={`segment-${index}`}
                        x1={start.x}
                        y1={start.y}
                        x2={end.x}
                        y2={end.y}
                        stroke={startColor}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  }
                })}
              </G>

              {/* Data points with proper styling */}
              {points.map((point, index) => {
                const pointColor = getScoreColor(point.score);
                return (
                  <G key={`point-${index}`}>
                    {/* Outer glow ring */}
                    <Circle
                      cx={point.x}
                      cy={point.y}
                      r="9"
                      fill={pointColor}
                      opacity="0.15"
                    />
                    {/* Main point circle */}
                    <Circle
                      cx={point.x}
                      cy={point.y}
                      r="7"
                      fill={pointColor}
                      stroke="#fff"
                      strokeWidth="2.5"
                    />
                    {/* Inner highlight */}
                    <Circle
                      cx={point.x}
                      cy={point.y}
                      r="4"
                      fill="#fff"
                      opacity="0.7"
                    />
                  </G>
                );
              })}
            </Svg>
          </View>
        </View>

        {/* X-axis labels */}
        <View style={[styles.xAxis, { paddingLeft: yAxisWidth }]}>
          {chartData
            .filter((_, i) => i === 0 || i === Math.floor(chartData.length / 2) || i === chartData.length - 1)
            .map((point, i) => {
              const pointIndex = i === 0 ? 0 : i === 1 ? Math.floor(chartData.length / 2) : chartData.length - 1;
              const xPos = (pointIndex / Math.max(chartData.length - 1, 1)) * svgWidth;
              return (
                <View key={i} style={[styles.xAxisLabelContainer, { left: xPos - 30 }]}>
                  <Text style={[styles.axisLabel, { color: theme.colors.textSecondary }]}>
                    {point.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                </View>
              );
            })}
        </View>
      </View>
    );
  };

  const renderCompletionChart = () => {
    // Simple bar chart for completion percentage over last 7 days
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return date.toISOString().split('T')[0];
    });

    return (
      <View style={[styles.chartContainer, { backgroundColor: theme.colors.card }]}>
        <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Completion Rate (Last 7 Days)</Text>
        <View style={styles.barChartContainer}>
          {last7Days.map((date, index) => {
            // In a real implementation, calculate actual completion for each day
            const completion = index === 6 ? completionPercentage : Math.max(50, completionPercentage - (6 - index) * 5);
            return (
              <View key={date} style={styles.barChartItem}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: (completion / 100) * 120,
                      backgroundColor: theme.colors.primary,
                    },
                  ]}
                />
                <Text style={[styles.barLabel, { color: theme.colors.textSecondary }]}>
                  {new Date(date).toLocaleDateString('en-US', { weekday: 'short' })}
                </Text>
                <Text style={[styles.barValue, { color: theme.colors.text }]}>{completion}%</Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderPhotoComparison = () => {
    const photosWithAnalyses = analyses
      .map((analysis) => {
        const photos = analysis.photos && Array.isArray(analysis.photos) && analysis.photos.length > 0
          ? analysis.photos
          : analysis.photo_url
          ? [{ url: analysis.photo_url, angle: 'front' }]
          : [];
        return { analysis, photos };
      })
      .filter((item) => item.photos.length > 0);

    if (photosWithAnalyses.length < 2) {
      return (
        <View style={[styles.chartContainer, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Photo Comparison</Text>
          <Text style={[styles.emptyChartText, { color: theme.colors.textSecondary }]}>
            Complete at least 2 analyses with photos to compare progress
          </Text>
        </View>
      );
    }

    const recent = photosWithAnalyses[photosWithAnalyses.length - 1];
    const older = photosWithAnalyses[0];

    return (
      <View style={[styles.chartContainer, { backgroundColor: theme.colors.card }]}>
        <View style={styles.photoComparisonHeader}>
          <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Photo Comparison</Text>
          <View style={styles.photoModeToggle}>
            <TouchableOpacity
              style={[
                styles.modeButton,
                photoComparisonMode === 'side-by-side' && styles.modeButtonActive,
                { backgroundColor: theme.colors.background },
              ]}
              onPress={() => setPhotoComparisonMode('side-by-side')}
            >
              <Text
                style={[
                  styles.modeButtonText,
                  { color: photoComparisonMode === 'side-by-side' ? theme.colors.primary : theme.colors.textSecondary },
                ]}
              >
                Side by Side
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modeButton,
                photoComparisonMode === 'timeline' && styles.modeButtonActive,
                { backgroundColor: theme.colors.background },
              ]}
              onPress={() => setPhotoComparisonMode('timeline')}
            >
              <Text
                style={[
                  styles.modeButtonText,
                  { color: photoComparisonMode === 'timeline' ? theme.colors.primary : theme.colors.textSecondary },
                ]}
              >
                Timeline
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {photoComparisonMode === 'side-by-side' ? (
          <View style={styles.sideBySideContainer}>
            <View style={styles.comparisonPhoto}>
              <Image
                source={{ uri: older.photos[0].url }}
                style={styles.comparisonImage}
                resizeMode="cover"
              />
              <Text style={[styles.comparisonLabel, { color: theme.colors.textSecondary }]}>
                {new Date(older.analysis.created_at).toLocaleDateString()}
              </Text>
              <Text style={[styles.comparisonScore, { color: theme.colors.text }]}>
                Score: {older.analysis.score}
              </Text>
            </View>
            <ArrowRight size={24} color={theme.colors.primary} style={styles.arrowIcon} />
            <View style={styles.comparisonPhoto}>
              <Image
                source={{ uri: recent.photos[0].url }}
                style={styles.comparisonImage}
                resizeMode="cover"
              />
              <Text style={[styles.comparisonLabel, { color: theme.colors.textSecondary }]}>
                {new Date(recent.analysis.created_at).toLocaleDateString()}
              </Text>
              <Text style={[styles.comparisonScore, { color: theme.colors.text }]}>
                Score: {recent.analysis.score}
              </Text>
            </View>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.timelineContainer}>
              {photosWithAnalyses.map((item, index) => (
                <TouchableOpacity
                  key={item.analysis.id}
                  style={styles.timelineItem}
                  onPress={() => navigation.navigate('AnalysisDetail', { id: item.analysis.id })}
                >
                  <Image
                    source={{ uri: item.photos[0].url }}
                    style={styles.timelineImage}
                    resizeMode="cover"
                  />
                  <Text style={[styles.timelineDate, { color: theme.colors.textSecondary }]}>
                    {new Date(item.analysis.created_at).toLocaleDateString()}
                  </Text>
                  <Text style={[styles.timelineScore, { color: theme.colors.primary }]}>
                    {item.analysis.score}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}
      </View>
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
    <ScrollView 
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top }}
    >
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Progress & Analytics</Text>

        {/* Score Comparison */}
        {analyses.length >= 2 && (
          <View style={[styles.comparisonCard, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Score Comparison</Text>
            <View style={styles.comparisonButtons}>
              <TouchableOpacity
                style={[
                  styles.comparisonButton,
                  selectedComparison === 'month' && styles.comparisonButtonActive,
                  { backgroundColor: theme.colors.background },
                ]}
                onPress={() => setSelectedComparison('month')}
              >
                <Text
                  style={[
                    styles.comparisonButtonText,
                    {
                      color:
                        selectedComparison === 'month' ? theme.colors.primary : theme.colors.textSecondary,
                    },
                  ]}
                >
                  Last Month vs This Month
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.comparisonButton,
                  selectedComparison === 'all' && styles.comparisonButtonActive,
                  { backgroundColor: theme.colors.background },
                ]}
                onPress={() => setSelectedComparison('all')}
              >
                <Text
                  style={[
                    styles.comparisonButtonText,
                    {
                      color: selectedComparison === 'all' ? theme.colors.primary : theme.colors.textSecondary,
                    },
                  ]}
                >
                  First vs Latest
                </Text>
              </TouchableOpacity>
            </View>
            {selectedComparison && (
              <View style={styles.comparisonResult}>
                {selectedComparison === 'month' ? (
                  <>
                    <Text style={[styles.comparisonText, { color: theme.colors.text }]}>
                      Last Month Average: {analyses.length >= 4 ? Math.round(analyses.slice(-4, -2).reduce((sum, a) => sum + a.score, 0) / 2) : 'N/A'}
                    </Text>
                    <Text style={[styles.comparisonText, { color: theme.colors.text }]}>
                      This Month Average: {analyses.length >= 2 ? Math.round(analyses.slice(-2).reduce((sum, a) => sum + a.score, 0) / 2) : 'N/A'}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.comparisonText, { color: theme.colors.text }]}>
                      First Score: {analyses[0].score}
                    </Text>
                    <Text style={[styles.comparisonText, { color: theme.colors.text }]}>
                      Latest Score: {analyses[analyses.length - 1].score}
                    </Text>
                    <Text
                      style={[
                        styles.comparisonChange,
                        {
                          color:
                            analyses[analyses.length - 1].score >= analyses[0].score
                              ? theme.colors.success
                              : theme.colors.notification,
                        },
                      ]}
                    >
                      {analyses[analyses.length - 1].score >= analyses[0].score ? (
                        <TrendingUp size={16} />
                      ) : (
                        <TrendingDown size={16} />
                      )}{' '}
                      {analyses[analyses.length - 1].score >= analyses[0].score ? '+' : ''}
                      {analyses[analyses.length - 1].score - analyses[0].score} points
                    </Text>
                  </>
                )}
              </View>
            )}
          </View>
        )}

        {/* Charts */}
        {renderScoreChart()}
        {renderCompletionChart()}

        {/* Habit Correlations */}
        {habitCorrelations.length > 0 && (
          <View style={[styles.chartContainer, { backgroundColor: theme.colors.card }]}>
            <View style={styles.sectionHeader}>
              <Target size={24} color={theme.colors.primary} />
              <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Habit Impact Analysis</Text>
            </View>
            {habitCorrelations.map((correlation, index) => (
              <View key={index} style={styles.correlationItem}>
                <View style={[styles.correlationIcon, { backgroundColor: theme.colors.primary + '20' }]}>
                  <TrendingUp size={20} color={theme.colors.primary} />
                </View>
                <View style={styles.correlationContent}>
                  <Text style={[styles.correlationHabit, { color: theme.colors.text }]}>
                    {correlation.habit}
                  </Text>
                  <Text style={[styles.correlationDesc, { color: theme.colors.textSecondary }]}>
                    {correlation.description}
                  </Text>
                </View>
                <Text style={[styles.correlationImpact, { color: theme.colors.success }]}>
                  +{correlation.impact}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Personalized Insights */}
        {insights.length > 0 && (
          <View style={[styles.chartContainer, { backgroundColor: theme.colors.card }]}>
            <View style={styles.sectionHeader}>
              <Award size={24} color={theme.colors.primary} />
              <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Personalized Insights</Text>
            </View>
            {insights.map((insight, index) => (
              <View key={index} style={styles.insightItem}>
                <Text style={[styles.insightTitle, { color: theme.colors.text }]}>{insight.title}</Text>
                <Text style={[styles.insightDesc, { color: theme.colors.textSecondary }]}>
                  {insight.description}
                </Text>
                {insight.value && (
                  <Text style={[styles.insightValue, { color: theme.colors.primary }]}>{insight.value}</Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Photo Comparison */}
        {renderPhotoComparison()}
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
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 24,
  },
  chartContainer: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    overflow: 'hidden',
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
  chartTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  emptyChartText: {
    textAlign: 'center',
    padding: 40,
    fontSize: 14,
  },
  chartWrapper: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  yAxis: {
    justifyContent: 'space-between',
    paddingRight: 8,
    alignItems: 'flex-end',
  },
  svgChartContainer: {
    position: 'relative',
  },
  svg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  xAxis: {
    flexDirection: 'row',
    position: 'relative',
    height: 30,
    marginTop: 4,
  },
  xAxisLabelContainer: {
    position: 'absolute',
    width: 60,
    alignItems: 'center',
  },
  axisLabel: {
    fontSize: 12,
  },
  barChartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 180,
    marginTop: 20,
  },
  barChartItem: {
    alignItems: 'center',
    flex: 1,
  },
  bar: {
    width: 30,
    borderRadius: 4,
    marginBottom: 8,
  },
  barLabel: {
    fontSize: 10,
    marginBottom: 4,
  },
  barValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  comparisonCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  comparisonButtons: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  comparisonButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  comparisonButtonActive: {
    borderWidth: 2,
  },
  comparisonButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  comparisonResult: {
    marginTop: 8,
  },
  comparisonText: {
    fontSize: 14,
    marginBottom: 4,
  },
  comparisonChange: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  correlationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  correlationIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  correlationContent: {
    flex: 1,
  },
  correlationHabit: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  correlationDesc: {
    fontSize: 14,
  },
  correlationImpact: {
    fontSize: 18,
    fontWeight: '700',
  },
  insightItem: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  insightTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  insightDesc: {
    fontSize: 14,
    marginBottom: 8,
  },
  insightValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  photoComparisonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  photoModeToggle: {
    flexDirection: 'row',
    gap: 8,
  },
  modeButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  modeButtonActive: {
    borderWidth: 2,
  },
  modeButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  sideBySideContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  comparisonPhoto: {
    flex: 1,
    alignItems: 'center',
  },
  comparisonImage: {
    width: 120,
    height: 120,
    borderRadius: 12,
    marginBottom: 8,
  },
  comparisonLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  comparisonScore: {
    fontSize: 14,
    fontWeight: '600',
  },
  arrowIcon: {
    marginHorizontal: 16,
  },
  timelineContainer: {
    flexDirection: 'row',
    paddingVertical: 8,
  },
  timelineItem: {
    marginRight: 16,
    alignItems: 'center',
  },
  timelineImage: {
    width: 100,
    height: 100,
    borderRadius: 12,
    marginBottom: 8,
  },
  timelineDate: {
    fontSize: 11,
    marginBottom: 4,
  },
  timelineScore: {
    fontSize: 16,
    fontWeight: '700',
  },
});

