import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Platform,
} from 'react-native';
import { useColorScheme } from 'react-native';
import { CheckCircle2, Loader2 } from 'lucide-react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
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
  icon: string;
}

const PROGRESS_STEPS: ProgressStep[] = [
  { key: 'uploading', label: 'Uploading photos...', icon: '📤' },
  { key: 'analyzing', label: 'Analyzing your smile...', icon: '🔍' },
  { key: 'generating_recommendations', label: 'Generating recommendations...', icon: '✨' },
];

export function AnalysisLoadingScreen({ processingStage, error }: AnalysisLoadingScreenProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling } = useResponsive();
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  // Animation for pulsing effect
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (processingStage && processingStage !== 'completed') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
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

  const isStepCompleted = (stepIndex: number): boolean => {
    const currentIndex = getCurrentStepIndex();
    return stepIndex < currentIndex;
  };

  const isStepActive = (stepIndex: number): boolean => {
    return stepIndex === getCurrentStepIndex();
  };

  if (error) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Card variant="elevated" padding="lg" style={styles.card}>
          <View style={styles.errorContainer}>
            <Text style={[styles.errorIcon, { color: theme.colors.notification }]}>⚠️</Text>
            <Text style={[styles.errorTitle, { color: theme.colors.text }]}>Analysis Failed</Text>
            <Text style={[styles.errorMessage, { color: theme.colors.textSecondary }]}>
              {error}
            </Text>
          </View>
        </Card>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Card variant="elevated" padding="lg" style={styles.card}>
        <View style={styles.header}>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <Loader2 size={rms(32)} color={theme.colors.primary} />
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

        <View style={styles.stepsContainer}>
          {PROGRESS_STEPS.map((step, index) => {
            const isCompleted = isStepCompleted(index);
            const isActive = isStepActive(index);

            return (
              <View key={step.key} style={styles.stepRow}>
                <View style={styles.stepIconContainer}>
                  {isCompleted ? (
                    <CheckCircle2 size={rms(24)} color={theme.colors.success} />
                  ) : isActive ? (
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                  ) : (
                    <View style={[styles.stepIconPlaceholder, { borderColor: theme.colors.border }]} />
                  )}
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    {
                      color: isCompleted || isActive ? theme.colors.text : theme.colors.textSecondary,
                      fontWeight: isActive ? '600' : '400',
                    },
                  ]}
                >
                  {step.label}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  stepsContainer: {
    gap: 16,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepIconContainer: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepIconPlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
  },
  stepLabel: {
    fontSize: 15,
    flex: 1,
  },
  errorContainer: {
    alignItems: 'center',
    padding: 20,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});

