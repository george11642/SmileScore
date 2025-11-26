// Only initialize Sentry if the package is available
// Use 'any' type to avoid requiring @sentry/nextjs at compile time
let Sentry: any = null;

try {
  Sentry = require('@sentry/nextjs');
} catch {
  // @sentry/nextjs not installed
}

if (Sentry && process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    
    // Adjust this value in production, or use tracesSampler for greater control
    tracesSampleRate: 1.0,
    
    // Setting this option to true will print useful information to the console while you're setting up Sentry.
    debug: false,
    
    environment: process.env.NODE_ENV,
    
    // Only send errors in production
    enabled: process.env.NODE_ENV === 'production',
  });
}

// Export to make this a valid ES module
export {};

