import { Dimensions, PixelRatio, Platform } from 'react-native';

// Base dimensions - using iPhone 11 Pro as reference (375x812)
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

// Screen size breakpoints
export const SCREEN_SIZES = {
  SMALL: 320,    // iPhone SE, small Android phones
  MEDIUM: 375,   // iPhone 11 Pro, standard Android
  LARGE: 414,    // iPhone 11 Pro Max, larger Android
  XLARGE: 480,   // Tablets, very large phones
} as const;

export type ScreenSize = 'small' | 'medium' | 'large' | 'xlarge';

/**
 * Get current screen dimensions
 */
export const getScreenDimensions = () => {
  const { width, height } = Dimensions.get('window');
  return { width, height };
};

/**
 * Get screen size category
 */
export const getScreenSize = (): ScreenSize => {
  const { width } = getScreenDimensions();
  
  if (width < SCREEN_SIZES.SMALL) return 'small';
  if (width < SCREEN_SIZES.MEDIUM) return 'small';
  if (width < SCREEN_SIZES.LARGE) return 'medium';
  if (width < SCREEN_SIZES.XLARGE) return 'large';
  return 'xlarge';
};

/**
 * Get orientation
 */
export const getOrientation = (): 'portrait' | 'landscape' => {
  const { width, height } = getScreenDimensions();
  return width > height ? 'landscape' : 'portrait';
};

/**
 * Scale function for horizontal dimensions (width, horizontal padding/margin)
 * Based on screen width relative to base width
 */
export const scale = (size: number): number => {
  const { width } = getScreenDimensions();
  const screenSize = getScreenSize();
  
  // Calculate base scale factor
  let scaleFactor = width / BASE_WIDTH;
  
  // Handle edge cases for extra-small and extra-large screens
  if (screenSize === 'small' && width < SCREEN_SIZES.SMALL) {
    // Extra-small phones: minimum scale of 0.8
    scaleFactor = Math.max(scaleFactor, 0.8);
  } else if (screenSize === 'xlarge' && width > SCREEN_SIZES.XLARGE) {
    // Extra-large phones/tablets: maximum scale of 1.2
    scaleFactor = Math.min(scaleFactor, 1.2);
  }
  
  // Account for pixel density on high-DPI screens
  const pixelRatio = PixelRatio.get();
  if (pixelRatio > 3) {
    // Slightly reduce scaling on very high DPI screens
    scaleFactor *= 0.95;
  }
  
  return Math.round(size * scaleFactor);
};

/**
 * Vertical scale function for vertical dimensions (height, vertical padding/margin)
 * Based on screen height relative to base height
 */
export const verticalScale = (size: number): number => {
  const { height } = getScreenDimensions();
  const screenSize = getScreenSize();
  const orientation = getOrientation();
  
  // Calculate base scale factor
  let scaleFactor = height / BASE_HEIGHT;
  
  // Adjust for landscape mode
  if (orientation === 'landscape') {
    // In landscape, use width for vertical scaling to maintain proportions
    const { width } = getScreenDimensions();
    scaleFactor = width / BASE_HEIGHT;
  }
  
  // Handle edge cases
  if (screenSize === 'small') {
    scaleFactor = Math.max(scaleFactor, 0.8);
  } else if (screenSize === 'xlarge') {
    scaleFactor = Math.min(scaleFactor, 1.2);
  }
  
  // Account for pixel density
  const pixelRatio = PixelRatio.get();
  if (pixelRatio > 3) {
    scaleFactor *= 0.95;
  }
  
  return Math.round(size * scaleFactor);
};

/**
 * Moderate scale function for font sizes
 * Uses a moderation factor to prevent excessive scaling
 * @param size - Base font size
 * @param factor - Moderation factor (0-1), default 0.3. Lower = less scaling
 */
export const moderateScale = (size: number, factor: number = 0.3): number => {
  const { width } = getScreenDimensions();
  const screenSize = getScreenSize();
  
  // Calculate base scale factor
  let scaleFactor = width / BASE_WIDTH;
  
  // Apply moderation: newSize = size + (size * scaleFactor - size) * factor
  // This limits how much the size can change
  const delta = (size * scaleFactor) - size;
  scaleFactor = 1 + (delta / size) * factor;
  
  // Handle edge cases
  if (screenSize === 'small' && width < SCREEN_SIZES.SMALL) {
    scaleFactor = Math.max(scaleFactor, 0.85);
  } else if (screenSize === 'xlarge' && width > SCREEN_SIZES.XLARGE) {
    scaleFactor = Math.min(scaleFactor, 1.15);
  }
  
  // Account for pixel density
  const pixelRatio = PixelRatio.get();
  if (pixelRatio > 3) {
    scaleFactor *= 0.98;
  }
  
  // Apply slight global increase to make everything slightly bigger
  scaleFactor *= 1.05;
  
  return Math.round(size * scaleFactor);
};

/**
 * Get responsive font size with predefined moderation
 * Convenience function for common font sizes
 */
export const getFontSize = {
  xs: () => moderateScale(12, 0.3),
  sm: () => moderateScale(14, 0.3),
  base: () => moderateScale(16, 0.3),
  lg: () => moderateScale(18, 0.3),
  xl: () => moderateScale(20, 0.3),
  '2xl': () => moderateScale(24, 0.3),
  '3xl': () => moderateScale(30, 0.3),
  '4xl': () => moderateScale(36, 0.3),
  '5xl': () => moderateScale(48, 0.3),
};

/**
 * Get responsive spacing (padding/margin)
 * Returns scaled spacing values
 */
export const getSpacing = {
  xs: () => scale(4),
  sm: () => scale(8),
  md: () => scale(12),
  base: () => scale(16),
  lg: () => scale(20),
  xl: () => scale(24),
  '2xl': () => scale(28),
  '3xl': () => scale(32),
  '4xl': () => scale(40),
};

/**
 * Percentage-based width helper
 * @param percentage - Percentage of screen width (0-100)
 */
export const widthPercentage = (percentage: number): number => {
  const { width } = getScreenDimensions();
  return (width * percentage) / 100;
};

/**
 * Percentage-based height helper
 * @param percentage - Percentage of screen height (0-100)
 */
export const heightPercentage = (percentage: number): number => {
  const { height } = getScreenDimensions();
  return (height * percentage) / 100;
};

/**
 * Check if device is tablet-sized
 */
export const isTablet = (): boolean => {
  const { width, height } = getScreenDimensions();
  const aspectRatio = height / width;
  return (
    (Platform.OS === 'ios' && (width >= 768 || height >= 768)) ||
    (Platform.OS === 'android' && (width >= 600 || height >= 600)) ||
    getScreenSize() === 'xlarge'
  );
};

/**
 * Check if device is small phone
 */
export const isSmallPhone = (): boolean => {
  return getScreenSize() === 'small';
};

