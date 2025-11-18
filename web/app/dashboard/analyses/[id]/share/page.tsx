'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { createClient } from '@/lib/supabase/client';
import { ShareCard } from '@/components/share/ShareCard';

export default function SharePage() {
  const params = useParams();
  const supabase = createClient();
  const [analysis, setAnalysis] = useState<any>(null);
  const [previousAnalysis, setPreviousAnalysis] = useState<any>(null);
  const [referralUrl, setReferralUrl] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params.id) {
      loadData();
    }
  }, [params.id]);

  const loadData = async () => {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return;

    // Load analysis
    const { data: analysisData } = await supabase
      .from('analyses')
      .select('*')
      .eq('id', params.id)
      .eq('user_id', user.user.id)
      .single();

    if (analysisData) {
      setAnalysis(analysisData);

      // Load previous analysis
      const { data: prevData } = await supabase
        .from('analyses')
        .select('score, created_at')
        .eq('user_id', user.user.id)
        .lt('created_at', analysisData.created_at)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (prevData) {
        setPreviousAnalysis(prevData);
      }

      // Get referral URL
      const { data: affiliate } = await supabase
        .from('affiliates')
        .select('referral_code')
        .eq('user_id', user.user.id)
        .single();

      const refUrl = affiliate
        ? `${window.location.origin}/pricing?ref=${affiliate.referral_code}`
        : `${window.location.origin}/pricing`;
      setReferralUrl(refUrl);
    }
    setLoading(false);
  };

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

  if (!analysis) {
    return null;
  }

  const daysDiff = previousAnalysis
    ? Math.floor(
        (new Date(analysis.created_at).getTime() -
          new Date(previousAnalysis.created_at).getTime()) /
          (1000 * 60 * 60 * 24)
      )
    : undefined;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-3xl font-bold mb-6">Share Your Progress</h1>
          <ShareCard
            analysisId={analysis.id}
            score={analysis.score}
            previousScore={previousAnalysis?.score}
            daysDiff={daysDiff}
            referralUrl={referralUrl}
          />
        </div>
      </div>
    </ProtectedRoute>
  );
}

