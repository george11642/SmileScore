'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { AdminProtectedRoute } from '@/components/auth/AdminProtectedRoute';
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

  return (
    <AdminProtectedRoute>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="mb-3">
            <Link href="/admin" className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 mb-1 inline-block">
              ← Back to Admin
            </Link>
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Affiliate Management</h1>
          </div>

          <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Affiliate
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Referral Code
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Tier
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Referrals
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Earnings
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {affiliates.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-3 text-center text-xs text-gray-500 dark:text-gray-400">
                      No affiliates found
                    </td>
                  </tr>
                ) : (
                  affiliates.map((affiliate) => (
                    <tr key={affiliate.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div>
                          <div className="text-xs font-medium text-gray-900 dark:text-gray-100">
                            {affiliate.profile.name || 'N/A'}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">{affiliate.profile.email}</div>
                        </div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-gray-100 font-mono">
                        {affiliate.referral_code}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-gray-100">
                        <span className="px-1.5 py-0.5 text-xs font-semibold rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200">
                          {affiliate.tier} ({affiliate.commission_rate}%)
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-gray-100">
                        <span className="font-semibold text-green-600 dark:text-green-400">{affiliate.stats.active_referrals}</span>
                        <span className="text-gray-500 dark:text-gray-400"> / {affiliate.stats.total_referrals}</span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-gray-900 dark:text-gray-100">
                        <div>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">${affiliate.stats.total_earnings.toFixed(2)}</span>
                          <span className="text-gray-500 dark:text-gray-400"> / $</span>
                          <span className="text-cyan-600 dark:text-cyan-400">{affiliate.stats.pending_earnings.toFixed(2)}</span>
                          <span className="text-gray-500 dark:text-gray-400 text-xs"> pending</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminProtectedRoute>
  );
}

