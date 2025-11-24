'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Calendar, TrendingUp, TrendingDown, X, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Analysis = {
  id: string;
  score: number;
  created_at: string;
  photo_url: string;
  summary: {
    what_looks_good: string[];
    needs_attention: string[];
    concerns: string[];
  };
  recommendations: {
    daily_routines: string[];
    weekly_routines: string[];
  };
};

export default function ComparePage() {
  const { user } = useAuth();
  const supabase = createClient();
  const router = useRouter();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadAnalyses();
    }
  }, [user]);

  const loadAnalyses = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('analyses')
      .select('id, score, created_at, photo_url, summary, recommendations')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (data) {
      setAnalyses(data);
    }
    setLoading(false);
  };

  const toggleSelection = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((i) => i !== id));
    } else if (selectedIds.length < 2) {
      setSelectedIds([...selectedIds, id]);
    } else {
      // Replace the first selected with the new one
      setSelectedIds([selectedIds[1], id]);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600 bg-green-100';
    if (score >= 50) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getScoreBg = (score: number) => {
    if (score >= 70) return 'bg-gradient-to-br from-green-400 to-green-600';
    if (score >= 50) return 'bg-gradient-to-br from-yellow-400 to-yellow-600';
    return 'bg-gradient-to-br from-red-400 to-red-600';
  };

  const selectedAnalyses = analyses.filter((a) => selectedIds.includes(a.id));
  const scoreDiff =
    selectedAnalyses.length === 2
      ? selectedAnalyses[0].score - selectedAnalyses[1].score
      : null;
  const daysDiff =
    selectedAnalyses.length === 2
      ? Math.floor(
          (new Date(selectedAnalyses[0].created_at).getTime() -
            new Date(selectedAnalyses[1].created_at).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : null;

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading analyses...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <SubscriptionGate>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <Link
              href="/dashboard/analyses"
              className="inline-flex items-center text-blue-600 hover:text-blue-700 mb-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Analyses
            </Link>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
              Compare Analyses
            </h1>
            <p className="text-gray-600">Select up to 2 analyses to compare side-by-side</p>
          </div>

          {selectedAnalyses.length === 2 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8"
            >
              <Card className="bg-gradient-to-r from-blue-500 to-purple-600 text-white p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-semibold mb-2">Comparison Summary</h3>
                    <div className="flex items-center gap-4">
                      <div>
                        <span className="text-sm opacity-90">Score Change:</span>
                        <span className="text-2xl font-bold ml-2">
                          {scoreDiff !== null && scoreDiff > 0 && '+'}
                          {scoreDiff}
                        </span>
                      </div>
                      {daysDiff !== null && (
                        <div>
                          <span className="text-sm opacity-90">Time Period:</span>
                          <span className="text-2xl font-bold ml-2">{daysDiff} days</span>
                        </div>
                      )}
                    </div>
                  </div>
                  {scoreDiff !== null && (
                    <div className="text-right">
                      {scoreDiff > 0 ? (
                        <Badge variant="success" size="lg" className="bg-white/20 text-white border-white/30">
                          <TrendingUp className="w-4 h-4 mr-1" />
                          Improved
                        </Badge>
                      ) : scoreDiff < 0 ? (
                        <Badge variant="error" size="lg" className="bg-white/20 text-white border-white/30">
                          <TrendingDown className="w-4 h-4 mr-1" />
                          Declined
                        </Badge>
                      ) : (
                        <Badge variant="default" size="lg" className="bg-white/20 text-white border-white/30">
                          No Change
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            </motion.div>
          )}

          {selectedAnalyses.length === 2 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              {selectedAnalyses.map((analysis, index) => (
                <motion.div
                  key={analysis.id}
                  initial={{ opacity: 0, x: index === 0 ? -20 : 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <Card className="h-full">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center text-gray-500 text-sm">
                        <Calendar className="w-4 h-4 mr-1" />
                        {new Date(analysis.created_at).toLocaleDateString()}
                      </div>
                      <button
                        onClick={() => toggleSelection(analysis.id)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className={`${getScoreBg(analysis.score)} text-white p-8 rounded-lg mb-6 text-center`}>
                      <div className="text-6xl font-bold mb-2">{analysis.score}</div>
                      <p className="text-lg opacity-90">out of 100</p>
                    </div>

                    {analysis.photo_url && (
                      <div className="mb-6">
                        <img
                          src={analysis.photo_url}
                          alt="Analysis photo"
                          className="w-full rounded-lg border border-gray-200"
                        />
                      </div>
                    )}

                    <div className="space-y-4">
                      {analysis.summary.what_looks_good.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-green-700 mb-2">What Looks Good</h4>
                          <ul className="space-y-1">
                            {analysis.summary.what_looks_good.map((item, i) => (
                              <li key={i} className="text-sm text-gray-600 flex items-start">
                                <span className="text-green-500 mr-2">✓</span>
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {analysis.summary.needs_attention.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-yellow-700 mb-2">Needs Attention</h4>
                          <ul className="space-y-1">
                            {analysis.summary.needs_attention.map((item, i) => (
                              <li key={i} className="text-sm text-gray-600 flex items-start">
                                <span className="text-yellow-500 mr-2">⚠</span>
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {analysis.summary.concerns && analysis.summary.concerns.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-red-700 mb-2">Concerns</h4>
                          <ul className="space-y-1">
                            {analysis.summary.concerns.map((item, i) => (
                              <li key={i} className="text-sm text-gray-600 flex items-start">
                                <span className="text-red-500 mr-2">!</span>
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {analysis.recommendations && (
                        <div>
                          <h4 className="font-semibold text-blue-700 mb-2">Recommendations</h4>
                          {analysis.recommendations.daily_routines &&
                            analysis.recommendations.daily_routines.length > 0 && (
                              <div className="mb-2">
                                <p className="text-xs font-semibold text-gray-500 mb-1">Daily:</p>
                                <ul className="space-y-1">
                                  {analysis.recommendations.daily_routines.map((item, i) => (
                                    <li key={i} className="text-sm text-gray-600">• {item}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          {analysis.recommendations.weekly_routines &&
                            analysis.recommendations.weekly_routines.length > 0 && (
                              <div>
                                <p className="text-xs font-semibold text-gray-500 mb-1">Weekly:</p>
                                <ul className="space-y-1">
                                  {analysis.recommendations.weekly_routines.map((item, i) => (
                                    <li key={i} className="text-sm text-gray-600">• {item}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                        </div>
                      )}
                    </div>

                    <div className="mt-6 pt-6 border-t border-gray-200">
                      <Link
                        href={`/dashboard/analyses/${analysis.id}`}
                        className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                      >
                        View Full Details →
                      </Link>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="mb-8">
              <p className="text-gray-600 mb-4">
                {selectedAnalyses.length === 0
                  ? 'Select 2 analyses to compare'
                  : 'Select 1 more analysis to compare'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {analyses.map((analysis) => {
              const isSelected = selectedIds.includes(analysis.id);
              return (
                <motion.div
                  key={analysis.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() => toggleSelection(analysis.id)}
                  className={`cursor-pointer transition-all ${
                    isSelected
                      ? 'ring-4 ring-blue-500 ring-offset-2'
                      : 'hover:scale-105'
                  }`}
                >
                  <Card hover className="h-full">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center text-gray-500 text-xs">
                        <Calendar className="w-3 h-3 mr-1" />
                        {new Date(analysis.created_at).toLocaleDateString()}
                      </div>
                      {isSelected && (
                        <Badge variant="success" size="sm">
                          Selected
                        </Badge>
                      )}
                    </div>
                    <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full ${getScoreColor(analysis.score)} mb-3`}>
                      <span className="text-2xl font-bold">{analysis.score}</span>
                    </div>
                    <p className="text-xs text-gray-600 line-clamp-2">
                      {analysis.summary.what_looks_good[0] || 'No summary available'}
                    </p>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {analyses.length === 0 && (
            <Card className="text-center py-12">
              <p className="text-gray-500 text-lg mb-4">No analyses found</p>
              <Link
                href="/dashboard/analysis"
                className="inline-block px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all"
              >
                Take Your First Analysis
              </Link>
            </Card>
          )}
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

