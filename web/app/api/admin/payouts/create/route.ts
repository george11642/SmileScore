import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendPayoutNotificationEmail } from '@/lib/emails/send';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();

    if (!profile?.is_admin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { affiliate_id, amount, method, notes } = body;

    if (!affiliate_id || !amount || !method) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const adminSupabase = createAdminClient();

    // Get affiliate email
    const { data: affiliate } = await adminSupabase
      .from('affiliates')
      .select('user_id, profile:profiles(email)')
      .eq('id', affiliate_id)
      .single();

    if (!affiliate) {
      return NextResponse.json({ error: 'Affiliate not found' }, { status: 404 });
    }

    // Create payout record
    const { error: payoutError } = await adminSupabase.from('payouts').insert({
      affiliate_id,
      amount: parseFloat(amount),
      method,
      status: 'pending',
      notes,
      processed_by: user.id,
    });

    if (payoutError) {
      return NextResponse.json(
        { error: payoutError.message },
        { status: 500 }
      );
    }

    // Update commissions to paid
    const { data: commissions } = await adminSupabase
      .from('commissions')
      .select('id, amount')
      .eq('affiliate_id', affiliate_id)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (commissions) {
      let remaining = parseFloat(amount);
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
    const affiliateEmail = (affiliate.profile as any)?.email;
    if (affiliateEmail) {
      try {
        await sendPayoutNotificationEmail(
          affiliateEmail,
          parseFloat(amount),
          method
        );
      } catch (emailError) {
        console.error('Failed to send payout notification email:', emailError);
        // Don't fail the request if email fails
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Payout creation error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create payout' },
      { status: 500 }
    );
  }
}

