// Admin Grant Subscription Edge Function
// Purpose: Grant free subscriptions to users (admin only)
// Called by: Admin subscriptions page

import { createSupabaseClient, createServiceClient } from '../_shared/supabase.ts';
import { corsHeaders } from '../_shared/cors.ts';

interface RequestBody {
  email: string;
  makeAffiliate?: boolean;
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
    const { email, makeAffiliate } = body;

    if (!email) {
      return new Response(
        JSON.stringify({ error: 'Email is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use service client for cross-user operations and auth.admin access
    const adminSupabase = createServiceClient();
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
      // Get auth user by ID using service role client
      // Note: In Deno edge functions, we need to use the admin API differently
      try {
        const { data: authUserById } = await adminSupabase.auth.admin.getUserById(profileByEmail.id);
        if (authUserById?.user) {
          targetUser = authUserById.user;
        }
      } catch (error) {
        console.error('[AdminGrantSubscription] Error fetching auth user:', error);
      }
    }

    // Fallback: If not found via profiles, search through auth users with pagination
    if (!targetUser) {
      let allUsers: any[] = [];
      let page = 1;
      const perPage = 1000; // Max per page

      try {
        while (true) {
          const { data: authUsersData, error: listError } = await adminSupabase.auth.admin.listUsers({
            page,
            perPage,
          });

          if (listError) {
            console.error('[AdminGrantSubscription] Error listing users:', listError);
            break;
          }

          if (authUsersData?.users && authUsersData.users.length > 0) {
            allUsers = allUsers.concat(authUsersData.users);
            // Check if there are more pages
            if (authUsersData.users.length < perPage) {
              break; // No more pages
            }
            page++;
          } else {
            break;
          }
        }

        // Case-insensitive email matching
        targetUser = allUsers.find((u) => u.email?.toLowerCase() === normalizedEmail);

        if (targetUser) {
          targetUserId = targetUser.id;
        }
      } catch (error) {
        console.error('[AdminGrantSubscription] Error in user lookup:', error);
      }
    }

    if (!targetUser || !targetUserId) {
      console.error(`[AdminGrantSubscription] User lookup failed for email: ${email} (normalized: ${normalizedEmail})`);
      return new Response(
        JSON.stringify({
          error: `User not found with email: ${email}. Please verify the email address is correct.`,
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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
        const baseUrl = Deno.env.get('NEXT_PUBLIC_APP_URL') || 'https://smile-score.com';
        referralLink = `${baseUrl}/ref/${referralCode}`;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Subscription granted${makeAffiliate && affiliateCreated ? ' and affiliate created' : ''}`,
        userId: targetUserId,
        email: targetUser.email || email,
        referralCode: referralCode || undefined,
        referralLink: referralLink || undefined,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('[AdminGrantSubscription] Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
