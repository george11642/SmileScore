/**
 * CategoryReveal Component
 *
 * Animated wrapper for category cards with staggered entrance animation.
 * Uses scale and opacity animations with configurable delay based on index.
 */

import React, { useEffect } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
} from 'react-native-reanimated';

interface CategoryRevealProps {
  index: number;
  children: React.ReactNode;
}

export default function CategoryReveal({ index, children }: CategoryRevealProps) {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    // Stagger animation based on index (150ms per item)
    const delay = index * 150;

    // Animate scale from 0 to 1
    scale.value = withDelay(
      delay,
      withSpring(1, {
        damping: 12,
        stiffness: 100,
      })
    );

    // Animate opacity from 0 to 1
    opacity.value = withDelay(delay, withSpring(1, { damping: 15 }));
  }, [index]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}
