export const emailTemplates = {
  welcome: (name: string) => ({
    subject: 'Welcome to SmileScore!',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
            .disclaimer { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; }
            .button { display: inline-block; padding: 12px 24px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Welcome to SmileScore!</h1>
            </div>
            <div class="content">
              <p>Hi ${name || 'there'},</p>
              <p>Thank you for joining SmileScore! We're excited to help you improve your oral hygiene with AI-powered guidance.</p>
              <p>Get started by taking your first photo analysis:</p>
              <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard/analysis" class="button">Take Your First Analysis</a>
              <div class="disclaimer">
                <strong>Medical Disclaimer:</strong> SmileScore is not a replacement for a dentist. This service does not provide medical advice, diagnosis, or treatment. Always see a licensed dentist for any concerns about your oral health.
              </div>
            </div>
          </div>
        </body>
      </html>
    `,
  }),

  subscriptionConfirmation: (tier: string, amount: string) => ({
    subject: 'Subscription Confirmed - SmileScore',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
            .disclaimer { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Subscription Confirmed</h1>
            </div>
            <div class="content">
              <p>Your SmileScore ${tier} subscription has been confirmed!</p>
              <p><strong>Plan:</strong> ${tier}</p>
              <p><strong>Amount:</strong> ${amount}</p>
              <p>You now have full access to all SmileScore features.</p>
              <div class="disclaimer">
                <strong>Medical Disclaimer:</strong> SmileScore is not a replacement for a dentist. This service does not provide medical advice, diagnosis, or treatment. Always see a licensed dentist for any concerns about your oral health.
              </div>
            </div>
          </div>
        </body>
      </html>
    `,
  }),

  referralSuccess: (referredUserName: string) => ({
    subject: 'New Referral! - SmileScore',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>New Referral!</h1>
            </div>
            <div class="content">
              <p>Great news! ${referredUserName} has subscribed to SmileScore using your referral link.</p>
              <p>You'll earn commissions on their subscription payments. Keep sharing to increase your commission tier!</p>
            </div>
          </div>
        </body>
      </html>
    `,
  }),

  commissionTierUpgrade: (newTier: string, newRate: number) => ({
    subject: 'Commission Tier Upgraded! - SmileScore',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Commission Tier Upgraded!</h1>
            </div>
            <div class="content">
              <p>Congratulations! You've been upgraded to ${newTier} tier.</p>
              <p>Your commission rate is now ${newRate}% for all future referrals.</p>
              <p>Keep up the great work!</p>
            </div>
          </div>
        </body>
      </html>
    `,
  }),

  payoutNotification: (amount: number, method: string) => ({
    subject: 'Payout Processed - SmileScore',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Payout Processed</h1>
            </div>
            <div class="content">
              <p>Your payout of $${amount.toFixed(2)} has been processed via ${method}.</p>
              <p>Thank you for being a SmileScore affiliate!</p>
            </div>
          </div>
        </body>
      </html>
    `,
  }),

  passwordReset: (resetUrl: string) => ({
    subject: 'Reset Your Password - SmileScore',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
            .button { display: inline-block; padding: 12px 24px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Reset Your Password</h1>
            </div>
            <div class="content">
              <p>Click the button below to reset your password:</p>
              <a href="${resetUrl}" class="button">Reset Password</a>
              <p>If you didn't request this, please ignore this email.</p>
            </div>
          </div>
        </body>
      </html>
    `,
  }),
};

