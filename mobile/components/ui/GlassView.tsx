import React from 'react';
import { Platform, StyleSheet, View, ViewProps } from 'react-native';
import { BlurView } from 'expo-blur';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { useColorScheme } from 'react-native';

interface GlassViewProps extends ViewProps {
  intensity?: number;
  tint?: 'light' | 'dark' | 'default';
}

export function GlassView({ style, intensity = 20, tint, children, ...props }: GlassViewProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const resolvedTint = tint || (isDark ? 'dark' : 'light');

  if (Platform.OS === 'android') {
    return (
      <View
        style={[
          styles.androidFallback,
          { backgroundColor: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.9)' },
          style
        ]}
        {...props}
      >
        {children}
      </View>
    );
  }

  return (
    <BlurView
      intensity={intensity}
      tint={resolvedTint}
      style={[styles.glass, style]}
      {...props}
    >
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  glass: {
    overflow: 'hidden',
  },
  androidFallback: {
    overflow: 'hidden',
  },
});

