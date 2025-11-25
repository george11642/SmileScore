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
import { Calendar, TrendingUp, TrendingDown, Minus } from 'lucide-react';

type Analysis = {
  id: string;
  score: number;
  created_at: string;
  summary: {
    what_looks_good: string[];
    needs_attention: string[];
  };
};

export default function AnalysesPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'recent' | 'high' | 'low'>('all');

  useEffect(() => {
    if (user) {
      loadAnalyses();
    }
  }, [user, filter]);

  const loadAnalyses = async () => {
    if (!user) return;

    let query = supabase
      .from('analyses')
      .select('id, score, created_at, summary')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (filter === 'recent') {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      query = query.gte('created_at', thirtyDaysAgo.toISOString());
    } else if (filter === 'high') {
      query = query.gte('score', 70);
    } else if (filter === 'low') {
      query = query.lt('score', 50);
    }

    const { data } = await query;
    if (data) {
      setAnalyses(data);
    }
    setLoading(false);
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600 bg-green-100';
    if (score >= 50) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getScoreChange = (currentIndex: number) => {
    if (currentIndex === analyses.length - 1 || analyses.length < 2) return null;
    const current = analyses[currentIndex].score;
    const previous = analyses[currentIndex + 1].score;
    const change = current - previous;
    return change;
  };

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
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
                Analysis History
              </h1>
              <p className="text-gray-600">View all your past oral hygiene analyses</p>
            </div>
            <Link
              href="/dashboard/analyses/compare"
              className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all"
            >
              Compare Analyses
            </Link>
          </div>

          {/* Filters */}
          <div className="mb-6 flex flex-wrap gap-2">
            {(['all', 'recent', 'high', 'low'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  filter === f
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                    : 'bg-white text-gray-700 hover:bg-gray-100'
                }`}
              >
                {f === 'all' && 'All Analyses'}
                {f === 'recent' && 'Last 30 Days'}
                {f === 'high' && 'High Scores (70+)'}
                {f === 'low' && 'Low Scores (<50)'}
              </button>
            ))}
          </div>

          {analyses.length === 0 ? (
            <Card className="text-center py-12">
              <p className="text-gray-500 text-lg mb-4">No analyses found</p>
              <Link
                href="/dashboard/analysis"
                className="inline-block px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all"
              >
                Take Your First Analysis
              </Link>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {analyses.map((analysis, index) => {
                const change = getScoreChange(index);
                return (
                  <motion.div
                    key={analysis.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                      <Link href={`/dashboard/analyses/${analysis.id}`}>
                      <Card hover className="h-full relative overflow-hidden group transition-all duration-300 hover:shadow-xl border-0 ring-1 ring-gray-200 hover:ring-2 hover:ring-blue-500/20">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-purple-500 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
                        
                        <div className="flex items-start justify-between mb-6">
                          <div className="flex flex-col">
                            <div className="flex items-center text-gray-500 text-sm font-medium mb-1">
                              <Calendar className="w-4 h-4 mr-1.5 text-blue-500" />
                              {new Date(analysis.created_at).toLocaleDateString(undefined, { 
                                weekday: 'short', 
                                month: 'short', 
                                day: 'numeric' 
                              })}
                            </div>
                            <span className="text-xs text-gray-400">
                              {new Date(analysis.created_at).toLocaleTimeString(undefined, {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                          </div>
                          
                          {change !== null && (
                            <div className="flex items-center">
                              {change > 0 && (
                                <Badge variant="success" size="sm" className="shadow-sm">
                                  <TrendingUp className="w-3 h-3 mr-1" />
                                  +{change}
                                </Badge>
                              )}
                              {change < 0 && (
                                <Badge variant="error" size="sm" className="shadow-sm">
                                  <TrendingDown className="w-3 h-3 mr-1" />
                                  {change}
                                </Badge>
                              )}
                              {change === 0 && (
                                <Badge variant="default" size="sm" className="shadow-sm bg-gray-100 text-gray-600">
                                  <Minus className="w-3 h-3 mr-1" />
                                  No Change
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-6 mb-6">
                          <div className={`relative inline-flex items-center justify-center w-24 h-24 rounded-2xl shadow-inner ${getScoreColor(analysis.score).replace('bg-', 'bg-opacity-10 bg-')}`}>
                            <div className={`absolute inset-0 rounded-2xl opacity-20 ${getScoreColor(analysis.score).split(' ')[1]}`}></div>
                            <span className={`text-4xl font-black tracking-tight ${getScoreColor(analysis.score).split(' ')[0]}`}>
                              {analysis.score}
                            </span>
                          </div>
                          
                          <div className="flex-1 space-y-3">
                            {analysis.summary.what_looks_good.length > 0 && (
                              <div className="flex items-start gap-2">
                                <div className="mt-1 w-1.5 h-1.5 rounded-full bg-green-500 flex-shrink-0" />
                                <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                                  <span className="font-medium text-gray-900">Good:</span> {analysis.summary.what_looks_good[0]}
                                </p>
                              </div>
                            )}
                            {analysis.summary.needs_attention.length > 0 && (
                              <div className="flex items-start gap-2">
                                <div className="mt-1 w-1.5 h-1.5 rounded-full bg-amber-500 flex-shrink-0" />
                                <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                                  <span className="font-medium text-gray-900">Improve:</span> {analysis.summary.needs_attention[0]}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-auto pt-4 border-t border-gray-100 flex justify-between items-center">
                          <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                            Analysis Report
                          </span>
                          <p className="text-sm text-blue-600 font-semibold flex items-center group-hover:translate-x-1 transition-transform">
                            View Full Details 
                            <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </p>
                        </div>
                      </Card>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

