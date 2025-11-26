import React from 'react';
import { StyleSheet, Text, ViewStyle, TextStyle, ActivityIndicator, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { useColorScheme } from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface HapticButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  gradientColors?: readonly string[];
}

export function HapticButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  style,
  textStyle,
  gradientColors,
}: HapticButtonProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? DarkTheme : LightTheme;
  const scale = useSharedValue(1);

  const handlePressIn = () => {
    if (disabled || loading) return;
    scale.value = withSpring(0.96, { damping: 10 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const handlePressOut = () => {
    if (disabled || loading) return;
    scale.value = withSpring(1, { damping: 10 });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // Styles based on variant and size
  const getContainerStyles = () => {
    const base = [styles.button, sizeStyles[size]];
    if (variant === 'primary') return [...base, { overflow: 'hidden' }]; 
    if (variant === 'secondary') return [...base, { backgroundColor: theme.colors.card, borderWidth: 1, borderColor: theme.colors.border }];
    if (variant === 'outline') return [...base, { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.colors.primary }];
    if (variant === 'ghost') return [...base, { backgroundColor: 'transparent' }];
    return base;
  };

  const getTextColor = () => {
    if (variant === 'primary') return '#FFFFFF';
    if (variant === 'secondary') return theme.colors.text;
    if (variant === 'outline') return theme.colors.primary;
    if (variant === 'ghost') return theme.colors.textSecondary;
    return theme.colors.text;
  };

  const renderContent = () => (
    <>
      {loading ? (
        <ActivityIndicator color={getTextColor()} size="small" />
      ) : (
        <>
          {icon && <View style={styles.iconContainer}>{icon}</View>}
          <Text style={[styles.text, { color: getTextColor(), fontSize: size === 'lg' ? 18 : 16 }, textStyle]}>
            {title}
          </Text>
        </>
      )}
    </>
  );

  if (variant === 'primary' && !disabled && !loading) {
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        style={[animatedStyle, styles.container, style]}
      >
        <LinearGradient
          colors={gradientColors || theme.gradients.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.button, sizeStyles[size]]}
        >
          {renderContent()}
        </LinearGradient>
      </AnimatedPressable>
    );
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled || loading}
      style={[
        animatedStyle,
        getContainerStyles(),
        disabled && { opacity: 0.5 },
        style
      ]}
    >
      {renderContent()}
    </AnimatedPressable>
  );
}

const sizeStyles = StyleSheet.create({
  sm: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 10 },
  md: { paddingVertical: 14, paddingHorizontal: 24, borderRadius: 14 },
  lg: { paddingVertical: 18, paddingHorizontal: 32, borderRadius: 18 },
});

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontWeight: '600',
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  iconContainer: {
    marginRight: 8,
  },
});

