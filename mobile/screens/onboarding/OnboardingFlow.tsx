import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { useAuth } from '../../lib/auth/context';
import { useOnboardingProgress } from '../../lib/hooks/useOnboardingProgress';
import { requestNotificationPermissionWithPrimer } from '../../lib/notifications/permissionFlow';
import StoryScreens from './StoryScreens';
import PersonalizationQuiz from './PersonalizationQuiz';
import { PermissionPrimer } from './PermissionPrimer';
import { HapticButton } from '../../components/ui/HapticButton';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { User } from '@supabase/supabase-js';

// Flow state machine
type FlowState =
  | 'initializing'
  | 'stories'
  | 'quiz'
  | 'permission_primer'
  | 'ready_to_scan'
  | 'complete';

interface OnboardingFlowProps {
  onComplete: () => void;
  initialUser: User | null;
  navigation: any;
}

export default function OnboardingFlow({
  onComplete,
  initialUser,
  navigation,
}: OnboardingFlowProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { signInAnonymously, user, isAnonymous } = useAuth();
  const {
    progress,
    loading: progressLoading,
    markStoryCompleted,
    markQuizCompleted,
    markPermissionAsked,
    markOnboardingComplete,
  } = useOnboardingProgress();

  const [flowState, setFlowState] = useState<FlowState>('initializing');
  const [showPermissionPrimer, setShowPermissionPrimer] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string | string[]>>({});

  // Initialize flow: create anonymous user if needed, determine start state
  useEffect(() => {
    initializeFlow();
  }, []);

  const initializeFlow = async () => {
    // Wait for progress to load
    if (progressLoading) {
      return;
    }

    // Create anonymous user if no user exists
    if (!user && !initialUser) {
      try {
        await signInAnonymously();
      } catch (error) {
        console.error('[OnboardingFlow] Error creating anonymous user:', error);
      }
    }

    // Determine starting state based on progress
    if (!progress.storiesCompleted) {
      setFlowState('stories');
    } else if (!progress.quizCompleted) {
      setFlowState('quiz');
    } else if (!progress.permissionAsked) {
      setFlowState('permission_primer');
    } else {
      setFlowState('ready_to_scan');
    }
  };

  // Handle story screens completion
  const handleStoriesComplete = () => {
    markStoryCompleted();
    setFlowState('quiz');
  };

  // Handle quiz completion
  const handleQuizComplete = (answers: Record<string, string | string[]>) => {
    setQuizAnswers(answers);
    markQuizCompleted();
    setFlowState('permission_primer');
  };

  // Handle quiz skip
  const handleQuizSkip = () => {
    markQuizCompleted();
    setFlowState('permission_primer');
  };

  // Handle permission primer flow
  const handlePermissionPrimerAccept = async () => {
    setShowPermissionPrimer(false);

    // Request system permission
    const granted = await requestNotificationPermissionWithPrimer({
      showPrimer: () => {
        // Primer already shown, this shouldn't be called
      },
    });

    if (granted) {
      console.log('[OnboardingFlow] Notification permission granted');
    } else {
      console.log('[OnboardingFlow] Notification permission denied or not available');
    }

    markPermissionAsked();
    setFlowState('ready_to_scan');
  };

  const handlePermissionPrimerDecline = () => {
    setShowPermissionPrimer(false);
    markPermissionAsked();
    setFlowState('ready_to_scan');
  };

  // Show permission primer when state changes to permission_primer
  useEffect(() => {
    if (flowState === 'permission_primer') {
      setShowPermissionPrimer(true);
    }
  }, [flowState]);

  // Handle ready to scan CTA
  const handleReadyToScan = () => {
    // Navigate to camera screen
    // Camera flow will handle scan -> teaser -> paywall -> account prompt
    // After all that, it will call onComplete
    markOnboardingComplete();

    // Navigate to camera
    if (navigation?.navigate) {
      navigation.navigate('Camera');
    }
  };

  // Render based on flow state
  if (flowState === 'initializing' || progressLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (flowState === 'stories') {
    return (
      <StoryScreens
        onComplete={handleStoriesComplete}
        onSkip={handleStoriesComplete}
      />
    );
  }

  if (flowState === 'quiz') {
    return (
      <PersonalizationQuiz
        onComplete={handleQuizComplete}
        onSkip={handleQuizSkip}
      />
    );
  }

  if (flowState === 'ready_to_scan') {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.colors.background }]}
        edges={['top', 'bottom']}
      >
        <View style={styles.readyContent}>
          <Text style={[styles.readyIcon, { color: theme.colors.text }]}>📸</Text>
          <Text style={[styles.readyTitle, { color: theme.colors.text }]}>
            Ready to Scan Your Smile!
          </Text>
          <Text style={[styles.readySubtitle, { color: theme.colors.textSecondary }]}>
            Take a photo of your smile to get personalized insights and recommendations.
          </Text>
          <View style={styles.readyInstructions}>
            <Text style={[styles.instructionItem, { color: theme.colors.textSecondary }]}>
              ✓ Find good lighting
            </Text>
            <Text style={[styles.instructionItem, { color: theme.colors.textSecondary }]}>
              ✓ Smile naturally
            </Text>
            <Text style={[styles.instructionItem, { color: theme.colors.textSecondary }]}>
              ✓ Show your teeth clearly
            </Text>
          </View>
          <HapticButton
            title="Scan My Smile"
            variant="primary"
            gradientColors={theme.gradients.primary}
            onPress={handleReadyToScan}
            style={styles.scanButton}
          />
        </View>

        {/* Permission Primer Modal */}
        <PermissionPrimer
          visible={showPermissionPrimer}
          onAccept={handlePermissionPrimerAccept}
          onDecline={handlePermissionPrimerDecline}
        />
      </SafeAreaView>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  readyContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  readyIcon: {
    fontSize: 80,
    marginBottom: 24,
  },
  readyTitle: {
    fontSize: 32,
    fontWeight: '800',
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    textAlign: 'center',
    marginBottom: 16,
  },
  readySubtitle: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_500Medium',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  readyInstructions: {
    marginBottom: 48,
    alignItems: 'flex-start',
  },
  instructionItem: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_500Medium',
    marginBottom: 12,
  },
  scanButton: {
    width: '100%',
    maxWidth: 300,
  },
});
