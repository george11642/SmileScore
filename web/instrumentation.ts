export async function register() {
  // Only load Sentry if DSN is configured and package is available
  if (!process.env.SENTRY_DSN) {
    return;
  }

  try {
    if (process.env.NEXT_RUNTIME === 'nodejs') {
      await import('./sentry.server.config');
    }

    if (process.env.NEXT_RUNTIME === 'edge') {
      await import('./sentry.edge.config');
    }
  } catch (error) {
    // @sentry/nextjs not installed, skip Sentry initialization
    console.warn('Sentry not available, skipping initialization');
  }
}

