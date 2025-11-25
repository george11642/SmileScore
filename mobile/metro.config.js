// Always use default Expo config in development to avoid Sentry constructor errors
// Only use Sentry metro config in production builds
const { getDefaultConfig } = require('expo/metro-config');

let config = getDefaultConfig(__dirname);

// Only add Sentry config in production builds
if (process.env.NODE_ENV === 'production' && !__DEV__) {
  try {
    const { getSentryExpoConfig } = require("@sentry/react-native/metro");
    config = getSentryExpoConfig(__dirname);
    console.log('Using Sentry metro config for production build');
  } catch (error) {
    console.warn('Sentry metro config not available, using default Expo config');
  }
} else {
  console.log('Using default Expo metro config (development mode)');
}

module.exports = config;
