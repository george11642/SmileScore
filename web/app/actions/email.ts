'use server';

import { sendWelcomeEmail } from '@/lib/emails/send';

export async function sendWelcomeEmailAction(email: string, name: string) {
  try {
    await sendWelcomeEmail(email, name);
    return { success: true };
  } catch (error: any) {
    console.error('Failed to send welcome email:', error);
    return { success: false, error: error.message };
  }
}

