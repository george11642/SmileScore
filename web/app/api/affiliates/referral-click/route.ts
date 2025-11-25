import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { referralCode } = body;

    if (!referralCode) {
      return NextResponse.json({ error: 'Missing referral code' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Find affiliate by referral code
    const { data: affiliate } = await supabase
      .from('affiliates')
      .select('id')
      .eq('referral_code', referralCode)
      .eq('is_active', true)
      .single();

    if (!affiliate) {
      return NextResponse.json({ error: 'Invalid referral code' }, { status: 404 });
    }

    // Create referral click record
    await supabase.from('referrals').insert({
      affiliate_id: affiliate.id,
      click_timestamp: new Date().toISOString(),
    });

    // Set cookie for attribution (30 days)
    const cookieStore = await cookies();
    cookieStore.set('referral_code', referralCode, {
      maxAge: 30 * 24 * 60 * 60, // 30 days
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Referral click error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

