import { resend, FROM_EMAIL } from '@/lib/resend/client';
import { emailTemplates } from './templates';

function assertResend() {
  if (!resend) {
    throw new Error('Email service not configured - RESEND_API_KEY is missing');
  }
  return resend;
}

export async function sendWelcomeEmail(email: string, name: string) {
  try {
    const template = emailTemplates.welcome(name);
    await assertResend().emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: template.subject,
      html: template.html,
    });
  } catch (error) {
    console.error('Failed to send welcome email:', error);
    throw error;
  }
}

export async function sendSubscriptionConfirmation(
  email: string,
  tier: string,
  amount: string
) {
  try {
    const template = emailTemplates.subscriptionConfirmation(tier, amount);
    await assertResend().emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: template.subject,
      html: template.html,
    });
  } catch (error) {
    console.error('Failed to send subscription confirmation:', error);
    throw error;
  }
}

export async function sendReferralSuccessEmail(email: string, referredUserName: string) {
  try {
    const template = emailTemplates.referralSuccess(referredUserName);
    await assertResend().emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: template.subject,
      html: template.html,
    });
  } catch (error) {
    console.error('Failed to send referral success email:', error);
    throw error;
  }
}

export async function sendCommissionTierUpgradeEmail(
  email: string,
  newTier: string,
  newRate: number
) {
  try {
    const template = emailTemplates.commissionTierUpgrade(newTier, newRate);
    await assertResend().emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: template.subject,
      html: template.html,
    });
  } catch (error) {
    console.error('Failed to send tier upgrade email:', error);
    throw error;
  }
}

export async function sendPayoutNotificationEmail(
  email: string,
  amount: number,
  method: string
) {
  try {
    const template = emailTemplates.payoutNotification(amount, method);
    await assertResend().emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: template.subject,
      html: template.html,
    });
  } catch (error) {
    console.error('Failed to send payout notification:', error);
    throw error;
  }
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
  try {
    const template = emailTemplates.passwordReset(resetUrl);
    await assertResend().emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: template.subject,
      html: template.html,
    });
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    throw error;
  }
}

