import { scale, verticalScale, moderateScale, getSpacing, getFontSize } from './responsive';

/**
 * Responsive scale - shorthand for scale()
 * Use for horizontal dimensions: width, horizontal padding/margin
 */
export const rs = (size: number): number => scale(size);

/**
 * Responsive vertical scale - shorthand for verticalScale()
 * Use for vertical dimensions: height, vertical padding/margin
 */
export const rvs = (size: number): number => verticalScale(size);

/**
 * Responsive moderate scale - shorthand for moderateScale()
 * Use for font sizes to prevent excessive scaling
 */
export const rms = (size: number, factor?: number): number => moderateScale(size, factor);

/**
 * Responsive spacing utilities
 * Pre-configured spacing values that scale appropriately
 */
export const spacing = {
  xs: getSpacing.xs(),
  sm: getSpacing.sm(),
  md: getSpacing.md(),
  base: getSpacing.base(),
  lg: getSpacing.lg(),
  xl: getSpacing.xl(),
  '2xl': getSpacing['2xl'](),
  '3xl': getSpacing['3xl'](),
  '4xl': getSpacing['4xl'](),
};

/**
 * Responsive font size utilities
 * Pre-configured font sizes that scale appropriately
 */
export const fontSize = {
  xs: getFontSize.xs(),
  sm: getFontSize.sm(),
  base: getFontSize.base(),
  lg: getFontSize.lg(),
  xl: getFontSize.xl(),
  '2xl': getFontSize['2xl'](),
  '3xl': getFontSize['3xl'](),
  '4xl': getFontSize['4xl'](),
  '5xl': getFontSize['5xl'](),
};

/**
 * Create responsive padding object
 * @param all - Padding for all sides
 * @param horizontal - Horizontal padding (overrides all)
 * @param vertical - Vertical padding (overrides all)
 * @param top - Top padding
 * @param right - Right padding
 * @param bottom - Bottom padding
 * @param left - Left padding
 */
export const responsivePadding = (options: {
  all?: number;
  horizontal?: number;
  vertical?: number;
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}) => {
  const { all, horizontal, vertical, top, right, bottom, left } = options;

  return {
    paddingTop: top ?? vertical ?? all ? rvs(top ?? vertical ?? all ?? 0) : undefined,
    paddingRight: right ?? horizontal ?? all ? rs(right ?? horizontal ?? all ?? 0) : undefined,
    paddingBottom: bottom ?? vertical ?? all ? rvs(bottom ?? vertical ?? all ?? 0) : undefined,
    paddingLeft: left ?? horizontal ?? all ? rs(left ?? horizontal ?? all ?? 0) : undefined,
    padding: all && !horizontal && !vertical && !top && !right && !bottom && !left ? rs(all) : undefined,
  };
};

/**
 * Create responsive margin object
 * @param all - Margin for all sides
 * @param horizontal - Horizontal margin (overrides all)
 * @param vertical - Vertical margin (overrides all)
 * @param top - Top margin
 * @param right - Right margin
 * @param bottom - Bottom margin
 * @param left - Left margin
 */
export const responsiveMargin = (options: {
  all?: number;
  horizontal?: number;
  vertical?: number;
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}) => {
  const { all, horizontal, vertical, top, right, bottom, left } = options;

  return {
    marginTop: top ?? vertical ?? all ? rvs(top ?? vertical ?? all ?? 0) : undefined,
    marginRight: right ?? horizontal ?? all ? rs(right ?? horizontal ?? all ?? 0) : undefined,
    marginBottom: bottom ?? vertical ?? all ? rvs(bottom ?? vertical ?? all ?? 0) : undefined,
    marginLeft: left ?? horizontal ?? all ? rs(left ?? horizontal ?? all ?? 0) : undefined,
    margin: all && !horizontal && !vertical && !top && !right && !bottom && !left ? rs(all) : undefined,
  };
};

/**
 * Create responsive size object (width and height)
 * @param width - Width value (will be scaled horizontally)
 * @param height - Height value (will be scaled vertically)
 * @param size - Same value for both width and height
 */
export const responsiveSize = (options: {
  width?: number;
  height?: number;
  size?: number;
}) => {
  const { width, height, size } = options;

  return {
    width: width ?? size ? rs(width ?? size ?? 0) : undefined,
    height: height ?? size ? rvs(height ?? size ?? 0) : undefined,
  };
};

/**
 * Create responsive border radius
 * Uses moderate scaling to maintain visual consistency
 */
export const responsiveBorderRadius = (radius: number): number => {
  return moderateScale(radius, 0.2);
};

/**
 * Common responsive style patterns
 * Pre-configured combinations for common use cases
 */
export const commonStyles = {
  /**
   * Standard container padding
   */
  containerPadding: {
    padding: spacing.base,
    paddingTop: spacing.lg,
  },

  /**
   * Standard card padding
   */
  cardPadding: {
    padding: spacing.base,
  },

  /**
   * Standard section margin
   */
  sectionMargin: {
    marginBottom: spacing['2xl'],
  },

  /**
   * Standard button padding
   */
  buttonPadding: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.base,
  },

  /**
   * Standard input padding
   */
  inputPadding: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
};

