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
    const normalizedEmail = email.trim().toLowerCase();

    // First, try to find user via profiles table (more reliable, case-insensitive)
    let targetUser: any = null;
    let targetUserId: string | null = null;

    const { data: profileByEmail } = await adminSupabase
      .from('profiles')
      .select('id, email')
      .ilike('email', normalizedEmail)
      .maybeSingle();

    if (profileByEmail) {
      targetUserId = profileByEmail.id;
      // Get auth user by ID
      const { data: authUserById } = await adminSupabase.auth.admin.getUserById(profileByEmail.id);
      if (authUserById?.user) {
        targetUser = authUserById.user;
      }
    }

    // Fallback: If not found via profiles, search through auth users with pagination
    if (!targetUser) {
      let allUsers: any[] = [];
      let page = 1;
      const perPage = 1000; // Max per page
      let hasMore = true;

      while (hasMore) {
        const { data: authUsersData, error: listError } = await adminSupabase.auth.admin.listUsers({
          page,
          perPage,
        });

        if (listError) {
          console.error('Error listing users:', listError);
          break;
        }

        if (authUsersData?.users) {
          allUsers = allUsers.concat(authUsersData.users);
          // Check if there are more pages
          hasMore = authUsersData.users.length === perPage;
          page++;
        } else {
          hasMore = false;
        }
      }

      // Case-insensitive email matching
      targetUser = allUsers.find((u) => u.email?.toLowerCase() === normalizedEmail);

      if (targetUser) {
        targetUserId = targetUser.id;
      }
    }

    if (!targetUser || !targetUserId) {
      console.error(`User lookup failed for email: ${email} (normalized: ${normalizedEmail})`);
      return NextResponse.json(
        { error: `User not found with email: ${email}. Please verify the email address is correct.` },
        { status: 404 }
      );
    }

    // Check if user already has a profile
    const { data: existingProfile } = await adminSupabase
      .from('profiles')
      .select('id')
      .eq('id', targetUserId)
      .maybeSingle();

    if (!existingProfile) {
      // Create profile if it doesn't exist
      await adminSupabase.from('profiles').insert({
        id: targetUserId,
        email: targetUser.email || email,
        name: targetUser.user_metadata?.name || null,
      });
    }

    // Grant free subscription (lifetime or long-term)
    const subscriptionData = {
      user_id: targetUserId,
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
      .eq('user_id', targetUserId)
      .eq('status', 'active')
      .maybeSingle();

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
    let referralCode: string | null = null;
    let referralLink: string | null = null;

    // Make affiliate if requested
    if (makeAffiliate) {
      const { data: existingAffiliate } = await adminSupabase
        .from('affiliates')
        .select('id, referral_code')
        .eq('user_id', targetUserId)
        .maybeSingle();

      if (!existingAffiliate) {
        // Generate referral code using RPC function
        const { data: codeData } = await adminSupabase.rpc('generate_referral_code');
        referralCode = codeData || Math.random().toString(36).substring(2, 10).toUpperCase();
        
        await adminSupabase.from('affiliates').insert({
          user_id: targetUserId,
          referral_code: referralCode,
          tier: 'base',
          commission_rate: 20.0,
          is_active: true,
        });
        affiliateCreated = true;
      } else {
        // Activate existing affiliate and get their referral code
        await adminSupabase
          .from('affiliates')
          .update({ is_active: true })
          .eq('id', existingAffiliate.id);
        referralCode = existingAffiliate.referral_code;
        affiliateCreated = true;
      }

      // Generate referral link if we have a referral code
      if (referralCode) {
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://smile-score.com';
        referralLink = `${baseUrl}/ref/${referralCode}`;
      }
    }

    return NextResponse.json({
      success: true,
      message: `Subscription granted${makeAffiliate && affiliateCreated ? ' and affiliate created' : ''}`,
      userId: targetUserId,
      email: targetUser.email || email,
      referralCode: referralCode || undefined,
      referralLink: referralLink || undefined,
    });
  } catch (error: any) {
    console.error('Grant subscription error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to grant subscription' },
      { status: 500 }
    );
  }
}

