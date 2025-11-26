import React, { useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Platform,
} from 'react-native';
import { useColorScheme } from 'react-native';
import { 
  CheckCircle2, 
  Loader2, 
  Upload, 
  Search, 
  Sparkles,
  XCircle 
} from 'lucide-react-native';
import { LightTheme, DarkTheme, spacing, typography, borderRadius, shadows } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { Card } from './ui/Card';

type ProcessingStage = 'uploading' | 'analyzing' | 'generating_recommendations' | 'completed' | null;

interface AnalysisLoadingScreenProps {
  processingStage: ProcessingStage;
  error?: string | null;
}

interface ProgressStep {
  key: ProcessingStage;
  label: string;
  icon: React.ComponentType<{ size: number; color: string }>;
}

const PROGRESS_STEPS: ProgressStep[] = [
  { key: 'uploading', label: 'Uploading photos...', icon: Upload },
  { key: 'analyzing', label: 'Analyzing your smile...', icon: Search },
  { key: 'generating_recommendations', label: 'Generating recommendations...', icon: Sparkles },
];

export function AnalysisLoadingScreen({ processingStage, error }: AnalysisLoadingScreenProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling } = useResponsive();
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  // Animation for pulsing effect on main loader
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  // Animation for progress bar
  const progressAnim = useRef(new Animated.Value(0)).current;
  
  // Animation for step items (fade + slide)
  const stepAnimations = useRef(
    PROGRESS_STEPS.map(() => ({
      opacity: new Animated.Value(0),
      translateX: new Animated.Value(-20),
    }))
  ).current;

  // Calculate progress percentage
  const progress = useMemo(() => {
    if (!processingStage) return 0;
    const currentIndex = PROGRESS_STEPS.findIndex(step => step.key === processingStage);
    if (currentIndex < 0) return 0;
    return ((currentIndex + 1) / PROGRESS_STEPS.length) * 100;
  }, [processingStage]);

  // Animate progress bar
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [progress, progressAnim]);

  // Animate main loader pulse
  useEffect(() => {
    if (processingStage && processingStage !== 'completed') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [processingStage, pulseAnim]);

  const getCurrentStepIndex = (): number => {
    if (!processingStage) return 0;
    const index = PROGRESS_STEPS.findIndex(step => step.key === processingStage);
    return index >= 0 ? index : 0;
  };

  // Animate step items with stagger
  useEffect(() => {
    PROGRESS_STEPS.forEach((step, index) => {
      const currentIndex = getCurrentStepIndex();
      const isCompleted = currentIndex > index;
      const isActive = currentIndex === index;
      
      if (isCompleted || isActive) {
        Animated.parallel([
          Animated.timing(stepAnimations[index].opacity, {
            toValue: 1,
            duration: 400,
            delay: index * 100,
            useNativeDriver: true,
          }),
          Animated.timing(stepAnimations[index].translateX, {
            toValue: 0,
            duration: 400,
            delay: index * 100,
            useNativeDriver: true,
          }),
        ]).start();
      }
    });
  }, [processingStage]);

  const isStepCompleted = (stepIndex: number): boolean => {
    const currentIndex = getCurrentStepIndex();
    return stepIndex < currentIndex;
  };

  const isStepActive = (stepIndex: number): boolean => {
    return stepIndex === getCurrentStepIndex();
  };

  // Progress bar width interpolation
  const progressBarWidth = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  if (error) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Card variant="elevated" padding="lg" style={styles.card}>
          <View style={styles.errorContainer}>
            <XCircle 
              size={rms(56)} 
              color={theme.colors.notification} 
              style={styles.errorIcon}
            />
            <Text style={[styles.errorTitle, { color: theme.colors.text }]}>
              Analysis Failed
            </Text>
            <Text style={[styles.errorMessage, { color: theme.colors.textSecondary }]}>
              {error}
            </Text>
            <Text style={[styles.errorSubtext, { color: theme.colors.textTertiary }]}>
              Please try taking your photos again. If the issue persists, contact support.
            </Text>
          </View>
        </Card>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.cardWrapper}>
        <Card variant="elevated" padding="lg" style={styles.card}>
        <View style={styles.header}>
          <Animated.View 
            style={[
              styles.loaderContainer,
              { transform: [{ scale: pulseAnim }] }
            ]}
          >
            <View style={[styles.loaderBackground, { backgroundColor: theme.colors.primaryLight + '20' }]}>
              <Loader2 size={rms(40)} color={theme.colors.primary} />
            </View>
          </Animated.View>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Analyzing Your Smile
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            {processingStage === 'uploading' 
              ? 'Uploading your photos...'
              : processingStage === 'analyzing'
              ? 'Our AI is analyzing your smile...'
              : processingStage === 'generating_recommendations'
              ? 'Creating personalized recommendations...'
              : 'Processing your analysis...'}
          </Text>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={[styles.progressBarBackground, { backgroundColor: theme.colors.borderLight }]}>
            <Animated.View
              style={[
                styles.progressBarFill,
                {
                  width: progressBarWidth,
                  backgroundColor: theme.colors.primary,
                },
              ]}
            />
          </View>
          <Text style={[styles.progressText, { color: theme.colors.textSecondary }]}>
            {Math.round(progress)}% Complete
          </Text>
        </View>

        {/* Steps List */}
        <View style={styles.stepsContainer}>
          {PROGRESS_STEPS.map((step, index) => {
            const isCompleted = isStepCompleted(index);
            const isActive = isStepActive(index);
            const StepIcon = step.icon;
            const stepAnimation = stepAnimations[index];

            return (
              <Animated.View
                key={step.key}
                style={[
                  styles.stepRow,
                  {
                    opacity: stepAnimation.opacity,
                    transform: [{ translateX: stepAnimation.translateX }],
                    backgroundColor: isActive ? theme.colors.primaryLight + '10' : 'transparent',
                    borderRadius: responsiveBorderRadius(borderRadius.md),
                    padding: isActive ? rvs(spacing.sm) : 0,
                    paddingLeft: isActive ? rs(spacing.md) : 0,
                  },
                ]}
              >
                <View style={[
                  styles.stepIconContainer,
                  {
                    width: rms(32),
                    height: rms(32),
                    borderRadius: rms(16),
                    backgroundColor: isCompleted 
                      ? theme.colors.successLight 
                      : isActive 
                      ? theme.colors.primaryLight + '20'
                      : 'transparent',
                  }
                ]}>
                  {isCompleted ? (
                    <CheckCircle2 size={rms(20)} color={theme.colors.success} />
                  ) : isActive ? (
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                  ) : (
                    <StepIcon 
                      size={rms(20)} 
                      color={theme.colors.textTertiary} 
                    />
                  )}
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    {
                      color: isCompleted 
                        ? theme.colors.success 
                        : isActive 
                        ? theme.colors.text 
                        : theme.colors.textSecondary,
                      fontWeight: isActive ? '600' : isCompleted ? '500' : '400',
                      fontSize: rms(isActive ? 16 : 15),
                    },
                  ]}
                >
                  {step.label}
                </Text>
              </Animated.View>
            );
          })}
        </View>
      </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardWrapper: {
    width: '100%',
    maxWidth: 420,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  card: {
    width: '100%',
    borderRadius: borderRadius.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing['2xl'],
  },
  loaderContainer: {
    marginBottom: spacing.lg,
  },
  loaderBackground: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.xl,
    marginTop: spacing.base,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.sm,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  progressContainer: {
    marginBottom: spacing['2xl'],
  },
  progressBarBackground: {
    height: 8,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: borderRadius.full,
  },
  progressText: {
    ...typography.xs,
    textAlign: 'center',
    fontWeight: '600',
  },
  stepsContainer: {
    gap: spacing.md,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.base,
  },
  stepIconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepLabel: {
    flex: 1,
    ...typography.base,
  },
  errorContainer: {
    alignItems: 'center',
    padding: spacing.xl,
  },
  errorIcon: {
    marginBottom: spacing.lg,
  },
  errorTitle: {
    ...typography.xl,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  errorMessage: {
    ...typography.base,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  errorSubtext: {
    ...typography.sm,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
