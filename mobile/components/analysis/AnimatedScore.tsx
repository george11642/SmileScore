/**
 * AnimatedScore Component
 *
 * Animated number counter using react-native-reanimated shared values.
 * Counts from 0 to target score with spring physics and haptic feedback.
 * Uses Pattern 2 from 06-RESEARCH.md for optimal performance (no React state).
 */

import React, { useEffect, useRef } from 'react';
import { TextInput, StyleSheet, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withSpring,
  withDelay,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

interface AnimatedScoreProps {
  targetScore: number;
  delay?: number;        // Delay before animation starts (ms)
  fontSize?: number;     // Default 48
  fontWeight?: string;   // Default '800'
  color?: string;        // Text color
}

// Create animated TextInput component
const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

export default function AnimatedScore({
  targetScore,
  delay = 0,
  fontSize = 48,
  fontWeight = '800',
  color = '#000',
}: AnimatedScoreProps) {
  const scoreValue = useSharedValue(0);
  const hapticTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Animate score on mount or when targetScore changes
  useEffect(() => {
    scoreValue.value = withDelay(
      delay,
      withSpring(targetScore, {
        damping: 15,
        stiffness: 100,
      })
    );

    // Trigger haptic feedback when animation completes
    // Animation duration = delay + ~400ms for spring animation
    if (hapticTimeoutRef.current) {
      clearTimeout(hapticTimeoutRef.current);
    }

    hapticTimeoutRef.current = setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, delay + 400);

    // Cleanup timeout on unmount
    return () => {
      if (hapticTimeoutRef.current) {
        clearTimeout(hapticTimeoutRef.current);
      }
    };
  }, [targetScore, delay]);

  // Use useAnimatedProps to update text without re-renders
  const animatedProps = useAnimatedProps(() => {
    return {
      text: Math.round(scoreValue.value).toString(),
    } as any; // Type workaround for Reanimated TextInput props
  });

  return (
    <AnimatedTextInput
      editable={false}
      value={Math.round(scoreValue.value).toString()} // Default value
      // @ts-ignore - Reanimated types are inconsistent with TextInput
      animatedProps={animatedProps}
      style={[
        styles.scoreText,
        {
          fontSize,
          fontWeight: fontWeight as any,
          color,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  scoreText: {
    // Platform-specific font settings
    ...(Platform.OS === 'ios' && {
      fontVariant: ['tabular-nums'] as any,
    }),
  },
});
