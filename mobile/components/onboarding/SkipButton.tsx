import React from 'react';
import { Text, StyleSheet, ViewStyle, Pressable } from 'react-native';
import { useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LightTheme, DarkTheme } from '../../lib/theme';

interface SkipButtonProps {
  onSkip: () => void;
  style?: ViewStyle;
}

export function SkipButton({ onSkip, style }: SkipButtonProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSkip();
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [
        styles.button,
        style,
        { opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={[styles.text, { color: theme.colors.textSecondary }]}>
        Skip
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text: {
    fontSize: 16,
    fontWeight: '500',
    fontFamily: 'PlusJakartaSans_500Medium',
  },
});
