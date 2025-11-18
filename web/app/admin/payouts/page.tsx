'use client';

import { useState, useEffect } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';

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

  useEffect(() => {
    if (user) {
      checkAdmin();
      loadData();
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

  const handleCreatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAffiliate || !amount || !user) return;

    setSubmitting(true);
    try {
      const payoutAmount = parseFloat(amount);

      // Create payout record
      const { error: payoutError } = await supabase.from('payouts').insert({
        affiliate_id: selectedAffiliate,
        amount: payoutAmount,
        method,
        status: 'pending',
        notes,
        processed_by: user.id,
      });

      if (payoutError) throw payoutError;

      // Update commissions to paid
      const { data: commissions } = await supabase
        .from('commissions')
        .select('id, amount')
        .eq('affiliate_id', selectedAffiliate)
        .eq('status', 'pending')
        .order('created_at', { ascending: true });

      if (commissions) {
        let remaining = payoutAmount;
        for (const commission of commissions) {
          if (remaining <= 0) break;
          const updateAmount = Math.min(remaining, commission.amount);
          await supabase
            .from('commissions')
            .update({ status: 'paid' })
            .eq('id', commission.id);
          remaining -= updateAmount;
        }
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

  if (!isAdmin) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Access Denied</h1>
            <p className="text-gray-600">You must be an admin to access this page.</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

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

  const selectedAffiliateData = affiliates.find((a) => a.id === selectedAffiliate);
  const maxAmount = selectedAffiliateData?.pending_earnings || 0;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold mb-6">Manual Payout Management</h1>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Create Payout Form */}
            <div className="bg-white shadow rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4">Create Payout</h2>
              <form onSubmit={handleCreatePayout} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Affiliate
                  </label>
                  <select
                    value={selectedAffiliate}
                    onChange={(e) => setSelectedAffiliate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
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
                  <div className="bg-blue-50 border border-blue-200 rounded p-3">
                    <p className="text-sm text-blue-800">
                      Available: ${maxAmount.toFixed(2)}
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={maxAmount}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    required
                  >
                    <option value="paypal">PayPal</option>
                    <option value="ach">ACH</option>
                    <option value="manual">Manual</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes (optional)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    rows={3}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Payout'}
                </button>
              </form>
            </div>

            {/* Payout History */}
            <div className="bg-white shadow rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4">Recent Payouts</h2>
              <div className="space-y-3">
                {payouts.length === 0 ? (
                  <p className="text-gray-500">No payouts yet</p>
                ) : (
                  payouts.map((payout) => (
                    <div key={payout.id} className="border-b border-gray-200 pb-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">
                            {payout.affiliate.profile.name || payout.affiliate.profile.email}
                          </p>
                          <p className="text-sm text-gray-600">
                            {payout.method} • {new Date(payout.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">${payout.amount.toFixed(2)}</p>
                          <p className="text-sm text-gray-600 capitalize">{payout.status}</p>
                        </div>
                      </div>
                      {payout.notes && (
                        <p className="text-sm text-gray-500 mt-1">{payout.notes}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

