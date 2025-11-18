'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';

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

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    // Load affiliate record
    const { data: affiliateData } = await supabase
      .from('affiliates')
      .select('*')
      .eq('user_id', user.id)
      .single();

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

  const referralUrl = affiliate
    ? `${process.env.NEXT_PUBLIC_APP_URL || window.location.origin}/pricing?ref=${affiliate.referral_code}`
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
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center">
            <h1 className="text-3xl font-bold mb-4">Affiliate Program</h1>
            <p className="text-gray-600 mb-6">
              You need an active subscription to become an affiliate.
            </p>
            <a
              href="/pricing"
              className="inline-block px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Subscribe Now
            </a>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold mb-6">Affiliate Dashboard</h1>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-2">Total Referrals</h3>
              <p className="text-3xl font-bold">{stats?.total_referrals || 0}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-2">Active Referrals</h3>
              <p className="text-3xl font-bold">{stats?.active_referrals || 0}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-2">Total Earnings</h3>
              <p className="text-3xl font-bold">${(stats?.total_earnings || 0).toFixed(2)}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-2">Pending Earnings</h3>
              <p className="text-3xl font-bold">${(stats?.pending_earnings || 0).toFixed(2)}</p>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4">Your Referral Link</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={referralUrl}
                readOnly
                className="flex-1 px-4 py-2 border border-gray-300 rounded-md"
              />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(referralUrl);
                  alert('Copied to clipboard!');
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Copy
              </button>
            </div>
            <p className="mt-2 text-sm text-gray-600">
              Commission Rate: {affiliate.commission_rate}% (Tier: {affiliate.tier})
            </p>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Commission Tiers</h2>
            <ul className="space-y-2">
              <li>Base: 20% (0-9 active referrals)</li>
              <li>Tier 1: 25% (10-49 active referrals)</li>
              <li>Tier 2: 30% (50+ active referrals)</li>
            </ul>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

