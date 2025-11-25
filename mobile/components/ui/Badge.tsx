import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { responsiveBorderRadius } from '../../utils/responsiveStyles';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'primary' | 'success' | 'warning' | 'error' | 'info' | 'neutral';
  size?: 'sm' | 'md';
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  style,
  textStyle,
}) => {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;

  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return {
          backgroundColor: theme.colors.primary + '15',
          color: theme.colors.primary,
        };
      case 'success':
        return {
          backgroundColor: theme.colors.successLight,
          color: theme.colors.success,
        };
      case 'warning':
        return {
          backgroundColor: theme.colors.warningLight,
          color: theme.colors.warning,
        };
      case 'error':
        return {
          backgroundColor: theme.colors.notificationLight,
          color: theme.colors.notification,
        };
      case 'info':
        return {
          backgroundColor: theme.colors.infoLight,
          color: theme.colors.info,
        };
      default:
        return {
          backgroundColor: theme.colors.backgroundSecondary,
          color: theme.colors.textSecondary,
        };
    }
  };

  const variantStyles = getVariantStyles();
  const sizeStyles = size === 'sm' ? { padding: 4, fontSize: 10 } : { padding: 6, fontSize: 12 };

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: variantStyles.backgroundColor,
          borderRadius: responsiveBorderRadius(theme.borderRadius.full),
          paddingHorizontal: sizeStyles.padding * 2,
          paddingVertical: sizeStyles.padding,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: variantStyles.color,
            fontSize: sizeStyles.fontSize,
            fontWeight: '600' as const,
          },
          textStyle,
        ]}
      >
        {children}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
  },
  text: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

