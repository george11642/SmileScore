import React, { useState } from 'react';
import { TextInput, TextInputProps, StyleSheet, View, Platform } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { GlassView } from './GlassView';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { useColorScheme } from 'react-native';

interface GlassInputProps extends TextInputProps {
  error?: boolean;
}

export function GlassInput({ style, error, onFocus, onBlur, ...props }: GlassInputProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? DarkTheme : LightTheme;
  const [isFocused, setIsFocused] = useState(false);
  const borderOpacity = useSharedValue(0.3);
  const scale = useSharedValue(1);

  const handleFocus = (e: any) => {
    setIsFocused(true);
    borderOpacity.value = withTiming(1, { duration: 200 });
    scale.value = withTiming(1.01, { duration: 200 });
    onFocus?.(e);
  };

  const handleBlur = (e: any) => {
    setIsFocused(false);
    borderOpacity.value = withTiming(0.3, { duration: 200 });
    scale.value = withTiming(1, { duration: 200 });
    onBlur?.(e);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const borderStyle = useAnimatedStyle(() => ({
    opacity: borderOpacity.value,
  }));

  return (
    <Animated.View style={animatedStyle}>
      <GlassView
        intensity={isDark ? 15 : 10}
        style={[
          styles.container,
          {
            borderColor: error ? theme.colors.notification : theme.colors.primary,
            borderWidth: isFocused ? 2 : 1,
          },
          style,
        ]}
      >
        <Animated.View style={[styles.borderGlow, borderStyle, { backgroundColor: theme.colors.primary + '20' }]} />
        <TextInput
          style={[
            styles.input,
            {
              color: theme.colors.text,
            },
          ]}
          placeholderTextColor={theme.colors.textSecondary}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...props}
        />
      </GlassView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    }),
  },
  borderGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 16,
  },
  input: {
    padding: 16,
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_400Regular',
    zIndex: 1,
  },
});

