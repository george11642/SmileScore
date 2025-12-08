import React from 'react';
import { StyleSheet, Pressable, ViewStyle, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { useColorScheme } from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PremiumCardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
  gradientColors?: readonly string[];
  activeScale?: number;
  variant?: 'default' | 'glass' | 'outline';
  delay?: number;
}

export function PremiumCard({
  children,
  onPress,
  style,
  gradientColors,
  activeScale = 0.98,
  variant = 'default',
  delay = 0,
}: PremiumCardProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? DarkTheme : LightTheme;
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(20);

  React.useEffect(() => {
    // Skip animation if delay is 0 (for onboarding to reduce animations)
    if (delay === 0) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }
    // Simple staggered entry animation only if delay is provided
    const timeout = setTimeout(() => {
      opacity.value = withTiming(1, { duration: 300 });
      translateY.value = withTiming(0, { duration: 300 });
    }, delay);
    return () => clearTimeout(timeout);
  }, [delay]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const handlePressIn = () => {
    if (onPress) {
      scale.value = withSpring(activeScale, { damping: 10 });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handlePressOut = () => {
    if (onPress) {
      scale.value = withSpring(1, { damping: 10 });
    }
  };

  const baseCardStyle = [
    styles.card,
    variant === 'default' && { backgroundColor: theme.colors.card, borderColor: theme.colors.border, borderWidth: 1 },
    variant === 'outline' && { backgroundColor: 'transparent', borderColor: theme.colors.border, borderWidth: 1 },
    style,
  ];

  if (gradientColors) {
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[animatedStyle, styles.container]}
      >
        <LinearGradient
          colors={gradientColors}
          style={[styles.card, style, { borderWidth: 0 }]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          {children}
        </LinearGradient>
      </AnimatedPressable>
    );
  }

  // If no onPress, render as View (but still animated entry)
  if (!onPress) {
    return (
      <Animated.View style={[animatedStyle, baseCardStyle]}>
        {children}
      </Animated.View>
    );
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[animatedStyle, baseCardStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    // Shadow handles need to be managed by parent or specific shadow props if needed
  },
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    padding: 20,
  },
});

