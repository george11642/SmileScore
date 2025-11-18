'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { createClient } from '@/lib/supabase/client';
import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';
import Link from 'next/link';

type Analysis = {
  id: string;
  photo_url: string;
  score: number;
  summary: {
    what_looks_good: string[];
    needs_attention: string[];
    concerns: string[];
  };
  recommendations: {
    daily_routines: string[];
    weekly_routines: string[];
  };
  created_at: string;
};

export default function AnalysisDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params.id) {
      supabase
        .from('analyses')
        .select('*')
        .eq('id', params.id)
        .single()
        .then(({ data, error }) => {
          if (error) {
            console.error(error);
            router.push('/dashboard');
            return;
          }
          setAnalysis(data);
          setLoading(false);
        });
    }
  }, [params.id, supabase, router]);

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600';
    if (score >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 70) return 'bg-green-100';
    if (score >= 50) return 'bg-yellow-100';
    return 'bg-red-100';
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading analysis...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (!analysis) {
    return null;
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <MedicalDisclaimer className="mb-6" />

          <div className="bg-white shadow rounded-lg overflow-hidden">
            <div className="p-8">
              <Link
                href="/dashboard"
                className="text-blue-600 hover:text-blue-500 mb-4 inline-block"
              >
                ← Back to Dashboard
              </Link>

              <div className="mb-8">
                <img
                  src={analysis.photo_url}
                  alt="Analysis photo"
                  className="w-full rounded-lg border border-gray-300"
                />
              </div>

              <div className={`text-center p-8 rounded-lg mb-8 ${getScoreBgColor(analysis.score)}`}>
                <h2 className="text-4xl font-bold mb-2">Your Score</h2>
                <div className={`text-6xl font-bold ${getScoreColor(analysis.score)}`}>
                  {analysis.score}
                </div>
                <p className="text-gray-600 mt-2">out of 100</p>
              </div>

              {analysis.summary.what_looks_good.length > 0 && (
                <div className="mb-8">
                  <h3 className="text-2xl font-semibold mb-4 text-green-700">What Looks Good</h3>
                  <ul className="list-disc list-inside space-y-2">
                    {analysis.summary.what_looks_good.map((item, index) => (
                      <li key={index} className="text-gray-700">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.summary.needs_attention.length > 0 && (
                <div className="mb-8">
                  <h3 className="text-2xl font-semibold mb-4 text-yellow-700">
                    What to Improve
                  </h3>
                  <ul className="list-disc list-inside space-y-2">
                    {analysis.summary.needs_attention.map((item, index) => (
                      <li key={index} className="text-gray-700">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.summary.concerns.length > 0 && (
                <div className="mb-8 bg-yellow-50 border-l-4 border-yellow-400 p-4">
                  <h3 className="text-xl font-semibold mb-2 text-yellow-800">
                    Consider Discussing with Your Dentist
                  </h3>
                  <ul className="list-disc list-inside space-y-2">
                    {analysis.summary.concerns.map((item, index) => (
                      <li key={index} className="text-yellow-700">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.recommendations && (
                <div className="mb-8">
                  <h3 className="text-2xl font-semibold mb-4">Recommendations</h3>

                  {analysis.recommendations.daily_routines.length > 0 && (
                    <div className="mb-6">
                      <h4 className="text-lg font-semibold mb-2">Daily Routines</h4>
                      <ul className="list-disc list-inside space-y-2">
                        {analysis.recommendations.daily_routines.map((item, index) => (
                          <li key={index} className="text-gray-700">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {analysis.recommendations.weekly_routines.length > 0 && (
                    <div>
                      <h4 className="text-lg font-semibold mb-2">Weekly Routines</h4>
                      <ul className="list-disc list-inside space-y-2">
                        {analysis.recommendations.weekly_routines.map((item, index) => (
                          <li key={index} className="text-gray-700">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-6">
                    <Link
                      href="/dashboard/routines"
                      className="inline-block px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                    >
                      Set Up Routines
                    </Link>
                  </div>
                </div>
              )}

              <MedicalDisclaimer className="mt-8" />
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

