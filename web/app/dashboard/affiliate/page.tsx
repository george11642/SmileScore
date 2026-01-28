'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { QRCodeSVG } from 'qrcode.react';
import { Navigation } from '@/components/layout/Navigation';

type Affiliate = {
  id: string;
  referral_code: string;
  tier: string;
  commission_rate: number;
};

type Stats = {
  total_referrals: number;
  active_referrals: number;
  total_earnings: number;
  pending_earnings: number;
};

export default function AffiliatePage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [affiliate, setAffiliate] = useState<Affiliate | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [hasSubscription, setHasSubscription] = useState<boolean | null>(null);
  const [payoutPreferences, setPayoutPreferences] = useState<any>(null);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [preferencesForm, setPreferencesForm] = useState({
    payout_method: 'paypal' as 'paypal' | 'ach',
    paypal_email: '',
    bank_name: '',
    bank_account_holder_name: '',
    bank_account_number: '',
    bank_routing_number: '',
    bank_account_type: 'checking' as 'checking' | 'savings',
  });

  useEffect(() => {
    if (user) {
      checkAdmin();
      loadData();
      loadPayoutPreferences();
    }
  }, [user]);

  const checkAdmin = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();
    setIsAdmin(data?.is_admin || false);
  };

  const createAffiliateIfNeeded = async (userId: string) => {
    const { data: existingAffiliate } = await supabase
      .from('affiliates')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (!existingAffiliate) {
      // Generate referral code
      try {
        const { data: codeData } = await supabase.rpc('generate_referral_code');
        const referralCode = codeData || Math.random().toString(36).substring(2, 10).toUpperCase();

        const { error: insertError } = await supabase.from('affiliates').insert({
          user_id: userId,
          referral_code: referralCode,
          tier: 'base',
          commission_rate: 20.0,
          is_active: true,
        });

        if (insertError) {
          console.error('Error creating affiliate record:', insertError);
          return false;
        }
        return true;
      } catch (error) {
        console.error('Error in createAffiliateIfNeeded:', error);
        return false;
      }
    }
    return true;
  };

  const loadData = async () => {
    if (!user) return;

    // First, check if user has an active subscription
    const { data: subscriptionData, error: subscriptionError } = await supabase
      .from('subscriptions')
      .select('id, status, current_period_end')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle();

    let subscriptionValid = false;
    if (subscriptionData && subscriptionData.status === 'active') {
      // Check if subscription has expired
      if (subscriptionData.current_period_end) {
        const expirationDate = new Date(subscriptionData.current_period_end);
        const now = new Date();
        subscriptionValid = expirationDate > now;
      } else {
        // No expiration date means lifetime subscription
        subscriptionValid = true;
      }
    }

    setHasSubscription(subscriptionValid);

    // If user has subscription but no affiliate record, create one
    if (subscriptionValid) {
      await createAffiliateIfNeeded(user.id);
    }

    // Load affiliate record
    const { data: affiliateData } = await supabase
      .from('affiliates')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (affiliateData) {
      setAffiliate(affiliateData);

      // Load stats
      const { data: referrals } = await supabase
        .from('referrals')
        .select('id, is_converted, is_fraudulent')
        .eq('affiliate_id', affiliateData.id);

      const { data: commissions } = await supabase
        .from('commissions')
        .select('amount, status')
        .eq('affiliate_id', affiliateData.id);

      const totalReferrals = referrals?.length || 0;
      const activeReferrals =
        referrals?.filter((r) => r.is_converted && !r.is_fraudulent).length || 0;
      const totalEarnings =
        commissions?.filter((c) => c.status === 'paid').reduce((sum, c) => sum + c.amount, 0) ||
        0;
      const pendingEarnings =
        commissions?.filter((c) => c.status === 'pending').reduce((sum, c) => sum + c.amount, 0) ||
        0;

      setStats({
        total_referrals: totalReferrals,
        active_referrals: activeReferrals,
        total_earnings: totalEarnings,
        pending_earnings: pendingEarnings,
      });
    }
    setLoading(false);
  };

  const loadPayoutPreferences = async () => {
    if (!user) return;

    try {
      // Get affiliate record for this user
      const { data: affiliate } = await supabase
        .from('affiliates')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!affiliate) return;

      // Get payout preferences
      const { data: preferences, error } = await supabase
        .from('payout_preferences')
        .select('*')
        .eq('affiliate_id', affiliate.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        // PGRST116 is "not found" - that's okay, return null
        console.error('Error loading payout preferences:', error);
        return;
      }

      if (preferences) {
        setPayoutPreferences(preferences);
        // Note: bank details are encrypted in the database, so we show masked values
        // User will need to re-enter them to update
        setPreferencesForm({
          payout_method: preferences.payout_method,
          paypal_email: preferences.paypal_email || '',
          bank_name: preferences.bank_name || '',
          bank_account_holder_name: preferences.bank_account_holder_name || '',
          bank_account_number: '', // Don't show encrypted value
          bank_routing_number: '', // Don't show encrypted value
          bank_account_type: preferences.bank_account_type || 'checking',
        });
      }
    } catch (error) {
      console.error('Error loading payout preferences:', error);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setSavingPreferences(true);
    try {
      // Validation
      const { payout_method, paypal_email, bank_name, bank_account_holder_name, bank_account_number, bank_routing_number } = preferencesForm;

      if (!payout_method || !['paypal', 'ach'].includes(payout_method)) {
        throw new Error('Invalid payout method. Must be "paypal" or "ach"');
      }

      if (payout_method === 'paypal') {
        if (!paypal_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paypal_email)) {
          throw new Error('Valid PayPal email is required');
        }
      }

      if (payout_method === 'ach') {
        if (!bank_name || !bank_account_holder_name || !bank_account_number || !bank_routing_number) {
          throw new Error('All bank details are required for ACH payments');
        }

        // Validate routing number (9 digits)
        if (!/^\d{9}$/.test(bank_routing_number)) {
          throw new Error('Routing number must be 9 digits');
        }

        // Validate account number (4-17 digits)
        if (!/^\d{4,17}$/.test(bank_account_number)) {
          throw new Error('Account number must be 4-17 digits');
        }
      }

      // Get affiliate record
      const { data: affiliate } = await supabase
        .from('affiliates')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!affiliate) {
        throw new Error('Affiliate not found');
      }

      // Check if preferences already exist
      const { data: existing } = await supabase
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
        // Note: Bank account/routing numbers need to be encrypted server-side
        // For now, we'll store them as-is and rely on RLS for security
        // TODO: Move to edge function with encryption
        bank_account_number: payout_method === 'ach' ? bank_account_number : '',
        bank_routing_number: payout_method === 'ach' ? bank_routing_number : '',
        bank_account_type: payout_method === 'ach' ? preferencesForm.bank_account_type : null,
        updated_at: new Date().toISOString(),
      };

      if (existing) {
        // Update existing preferences
        const { error: updateError } = await supabase
          .from('payout_preferences')
          .update(preferencesData)
          .eq('id', existing.id);

        if (updateError) throw updateError;
      } else {
        // Create new preferences
        const { error: insertError } = await supabase
          .from('payout_preferences')
          .insert(preferencesData);

        if (insertError) throw insertError;
      }

      alert('Payout preferences saved successfully!');
      loadPayoutPreferences();
    } catch (error: any) {
      alert('Failed to save preferences: ' + error.message);
    } finally {
      setSavingPreferences(false);
    }
  };

  const referralUrl = affiliate
    ? `${process.env.NEXT_PUBLIC_APP_URL || window.location.origin}/ref/${affiliate.referral_code}`
    : '';

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (!affiliate) {
    // Check subscription status to show appropriate message
    const needsSubscription = hasSubscription === false;
    
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 py-4 px-3">
          <div className="max-w-2xl mx-auto">
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-lg p-4 border border-teal-100 dark:border-gray-700">
              <div className="text-center">
                <div className="w-10 h-10 mx-auto mb-2 bg-gradient-to-br from-teal-500 via-cyan-500 to-blue-500 rounded-full flex items-center justify-center shadow-md">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <h1 className="text-lg sm:text-xl font-bold mb-2 bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 bg-clip-text text-transparent">
                  Affiliate Program
                </h1>
                {needsSubscription ? (
                  <>
                    <p className="text-sm text-gray-700 dark:text-gray-300 mb-3">
                      You need an active subscription to become an affiliate.
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-4">
                      Subscribe to SmileScore and automatically become an affiliate. Start earning commissions by sharing your unique referral link!
                    </p>
                    <a
                      href="/pricing"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg hover:from-teal-700 hover:to-cyan-700 font-semibold text-sm shadow-md hover:shadow-lg transition-all duration-200"
                    >
                      Subscribe Now
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </a>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-gray-700 dark:text-gray-300 mb-3">
                      Setting up your affiliate account...
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-4">
                      Please refresh the page in a moment. If this message persists, contact support.
                    </p>
                    <button
                      onClick={() => window.location.reload()}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg hover:from-teal-700 hover:to-cyan-700 font-semibold text-sm shadow-md hover:shadow-lg transition-all duration-200"
                    >
                      Refresh Page
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <Navigation />
        <div className="pt-2 pb-4 px-3">
          <div className="max-w-6xl mx-auto">
            <h1 className="text-lg sm:text-xl font-bold mb-3 bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 bg-clip-text text-transparent">
              Affiliate Dashboard
            </h1>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-md p-2.5 border border-teal-100 dark:border-gray-700">
              <h3 className="text-xs font-semibold mb-1 text-gray-600 dark:text-gray-400">Total Referrals</h3>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100">{stats?.total_referrals || 0}</p>
            </div>
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-md p-2.5 border border-teal-100 dark:border-gray-700">
              <h3 className="text-xs font-semibold mb-1 text-gray-600 dark:text-gray-400">Active Referrals</h3>
              <p className="text-xl sm:text-2xl font-bold text-teal-600 dark:text-teal-400">{stats?.active_referrals || 0}</p>
            </div>
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-md p-2.5 border border-teal-100 dark:border-gray-700">
              <h3 className="text-xs font-semibold mb-1 text-gray-600 dark:text-gray-400">Total Earnings</h3>
              <p className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">${(stats?.total_earnings || 0).toFixed(2)}</p>
            </div>
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-md p-2.5 border border-teal-100 dark:border-gray-700">
              <h3 className="text-xs font-semibold mb-1 text-gray-600 dark:text-gray-400">Pending Earnings</h3>
              <p className="text-xl sm:text-2xl font-bold text-cyan-600 dark:text-cyan-400">${(stats?.pending_earnings || 0).toFixed(2)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-md p-3 border border-teal-100 dark:border-gray-700">
              <h2 className="text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Your Referral Link</h2>
              <div className="flex gap-1.5 mb-2">
                <input
                  type="text"
                  value={referralUrl}
                  readOnly
                  className="flex-1 px-2 py-1.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(referralUrl);
                    alert('Copied to clipboard!');
                  }}
                  className="px-3 py-1.5 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg hover:from-teal-700 hover:to-cyan-700 font-semibold text-xs shadow-md hover:shadow-lg transition-all duration-200"
                >
                  Copy
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-600 dark:text-gray-400">Commission Rate:</span>
                <span className="text-xs font-bold text-teal-600 dark:text-teal-400">{affiliate.commission_rate}%</span>
                <span className="text-xs text-gray-600 dark:text-gray-400">(Tier: {affiliate.tier})</span>
              </div>
            </div>

            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-md p-3 border border-teal-100 dark:border-gray-700">
              <h2 className="text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">QR Code</h2>
              <div className="flex flex-col items-center">
                <div className="bg-white dark:bg-gray-700 p-2 rounded-lg border-2 border-gray-200 dark:border-gray-600 mb-2">
                  <QRCodeSVG
                    value={referralUrl}
                    size={120}
                    level="H"
                    includeMargin={true}
                  />
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-400 text-center mb-2">
                  Scan to share your referral link
                </p>
                <button
                  onClick={() => {
                    const svg = document.querySelector('svg[data-testid="qr-code"]');
                    if (svg) {
                      const svgData = new XMLSerializer().serializeToString(svg);
                      const canvas = document.createElement('canvas');
                      const ctx = canvas.getContext('2d');
                      const img = new Image();
                      img.onload = () => {
                        canvas.width = img.width;
                        canvas.height = img.height;
                        ctx?.drawImage(img, 0, 0);
                        canvas.toBlob((blob) => {
                          if (blob) {
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'referral-qr-code.png';
                            a.click();
                            URL.revokeObjectURL(url);
                          }
                        });
                      };
                      img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
                    }
                  }}
                  className="px-3 py-1.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-xs font-semibold transition-colors"
                >
                  Download QR Code
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-md p-3 border border-teal-100 dark:border-gray-700">
            <h2 className="text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Commission Tiers</h2>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between p-2 bg-emerald-50 dark:bg-emerald-900/30 rounded-lg border-l-4 border-emerald-500">
                <div>
                  <span className="text-xs font-semibold text-gray-900 dark:text-gray-100">Base: 20%</span>
                  <p className="text-[10px] text-gray-600 dark:text-gray-400">0-9 active referrals</p>
                </div>
              </div>
              <div className="flex items-center justify-between p-2 bg-teal-50 dark:bg-teal-900/30 rounded-lg border-l-4 border-teal-500">
                <div>
                  <span className="text-xs font-semibold text-gray-900 dark:text-gray-100">Tier 1: 25%</span>
                  <p className="text-[10px] text-gray-600 dark:text-gray-400">10-49 active referrals</p>
                </div>
              </div>
              <div className="flex items-center justify-between p-2 bg-cyan-50 dark:bg-cyan-900/30 rounded-lg border-l-4 border-cyan-500">
                <div>
                  <span className="text-xs font-semibold text-gray-900 dark:text-gray-100">Tier 2: 30%</span>
                  <p className="text-[10px] text-gray-600 dark:text-gray-400">50+ active referrals</p>
                </div>
              </div>
            </div>
          </div>

          {/* Payout Settings Section */}
          <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-lg shadow-md p-3 border border-teal-100 dark:border-gray-700">
            <h2 className="text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Payout Settings</h2>
            <p className="text-xs text-gray-600 dark:text-gray-400 mb-3">
              Configure how you'd like to receive your affiliate payouts.
            </p>
            <form onSubmit={handleSavePreferences} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Payout Method <span className="text-red-500">*</span>
                </label>
                <select
                  value={preferencesForm.payout_method}
                  onChange={(e) => setPreferencesForm({ ...preferencesForm, payout_method: e.target.value as 'paypal' | 'ach' })}
                  className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-teal-500 dark:focus:ring-teal-400 focus:border-transparent"
                  required
                >
                  <option value="paypal">PayPal</option>
                  <option value="ach">ACH / Bank Transfer</option>
                </select>
              </div>

              {preferencesForm.payout_method === 'paypal' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    PayPal Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={preferencesForm.paypal_email}
                    onChange={(e) => setPreferencesForm({ ...preferencesForm, paypal_email: e.target.value })}
                    placeholder="your.email@example.com"
                    className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-teal-500 dark:focus:ring-teal-400 focus:border-transparent"
                    required
                  />
                </div>
              )}

              {preferencesForm.payout_method === 'ach' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Bank Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={preferencesForm.bank_name}
                      onChange={(e) => setPreferencesForm({ ...preferencesForm, bank_name: e.target.value })}
                      placeholder="Bank of America"
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-teal-500 dark:focus:ring-teal-400 focus:border-transparent"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Account Holder Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={preferencesForm.bank_account_holder_name}
                      onChange={(e) => setPreferencesForm({ ...preferencesForm, bank_account_holder_name: e.target.value })}
                      placeholder="John Doe"
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-teal-500 dark:focus:ring-teal-400 focus:border-transparent"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Routing Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={preferencesForm.bank_routing_number}
                      onChange={(e) => setPreferencesForm({ ...preferencesForm, bank_routing_number: e.target.value.replace(/\D/g, '') })}
                      placeholder="123456789"
                      maxLength={9}
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-teal-500 dark:focus:ring-teal-400 focus:border-transparent"
                      required
                    />
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">9 digits</p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Account Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={preferencesForm.bank_account_number}
                      onChange={(e) => setPreferencesForm({ ...preferencesForm, bank_account_number: e.target.value.replace(/\D/g, '') })}
                      placeholder="1234567890"
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-teal-500 dark:focus:ring-teal-400 focus:border-transparent"
                      required
                    />
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">4-17 digits</p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Account Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={preferencesForm.bank_account_type}
                      onChange={(e) => setPreferencesForm({ ...preferencesForm, bank_account_type: e.target.value as 'checking' | 'savings' })}
                      className="w-full px-2 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-teal-500 dark:focus:ring-teal-400 focus:border-transparent"
                      required
                    >
                      <option value="checking">Checking</option>
                      <option value="savings">Savings</option>
                    </select>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={savingPreferences}
                className="w-full px-3 py-1.5 bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-lg hover:from-teal-700 hover:to-cyan-700 font-semibold text-xs shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingPreferences ? 'Saving...' : 'Save Payout Settings'}
              </button>
            </form>
          </div>

          {/* Admin Payout Management Section */}
          {isAdmin && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/30 backdrop-blur-sm rounded-lg shadow-md p-3 border-2 border-blue-200 dark:border-blue-700">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Admin: Payout Management</h2>
                <span className="px-2 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded">ADMIN</span>
              </div>
              <p className="text-xs text-gray-700 dark:text-gray-300 mb-3">
                Process manual payouts for affiliates with pending earnings.
              </p>
              <a
                href="/admin/payouts"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 font-semibold text-xs shadow-md hover:shadow-lg transition-all duration-200"
              >
                Manage Payouts
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </a>
            </div>
          )}

          {/* Payout Information for Regular Users */}
          {!isAdmin && stats && stats.pending_earnings > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/30 backdrop-blur-sm rounded-lg shadow-md p-3 border border-amber-200 dark:border-amber-700">
              <h2 className="text-sm font-semibold mb-2 text-gray-900 dark:text-gray-100">Payout Information</h2>
              <p className="text-xs text-gray-700 dark:text-gray-300 mb-2">
                You have <span className="font-bold text-amber-700 dark:text-amber-400">${stats.pending_earnings.toFixed(2)}</span> in pending earnings.
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Payouts are processed manually by our team. You'll receive a notification via email when your payout is processed.
              </p>
            </div>
          )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

