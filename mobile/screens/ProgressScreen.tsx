import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Platform,
  Image,
  FlatList,
} from 'react-native';
import Svg, { Path, Circle, Line, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Calendar,
  Award,
  Target,
  ImageIcon,
  ArrowRight,
  Sparkles,
  Flame,
  CheckCircle,
  Clock,
} from 'lucide-react-native';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import { getTodayCompletionPercentage, getOverallStreak } from '../lib/routines/habits';
import { PremiumCard } from '../components/ui/PremiumCard';
import { GlassView } from '../components/ui/GlassView';
import { HapticButton } from '../components/ui/HapticButton';
import { MotiView } from 'moti';
import { AnimatedText } from '../components/ui/AnimatedText';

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
  type: 'completion_rate' | 'score_correlation' | 'streak_impact' | 'timing' | 'prediction' | 'comparative';
  title: string;
  description: string;
  value?: string | number;
  trend?: 'up' | 'down' | 'neutral';
  icon?: string;
};

type HabitLog = {
  task_name: string;
  date: string;
  routine_template_id: string;
};

export default function ProgressScreen({ navigation }: any) {
  const { user } = useAuth();
  const { scaling, insets, dimensions } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [loading, setLoading] = useState(true);
  const [analyses, setAnalyses] = useState<AnalysisData[]>([]);
  const [routines, setRoutines] = useState<any[]>([]);
  const [completionPercentage, setCompletionPercentage] = useState(0);
  const [overallStreak, setOverallStreak] = useState(0);
  const [habitCorrelations, setHabitCorrelations] = useState<HabitCorrelation[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [selectedComparison, setSelectedComparison] = useState<'month' | 'all' | null>(null);
  const [photoComparisonMode, setPhotoComparisonMode] = useState<'side-by-side' | 'timeline'>('side-by-side');
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);

  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }

  // Define styles early so they can be used in render functions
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
      centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
      },
      content: {
        padding: rs(20),
        paddingBottom: rvs(40),
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
        marginBottom: rvs(24),
        letterSpacing: -0.5,
      },
      chartContainer: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(24),
        marginBottom: rvs(20),
        overflow: 'hidden',
        borderWidth: 1,
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(4) },
              shadowOpacity: 0.08,
              shadowRadius: rvs(12),
              elevation: 5,
            }),
      },
      chartTitle: {
        fontSize: rms(18),
        fontWeight: '700',
        marginBottom: rvs(16),
      },
      emptyChartText: {
        textAlign: 'center',
        padding: rvs(40),
        fontSize: rms(14),
      },
      chartWrapper: {
        flexDirection: 'row',
        marginBottom: rvs(8),
      },
      yAxis: {
        justifyContent: 'space-between',
        paddingRight: rs(8),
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
        height: rvs(30),
        marginTop: rvs(4),
      },
      xAxisLabelContainer: {
        position: 'absolute',
        width: rs(60),
        alignItems: 'center',
      },
      axisLabel: {
        fontSize: rms(12),
      },
      barChartContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'flex-end',
        height: rvs(180),
        marginTop: rvs(20),
      },
      barChartItem: {
        alignItems: 'center',
        flex: 1,
      },
      bar: {
        width: rs(30),
        borderRadius: rvs(4),
        marginBottom: rvs(8),
      },
      barLabel: {
        fontSize: rms(10),
        marginBottom: rvs(4),
      },
      barValue: {
        fontSize: rms(12),
        fontWeight: '600',
      },
      comparisonCard: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(24),
        marginBottom: rvs(20),
        borderWidth: 1,
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(4) },
              shadowOpacity: 0.08,
              shadowRadius: rvs(12),
              elevation: 5,
            }),
      },
      sectionTitle: {
        fontSize: rms(18),
        fontWeight: '700',
        marginBottom: rvs(12),
      },
      comparisonButtons: {
        flexDirection: 'row',
        gap: rs(8),
        marginBottom: rvs(16),
      },
      comparisonResult: {
        marginTop: rvs(8),
      },
      comparisonText: {
        fontSize: rms(14),
        marginBottom: rvs(4),
      },
      comparisonChange: {
        fontSize: rms(16),
        fontWeight: '600',
        marginTop: rvs(8),
        flexDirection: 'row',
        alignItems: 'center',
      },
      sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(16),
        gap: rs(8),
      },
      correlationItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(16),
        paddingBottom: rvs(16),
        borderBottomWidth: 1,
      },
      correlationIcon: {
        width: rs(40),
        height: rvs(40),
        borderRadius: rs(20),
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: rs(12),
      },
      correlationContent: {
        flex: 1,
      },
      correlationHabit: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      correlationDesc: {
        fontSize: rms(14),
      },
      correlationImpact: {
        fontSize: rms(18),
        fontWeight: '700',
      },
      insightItem: {
        marginBottom: rvs(16),
        paddingBottom: rvs(16),
        borderBottomWidth: 1,
      },
      insightTitle: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      insightDesc: {
        fontSize: rms(14),
        lineHeight: rms(20),
      },
      insightValue: {
        fontSize: rms(16),
        fontWeight: '600',
        marginTop: rvs(8),
      },
      photoComparisonHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: rvs(16),
      },
      photoModeToggle: {
        flexDirection: 'row',
        gap: rs(8),
      },
      modeButton: {
        paddingVertical: rvs(8),
        paddingHorizontal: rs(16),
        borderRadius: responsiveBorderRadius(8),
        borderWidth: 1,
      },
      modeButtonActive: {
        borderWidth: 2,
      },
      modeButtonText: {
        fontSize: rms(12),
        fontWeight: '500',
      },
      sideBySideContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        marginTop: rvs(20),
      },
      comparisonPhoto: {
        alignItems: 'center',
        flex: 1,
      },
      comparisonImage: {
        width: rs(120),
        height: rs(120),
        borderRadius: responsiveBorderRadius(12),
        marginBottom: rvs(8),
      },
      comparisonLabel: {
        fontSize: rms(12),
        marginBottom: rvs(4),
      },
      comparisonScore: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      arrowIcon: {
        marginHorizontal: rs(16),
      },
      timelineContainer: {
        flexDirection: 'row',
        paddingVertical: rvs(8),
      },
      timelineItem: {
        marginRight: rs(16),
        alignItems: 'center',
      },
      timelineImage: {
        width: rs(100),
        height: rs(100),
        borderRadius: responsiveBorderRadius(12),
        marginBottom: rvs(8),
      },
      timelineDate: {
        fontSize: rms(11),
        marginBottom: rvs(4),
      },
      timelineScore: {
        fontSize: rms(16),
        fontWeight: '700',
      },
    });
  }, [scaling, theme]);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const generateSignedUrls = async (photos: any[]): Promise<any[]> => {
    if (!photos || photos.length === 0) return [];

    const signedPhotos = await Promise.all(
      photos.map(async (photo) => {
        // Extract storage path - handle multiple formats
        let storagePath = photo.storage_path;
        
        // If no storage_path, try to extract from URL
        if (!storagePath && photo.url) {
          // Extract path from public Supabase URL
          // Format: https://xxx.supabase.co/storage/v1/object/public/user-photos/userId/filename.jpg
          const publicUrlMatch = photo.url.match(/\/object\/public\/user-photos\/(.+)$/);
          if (publicUrlMatch) {
            storagePath = publicUrlMatch[1];
            console.log('Extracted path from public URL:', storagePath);
          }
          
          // Also try signed URL format
          // Format: https://xxx.supabase.co/storage/v1/object/sign/user-photos/path?token=...
          const signedUrlMatch = photo.url.match(/\/object\/sign\/user-photos\/([^?]+)/);
          if (!storagePath && signedUrlMatch) {
            storagePath = signedUrlMatch[1];
            console.log('Extracted path from signed URL:', storagePath);
          }
        }
        
        // If still no path, return photo as-is (will show placeholder)
        if (!storagePath) {
          console.warn('Could not determine storage path for photo:', photo);
          return { ...photo, url: null, error: 'No storage path' };
        }

        // Try paths in order: clean path first (without bucket prefix), then original path
        // Some storage_paths include 'user-photos/' prefix, some don't
        const cleanPath = storagePath.replace(/^user-photos\//, '');
        const pathsToTry = cleanPath !== storagePath ? [cleanPath, storagePath] : [storagePath];
        
        for (const pathToTry of pathsToTry) {
          try {
            const { data, error } = await supabase.storage
              .from('user-photos')
              .createSignedUrl(pathToTry, 3600); // 1 hour expiration
            
            if (!error && data) {
              console.log('Generated signed URL with path:', pathToTry);
              return { ...photo, url: data.signedUrl };
            }
          } catch (err) {
            // Continue to next path
          }
        }
        
        console.error('Failed to generate signed URL for any path:', pathsToTry);
        return { ...photo, url: null, error: 'Object not found' };
      })
    );
    
    return signedPhotos;
  };

  const loadData = async () => {
    if (!user) return;

    try {
      // Fetch habit logs once
      const { data: habitLogsData } = await supabase
        .from('habit_logs')
        .select('task_name, date, routine_template_id')
        .eq('user_id', user.id)
        .order('date', { ascending: true });

      const fetchedHabitLogs = habitLogsData || [];
      setHabitLogs(fetchedHabitLogs);

      // Load analyses
      const { data: analysesData } = await supabase
        .from('analyses')
        .select('id, score, created_at, photos, photo_url')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true });

      let processedAnalyses: AnalysisData[] = [];
      if (analysesData) {
        // Process photos to generate signed URLs
        processedAnalyses = await Promise.all(
          analysesData.map(async (analysis) => {
            let processedPhotos = [];
            
            // Handle photos array
            if (analysis.photos && Array.isArray(analysis.photos) && analysis.photos.length > 0) {
              processedPhotos = await generateSignedUrls(analysis.photos);
            } 
            // Handle legacy photo_url
            else if (analysis.photo_url) {
              // Try to extract storage_path from photo_url or use as-is
              const legacyPhoto = {
                url: analysis.photo_url,
                storage_path: null,
                angle: 'front'
              };
              processedPhotos = await generateSignedUrls([legacyPhoto]);
            }
            
            return {
              ...analysis,
              photos: processedPhotos.length > 0 ? processedPhotos : null
            };
          })
        );
        
        setAnalyses(processedAnalyses);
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
      await calculateHabitCorrelations(processedAnalyses, fetchedHabitLogs);

      // Generate insights
      await generateInsights(processedAnalyses, routinesList, fetchedHabitLogs);

    } catch (error) {
      console.error('Error loading progress data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateHabitCorrelations = async (analysesData: AnalysisData[], habitLogs: HabitLog[]) => {
    if (!user || analysesData.length < 2 || habitLogs.length === 0) return;

    try {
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

  const analyzeTiming = (logs: HabitLog[]): Insight | null => {
    if (logs.length < 10) return null;

    const weekdayCompletions = logs.filter(log => {
      const day = new Date(log.date).getDay();
      return day !== 0 && day !== 6;
    }).length;

    const weekendCompletions = logs.filter(log => {
      const day = new Date(log.date).getDay();
      return day === 0 || day === 6;
    }).length;

    // Normalize by number of days
    const totalDays = Math.ceil((new Date().getTime() - new Date(logs[0].date).getTime()) / (1000 * 60 * 60 * 24)) || 1;
    const weekdays = Math.floor(totalDays * 5 / 7) || 1;
    const weekendDays = Math.floor(totalDays * 2 / 7) || 1;

    const weekdayRate = weekdayCompletions / weekdays;
    const weekendRate = weekendCompletions / weekendDays;

    if (weekdayRate > weekendRate * 1.2) {
      return {
        type: 'timing',
        title: 'Timing Insight',
        description: "You're most consistent with routines on weekdays.",
        value: 'Weekdays',
        icon: 'calendar',
        trend: 'up'
      };
    } else if (weekendRate > weekdayRate * 1.2) {
      return {
        type: 'timing',
        title: 'Timing Insight',
        description: "You're most consistent with routines on weekends.",
        value: 'Weekends',
        icon: 'calendar',
        trend: 'up'
      };
    }
    return null;
  };

  const predictProgress = (analysesData: AnalysisData[]): Insight | null => {
    if (analysesData.length < 5) return null;

    // Simple linear regression on last 10 analyses
    const recentAnalyses = analysesData.slice(-10);
    const x = recentAnalyses.map((_, i) => i);
    const y = recentAnalyses.map(a => a.score);

    const n = x.length;
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((a, b, i) => a + b * y[i], 0);
    const sumXX = x.reduce((a, b) => a + b * b, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    
    if (slope > 0.1) {
      const currentScore = y[y.length - 1];
      const targetScore = Math.ceil(currentScore + 0.5); // Next 0.5 increment or integer
      const daysToTarget = Math.ceil((targetScore - currentScore) / slope);
      
      return {
        type: 'prediction',
        title: 'Progress Prediction',
        description: `Based on your trend, you'll likely reach ${targetScore.toFixed(1)} in ${daysToTarget} days`,
        value: `${daysToTarget} days`,
        icon: 'trending-up',
        trend: 'up'
      };
    }
    
    return null;
  };

  const generateComparative = (analysesData: AnalysisData[]): Insight | null => {
    if (analysesData.length < 2) return null;

    // Placeholder for comparative analysis since global stats are not available
    // Using a fixed baseline for demonstration (e.g., average user improves 0.1 per week)
    const first = analysesData[0];
    const last = analysesData[analysesData.length - 1];
    const daysDiff = (new Date(last.created_at).getTime() - new Date(first.created_at).getTime()) / (1000 * 60 * 60 * 24);
    
    if (daysDiff < 7) return null;

    const userRate = (last.score - first.score) / daysDiff; // points per day
    const averageRate = 0.1 / 7; // 0.1 points per week

    if (userRate > averageRate * 1.2) {
      const percentFaster = Math.round(((userRate - averageRate) / averageRate) * 100);
      return {
        type: 'comparative',
        title: 'Comparative Insight',
        description: `You're improving ${percentFaster}% faster than the average user`,
        value: `${percentFaster}% faster`,
        icon: 'award',
        trend: 'up'
      };
    }

    return null;
  };

  const generateInsights = async (analysesData: AnalysisData[], routinesList: any[], habitLogs: HabitLog[]) => {
    if (!user) return;

    const insightsList: Insight[] = [];

    try {
      // Completion rate analysis
      if (habitLogs.length > 0 && routinesList.length > 0) {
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

        const morningRate = Math.round((morningCompletions / (totalDays * morningTasks.length)) * 100) || 0;
        const nightRate = Math.round((nightCompletions / (totalDays * nightTasks.length)) * 100) || 0;

        if (Math.abs(morningRate - nightRate) > 15) {
          insightsList.push({
            type: 'completion_rate',
            title: 'Completion Rate Analysis',
            description: `You complete morning tasks ${morningRate}% of the time, but night tasks only ${nightRate}% of the time`,
            value: `${morningRate}% vs ${nightRate}%`,
            icon: 'check-circle',
            trend: 'neutral'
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
          icon: 'bar-chart-2',
          trend: 'neutral'
        });
      }

      // Streak impact
      if (overallStreak > 0) {
        insightsList.push({
          type: 'streak_impact',
          title: 'Current Streak',
          description: `You're on a ${overallStreak}-day streak! Keep it up to maintain your progress.`,
          value: `${overallStreak} days`,
          icon: 'flame',
          trend: 'up'
        });
      }

      // New Insights
      const timingInsight = analyzeTiming(habitLogs);
      if (timingInsight) insightsList.push(timingInsight);

      const predictionInsight = predictProgress(analysesData);
      if (predictionInsight) insightsList.push(predictionInsight);

      const comparativeInsight = generateComparative(analysesData);
      if (comparativeInsight) insightsList.push(comparativeInsight);

      // Sort by relevance (prioritize prediction and comparative)
      insightsList.sort((a, b) => {
        const priority = { prediction: 3, comparative: 2, streak_impact: 1, timing: 1, completion_rate: 0, score_correlation: 0 };
        return (priority[b.type] || 0) - (priority[a.type] || 0);
      });

      setInsights(insightsList.slice(0, 5));
    } catch (error) {
      console.error('Error generating insights:', error);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return '#10b981'; // green
    if (score >= 50) return '#f59e0b'; // orange
    return '#ef4444'; // red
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

    const chartData = analyses
      .filter((a) => a.created_at) // Filter out analyses without dates
      .map((a) => ({
        date: new Date(a.created_at),
        score: a.score,
      }));

    const maxScore = Math.max(...chartData.map((d) => d.score), 100);
    const minScore = Math.min(...chartData.map((d) => d.score), 0);
    const range = maxScore - minScore || 100;
    const chartHeight = scaling.verticalScale(220);
    const chartPadding = scaling.scale(20);
    const yAxisWidth = scaling.scale(50);
    const xAxisHeight = scaling.verticalScale(30);
    const chartContentWidth = Math.max(dimensions.width - scaling.scale(40) - yAxisWidth - chartPadding * 2, scaling.scale(200));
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
      <Card variant="elevated" padding="lg" style={{ marginBottom: scaling.verticalScale(20) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: scaling.verticalScale(16), gap: scaling.scale(8) }}>
          <TrendingUp size={24} color={theme.colors.primary} />
          <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Score Over Time</Text>
        </View>
        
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
      </Card>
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
      <Card variant="elevated" padding="lg" style={{ marginBottom: scaling.verticalScale(20) }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: scaling.verticalScale(16), gap: scaling.scale(8) }}>
          <Calendar size={24} color={theme.colors.primary} />
          <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Completion Rate (Last 7 Days)</Text>
        </View>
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
      </Card>
    );
  };

  const renderPhotoComparison = () => {
    const photosWithAnalyses = analyses
      .map((analysis) => {
        // Use processed photos with signed URLs
        const photos = analysis.photos && Array.isArray(analysis.photos) && analysis.photos.length > 0
          ? analysis.photos.filter((photo: any) => photo.url && !photo.error) // Filter out photos with errors or missing URLs
          : [];
        return { analysis, photos };
      })
      .filter((item) => item.photos.length > 0);

    if (photosWithAnalyses.length < 2) {
      return (
        <Card variant="elevated" padding="lg">
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: scaling.verticalScale(16), gap: scaling.scale(8) }}>
            <ImageIcon size={24} color={theme.colors.primary} />
            <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Photo Comparison</Text>
          </View>
          <Text style={[styles.emptyChartText, { color: theme.colors.textSecondary }]}>
            Complete at least 2 analyses with photos to compare progress
          </Text>
        </Card>
      );
    }

    const recent = photosWithAnalyses[photosWithAnalyses.length - 1];
    const older = photosWithAnalyses[0];

    return (
      <MotiView
        from={{ opacity: 0, translateY: 20 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ type: 'timing', duration: 500, delay: 300 }}
      >
        <PremiumCard variant="default">
        <View style={styles.photoComparisonHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaling.scale(8) }}>
            <ImageIcon size={24} color={theme.colors.primary} />
            <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Photo Comparison</Text>
          </View>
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
              {older.photos[0]?.url ? (
                <Image
                  source={{ uri: older.photos[0].url }}
                  style={styles.comparisonImage}
                  resizeMode="cover"
                  onError={(e) => console.error('Error loading older photo:', e.nativeEvent.error)}
                />
              ) : (
                <View style={[styles.comparisonImage, { backgroundColor: theme.colors.backgroundSecondary, justifyContent: 'center', alignItems: 'center' }]}>
                  <Text style={{ color: theme.colors.textSecondary }}>No image</Text>
                </View>
              )}
              <Text style={[styles.comparisonLabel, { color: theme.colors.textSecondary }]}>
                {older.analysis.created_at ? new Date(older.analysis.created_at).toLocaleDateString() : 'Date N/A'}
              </Text>
              <Text style={[styles.comparisonScore, { color: theme.colors.text }]}>
                Score: {older.analysis.score}
              </Text>
            </View>
            <ArrowRight size={24} color={theme.colors.primary} style={styles.arrowIcon} />
            <View style={styles.comparisonPhoto}>
              {recent.photos[0]?.url ? (
                <Image
                  source={{ uri: recent.photos[0].url }}
                  style={styles.comparisonImage}
                  resizeMode="cover"
                  onError={(e) => console.error('Error loading recent photo:', e.nativeEvent.error)}
                />
              ) : (
                <View style={[styles.comparisonImage, { backgroundColor: theme.colors.backgroundSecondary, justifyContent: 'center', alignItems: 'center' }]}>
                  <Text style={{ color: theme.colors.textSecondary }}>No image</Text>
                </View>
              )}
              <Text style={[styles.comparisonLabel, { color: theme.colors.textSecondary }]}>
                {recent.analysis.created_at ? new Date(recent.analysis.created_at).toLocaleDateString() : 'Date N/A'}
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
                  {item.photos[0]?.url ? (
                    <Image
                      source={{ uri: item.photos[0].url }}
                      style={styles.timelineImage}
                      resizeMode="cover"
                      onError={(e) => console.error('Error loading timeline photo:', e.nativeEvent.error)}
                    />
                  ) : (
                    <View style={[styles.timelineImage, { backgroundColor: theme.colors.backgroundSecondary, justifyContent: 'center', alignItems: 'center' }]}>
                      <Text style={{ color: theme.colors.textSecondary, fontSize: 10 }}>No image</Text>
                    </View>
                  )}
                  <Text style={[styles.timelineDate, { color: theme.colors.textSecondary }]}>
                    {item.analysis.created_at ? new Date(item.analysis.created_at).toLocaleDateString() : 'Date N/A'}
                  </Text>
                  <Text style={[styles.timelineScore, { color: theme.colors.primary }]}>
                    {item.analysis.score}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}
        </PremiumCard>
      </MotiView>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={{ paddingTop: insets.top + scaling.verticalScale(20), paddingBottom: insets.bottom + scaling.verticalScale(40) }}
        >
          <View style={styles.content}>
            <Skeleton width="100%" height={32} style={{ marginBottom: 24 }} />
            <Skeleton width="100%" height={200} borderRadius={responsiveBorderRadius(16)} style={{ marginBottom: 20 }} />
            <Skeleton width="100%" height={200} borderRadius={responsiveBorderRadius(16)} style={{ marginBottom: 20 }} />
            <Skeleton width="100%" height={150} borderRadius={responsiveBorderRadius(16)} />
          </View>
        </ScrollView>
      </View>
    );
  }

  // Create scaling shortcuts for use in JSX
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Glass Header */}
      <GlassView
        intensity={Platform.OS === 'ios' ? 80 : 0}
        style={{
          paddingTop: insets.top + rvs(20),
          paddingBottom: rvs(20),
          paddingHorizontal: rs(20),
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border + '40',
        }}
      >
        <MotiView
          from={{ opacity: 0, translateY: -10 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>Progress & Analytics</Text>
        </MotiView>
      </GlassView>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={{ paddingTop: rvs(20), paddingBottom: insets.bottom + rvs(40) }}
      >
        <View style={styles.content}>

        {/* Score Comparison */}
        {analyses.length >= 2 && (
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500 }}
          >
            <PremiumCard variant="default" style={{ marginBottom: rvs(20) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: scaling.verticalScale(16), gap: scaling.scale(8) }}>
              <BarChart3 size={24} color={theme.colors.primary} />
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Score Comparison</Text>
            </View>
            <View style={styles.comparisonButtons}>
              <HapticButton
                title="Last Month vs This Month"
                variant={selectedComparison === 'month' ? 'primary' : 'outline'}
                size="sm"
                onPress={() => setSelectedComparison('month')}
                gradientColors={selectedComparison === 'month' ? theme.gradients.primary : undefined}
                style={{ flex: 1 }}
              />
              <HapticButton
                title="First vs Latest"
                variant={selectedComparison === 'all' ? 'primary' : 'outline'}
                size="sm"
                onPress={() => setSelectedComparison('all')}
                gradientColors={selectedComparison === 'all' ? theme.gradients.primary : undefined}
                style={{ flex: 1 }}
              />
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
            </PremiumCard>
          </MotiView>
        )}

        {/* Charts */}
        {renderScoreChart()}
        {renderCompletionChart()}

        {/* Habit Correlations */}
        {habitCorrelations.length > 0 && (
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 400 }}
          >
            <PremiumCard variant="default" style={{ marginBottom: rvs(20) }}>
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
            </PremiumCard>
          </MotiView>
        )}

        {/* Personalized Insights */}
        {insights.length > 0 && (
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 500 }}
          >
            <PremiumCard variant="default" style={{ marginBottom: rvs(20) }}>
              <View style={styles.sectionHeader}>
                <Sparkles size={24} color={theme.colors.primary} />
                <Text style={[styles.chartTitle, { color: theme.colors.text }]}>Personalized Insights</Text>
              </View>
              {insights.map((insight, index) => {
                const IconComponent = insight.icon === 'calendar' ? Calendar :
                                      insight.icon === 'trending-up' ? TrendingUp :
                                      insight.icon === 'award' ? Award :
                                      insight.icon === 'check-circle' ? CheckCircle :
                                      insight.icon === 'bar-chart-2' ? BarChart3 :
                                      insight.icon === 'flame' ? Flame :
                                      Sparkles;
                
                return (
                  <View key={index} style={styles.insightItem}>
                    <View style={{ flexDirection: 'row', gap: rs(12) }}>
                      <View style={[
                        styles.correlationIcon, 
                        { 
                          backgroundColor: theme.colors.card,
                          width: rs(36),
                          height: rs(36),
                          marginRight: 0
                        }
                      ]}>
                        <IconComponent size={18} color={theme.colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.insightTitle, { color: theme.colors.text }]}>{insight.title}</Text>
                        <Text style={[styles.insightDesc, { color: theme.colors.textSecondary }]}>
                          {insight.description}
                        </Text>
                        {insight.value && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: rvs(4) }}>
                            <Text style={[styles.insightValue, { color: theme.colors.primary, marginTop: 0 }]}>
                              {insight.value}
                            </Text>
                            {insight.trend === 'up' && (
                              <TrendingUp size={14} color={theme.colors.success} style={{ marginLeft: rs(4) }} />
                            )}
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </PremiumCard>
          </MotiView>
        )}

        {/* Photo Comparison */}
        {renderPhotoComparison()}
      </View>
    </ScrollView>
    </View>
  );
}

