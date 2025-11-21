export const LightTheme = {
  dark: false,
  colors: {
    primary: '#667eea',
    background: '#f8fafc',
    card: '#ffffff',
    text: '#1e293b',
    border: '#e2e8f0',
    notification: '#ef4444',
    textSecondary: '#64748b',
    accent: '#f59e0b',
    success: '#10b981',
  },
};

export const DarkTheme = {
  dark: true,
  colors: {
    primary: '#818cf8',
    background: '#0f172a',
    card: '#1e293b',
    text: '#f8fafc',
    border: '#334155',
    notification: '#ef4444',
    textSecondary: '#94a3b8',
    accent: '#fbbf24',
    success: '#34d399',
  },
};

export type Theme = typeof LightTheme;

