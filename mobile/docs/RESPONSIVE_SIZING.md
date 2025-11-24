# Responsive Sizing System

This guide explains how to implement dimension-responsive sizing in React Native screens and components. The system automatically scales UI elements across different screen sizes, densities, and orientations without hardcoded pixel values.

## Overview

The responsive sizing system consists of three main utilities:

1. **`responsive.ts`** - Core scaling functions
2. **`useResponsive.ts`** - React hook for reactive responsive dimensions
3. **`responsiveStyles.ts`** - Convenience utilities for common patterns

## Quick Start

### Basic Usage

```tsx
import { useResponsive } from '../utils/useResponsive';
import { rs, rvs, rms } from '../utils/responsiveStyles';

export default function MyScreen() {
  const { scaling, insets } = useResponsive();
  
  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={{ paddingBottom: insets.bottom + rvs(20) }}
    >
      <View style={[styles.content, { paddingTop: insets.top + rvs(20) }]}>
        <Text style={styles.title}>Hello World</Text>
      </View>
    </ScrollView>
  );
}

const createStyles = () => StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: rs(20),
  },
  title: {
    fontSize: rms(30),
    marginBottom: rvs(16),
  },
});

const styles = createStyles();
```

## Scaling Functions

### `rs(size)` - Responsive Scale
Use for **horizontal dimensions**: width, horizontal padding/margin, border widths.

```tsx
width: rs(100),        // Scales based on screen width
paddingHorizontal: rs(20),
marginRight: rs(16),
borderWidth: rs(2),
```

### `rvs(size)` - Responsive Vertical Scale
Use for **vertical dimensions**: height, vertical padding/margin.

```tsx
height: rvs(50),       // Scales based on screen height
paddingVertical: rvs(20),
marginTop: rvs(16),
```

### `rms(size, factor?)` - Responsive Moderate Scale
Use for **font sizes** to prevent excessive scaling. The optional `factor` (default: 0.3) controls how much scaling is applied.

```tsx
fontSize: rms(16),     // Moderate scaling for text
fontSize: rms(30, 0.5), // More aggressive scaling
lineHeight: rms(24),
```

## Using the Hook

### `useResponsive()`

Returns reactive dimensions, scaling functions, and safe area insets:

```tsx
const { dimensions, scaling, insets } = useResponsive();

// dimensions contains:
// - width, height
// - orientation: 'portrait' | 'landscape'
// - screenSize: 'small' | 'medium' | 'large' | 'xlarge'
// - isTablet: boolean
// - isSmallPhone: boolean

// scaling contains:
// - scale(), verticalScale(), moderateScale()
// - widthPercentage(), heightPercentage()

// insets contains:
// - top, bottom, left, right (safe area insets)
```

### Example: Conditional Styling Based on Screen Size

```tsx
const { dimensions } = useResponsive();

const styles = StyleSheet.create({
  container: {
    padding: rs(20),
    // Adjust layout for small screens
    ...(dimensions.screenSize === 'small' && {
      padding: rs(12),
    }),
  },
});
```

## Safe Area Handling

Always use safe area insets for top and bottom padding to avoid content being hidden behind notches, status bars, or home indicators.

```tsx
const { insets } = useResponsive();

<ScrollView
  contentContainerStyle={{
    paddingTop: insets.top + rvs(20),
    paddingBottom: insets.bottom + rvs(20),
  }}
>
  {/* Content */}
</ScrollView>
```

## Common Patterns

### Pattern 1: Container with Safe Areas

```tsx
const { insets } = useResponsive();

<View style={[
  styles.container,
  {
    paddingTop: insets.top + rvs(24),
    paddingBottom: insets.bottom + rvs(24),
    paddingHorizontal: rs(20),
  }
]}>
  {/* Content */}
</View>
```

### Pattern 2: Responsive Card

```tsx
const styles = StyleSheet.create({
  card: {
    borderRadius: responsiveBorderRadius(16),
    padding: rs(16),
    marginBottom: rvs(12),
    width: '100%', // Use percentage for flexible width
  },
});
```

### Pattern 3: Responsive Grid

```tsx
const { scaling } = useResponsive();

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rs(12),
  },
  gridItem: {
    width: scaling.widthPercentage(48), // 48% of screen width
    aspectRatio: 1, // Maintain square aspect ratio
  },
});
```

### Pattern 4: Responsive Text Sizes

```tsx
import { fontSize } from '../utils/responsiveStyles';

const styles = StyleSheet.create({
  heading: {
    fontSize: fontSize['3xl'], // Pre-configured size
    fontWeight: '800',
  },
  body: {
    fontSize: fontSize.base,
    lineHeight: rms(24),
  },
  caption: {
    fontSize: fontSize.sm,
  },
});
```

## Migration Guide

### Step 1: Import Required Utilities

```tsx
import { useResponsive } from '../utils/useResponsive';
import { rs, rvs, rms, responsiveBorderRadius } from '../utils/responsiveStyles';
```

### Step 2: Replace Hardcoded Values

**Before:**
```tsx
const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingTop: 24,
  },
  title: {
    fontSize: 30,
    marginBottom: 28,
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
});
```

