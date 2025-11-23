import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('STRIPE_SECRET_KEY is not set');
}

// Clean the Stripe secret key - remove any whitespace, newlines, or invalid characters
const cleanStripeKey = process.env.STRIPE_SECRET_KEY.trim().replace(/\s+/g, '');

if (!cleanStripeKey || !cleanStripeKey.startsWith('sk_')) {
  throw new Error('Invalid STRIPE_SECRET_KEY format. Key must start with "sk_"');
}

export const stripe = new Stripe(cleanStripeKey, {
  apiVersion: '2025-11-17.clover' as const,
  typescript: true,
});

