/**
 * AnalysisResultsScreen
 *
 * Full analysis breakdown screen with animated category scores and expandable tips.
 * Displays overall SmileScore at top, followed by 7 oral hygiene categories with
 * staggered entrance animations (150ms delay between each).
 *
 * Created: Phase 06-02 (Analysis UI & Smart Notifications)
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../lib/auth/context';
import { handleError } from '../utils/errorHandler';
import { extractCategories, type Category } from '../lib/analysis/categoryData';
import AnimatedScore from '../components/analysis/AnimatedScore';
import CategoryCard from '../components/analysis/CategoryCard';
import CategoryReveal from '../components/analysis/CategoryReveal';
import { LinearGradient } from 'expo-linear-gradient';
import { Share2, Camera } from 'lucide-react-native';
import { checkSubscriptionAndPrompt } from '../lib/utils/subscriptionCheck';
import { ShareCard } from '../components/ShareCard';

interface AnalysisResultsScreenProps {
  route: {
    params: {
      analysisId?: string;
      analysis?: any;
    };
  };
  navigation: any;
}

export default function AnalysisResultsScreen({ route, navigation }: AnalysisResultsScreenProps) {
  const { analysisId, analysis: providedAnalysis } = route.params;
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling, insets } = useResponsive();

  // State
  const [analysis, setAnalysis] = useState<any>(providedAnalysis || null);
  const [loading, setLoading] = useState(!providedAnalysis);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showShareCard, setShowShareCard] = useState(false);
  const [previousAnalysis, setPreviousAnalysis] = useState<any>(null);

  // Shortcuts for scaling
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  useEffect(() => {
    if (analysisId && !providedAnalysis) {
      loadAnalysis();
    } else if (providedAnalysis) {
      processAnalysis(providedAnalysis);
    }
  }, [analysisId, providedAnalysis]);

  const loadAnalysis = async () => {
    if (!user || !analysisId) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('analyses')
        .select('*')
        .eq('id', analysisId)
        .eq('user_id', user.id)
        .single();

      if (error) throw error;

      if (data) {
        setAnalysis(data);
        processAnalysis(data);

        // Load previous analysis for comparison
        if (data.created_at) {
          const { data: previous } = await supabase
            .from('analyses')
            .select('*')
            .eq('user_id', user.id)
            .neq('id', data.id)
            .lt('created_at', data.created_at)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (previous) {
            setPreviousAnalysis(previous);
          }
        }
      }
    } catch (error) {
      handleError(error, 'loadAnalysis');
    } finally {
      setLoading(false);
    }
  };

  const processAnalysis = (analysisData: any) => {
    // Extract categories from analysis using categoryData utility
    const extractedCategories = extractCategories(analysisData);
    setCategories(extractedCategories);
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return theme.colors.success;
    if (score >= 50) return theme.colors.accent;
    return theme.colors.notification;
  };

  const getScoreGradient = (score: number): [string, string] => {
    if (score >= 70) return ['#10b981', '#059669']; // Green gradient
    if (score >= 50) return ['#f59e0b', '#d97706']; // Orange gradient
    return ['#ef4444', '#dc2626']; // Red gradient
  };

  const handleShareResults = () => {
    setShowShareCard(!showShareCard);
  };

  const handleTakeNewAnalysis = async () => {
    const hasSubscription = await checkSubscriptionAndPrompt(navigation);
    if (hasSubscription) {
      navigation.navigate('Camera');
    }
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!analysis) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.errorText, { color: theme.colors.text }]}>
          Analysis not found
        </Text>
      </View>
    );
  }

  const scoreGradient = getScoreGradient(analysis.score);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={[styles.content, { paddingTop: insets.top + rvs(20) }]}>
        {/* Header Section: Date and Overall Score */}
        <View style={styles.headerSection}>
          <Text style={[styles.dateText, { color: theme.colors.textSecondary }]}>
            {analysis.created_at
              ? new Date(analysis.created_at).toLocaleDateString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })
              : 'Date not available'}
          </Text>

          {/* Overall Score Circle */}
          <View style={styles.scoreCircleContainer}>
            <LinearGradient
              colors={scoreGradient}
              style={[styles.scoreCircle, { width: rs(160), height: rs(160), borderRadius: rs(80) }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <AnimatedScore
                targetScore={analysis.score}
                delay={300}
                fontSize={rms(56)}
                fontWeight="800"
                color="#FFFFFF"
              />
              <Text style={styles.scoreLabel}>SmileScore</Text>
            </LinearGradient>
          </View>

          <Text style={[styles.scoreDescription, { color: theme.colors.textSecondary }]}>
            {analysis.score >= 70
              ? '✨ Excellent oral health!'
              : analysis.score >= 50
              ? '👍 Good progress, keep it up!'
              : '💪 Room for improvement'}
          </Text>
        </View>

        {/* Category Breakdown Section */}
        <View style={styles.categoriesSection}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Your Smile Breakdown
          </Text>

          {/* Render categories with staggered animation */}
          {categories.map((category, index) => (
            <CategoryReveal key={category.id} index={index}>
              <CategoryCard category={category} index={index} />
            </CategoryReveal>
          ))}
        </View>

        {/* Actions Section */}
        <View style={styles.actionsSection}>
          {/* Share Results Button */}
          <TouchableOpacity
            style={[
              styles.actionButton,
              {
                backgroundColor: theme.colors.card,
                borderColor: theme.colors.border,
              },
            ]}
            onPress={handleShareResults}
            activeOpacity={0.7}
          >
            <Share2 size={20} color={theme.colors.primary} />
            <Text style={[styles.actionButtonText, { color: theme.colors.primary }]}>
              {showShareCard ? 'Hide Share Card' : 'Share Your Progress'}
            </Text>
          </TouchableOpacity>

          {/* Share Card (conditionally rendered) */}
          {showShareCard && analysis && (
            <View style={styles.shareCardContainer}>
              <ShareCard
                analysisId={analysis.id}
                score={analysis.score}
                previousScore={previousAnalysis?.score}
                daysDiff={
                  previousAnalysis && analysis.created_at && previousAnalysis.created_at
                    ? Math.floor(
                        (new Date(analysis.created_at).getTime() -
                          new Date(previousAnalysis.created_at).getTime()) /
                          (1000 * 60 * 60 * 24)
                      )
                    : undefined
                }
              />
            </View>
          )}

          {/* Take New Analysis Button */}
          <TouchableOpacity
            style={[
              styles.actionButton,
              styles.primaryButton,
              { backgroundColor: theme.colors.primary },
            ]}
            onPress={handleTakeNewAnalysis}
            activeOpacity={0.7}
          >
            <Camera size={20} color="#FFFFFF" />
            <Text style={[styles.actionButtonText, { color: '#FFFFFF' }]}>
              Take New Analysis
            </Text>
          </TouchableOpacity>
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
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  dateText: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 20,
    textAlign: 'center',
  },
  scoreCircleContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  scoreCircle: {
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15)',
        }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.15,
          shadowRadius: 24,
          elevation: 8,
        }),
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
    opacity: 0.9,
  },
  scoreDescription: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  categoriesSection: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 20,
    letterSpacing: -0.3,
  },
  actionsSection: {
    gap: 16,
    marginBottom: 20,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    gap: 10,
    borderWidth: 1,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
        }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
          elevation: 2,
        }),
  },
  primaryButton: {
    borderWidth: 0,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  shareCardContainer: {
    marginTop: 8,
  },
  errorText: {
    fontSize: 16,
  },
});
