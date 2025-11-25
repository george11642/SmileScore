import { useState, useEffect, useCallback } from 'react';
import { Dimensions, ScaledSize } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  scale,
  verticalScale,
  moderateScale,
  getScreenDimensions,
  getScreenSize,
  getOrientation,
  widthPercentage,
  heightPercentage,
  isTablet,
  isSmallPhone,
  type ScreenSize,
} from './responsive';

export interface ResponsiveDimensions {
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
  screenSize: ScreenSize;
  isTablet: boolean;
  isSmallPhone: boolean;
}

export interface ResponsiveScaling {
  scale: (size: number) => number;
  verticalScale: (size: number) => number;
  moderateScale: (size: number, factor?: number) => number;
  widthPercentage: (percentage: number) => number;
  heightPercentage: (percentage: number) => number;
}

export interface UseResponsiveReturn {
  dimensions: ResponsiveDimensions;
  scaling: ResponsiveScaling;
  insets: ReturnType<typeof useSafeAreaInsets>;
}

/**
 * Custom hook that provides responsive dimensions and scaling functions
 * Updates reactively when screen dimensions change (orientation, etc.)
 * 
 * @example
 * ```tsx
 * const { dimensions, scaling, insets } = useResponsive();
 * 
 * const styles = StyleSheet.create({
 *   container: {
 *     padding: scaling.scale(20),
 *     paddingTop: insets.top + scaling.scale(20),
 *   },
 *   title: {
 *     fontSize: scaling.moderateScale(30),
 *   },
 * });
 * ```
 */
export const useResponsive = (): UseResponsiveReturn => {
  const insets = useSafeAreaInsets();
  const [dimensions, setDimensions] = useState<ResponsiveDimensions>(() => {
    const { width, height } = getScreenDimensions();
    return {
      width,
      height,
      orientation: getOrientation(),
      screenSize: getScreenSize(),
      isTablet: isTablet(),
      isSmallPhone: isSmallPhone(),
    };
  });

  useEffect(() => {
    const subscription = Dimensions.addEventListener(
      'change',
      ({ window }: { window: ScaledSize }) => {
        const { width, height } = window;
        setDimensions({
          width,
          height,
          orientation: width > height ? 'landscape' : 'portrait',
          screenSize: getScreenSize(),
          isTablet: isTablet(),
          isSmallPhone: isSmallPhone(),
        });
      }
    );

    return () => {
      subscription?.remove();
    };
  }, []);

  // Memoize scaling functions to prevent unnecessary re-renders
  const scaling: ResponsiveScaling = {
    scale: useCallback((size: number) => scale(size), [dimensions.width]),
    verticalScale: useCallback((size: number) => verticalScale(size), [dimensions.height]),
    moderateScale: useCallback(
      (size: number, factor?: number) => moderateScale(size, factor),
      [dimensions.width]
    ),
    widthPercentage: useCallback(
      (percentage: number) => widthPercentage(percentage),
      [dimensions.width]
    ),
    heightPercentage: useCallback(
      (percentage: number) => heightPercentage(percentage),
      [dimensions.height]
    ),
  };

  return {
    dimensions,
    scaling,
    insets,
  };
};

/**
 * Simplified hook that only returns scaling functions
 * Use this when you don't need dimension info or safe area insets
 */
export const useScaling = (): ResponsiveScaling => {
  const { scaling } = useResponsive();
  return scaling;
};

