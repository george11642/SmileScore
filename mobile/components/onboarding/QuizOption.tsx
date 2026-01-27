import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { Check } from 'lucide-react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface QuizOptionProps {
  id: string;
  label: string;
  icon?: string;
  description?: string;
  selected: boolean;
  onSelect: (id: string) => void;
  multiSelect?: boolean;
}

export function QuizOption({
  id,
  label,
  icon,
  description,
  selected,
  onSelect,
  multiSelect = false,
}: QuizOptionProps) {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const scale = useSharedValue(1);

  const handlePressIn = () => {
    scale.value = withSpring(0.95, {
      damping: 15,
      stiffness: 200,
    });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, {
      damping: 15,
      stiffness: 200,
    });
  };

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelect(id);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        styles.container,
        animatedStyle,
        {
          backgroundColor: selected
            ? theme.colors.primaryLight + '20'
            : theme.colors.card,
          borderColor: selected
            ? theme.colors.primary
            : theme.colors.border,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      <View style={styles.content}>
        {icon && (
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>{icon}</Text>
          </View>
        )}

        <View style={styles.textContainer}>
          <Text
            style={[
              styles.label,
              {
                color: selected ? theme.colors.primary : theme.colors.text,
                fontWeight: selected ? '700' : '600',
              },
            ]}
          >
            {label}
          </Text>
          {description && (
            <Text
              style={[
                styles.description,
                {
                  color: theme.colors.textSecondary,
                },
              ]}
            >
              {description}
            </Text>
          )}
        </View>

        {selected && (
          <View
            style={[
              styles.checkmarkContainer,
              {
                backgroundColor: theme.colors.primary,
              },
            ]}
          >
            <Check size={16} color="#FFFFFF" strokeWidth={3} />
          </View>
        )}
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  iconContainer: {
    marginRight: 12,
  },
  icon: {
    fontSize: 28,
  },
  textContainer: {
    flex: 1,
  },
  label: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    marginBottom: 2,
  },
  description: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_400Regular',
  },
  checkmarkContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
});
