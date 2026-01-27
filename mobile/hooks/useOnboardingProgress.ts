import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// AsyncStorage keys
const STORAGE_KEYS = {
  STORIES_COMPLETE: '@smilescore_onboarding_stories_complete',
  QUIZ_COMPLETE: '@smilescore_onboarding_quiz_complete',
  QUIZ_ANSWERS: '@smilescore_onboarding_quiz_answers',
  PERMISSION_PRIMER_SHOWN: '@smilescore_onboarding_permission_primer_shown',
} as const;

export interface OnboardingState {
  storiesComplete: boolean;
  quizComplete: boolean;
  quizAnswers: Record<string, string | string[]>;
  permissionPrimerShown: boolean;
}

export interface OnboardingActions {
  completeStories: () => Promise<void>;
  completeQuiz: (answers: Record<string, string | string[]>) => Promise<void>;
  skipQuiz: () => Promise<void>;
  markPermissionPrimerShown: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
  isOnboardingComplete: () => boolean;
}

export type UseOnboardingProgressReturn = OnboardingState & OnboardingActions;

/**
 * Hook for managing onboarding progress with AsyncStorage persistence.
 *
 * This tracks LOCAL device state, separate from the Supabase profile.onboarding_completed
 * field which tracks server-side completion.
 */
export function useOnboardingProgress(): UseOnboardingProgressReturn {
  const [storiesComplete, setStoriesComplete] = useState(false);
  const [quizComplete, setQuizComplete] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string | string[]>>({});
  const [permissionPrimerShown, setPermissionPrimerShown] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Load state from AsyncStorage on mount
  useEffect(() => {
    const loadState = async () => {
      try {
        const [
          storiesValue,
          quizValue,
          answersValue,
          primerValue,
        ] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.STORIES_COMPLETE),
          AsyncStorage.getItem(STORAGE_KEYS.QUIZ_COMPLETE),
          AsyncStorage.getItem(STORAGE_KEYS.QUIZ_ANSWERS),
          AsyncStorage.getItem(STORAGE_KEYS.PERMISSION_PRIMER_SHOWN),
        ]);

        setStoriesComplete(storiesValue === 'true');
        setQuizComplete(quizValue === 'true');
        setQuizAnswers(answersValue ? JSON.parse(answersValue) : {});
        setPermissionPrimerShown(primerValue === 'true');
        setIsInitialized(true);
      } catch (error) {
        console.error('Failed to load onboarding state from AsyncStorage:', error);
        setIsInitialized(true);
      }
    };

    loadState();
  }, []);

  const completeStories = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.STORIES_COMPLETE, 'true');
      setStoriesComplete(true);
    } catch (error) {
      console.error('Failed to save stories complete state:', error);
    }
  };

  const completeQuiz = async (answers: Record<string, string | string[]>) => {
    try {
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.QUIZ_COMPLETE, 'true'),
        AsyncStorage.setItem(STORAGE_KEYS.QUIZ_ANSWERS, JSON.stringify(answers)),
      ]);
      setQuizComplete(true);
      setQuizAnswers(answers);
    } catch (error) {
      console.error('Failed to save quiz completion state:', error);
    }
  };

  const skipQuiz = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.QUIZ_COMPLETE, 'true');
      setQuizComplete(true);
      setQuizAnswers({});
    } catch (error) {
      console.error('Failed to save quiz skip state:', error);
    }
  };

  const markPermissionPrimerShown = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.PERMISSION_PRIMER_SHOWN, 'true');
      setPermissionPrimerShown(true);
    } catch (error) {
      console.error('Failed to save permission primer shown state:', error);
    }
  };

  const resetOnboarding = async () => {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.STORIES_COMPLETE,
        STORAGE_KEYS.QUIZ_COMPLETE,
        STORAGE_KEYS.QUIZ_ANSWERS,
        STORAGE_KEYS.PERMISSION_PRIMER_SHOWN,
      ]);
      setStoriesComplete(false);
      setQuizComplete(false);
      setQuizAnswers({});
      setPermissionPrimerShown(false);
    } catch (error) {
      console.error('Failed to reset onboarding state:', error);
    }
  };

  const isOnboardingComplete = () => {
    return storiesComplete && quizComplete;
  };

  return {
    storiesComplete,
    quizComplete,
    quizAnswers,
    permissionPrimerShown,
    completeStories,
    completeQuiz,
    skipQuiz,
    markPermissionPrimerShown,
    resetOnboarding,
    isOnboardingComplete,
  };
}
