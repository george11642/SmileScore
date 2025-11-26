// Only initialize Sentry if the package is available
// Use 'any' type to avoid requiring @sentry/nextjs at compile time
let Sentry: any = null;

try {
  Sentry = require('@sentry/nextjs');
} catch {
  // @sentry/nextjs not installed
}

if (Sentry && process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    
    // Adjust this value in production, or use tracesSampler for greater control
    tracesSampleRate: 1.0,
    
    // Setting this option to true will print useful information to the console while you're setting up Sentry.
    debug: false,
    
    replaysOnErrorSampleRate: 1.0,
    
    // This sets the sample rate to be 10%. You may want this to be 100% while
    // in development and sample at a lower rate in production
    replaysSessionSampleRate: 0.1,
    
    // You can remove this option if you're not planning to use the Sentry Session Replay feature:
    integrations: [
      Sentry.replayIntegration({
        // Additional Replay configuration goes in here, for example:
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
    
    environment: process.env.NODE_ENV,
    
    // Only send errors in production
    enabled: process.env.NODE_ENV === 'production',
  });
}

// Export to make this a valid ES module
export {};

