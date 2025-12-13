'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { AdminProtectedRoute } from '@/components/auth/AdminProtectedRoute';
import Link from 'next/link';

type Affiliate = {
  id: string;
  user_id: string;
  referral_code: string;
  profile: {
    name: string | null;
    email: string | null;
  };
  pending_earnings: number;
};

type Payout = {
  id: string;
  affiliate_id: string;
  amount: number;
  method: string;
  status: string;
  notes: string | null;
  created_at: string;
  affiliate: {
    profile: {
      name: string | null;
      email: string | null;
    };
  };
};

export default function AdminPayoutsPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [selectedAffiliate, setSelectedAffiliate] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('paypal');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [affiliatePreferences, setAffiliatePreferences] = useState<any>(null);

  useEffect(() => {
    if (user) {
      checkAdmin();
      loadData();
    }
  }, [user]);

  useEffect(() => {
    if (selectedAffiliate) {
      loadAffiliatePreferences(selectedAffiliate);
    } else {
      setAffiliatePreferences(null);
      setMethod('paypal');
    }
  }, [selectedAffiliate]);

  const checkAdmin = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .single();
    setIsAdmin(data?.is_admin || false);
  };

  const loadData = async () => {
    // Load affiliates with pending earnings
    const { data: affiliatesData } = await supabase
      .from('affiliates')
      .select('*, profile:profiles(name, email)')
      .eq('is_active', true);

    if (affiliatesData) {
      const affiliatesWithEarnings = await Promise.all(
        affiliatesData.map(async (affiliate) => {
          const { data: commissions } = await supabase
            .from('commissions')
            .select('amount')
            .eq('affiliate_id', affiliate.id)
            .eq('status', 'pending');

          const pendingEarnings =
            commissions?.reduce((sum, c) => sum + c.amount, 0) || 0;

          return {
            ...affiliate,
            profile: affiliate.profile as any,
            pending_earnings: pendingEarnings,
          };
        })
      );
      setAffiliates(affiliatesWithEarnings.filter((a) => a.pending_earnings > 0));
    }

    // Load payout history
    const { data: payoutsData } = await supabase
      .from('payouts')
      .select('*, affiliate:affiliates(profile:profiles(name, email))')
      .order('created_at', { ascending: false })
      .limit(50);

    if (payoutsData) {
      setPayouts(payoutsData as any);
    }
    setLoading(false);
  };

  const loadAffiliatePreferences = async (affiliateId: string) => {
    try {
      // Use admin client to fetch preferences
      const { data: preferences } = await supabase
        .from('payout_preferences')
        .select('*')
        .eq('affiliate_id', affiliateId)
        .single();

      if (preferences) {
        // Decrypt sensitive data
        const { decryptSensitiveData } = await import('@/lib/utils/encryption');
        const decrypted = {
          ...preferences,
          bank_account_number: preferences.bank_account_number
            ? decryptSensitiveData(preferences.bank_account_number)
            : null,
          bank_routing_number: preferences.bank_routing_number
            ? decryptSensitiveData(preferences.bank_routing_number)
            : null,
        };
        setAffiliatePreferences(decrypted);
        setMethod(decrypted.payout_method);
      } else {
        setAffiliatePreferences(null);
      }
    } catch (error) {
      console.error('Error loading affiliate preferences:', error);
      setAffiliatePreferences(null);
    }
  };

  const handleCreatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAffiliate || !amount || !user) return;

    setSubmitting(true);
    try {
      const payoutAmount = parseFloat(amount);

      // Create payout via API route (handles email sending)
      const response = await fetch('/api/admin/payouts/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          affiliate_id: selectedAffiliate,
          amount: payoutAmount,
          method,
          notes,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create payout');
      }

      // Reset form
      setSelectedAffiliate('');
      setAmount('');
      setMethod('paypal');
      setNotes('');
      loadData();
      alert('Payout created successfully');
    } catch (error: any) {
      alert('Failed to create payout: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <AdminProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400 mx-auto"></div>
            <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">Loading...</p>
          </div>
        </div>
      </AdminProtectedRoute>
    );
  }

  const selectedAffiliateData = affiliates.find((a) => a.id === selectedAffiliate);
  const maxAmount = selectedAffiliateData?.pending_earnings || 0;

  return (
    <AdminProtectedRoute>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-2 px-3 sm:px-4">
        <div className="max-w-7xl mx-auto">
          <div className="mb-2">
            <Link href="/admin" className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 mb-0.5 inline-block">
              ← Back
            </Link>
            <h1 className="text-base font-bold text-gray-900 dark:text-gray-100">Manual Payout Management</h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Create Payout Form */}
            <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-3 border border-gray-200 dark:border-gray-700">
              <h2 className="text-xs font-semibold mb-2 text-gray-900 dark:text-gray-100">Create Payout</h2>
              <form onSubmit={handleCreatePayout} className="space-y-2">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                    Affiliate
                  </label>
                  <select
                    value={selectedAffiliate}
                    onChange={(e) => setSelectedAffiliate(e.target.value)}
                    className="w-full px-1.5 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent"
                    required
                  >
                    <option value="">Select affiliate</option>
                    {affiliates.map((affiliate) => (
                      <option key={affiliate.id} value={affiliate.id}>
                        {affiliate.profile.name || affiliate.profile.email} - $
                        {affiliate.pending_earnings.toFixed(2)} pending
                      </option>
                    ))}
                  </select>
                </div>

                {selectedAffiliate && (
                  <div className="bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded p-1.5">
                    <p className="text-xs text-blue-800 dark:text-blue-200">
                      Available: ${maxAmount.toFixed(2)}
                    </p>
                  </div>
                )}

                {affiliatePreferences && (
                  <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded p-2">
                    <p className="text-xs font-semibold text-green-800 dark:text-green-200 mb-1">
                      Affiliate Preferred Method: {affiliatePreferences.payout_method.toUpperCase()}
                    </p>
                    {affiliatePreferences.payout_method === 'paypal' && affiliatePreferences.paypal_email && (
                      <p className="text-xs text-green-700 dark:text-green-300">
                        PayPal: {affiliatePreferences.paypal_email}
                      </p>
                    )}
                    {affiliatePreferences.payout_method === 'ach' && (
                      <div className="text-xs text-green-700 dark:text-green-300 space-y-0.5">
                        {affiliatePreferences.bank_name && (
                          <p>Bank: {affiliatePreferences.bank_name}</p>
                        )}
                        {affiliatePreferences.bank_account_holder_name && (
                          <p>Account Holder: {affiliatePreferences.bank_account_holder_name}</p>
                        )}
                        {affiliatePreferences.bank_account_number && (
                          <p>Account: ****{affiliatePreferences.bank_account_number.slice(-4)}</p>
                        )}
                        {affiliatePreferences.bank_routing_number && (
                          <p>Routing: ****{affiliatePreferences.bank_routing_number.slice(-4)}</p>
                        )}
                        {affiliatePreferences.bank_account_type && (
                          <p>Type: {affiliatePreferences.bank_account_type}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                    Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={maxAmount}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-1.5 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                    Payment Method
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="w-full px-1.5 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent"
                    required
                  >
                    <option value="paypal">PayPal</option>
                    <option value="ach">ACH</option>
                    <option value="manual">Manual</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-0.5">
                    Notes (optional)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-1.5 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent"
                    rows={2}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-2 py-1 text-xs bg-blue-600 dark:bg-blue-500 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed font-semibold transition-colors"
                >
                  {submitting ? 'Creating...' : 'Create Payout'}
                </button>
              </form>
            </div>

            {/* Payout History */}
            <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-3 border border-gray-200 dark:border-gray-700">
              <h2 className="text-xs font-semibold mb-2 text-gray-900 dark:text-gray-100">Recent Payouts</h2>
              <div className="space-y-1.5 max-h-80 overflow-y-auto">
                {payouts.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400">No payouts yet</p>
                ) : (
                  payouts.map((payout) => (
                    <div key={payout.id} className="border-b border-gray-200 dark:border-gray-700 pb-2 last:border-b-0">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-xs font-medium text-gray-900 dark:text-gray-100">
                            {payout.affiliate.profile.name || payout.affiliate.profile.email}
                          </p>
                          <p className="text-xs text-gray-600 dark:text-gray-400">
                            {payout.method} • {new Date(payout.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-semibold text-gray-900 dark:text-gray-100">${payout.amount.toFixed(2)}</p>
                          <p className="text-xs text-gray-600 dark:text-gray-400 capitalize">{payout.status}</p>
                        </div>
                      </div>
                      {payout.notes && (
                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">{payout.notes}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminProtectedRoute>
  );
}

