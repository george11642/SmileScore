import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MotiView } from 'moti';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { QuizOption } from '../../components/onboarding/QuizOption';
import { ProgressIndicator } from '../../components/onboarding/ProgressIndicator';
import { HapticButton } from '../../components/ui/HapticButton';
import { useResponsive } from '../../utils/useResponsive';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface QuizQuestion {
  id: string;
  question: string;
  type: 'single' | 'multi';
  options: {
    id: string;
    label: string;
    icon: string;
    description?: string;
  }[];
}

const QUESTIONS: QuizQuestion[] = [
  {
    id: 'goal',
    question: 'What is your main smile goal?',
    type: 'single',
    options: [
      { id: 'whiter', label: 'Whiter teeth', icon: '✨' },
      { id: 'straighter', label: 'Straighter teeth', icon: '📏' },
      { id: 'healthier', label: 'Healthier gums', icon: '🦷' },
      { id: 'confidence', label: 'More confidence', icon: '😊' },
    ],
  },
  {
    id: 'concerns',
    question: 'Any specific concerns?',
    type: 'multi',
    options: [
      { id: 'stains', label: 'Staining/discoloration', icon: '☕' },
      { id: 'gaps', label: 'Gaps between teeth', icon: '〰️' },
      { id: 'crooked', label: 'Crooked teeth', icon: '🦷' },
      { id: 'gums', label: 'Gum issues', icon: '🩸' },
      { id: 'none', label: 'No specific concerns', icon: '✅' },
    ],
  },
  {
    id: 'frequency',
    question: 'How often do you brush?',
    type: 'single',
    options: [
      { id: 'once', label: 'Once a day', icon: '🌅' },
      { id: 'twice', label: 'Twice a day', icon: '🌞' },
      { id: 'more', label: '3+ times a day', icon: '✨' },
    ],
  },
];

export interface PersonalizationQuizProps {
  onComplete: (answers: Record<string, string | string[]>) => void;
  onSkip: () => void;
}

export default function PersonalizationQuiz({
  onComplete,
  onSkip,
}: PersonalizationQuizProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling, insets } = useResponsive();
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});

  const question = QUESTIONS[currentQuestion];
  const currentAnswer = answers[question.id];
  const isLastQuestion = currentQuestion === QUESTIONS.length - 1;

  // For single select: has answer. For multi: has at least one answer
  const hasAnswer = question.type === 'single'
    ? !!currentAnswer
    : Array.isArray(currentAnswer) && currentAnswer.length > 0;

  const handleOptionSelect = (optionId: string) => {
    if (question.type === 'single') {
      // Single select: set answer and auto-advance after brief delay
      const newAnswers = { ...answers, [question.id]: optionId };
      setAnswers(newAnswers);

      // Auto-advance after visual feedback
      setTimeout(() => {
        if (isLastQuestion) {
          onComplete(newAnswers);
        } else {
          setCurrentQuestion(currentQuestion + 1);
        }
      }, 300);
    } else {
      // Multi select: toggle option
      const currentArray = Array.isArray(currentAnswer) ? currentAnswer : [];
      const newArray = currentArray.includes(optionId)
        ? currentArray.filter((id) => id !== optionId)
        : [...currentArray, optionId];
      setAnswers({ ...answers, [question.id]: newArray });
    }
  };

  const handleNext = () => {
    if (!hasAnswer) return;

    if (isLastQuestion) {
      onComplete(answers);
    } else {
      setCurrentQuestion(currentQuestion + 1);
    }
  };

  const isOptionSelected = (optionId: string): boolean => {
    if (question.type === 'single') {
      return currentAnswer === optionId;
    } else {
      return Array.isArray(currentAnswer) && currentAnswer.includes(optionId);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      edges={['top', 'bottom']}
    >
      <View style={[styles.content, { paddingTop: insets.top + scaling.verticalScale(16) }]}>
        {/* Header */}
        <View style={styles.header}>
          <Text
            style={[
              styles.questionCounter,
              {
                color: theme.colors.textSecondary,
                fontSize: scaling.moderateScale(14),
              },
            ]}
          >
            Question {currentQuestion + 1} of {QUESTIONS.length}
          </Text>

          <ProgressIndicator
            total={QUESTIONS.length}
            current={currentQuestion}
            style={styles.progress}
          />
        </View>

        {/* Question */}
        <MotiView
          key={`question-${currentQuestion}`}
          from={{ opacity: 0, translateX: 20 }}
          animate={{ opacity: 1, translateX: 0 }}
          exit={{ opacity: 0, translateX: -20 }}
          transition={{
            type: 'timing',
            duration: 300,
          }}
          style={styles.questionContainer}
        >
          <Text
            style={[
              styles.questionText,
              {
                color: theme.colors.text,
                fontSize: scaling.moderateScale(26),
                lineHeight: scaling.moderateScale(34),
              },
            ]}
          >
            {question.question}
          </Text>
        </MotiView>

        {/* Options */}
        <ScrollView
          style={styles.optionsScrollView}
          contentContainerStyle={[
            styles.optionsContainer,
            { paddingBottom: insets.bottom + scaling.verticalScale(100) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <MotiView
            key={`options-${currentQuestion}`}
            from={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              type: 'timing',
              duration: 400,
              delay: 100,
            }}
          >
            {question.options.map((option) => (
              <QuizOption
                key={option.id}
                id={option.id}
                label={option.label}
                icon={option.icon}
                description={option.description}
                selected={isOptionSelected(option.id)}
                onSelect={handleOptionSelect}
                multiSelect={question.type === 'multi'}
              />
            ))}
          </MotiView>
        </ScrollView>

        {/* Bottom Actions */}
        <View
          style={[
            styles.bottomActions,
            {
              paddingBottom: insets.bottom + scaling.verticalScale(24),
              backgroundColor: theme.colors.background,
            },
          ]}
        >
          {/* Show Next button for multi-select questions */}
          {question.type === 'multi' && (
            <HapticButton
              title={isLastQuestion ? 'Complete' : 'Next'}
              onPress={handleNext}
              variant="primary"
              gradientColors={theme.gradients.primary}
              disabled={!hasAnswer}
              style={styles.nextButton}
            />
          )}

          {/* Skip link */}
          <HapticButton
            title="Skip Quiz"
            onPress={onSkip}
            variant="ghost"
            style={styles.skipButton}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  header: {
    marginBottom: 24,
  },
  questionCounter: {
    fontFamily: 'PlusJakartaSans_500Medium',
    marginBottom: 12,
  },
  progress: {
    marginVertical: 8,
  },
  questionContainer: {
    marginBottom: 24,
  },
  questionText: {
    fontWeight: '800',
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  optionsScrollView: {
    flex: 1,
  },
  optionsContainer: {
    paddingTop: 8,
  },
  bottomActions: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  nextButton: {
    width: '100%',
    marginBottom: 12,
  },
  skipButton: {
    alignSelf: 'center',
  },
});
