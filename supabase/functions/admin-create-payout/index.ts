// Admin Create Payout Edge Function
// Purpose: Create affiliate payouts (admin only)
// Called by: Admin payouts page

import { createSupabaseClient, createServiceClient } from '../_shared/supabase.ts';
import { corsHeaders } from '../_shared/cors.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const FROM_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') || 'noreply@smilescore.com';

interface RequestBody {
  affiliate_id: string;
  amount: number;
  method: string;
  notes?: string;
}

/**
 * Send payout notification email via Resend
 */
async function sendPayoutNotificationEmail(
  email: string,
  amount: number,
  method: string
): Promise<void> {
  if (!RESEND_API_KEY) {
    console.warn('[AdminCreatePayout] RESEND_API_KEY not configured, skipping email');
    return;
  }

  const emailHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
          .highlight { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #10b981; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Payout Notification</h1>
          </div>
          <div class="content">
            <p>Hello!</p>
            <p>Your affiliate payout has been processed.</p>
            <div class="highlight">
              <h3>Payout Details</h3>
              <p><strong>Amount:</strong> $${amount.toFixed(2)}</p>
              <p><strong>Method:</strong> ${method.toUpperCase()}</p>
            </div>
            <p>The funds should appear in your account within 3-5 business days.</p>
            <p>Thank you for being a valued affiliate partner!</p>
            <p>Best regards,<br>SmileScore Team</p>
          </div>
        </div>
      </body>
    </html>
  `;

  const resendResponse = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: email,
      subject: `Payout Notification - $${amount.toFixed(2)}`,
      html: emailHtml,
    }),
  });

  if (!resendResponse.ok) {
    const errorData = await resendResponse.text();
    console.error('[AdminCreatePayout] Resend API error:', errorData);
    throw new Error('Failed to send payout notification email');
  }
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Only accept POST
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Authenticate user
    const supabase = createSupabaseClient(req);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();

    if (!profile?.is_admin) {
      return new Response(
        JSON.stringify({ error: 'Forbidden - Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const body: RequestBody = await req.json();
    const { affiliate_id, amount, method, notes } = body;

    if (!affiliate_id || !amount || !method) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: affiliate_id, amount, method' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use service client for cross-user operations
    const adminSupabase = createServiceClient();

    // Get affiliate email
    const { data: affiliate, error: affiliateError } = await adminSupabase
      .from('affiliates')
      .select('user_id, profiles!inner(email)')
      .eq('id', affiliate_id)
      .single();

    if (affiliateError || !affiliate) {
      return new Response(
        JSON.stringify({ error: 'Affiliate not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create payout record
    const { error: payoutError } = await adminSupabase.from('payouts').insert({
      affiliate_id,
      amount: parseFloat(amount.toString()),
      method,
      status: 'pending',
      notes,
      processed_by: user.id,
    });

    if (payoutError) {
      console.error('[AdminCreatePayout] Payout insert error:', payoutError);
      return new Response(
        JSON.stringify({ error: payoutError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update commissions to paid
    const { data: commissions } = await adminSupabase
      .from('commissions')
      .select('id, amount')
      .eq('affiliate_id', affiliate_id)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (commissions && commissions.length > 0) {
      let remaining = parseFloat(amount.toString());
      for (const commission of commissions) {
        if (remaining <= 0) break;
        const updateAmount = Math.min(remaining, commission.amount);
        await adminSupabase
          .from('commissions')
          .update({ status: 'paid' })
          .eq('id', commission.id);
        remaining -= updateAmount;
      }
    }

    // Send payout notification email
    const affiliateEmail = (affiliate.profiles as any)?.email;
    if (affiliateEmail) {
      try {
        await sendPayoutNotificationEmail(
          affiliateEmail,
          parseFloat(amount.toString()),
          method
        );
      } catch (emailError) {
        console.error('[AdminCreatePayout] Failed to send email:', emailError);
        // Don't fail the request if email fails
      }
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('[AdminCreatePayout] Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
