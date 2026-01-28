// Shared Stripe client utility for Edge Functions
// Provides Stripe instance configuration and price ID constants

import Stripe from 'https://esm.sh/stripe@14?target=denonext';

/**
 * Get configured Stripe client for Edge Functions
 * Uses SubtleCryptoProvider for Deno compatibility
 */
export function getStripeClient(): Stripe {
  const apiKey = Deno.env.get('STRIPE_SECRET_KEY');

  if (!apiKey) {
    throw new Error('STRIPE_SECRET_KEY environment variable is not set');
  }

  return new Stripe(apiKey, {
    apiVersion: '2024-11-20',
  });
}

/**
 * Price ID constants from environment variables
 * Used in checkout session creation
 */
export const PRICE_MONTHLY = Deno.env.get('STRIPE_PRICE_MONTHLY');
export const PRICE_YEARLY = Deno.env.get('STRIPE_PRICE_YEARLY');
