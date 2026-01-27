import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { extractTeaserData, generateTeaserCopy, getTeaserInsights } from '../../lib/analysis/teaserData';
import { useResponsive } from '../../utils/useResponsive';
import { responsiveBorderRadius } from '../../utils/responsiveStyles';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
} from 'react-native-reanimated';
import { Lock } from 'lucide-react-native';
import { BlurView } from 'expo-blur';

interface TeaserResultsProps {
  analysis: any;
  onUnlock: () => void;
  onContinueLimited?: () => void;
}

export default function TeaserResults({ analysis, onUnlock, onContinueLimited }: TeaserResultsProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isDark = colorScheme === 'dark';
  const { scaling, insets } = useResponsive();

  // Extract teaser data
  const teaserData = useMemo(() => extractTeaserData(analysis), [analysis]);
  const { headline, subheadline } = useMemo(() => generateTeaserCopy(teaserData), [teaserData]);
  const insights = useMemo(() => getTeaserInsights(teaserData), [teaserData]);

  // Animation values
  const scoreScale = useSharedValue(0);
  const scoreOpacity = useSharedValue(0);

  useEffect(() => {
    // Trigger score reveal animation
    scoreScale.value = withDelay(200, withSpring(1, { damping: 12 }));
    scoreOpacity.value = withDelay(200, withTiming(1, { duration: 400 }));
  }, []);

  const scoreAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scoreScale.value }],
    opacity: scoreOpacity.value,
  }));

  // Shortcuts for scaling
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  const styles = useMemo(() => {
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      scrollContent: {
        paddingBottom: rvs(40),
      },
      header: {
        paddingTop: insets.top + rvs(24),
        paddingHorizontal: rs(24),
        paddingBottom: rvs(32),
        alignItems: 'center',
      },
      headline: {
        fontSize: rms(32),
        fontWeight: '800',
        textAlign: 'center',
        marginBottom: rvs(8),
        letterSpacing: -0.5,
      },
      subheadline: {
        fontSize: rms(16),
        textAlign: 'center',
        letterSpacing: 0.1,
        lineHeight: rms(24),
      },
      scoreContainer: {
        alignItems: 'center',
        marginVertical: rvs(32),
        paddingHorizontal: rs(24),
      },
      scoreCircle: {
        width: rs(180),
        height: rs(180),
        borderRadius: rs(90),
        justifyContent: 'center',
        alignItems: 'center',
        ...(Platform.OS === 'web' ? {
          boxShadow: `0 ${rvs(8)}px ${rvs(24)}px rgba(0, 0, 0, 0.15)`,
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(8) },
          shadowOpacity: 0.15,
          shadowRadius: rvs(24),
          elevation: 8,
        }),
      },
      scoreText: {
        fontSize: rms(72),
        fontWeight: '800',
        letterSpacing: -2,
      },
      scoreLabel: {
        fontSize: rms(14),
        fontWeight: '600',
        marginTop: rvs(4),
        textTransform: 'uppercase',
        letterSpacing: 1,
      },
      insightsSection: {
        paddingHorizontal: rs(24),
        marginBottom: rvs(32),
      },
      sectionTitle: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(16),
        letterSpacing: -0.3,
      },
      insightCard: {
        borderRadius: responsiveBorderRadius(16),
        padding: rs(16),
        marginBottom: rvs(12),
        ...(Platform.OS === 'web' ? {
          boxShadow: `0 ${rvs(2)}px ${rvs(8)}px rgba(0, 0, 0, 0.08)`,
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(8),
          elevation: 2,
        }),
      },
      insightText: {
        fontSize: rms(15),
        lineHeight: rms(22),
        letterSpacing: 0.1,
      },
      lockedSection: {
        paddingHorizontal: rs(24),
        marginBottom: rvs(32),
      },
      lockedContent: {
        borderRadius: responsiveBorderRadius(16),
        overflow: 'hidden',
      },
      lockedHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(16),
      },
      lockIcon: {
        marginRight: rs(8),
      },
      lockedCategories: {
        padding: rs(16),
        borderRadius: responsiveBorderRadius(12),
        marginBottom: rvs(12),
      },
      categoryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: rvs(8),
      },
      categoryDot: {
        width: rs(6),
        height: rs(6),
        borderRadius: rs(3),
        marginRight: rs(12),
      },
      categoryText: {
        fontSize: rms(15),
        fontWeight: '500',
        letterSpacing: 0.1,
        opacity: 0.6,
      },
      statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginTop: rvs(16),
      },
      statItem: {
        alignItems: 'center',
      },
      statNumber: {
        fontSize: rms(32),
        fontWeight: '800',
        letterSpacing: -1,
      },
      statLabel: {
        fontSize: rms(13),
        marginTop: rvs(4),
        letterSpacing: 0.2,
      },
      ctaSection: {
        paddingHorizontal: rs(24),
        marginBottom: rvs(24),
      },
      unlockButton: {
        borderRadius: responsiveBorderRadius(16),
        padding: rvs(18),
        alignItems: 'center',
        marginBottom: rvs(12),
        ...(Platform.OS === 'web' ? {
          boxShadow: `0 ${rvs(4)}px ${rvs(12)}px rgba(102, 126, 234, 0.3)`,
        } : {
          shadowColor: '#667eea',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.3,
          shadowRadius: rvs(12),
          elevation: 6,
        }),
      },
      unlockButtonText: {
        color: '#fff',
        fontSize: rms(18),
        fontWeight: '800',
        letterSpacing: 0.3,
      },
      continueLink: {
        alignItems: 'center',
        paddingVertical: rvs(12),
      },
      continueLinkText: {
        fontSize: rms(14),
        fontWeight: '500',
        letterSpacing: 0.1,
      },
    });
  }, [scaling, insets, rs, rvs, rms]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <MotiView
          from={{ opacity: 0, translateY: -20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}
          style={styles.header}
        >
          <Text style={[styles.headline, { color: theme.colors.text }]}>{headline}</Text>
          <Text style={[styles.subheadline, { color: theme.colors.textSecondary }]}>
            {subheadline}
          </Text>
        </MotiView>

        {/* Score Display */}
        <View style={styles.scoreContainer}>
          <Animated.View style={scoreAnimatedStyle}>
            <LinearGradient
              colors={theme.gradients.primary as any}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.scoreCircle}
            >
              <Text style={[styles.scoreText, { color: '#fff' }]}>
                {teaserData.overallScore}
              </Text>
              <Text style={[styles.scoreLabel, { color: '#fff', opacity: 0.9 }]}>
                Score
              </Text>
            </LinearGradient>
          </Animated.View>
        </View>

        {/* Teaser Insights */}
        <View style={styles.insightsSection}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Quick Insights
          </Text>
          {insights.map((insight, index) => (
            <MotiView
              key={index}
              from={{ opacity: 0, translateX: -20 }}
              animate={{ opacity: 1, translateX: 0 }}
              transition={{ type: 'timing', duration: 400, delay: 300 + index * 100 }}
            >
              <View style={[styles.insightCard, { backgroundColor: theme.colors.card }]}>
                <Text style={[styles.insightText, { color: theme.colors.text }]}>
                  {insight}
                </Text>
              </View>
            </MotiView>
          ))}
        </View>

        {/* Locked Categories Preview */}
        <View style={styles.lockedSection}>
          <View style={styles.lockedHeader}>
            <Lock size={rms(20)} color={theme.colors.textSecondary} style={styles.lockIcon} />
            <Text style={[styles.sectionTitle, { color: theme.colors.text, marginBottom: 0 }]}>
              Full Analysis Locked
            </Text>
          </View>

          <View style={styles.lockedContent}>
            <BlurView
              intensity={isDark ? 20 : 40}
              tint={isDark ? 'dark' : 'light'}
              style={styles.lockedCategories}
            >
              {teaserData.hiddenCategories.slice(0, 4).map((category, index) => (
                <View key={index} style={styles.categoryRow}>
                  <View style={[styles.categoryDot, { backgroundColor: theme.colors.primary }]} />
                  <Text style={[styles.categoryText, { color: theme.colors.text }]}>
                    {category}
                  </Text>
                </View>
              ))}
              {teaserData.hiddenCategories.length > 4 && (
                <View style={styles.categoryRow}>
                  <View style={[styles.categoryDot, { backgroundColor: theme.colors.primary }]} />
                  <Text style={[styles.categoryText, { color: theme.colors.text }]}>
                    +{teaserData.hiddenCategories.length - 4} more categories
                  </Text>
                </View>
              )}
            </BlurView>

            {/* Stats */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: theme.colors.primary }]}>
                  {teaserData.categoryCount}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
                  Categories
                </Text>
              </View>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: theme.colors.primary }]}>
                  {teaserData.tipCount}+
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
                  Tips
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* CTA Section */}
        <View style={styles.ctaSection}>
          <TouchableOpacity onPress={onUnlock} activeOpacity={0.8}>
            <LinearGradient
              colors={theme.gradients.primary as any}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.unlockButton}
            >
              <Text style={styles.unlockButtonText}>Unlock Full Analysis</Text>
            </LinearGradient>
          </TouchableOpacity>

          {onContinueLimited && (
            <TouchableOpacity
              onPress={onContinueLimited}
              style={styles.continueLink}
              activeOpacity={0.7}
            >
              <Text style={[styles.continueLinkText, { color: theme.colors.textSecondary }]}>
                Continue with limited view
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
