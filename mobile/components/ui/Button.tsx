import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { responsiveBorderRadius } from '../../utils/responsiveStyles';

interface ButtonProps {
  children: React.ReactNode;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  textStyle,
  ...props
}) => {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;

  const sizeMap = {
    sm: { paddingVertical: 8, paddingHorizontal: 16, fontSize: 14 },
    md: { paddingVertical: 12, paddingHorizontal: 24, fontSize: 16 },
    lg: { paddingVertical: 16, paddingHorizontal: 32, fontSize: 18 },
  };

  const getVariantStyles = (): { container: ViewStyle; text: TextStyle } => {
    const base = {
      borderRadius: responsiveBorderRadius(theme.borderRadius.md),
      ...theme.shadows.sm,
    };

    switch (variant) {
      case 'primary':
        return {
          container: {
            ...base,
            backgroundColor: theme.colors.primary,
          },
          text: {
            color: '#ffffff',
            fontWeight: '600' as const,
          },
        };
      case 'secondary':
        return {
          container: {
            ...base,
            backgroundColor: theme.colors.backgroundSecondary,
          },
          text: {
            color: theme.colors.text,
            fontWeight: '600' as const,
          },
        };
      case 'outline':
        return {
          container: {
            ...base,
            backgroundColor: 'transparent',
            borderWidth: 2,
            borderColor: theme.colors.primary,
          },
          text: {
            color: theme.colors.primary,
            fontWeight: '600' as const,
          },
        };
      case 'ghost':
        return {
          container: {
            backgroundColor: 'transparent',
          },
          text: {
            color: theme.colors.primary,
            fontWeight: '600' as const,
          },
        };
      default:
        return {
          container: base,
          text: { color: theme.colors.text },
        };
    }
  };

  const variantStyles = getVariantStyles();
  const sizeStyles = sizeMap[size];

  return (
    <TouchableOpacity
      style={[
        styles.button,
        variantStyles.container,
        {
          paddingVertical: sizeStyles.paddingVertical,
          paddingHorizontal: sizeStyles.paddingHorizontal,
          width: fullWidth ? '100%' : 'auto',
          opacity: disabled || loading ? 0.6 : 1,
        },
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      {...props}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' ? '#ffffff' : theme.colors.primary}
          size="small"
        />
      ) : (
        <Text
          style={[
            styles.text,
            variantStyles.text,
            { fontSize: sizeStyles.fontSize },
            textStyle,
          ]}
        >
          {children}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  text: {
    textAlign: 'center',
  },
});

