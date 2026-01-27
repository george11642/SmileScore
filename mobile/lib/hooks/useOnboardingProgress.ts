import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_STORAGE_KEY = '@smilescore_onboarding_progress';

export interface OnboardingProgress {
  storiesCompleted: boolean;
  quizCompleted: boolean;
  permissionAsked: boolean;
  scanCompleted: boolean;
  teaserViewed: boolean;
  accountPromptShown: boolean;
  completedAt?: string;
}

const DEFAULT_PROGRESS: OnboardingProgress = {
  storiesCompleted: false,
  quizCompleted: false,
  permissionAsked: false,
  scanCompleted: false,
  teaserViewed: false,
  accountPromptShown: false,
};

/**
 * Hook to manage local onboarding progress state
 * Separate from server-side onboarding_completed flag
 */
export function useOnboardingProgress() {
  const [progress, setProgress] = useState<OnboardingProgress>(DEFAULT_PROGRESS);
  const [loading, setLoading] = useState(true);

  // Load progress from AsyncStorage on mount
  useEffect(() => {
    loadProgress();
  }, []);

  const loadProgress = async () => {
    try {
      const stored = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setProgress(parsed);
      }
    } catch (error) {
      console.error('[useOnboardingProgress] Error loading progress:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveProgress = async (newProgress: OnboardingProgress) => {
    try {
      await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(newProgress));
      setProgress(newProgress);
    } catch (error) {
      console.error('[useOnboardingProgress] Error saving progress:', error);
    }
  };

  const updateProgress = useCallback(
    async (updates: Partial<OnboardingProgress>) => {
      const newProgress = { ...progress, ...updates };
      await saveProgress(newProgress);
    },
    [progress]
  );

  const markStoryCompleted = useCallback(() => {
    updateProgress({ storiesCompleted: true });
  }, [updateProgress]);

  const markQuizCompleted = useCallback(() => {
    updateProgress({ quizCompleted: true });
  }, [updateProgress]);

  const markPermissionAsked = useCallback(() => {
    updateProgress({ permissionAsked: true });
  }, [updateProgress]);

  const markScanCompleted = useCallback(() => {
    updateProgress({ scanCompleted: true });
  }, [updateProgress]);

  const markTeaserViewed = useCallback(() => {
    updateProgress({ teaserViewed: true });
  }, [updateProgress]);

  const markAccountPromptShown = useCallback(() => {
    updateProgress({ accountPromptShown: true });
  }, [updateProgress]);

  const markOnboardingComplete = useCallback(async () => {
    const completedProgress: OnboardingProgress = {
      ...progress,
      storiesCompleted: true,
      quizCompleted: true,
      permissionAsked: true,
      scanCompleted: true,
      teaserViewed: true,
      accountPromptShown: true,
      completedAt: new Date().toISOString(),
    };
    await saveProgress(completedProgress);
  }, [progress]);

  const resetProgress = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(ONBOARDING_STORAGE_KEY);
      setProgress(DEFAULT_PROGRESS);
    } catch (error) {
      console.error('[useOnboardingProgress] Error resetting progress:', error);
    }
  }, []);

  const isComplete = progress.completedAt !== undefined;

  return {
    progress,
    loading,
    isComplete,
    updateProgress,
    markStoryCompleted,
    markQuizCompleted,
    markPermissionAsked,
    markScanCompleted,
    markTeaserViewed,
    markAccountPromptShown,
    markOnboardingComplete,
    resetProgress,
  };
}
