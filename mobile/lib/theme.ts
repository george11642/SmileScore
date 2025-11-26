// Design System - Spacing Scale (4px base)
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
} as const;

// Design System - Typography Scale
export const typography = {
  xs: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const },
  sm: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  base: { fontSize: 16, lineHeight: 24, fontWeight: '400' as const },
  md: { fontSize: 18, lineHeight: 26, fontWeight: '500' as const },
  lg: { fontSize: 20, lineHeight: 28, fontWeight: '600' as const },
  xl: { fontSize: 24, lineHeight: 32, fontWeight: '700' as const },
  '2xl': { fontSize: 28, lineHeight: 36, fontWeight: '700' as const },
  '3xl': { fontSize: 32, lineHeight: 40, fontWeight: '800' as const },
  '4xl': { fontSize: 40, lineHeight: 48, fontWeight: '800' as const },
} as const;

// Design System - Border Radius
export const borderRadius = {
  sm: 6,
  base: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  full: 9999,
} as const;

// Design System - Shadows
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  base: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 12,
  },
} as const;

// Design System - Animation
export const animation = {
  duration: {
    fast: 200,
    normal: 300,
    slow: 500,
  },
  easing: {
    easeInOut: 'ease-in-out',
  },
  scale: {
    pressed: 0.96,
    active: 0.98,
  }
} as const;

export const LightTheme = {
  dark: false,
  colors: {
    primary: '#667eea',
    primaryLight: '#818cf8',
    primaryDark: '#4f46e5',
    background: '#f8fafc',
    backgroundSecondary: '#f1f5f9',
    card: '#ffffff',
    cardSecondary: '#f8fafc',
    text: '#1e293b',
    textSecondary: '#64748b',
    textTertiary: '#94a3b8',
    border: '#e2e8f0',
    borderLight: '#f1f5f9',
    notification: '#ef4444',
    notificationLight: '#fee2e2',
    accent: '#f59e0b',
    accentLight: '#fde68a',
    success: '#10b981',
    successLight: '#d1fae5',
    warning: '#f59e0b',
    warningLight: '#fef3c7',
    info: '#3b82f6',
    infoLight: '#dbeafe',
  },
  gradients: {
    primary: ['#667eea', '#764ba2'],
    success: ['#10b981', '#059669'],
    surface: ['rgba(255,255,255,0.8)', 'rgba(255,255,255,0.4)'],
    glass: ['rgba(255,255,255,0.7)', 'rgba(255,255,255,0.3)'],
  },
  glass: {
    intensity: {
      sm: 10,
      md: 20,
      lg: 30,
    },
    colors: {
      light: 'rgba(255,255,255,0.6)',
      dark: 'rgba(0,0,0,0.4)',
    }
  },
  spacing,
  typography,
  borderRadius,
  shadows,
  animation,
};

export const DarkTheme = {
  dark: true,
  colors: {
    primary: '#818cf8',
    primaryLight: '#a5b4fc',
    primaryDark: '#6366f1',
    background: '#0f172a',
    backgroundSecondary: '#1e293b',
    card: '#1e293b',
    cardSecondary: '#334155',
    text: '#f8fafc',
    textSecondary: '#94a3b8',
    textTertiary: '#64748b',
    border: '#334155',
    borderLight: '#475569',
    notification: '#ef4444',
    notificationLight: '#7f1d1d',
    accent: '#fbbf24',
    accentLight: '#78350f',
    success: '#34d399',
    successLight: '#064e3b',
    warning: '#fbbf24',
    warningLight: '#78350f',
    info: '#60a5fa',
    infoLight: '#1e3a8a',
  },
  gradients: {
    primary: ['#818cf8', '#6366f1'],
    success: ['#34d399', '#10b981'],
    surface: ['rgba(30,41,59,0.8)', 'rgba(30,41,59,0.4)'],
    glass: ['rgba(30,41,59,0.7)', 'rgba(30,41,59,0.3)'],
  },
  glass: {
    intensity: {
      sm: 10,
      md: 20,
      lg: 30,
    },
    colors: {
      light: 'rgba(255,255,255,0.1)',
      dark: 'rgba(0,0,0,0.6)',
    }
  },
  spacing,
  typography,
  borderRadius,
  shadows,
  animation,
};

export type Theme = typeof LightTheme;
