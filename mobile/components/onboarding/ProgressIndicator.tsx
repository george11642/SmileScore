import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';

interface ProgressIndicatorProps {
  total: number;
  current: number;
  style?: ViewStyle;
}

export function ProgressIndicator({ total, current, style }: ProgressIndicatorProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;

  return (
    <View style={[styles.container, style]}>
      {Array.from({ length: total }).map((_, index) => {
        const isActive = index === current;
        const isPassed = index < current;

        return (
          <Dot
            key={index}
            isActive={isActive}
            isPassed={isPassed}
            theme={theme}
          />
        );
      })}
    </View>
  );
}

interface DotProps {
  isActive: boolean;
  isPassed: boolean;
  theme: typeof LightTheme;
}

function Dot({ isActive, isPassed, theme }: DotProps) {
  const animatedStyle = useAnimatedStyle(() => {
    const scale = withSpring(isActive ? 1.2 : 1, {
      damping: 15,
      stiffness: 150,
    });

    return {
      transform: [{ scale }],
    };
  });

  const dotColor = isActive || isPassed ? theme.colors.primary : theme.colors.border;

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          backgroundColor: dotColor,
        },
        animatedStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
