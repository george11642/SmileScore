import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { encryptSensitiveData, decryptSensitiveData } from '@/lib/utils/encryption';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get affiliate record for this user
    const { data: affiliate } = await supabase
      .from('affiliates')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!affiliate) {
      return NextResponse.json({ error: 'Affiliate not found' }, { status: 404 });
    }

    // Get payout preferences
    const { data: preferences, error } = await supabase
      .from('payout_preferences')
      .select('*')
      .eq('affiliate_id', affiliate.id)
      .single();

    if (error && error.code !== 'PGRST116') {
      // PGRST116 is "not found" - that's okay, return null
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!preferences) {
      return NextResponse.json({ preferences: null });
    }

    // Decrypt sensitive data for display
    const decryptedPreferences = {
      ...preferences,
      bank_account_number: preferences.bank_account_number
        ? decryptSensitiveData(preferences.bank_account_number)
        : null,
      bank_routing_number: preferences.bank_routing_number
        ? decryptSensitiveData(preferences.bank_routing_number)
        : null,
    };

    return NextResponse.json({ preferences: decryptedPreferences });
  } catch (error: any) {
    console.error('Error fetching payout preferences:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch payout preferences' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get affiliate record for this user
    const { data: affiliate } = await supabase
      .from('affiliates')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!affiliate) {
      return NextResponse.json({ error: 'Affiliate not found' }, { status: 404 });
    }

    const body = await request.json();
    const {
      payout_method,
      paypal_email,
      bank_name,
      bank_account_holder_name,
      bank_account_number,
      bank_routing_number,
      bank_account_type,
    } = body;

    // Validation
    if (!payout_method || !['paypal', 'ach'].includes(payout_method)) {
      return NextResponse.json(
        { error: 'Invalid payout method. Must be "paypal" or "ach"' },
        { status: 400 }
      );
    }

    if (payout_method === 'paypal') {
      if (!paypal_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paypal_email)) {
        return NextResponse.json(
          { error: 'Valid PayPal email is required' },
          { status: 400 }
        );
      }
    }

    if (payout_method === 'ach') {
      if (!bank_name || !bank_account_holder_name || !bank_account_number || !bank_routing_number) {
        return NextResponse.json(
          { error: 'All bank details are required for ACH payments' },
          { status: 400 }
        );
      }

      // Validate routing number (9 digits)
      if (!/^\d{9}$/.test(bank_routing_number)) {
        return NextResponse.json(
          { error: 'Routing number must be 9 digits' },
          { status: 400 }
        );
      }

      // Validate account number (4-17 digits)
      if (!/^\d{4,17}$/.test(bank_account_number)) {
        return NextResponse.json(
          { error: 'Account number must be 4-17 digits' },
          { status: 400 }
        );
      }
    }

    const adminSupabase = createAdminClient();

    // Encrypt sensitive data
    const encryptedAccountNumber = bank_account_number
      ? encryptSensitiveData(bank_account_number)
      : '';
    const encryptedRoutingNumber = bank_routing_number
      ? encryptSensitiveData(bank_routing_number)
      : '';

    // Check if preferences already exist
    const { data: existing } = await adminSupabase
      .from('payout_preferences')
      .select('id')
      .eq('affiliate_id', affiliate.id)
      .single();

    const preferencesData = {
      affiliate_id: affiliate.id,
      payout_method,
      paypal_email: payout_method === 'paypal' ? paypal_email : null,
      bank_name: payout_method === 'ach' ? bank_name : null,
      bank_account_holder_name: payout_method === 'ach' ? bank_account_holder_name : null,
      bank_account_number: payout_method === 'ach' ? encryptedAccountNumber : '',
      bank_routing_number: payout_method === 'ach' ? encryptedRoutingNumber : '',
      bank_account_type: payout_method === 'ach' ? bank_account_type || 'checking' : null,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      // Update existing preferences
      const { error: updateError } = await adminSupabase
        .from('payout_preferences')
        .update(preferencesData)
        .eq('id', existing.id);

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 500 }
        );
      }
    } else {
      // Create new preferences
      const { error: insertError } = await adminSupabase
        .from('payout_preferences')
        .insert(preferencesData);

      if (insertError) {
        return NextResponse.json(
          { error: insertError.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error saving payout preferences:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to save payout preferences' },
      { status: 500 }
    );
  }
}
