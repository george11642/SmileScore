import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import {
  Sparkles,
  Trophy,
  TrendingUp,
  ArrowRight,
  CheckCircle,
  Target,
  Calendar,
  Award,
} from 'lucide-react-native';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../lib/auth/context';

const { width } = Dimensions.get('window');

export default function FirstAnalysisCelebrationScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling, insets } = useResponsive();
  const { analysisId, score } = route.params as { analysisId: string; score: number };

  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [displayScore, setDisplayScore] = useState(0);

  // Get the actual score from analysis, fallback to route param
  const actualScore = analysis?.score ?? score;

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const confettiAnim = useRef(new Animated.Value(0)).current;
  const scoreAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadAnalysis();
    
    // Mark first analysis as completed after screen loads to ensure navigation completed first
    if (user) {
      // Small delay to ensure screen is fully mounted
      const timer = setTimeout(async () => {
        try {
          const { error } = await supabase
            .from('profiles')
            .update({ first_analysis_completed: true })
            .eq('id', user.id);
          
          if (error) {
            console.error('❌ [FirstAnalysisCelebration] Error marking first analysis as completed:', error);
          } else {
            console.log('✅ [FirstAnalysisCelebration] Marked first analysis as completed');
          }
        } catch (error) {
          console.error('❌ [FirstAnalysisCelebration] Exception marking first analysis as completed:', error);
        }
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, [analysisId, user]);

  useEffect(() => {
    if (analysis) {
      // Use the actual score from analysis, fallback to route param
      const targetScore = analysis.score ?? score;
      
      // Start animations
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(confettiAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(scoreAnim, {
          toValue: targetScore,
          duration: 1500,
          useNativeDriver: false,
        }),
      ]).start();

      // Update display score as animation progresses
      scoreAnim.addListener(({ value }) => {
        setDisplayScore(Math.round(value));
      });
    }
  }, [analysis, score]);

  const loadAnalysis = async () => {
    try {
      const { data, error } = await supabase
        .from('analyses')
        .select('*')
        .eq('id', analysisId)
        .single();

      if (error) throw error;
      setAnalysis(data);
      // Initialize displayScore immediately with the actual score from database
      if (data?.score !== undefined) {
        setDisplayScore(data.score);
      }
    } catch (error) {
      console.error('Error loading analysis:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = () => {
    // Navigate to analysis detail
    navigation.reset({
      index: 0,
      routes: [
        { name: 'MainTabs' as never },
        { name: 'AnalysisDetail' as never, params: { id: analysisId } },
      ],
    });
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return theme.colors.success;
    if (score >= 60) return theme.colors.accent;
    return theme.colors.notification;
  };

  const getScoreMessage = (score: number) => {
    if (score >= 80) return 'Excellent!';
    if (score >= 60) return 'Good start!';
    return 'Room for improvement!';
  };

  const getScoreDescription = (score: number) => {
    if (score >= 80) return 'You\'re doing great! Keep up the excellent oral hygiene habits.';
    if (score >= 60) return 'You\'re on the right track. Follow your personalized routine to improve further.';
    return 'Don\'t worry! This is your starting point. Follow your personalized routine to see improvements.';
  };


  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;

    return StyleSheet.create({
      container: {
        flex: 1,
      },
      scrollContent: {
        padding: rs(20),
        paddingTop: insets.top + rvs(20),
        paddingBottom: insets.bottom + rvs(120),
        alignItems: 'center',
      },
      celebrationContainer: {
        alignItems: 'center',
        marginBottom: rvs(32),
      },
      trophyContainer: {
        width: rms(140),
        height: rms(140),
        borderRadius: rms(70),
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: rvs(24),
        ...(Platform.OS !== 'web' && {
          shadowColor: theme.colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 12,
          elevation: 8,
        }),
      },
      title: {
        fontSize: rms(32),
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: rvs(8),
      },
      subtitle: {
        fontSize: rms(18),
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: rvs(24),
      },
      scoreContainer: {
        alignItems: 'center',
        marginBottom: rvs(32),
        padding: rvs(32),
        borderRadius: responsiveBorderRadius(24),
        backgroundColor: theme.colors.card,
        width: '100%',
        borderWidth: 2,
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.1,
          shadowRadius: 12,
          elevation: 8,
        }),
      },
      scoreLabel: {
        fontSize: rms(14),
        fontWeight: '600',
        marginBottom: rvs(8),
        textTransform: 'uppercase',
        letterSpacing: 1,
      },
      scoreValue: {
        fontSize: rms(72),
        fontWeight: 'bold',
        marginBottom: rvs(8),
      },
      scoreMessage: {
        fontSize: rms(20),
        fontWeight: '600',
        marginBottom: rvs(8),
      },
      scoreDescription: {
        fontSize: rms(16),
        textAlign: 'center',
        lineHeight: rms(24),
      },
      insightsContainer: {
        width: '100%',
        marginBottom: rvs(24),
      },
      insightsTitle: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(16),
      },
      insightCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        padding: rvs(18),
        borderRadius: responsiveBorderRadius(16),
        backgroundColor: theme.colors.card,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: rvs(12),
        gap: rs(12),
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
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
      insightText: {
        fontSize: rms(14),
        lineHeight: rms(20),
      },
      nextStepsContainer: {
        width: '100%',
        marginBottom: rvs(24),
      },
      nextStepsTitle: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(16),
      },
      stepCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: rvs(16),
        borderRadius: responsiveBorderRadius(12),
        backgroundColor: theme.colors.primary + '10',
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
        marginBottom: rvs(12),
        gap: rs(12),
      },
      stepNumber: {
        width: rms(32),
        height: rms(32),
        borderRadius: rms(16),
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      },
      stepNumberText: {
        fontSize: rms(16),
        fontWeight: 'bold',
        color: '#fff',
      },
      stepText: {
        flex: 1,
        fontSize: rms(15),
        fontWeight: '500',
      },
      buttonContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: rs(20),
        paddingBottom: insets.bottom + rvs(20),
        backgroundColor: theme.colors.background,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
          elevation: 8,
        }),
      },
      primaryButton: {
        backgroundColor: theme.colors.primary,
        padding: rvs(18),
        borderRadius: responsiveBorderRadius(12),
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        minHeight: rvs(56),
        ...(Platform.OS !== 'web' && {
          shadowColor: theme.colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 8,
          elevation: 4,
        }),
      },
      buttonText: {
        fontSize: rms(16),
        fontWeight: '600',
        color: '#fff',
        marginRight: rs(8),
      },
    });
  }, [scaling, theme, insets]);

  if (loading || !analysis) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  const summary = analysis.summary as any;
  const recommendations = analysis.recommendations as any;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.celebrationContainer,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View style={styles.trophyContainer}>
            <Trophy size={64} color={theme.colors.primary} />
          </View>

          <Text style={[styles.title, { color: theme.colors.text }]}>
            🎉 First Analysis Complete!
          </Text>

          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Your baseline score is ready
          </Text>
        </Animated.View>

        <Animated.View
          style={[
            styles.scoreContainer,
            {
              opacity: fadeAnim,
              borderColor: getScoreColor(actualScore),
            },
          ]}
        >
          <Text style={[styles.scoreLabel, { color: theme.colors.textSecondary }]}>
            Your SmileScore
          </Text>
          <Text
            style={[
              styles.scoreValue,
              { color: getScoreColor(actualScore) },
            ]}
          >
            {displayScore}
          </Text>
          <Text style={[styles.scoreMessage, { color: getScoreColor(actualScore) }]}>
            {getScoreMessage(actualScore)}
          </Text>
          <Text style={[styles.scoreDescription, { color: theme.colors.textSecondary }]}>
            {getScoreDescription(actualScore)}
          </Text>
        </Animated.View>

        {summary && (
          <View style={styles.insightsContainer}>
            <Text style={[styles.insightsTitle, { color: theme.colors.text }]}>
              Key Insights
            </Text>

            {summary.what_looks_good && (
              <View style={styles.insightCard}>
                <CheckCircle size={24} color={theme.colors.success} style={styles.insightIcon} />
                <View style={styles.insightContent}>
                  <Text style={[styles.insightTitle, { color: theme.colors.text }]}>
                    What Looks Good
                  </Text>
                  <Text style={[styles.insightText, { color: theme.colors.textSecondary }]}>
                    {typeof summary.what_looks_good === 'string' 
                      ? summary.what_looks_good 
                      : 'Your oral hygiene has some positive aspects!'}
                  </Text>
                </View>
              </View>
            )}

            {summary.needs_attention && (
              <View style={styles.insightCard}>
                <Target size={24} color={theme.colors.accent} style={styles.insightIcon} />
                <View style={styles.insightContent}>
                  <Text style={[styles.insightTitle, { color: theme.colors.text }]}>
                    Areas to Improve
                  </Text>
                  <Text style={[styles.insightText, { color: theme.colors.textSecondary }]}>
                    {typeof summary.needs_attention === 'string' 
                      ? summary.needs_attention 
                      : 'There are some areas where you can improve your oral hygiene.'}
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}

        <View style={styles.nextStepsContainer}>
          <Text style={[styles.nextStepsTitle, { color: theme.colors.text }]}>
            What's Next?
          </Text>

          <View style={styles.stepCard}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <Text style={[styles.stepText, { color: theme.colors.text }]}>
              View your detailed analysis
            </Text>
          </View>

          <View style={styles.stepCard}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <Text style={[styles.stepText, { color: theme.colors.text }]}>
              Set up your personalized routine
            </Text>
          </View>

          <View style={styles.stepCard}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <Text style={[styles.stepText, { color: theme.colors.text }]}>
              Track your progress over time
            </Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleContinue}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>View Full Analysis</Text>
          <ArrowRight size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