**After:**
```tsx
const createStyles = () => StyleSheet.create({
  container: {
    padding: rs(20),
    paddingTop: rvs(24),
  },
  title: {
    fontSize: rms(30),
    marginBottom: rvs(28),
  },
  icon: {
    width: rs(28),
    height: rvs(28),
    borderRadius: responsiveBorderRadius(14),
  },
});

const styles = createStyles();
```

### Step 3: Add Safe Area Insets

**Before:**
```tsx
<ScrollView style={styles.container}>
  <View style={styles.content}>
    {/* Content */}
  </View>
</ScrollView>
```

**After:**
```tsx
const { insets } = useResponsive();

<ScrollView 
  style={styles.container}
  contentContainerStyle={{ paddingBottom: insets.bottom + rvs(20) }}
>
  <View style={[styles.content, { paddingTop: insets.top + rvs(20) }]}>
    {/* Content */}
  </View>
</ScrollView>
```

### Step 4: Handle Orientation Changes

The hook automatically updates when orientation changes. For layout adjustments:

```tsx
const { dimensions } = useResponsive();

const styles = StyleSheet.create({
  container: {
    flexDirection: dimensions.orientation === 'landscape' ? 'row' : 'column',
    padding: rs(20),
  },
});
```

## Best Practices

### 1. Use Flexbox for Layout Flexibility

Prefer flexbox with `flex: 1` or percentage widths over fixed widths:

```tsx
// ✅ Good
<View style={{ flex: 1, padding: rs(20) }}>
<View style={{ width: '100%', padding: rs(20) }}>
<View style={{ width: scaling.widthPercentage(50) }}>

// ❌ Avoid
<View style={{ width: rs(375) }}> // Fixed width
```

### 2. Scale Appropriately

- **Horizontal spacing**: Use `rs()`
- **Vertical spacing**: Use `rvs()`
- **Font sizes**: Use `rms()`
- **Border radius**: Use `responsiveBorderRadius()`

### 3. Use Pre-configured Spacing

```tsx
import { spacing, fontSize } from '../utils/responsiveStyles';

// Instead of:
padding: rs(16),

// Use:
padding: spacing.base,
```

### 4. Handle Edge Cases

The system automatically handles:
- Extra-small phones (< 320px): Minimum scale of 0.8
- Extra-large phones (> 480px): Maximum scale of 1.2
- High-density screens: Adjusted scaling
- Landscape orientation: Proper vertical scaling

### 5. Test on Multiple Devices

Always test on:
- Small phones (iPhone SE)
- Standard phones (iPhone 11 Pro)
- Large phones (iPhone 11 Pro Max)
- Both portrait and landscape orientations

## Example: Complete Screen Migration

See `screens/PricingScreen.tsx` for a complete example of a screen using the responsive sizing system.

## Troubleshooting

### Issue: Text is too small/large on certain devices

**Solution:** Adjust the moderation factor in `rms()`:
```tsx
fontSize: rms(16, 0.5), // Increase factor for more scaling
fontSize: rms(16, 0.2), // Decrease factor for less scaling
```

### Issue: Layout breaks in landscape

**Solution:** Use the `dimensions.orientation` from the hook:
```tsx
const { dimensions } = useResponsive();

const styles = StyleSheet.create({
  container: {
    flexDirection: dimensions.orientation === 'landscape' ? 'row' : 'column',
  },
});
```

### Issue: Content hidden behind notches

**Solution:** Always use safe area insets:
```tsx
const { insets } = useResponsive();

paddingTop: insets.top + rvs(20),
paddingBottom: insets.bottom + rvs(20),
```

## API Reference

### Core Functions (`responsive.ts`)

- `scale(size: number): number` - Horizontal scaling
- `verticalScale(size: number): number` - Vertical scaling
- `moderateScale(size: number, factor?: number): number` - Font scaling
- `widthPercentage(percentage: number): number` - Percentage width
- `heightPercentage(percentage: number): number` - Percentage height
- `getScreenSize(): ScreenSize` - Get screen size category
- `getOrientation(): 'portrait' | 'landscape'` - Get orientation
- `isTablet(): boolean` - Check if tablet-sized
- `isSmallPhone(): boolean` - Check if small phone

### Hook (`useResponsive.ts`)

- `useResponsive(): UseResponsiveReturn` - Main responsive hook
- `useScaling(): ResponsiveScaling` - Simplified scaling-only hook

### Style Utilities (`responsiveStyles.ts`)

- `rs(size): number` - Shorthand for scale()
- `rvs(size): number` - Shorthand for verticalScale()
- `rms(size, factor?): number` - Shorthand for moderateScale()
- `responsiveBorderRadius(radius): number` - Responsive border radius
- `spacing` - Pre-configured spacing values
- `fontSize` - Pre-configured font sizes
- `responsivePadding(options)` - Create padding object
- `responsiveMargin(options)` - Create margin object
- `responsiveSize(options)` - Create size object

## Checklist for New Screens

- [ ] Import `useResponsive` and responsive style utilities
- [ ] Replace all hardcoded pixel values with responsive functions
- [ ] Add safe area insets for top/bottom padding
- [ ] Use flexbox for flexible layouts
- [ ] Test on multiple screen sizes
- [ ] Test in both portrait and landscape orientations
- [ ] Verify edge cases (small/large phones)

