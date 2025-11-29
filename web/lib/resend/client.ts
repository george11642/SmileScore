import 'server-only';
import { Resend } from 'resend';

// Ensure the API key is available
const apiKey = process.env.RESEND_API_KEY;

if (!apiKey) {
  // In development or build time, we might not have the key
  // Just warn instead of throwing error to prevent build breaks
  if (process.env.NODE_ENV === 'production') {
    console.error('RESEND_API_KEY is not set');
  }
}

export const resend = apiKey ? new Resend(apiKey) : null;

export const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'noreply@smilescore.com';

