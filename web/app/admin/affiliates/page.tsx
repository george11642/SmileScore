'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

type Affiliate = {
  id: string;
  user_id: string;
  referral_code: string;
  tier: string;
  commission_rate: number;
  is_active: boolean;
  profile: {
    name: string | null;
    email: string | null;
  };
  stats: {
    total_referrals: number;
    active_referrals: number;
    total_earnings: number;
    pending_earnings: number;
  };
};

export default function AdminAffiliatesPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (user) {
      checkAdmin();
      loadAffiliates();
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

  const loadAffiliates = async () => {
    const { data } = await supabase
      .from('affiliates')
      .select('*, profile:profiles(name, email)')
      .order('created_at', { ascending: false });

    if (data) {
      // Load stats for each affiliate
      const affiliatesWithStats = await Promise.all(
        data.map(async (affiliate) => {
          const { data: referrals } = await supabase
            .from('referrals')
            .select('id, is_converted, is_fraudulent')
            .eq('affiliate_id', affiliate.id);

          const { data: commissions } = await supabase
            .from('commissions')
            .select('amount, status')
            .eq('affiliate_id', affiliate.id);

          const totalReferrals = referrals?.length || 0;
          const activeReferrals =
            referrals?.filter((r) => r.is_converted && !r.is_fraudulent).length || 0;
          const totalEarnings =
            commissions?.filter((c) => c.status === 'paid').reduce((sum, c) => sum + c.amount, 0) ||
            0;
          const pendingEarnings =
            commissions?.filter((c) => c.status === 'pending').reduce((sum, c) => sum + c.amount, 0) ||
            0;

          return {
            ...affiliate,
            profile: affiliate.profile as any,
            stats: {
              total_referrals: totalReferrals,
              active_referrals: activeReferrals,
              total_earnings: totalEarnings,
              pending_earnings: pendingEarnings,
            },
          };
        })
      );
      setAffiliates(affiliatesWithStats);
    }
    setLoading(false);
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

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-6">
            <h1 className="text-3xl font-bold">Affiliate Management</h1>
            <Link href="/admin" className="text-blue-600 hover:text-blue-500 mt-2 inline-block">
              ← Back to Admin
            </Link>
          </div>

          <div className="bg-white shadow rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Affiliate
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Referral Code
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Tier
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Referrals
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Earnings
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {affiliates.map((affiliate) => (
                  <tr key={affiliate.id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {affiliate.profile.name || 'N/A'}
                        </div>
                        <div className="text-sm text-gray-500">{affiliate.profile.email}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {affiliate.referral_code}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {affiliate.tier} ({affiliate.commission_rate}%)
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {affiliate.stats.active_referrals} / {affiliate.stats.total_referrals}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      ${affiliate.stats.total_earnings.toFixed(2)} / $
                      {affiliate.stats.pending_earnings.toFixed(2)} pending
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <Link
                        href={`/admin/affiliates/${affiliate.id}`}
                        className="text-blue-600 hover:text-blue-500"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

