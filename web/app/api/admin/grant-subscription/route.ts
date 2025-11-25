import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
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
    const { email, makeAffiliate } = body;

    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    const adminSupabase = createAdminClient();

    // Find user by email
    const { data: authUser } = await adminSupabase.auth.admin.listUsers();
    const targetUser = authUser.users.find((u) => u.email === email);

    if (!targetUser) {
      return NextResponse.json(
        { error: 'User not found with that email' },
        { status: 404 }
      );
    }

    // Check if user already has a profile
    const { data: existingProfile } = await adminSupabase
      .from('profiles')
      .select('id')
      .eq('id', targetUser.id)
      .single();

    if (!existingProfile) {
      // Create profile if it doesn't exist
      await adminSupabase.from('profiles').insert({
        id: targetUser.id,
        email: targetUser.email,
        name: targetUser.user_metadata?.name || null,
      });
    }

    // Grant free subscription (lifetime or long-term)
    const subscriptionData = {
      user_id: targetUser.id,
      status: 'active',
      tier: 'pro',
      plan: 'lifetime',
      starts_at: new Date().toISOString(),
      expires_at: new Date('2099-12-31').toISOString(), // Far future date
      payment_method: 'admin_granted',
      is_free: true,
    };

    // Check if subscription already exists
    const { data: existingSubscription } = await adminSupabase
      .from('subscriptions')
      .select('id')
      .eq('user_id', targetUser.id)
      .eq('status', 'active')
      .single();

    if (existingSubscription) {
      // Update existing subscription
      await adminSupabase
        .from('subscriptions')
        .update(subscriptionData)
        .eq('id', existingSubscription.id);
    } else {
      // Create new subscription
      await adminSupabase.from('subscriptions').insert(subscriptionData);
    }

    let affiliateCreated = false;

    // Make affiliate if requested
    if (makeAffiliate) {
      const { data: existingAffiliate } = await adminSupabase
        .from('affiliates')
        .select('id')
        .eq('user_id', targetUser.id)
        .single();

      if (!existingAffiliate) {
        // Generate referral code from user ID
        const referralCode = targetUser.id.substring(0, 8).toUpperCase();
        
        await adminSupabase.from('affiliates').insert({
          user_id: targetUser.id,
          referral_code: referralCode,
          commission_tier: 'base',
          commission_percentage: 20,
          is_active: true,
        });
        affiliateCreated = true;
      } else {
        // Activate existing affiliate
        await adminSupabase
          .from('affiliates')
          .update({ is_active: true })
          .eq('id', existingAffiliate.id);
        affiliateCreated = true;
      }
    }

    return NextResponse.json({
      success: true,
      message: `Subscription granted${makeAffiliate && affiliateCreated ? ' and affiliate created' : ''}`,
      userId: targetUser.id,
    });
  } catch (error: any) {
    console.error('Grant subscription error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to grant subscription' },
      { status: 500 }
    );
  }
}

