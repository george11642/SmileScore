'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';

// Dynamically import charts to reduce initial bundle size
const LineChart = dynamic(() => import('recharts').then((mod) => mod.LineChart), { ssr: false });
const Line = dynamic(() => import('recharts').then((mod) => mod.Line), { ssr: false });
const AreaChart = dynamic(() => import('recharts').then((mod) => mod.AreaChart), { ssr: false });
const Area = dynamic(() => import('recharts').then((mod) => mod.Area), { ssr: false });
const XAxis = dynamic(() => import('recharts').then((mod) => mod.XAxis), { ssr: false });
const YAxis = dynamic(() => import('recharts').then((mod) => mod.YAxis), { ssr: false });
const CartesianGrid = dynamic(() => import('recharts').then((mod) => mod.CartesianGrid), { ssr: false });
const Tooltip = dynamic(() => import('recharts').then((mod) => mod.Tooltip), { ssr: false });
const ResponsiveContainer = dynamic(() => import('recharts').then((mod) => mod.ResponsiveContainer), { ssr: false });
const BarChart = dynamic(() => import('recharts').then((mod) => mod.BarChart), { ssr: false });
const Bar = dynamic(() => import('recharts').then((mod) => mod.Bar), { ssr: false });
const RadarChart = dynamic(() => import('recharts').then((mod) => mod.RadarChart), { ssr: false });
const PolarGrid = dynamic(() => import('recharts').then((mod) => mod.PolarGrid), { ssr: false });
const PolarAngleAxis = dynamic(() => import('recharts').then((mod) => mod.PolarAngleAxis), { ssr: false });
const PolarRadiusAxis = dynamic(() => import('recharts').then((mod) => mod.PolarRadiusAxis), { ssr: false });
const Radar = dynamic(() => import('recharts').then((mod) => mod.Radar), { ssr: false });
const PieChart = dynamic(() => import('recharts').then((mod) => mod.PieChart), { ssr: false });
const Pie = dynamic(() => import('recharts').then((mod) => mod.Pie), { ssr: false });
const Cell = dynamic(() => import('recharts').then((mod) => mod.Cell), { ssr: false });
import { TrendingUp, TrendingDown, Target, Award, Calendar } from 'lucide-react';
import Link from 'next/link';

type ScoreData = {
  date: string;
  score: number;
};

type TrendAnalysis = {
  trend: 'improving' | 'declining' | 'stable';
  change: number;
  period: string;
  insights: string[];
};

type CategoryBreakdown = {
  category: string;
  score: number;
  trend: number;
};

export default function ProAnalyticsPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [scoreData, setScoreData] = useState<ScoreData[]>([]);
  const [trendAnalysis, setTrendAnalysis] = useState<TrendAnalysis | null>(null);
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryBreakdown[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      loadSubscriptionTier();
      loadData();
    }
  }, [user, timeRange]);

  const loadSubscriptionTier = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('subscriptions')
      .select('tier')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();
    if (data) {
      setSubscriptionTier(data.tier);
    }
  };

  const loadData = async () => {
    if (!user) return;

    const daysAgo = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      'all': 365,
    }[timeRange];

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysAgo);

    // Load analyses
    const { data: analyses } = await supabase
      .from('analyses')
      .select('score, summary, created_at')
      .eq('user_id', user.id)
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: true });

    if (analyses && analyses.length > 0) {
      const formatted = analyses.map((a) => ({
        date: new Date(a.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        score: a.score,
      }));
      setScoreData(formatted);

      // Calculate trend analysis
      if (analyses.length >= 2) {
        const firstHalf = analyses.slice(0, Math.floor(analyses.length / 2));
        const secondHalf = analyses.slice(Math.floor(analyses.length / 2));
        const firstAvg = firstHalf.reduce((sum, a) => sum + a.score, 0) / firstHalf.length;
        const secondAvg = secondHalf.reduce((sum, a) => sum + a.score, 0) / secondHalf.length;
        const change = secondAvg - firstAvg;
        
        const insights: string[] = [];
        if (change > 5) {
          insights.push('Your oral hygiene is improving significantly');
          insights.push('Keep up the great work with your routines');
        } else if (change < -5) {
          insights.push('Your scores have declined recently');
          insights.push('Consider reviewing your daily habits');
        } else {
          insights.push('Your scores are relatively stable');
          insights.push('Small improvements can make a big difference');
        }

        setTrendAnalysis({
          trend: change > 2 ? 'improving' : change < -2 ? 'declining' : 'stable',
          change: Math.round(change * 10) / 10,
          period: `${timeRange}`,
          insights,
        });
      }

      // Category breakdown (simulated from summary data)
      const latest = analyses[analyses.length - 1];
      const previous = analyses.length > 1 ? analyses[analyses.length - 2] : null;
      
      if (latest.summary && typeof latest.summary === 'object') {
        const summary = latest.summary as any;
        const categories: CategoryBreakdown[] = [
          {
            category: 'Overall Cleanliness',
            score: latest.score,
            trend: previous ? latest.score - previous.score : 0,
          },
          {
            category: 'Positive Aspects',
            score: summary.what_looks_good?.length ? Math.min(100, summary.what_looks_good.length * 20) : 50,
            trend: 0,
          },
          {
            category: 'Areas for Improvement',
            score: summary.needs_attention?.length ? Math.max(0, 100 - summary.needs_attention.length * 15) : 80,
            trend: 0,
          },
        ];
        setCategoryBreakdown(categories);
      }
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading analytics...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <SubscriptionGate requiredTier="pro">
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
                    Pro Analytics
                  </h1>
                  <p className="text-gray-600">Detailed insights and trends for your oral hygiene journey</p>
                </div>
                <Badge variant="info" size="lg" className="bg-gradient-to-r from-purple-500 to-purple-600 text-white">
                  ⭐ Pro Feature
                </Badge>
              </div>
            </div>

            {/* Time Range Selector */}
            <div className="mb-6 flex gap-2">
              {(['7d', '30d', '90d', 'all'] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    timeRange === range
                      ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg'
                      : 'bg-white text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {range === '7d' && 'Last 7 Days'}
                  {range === '30d' && 'Last 30 Days'}
                  {range === '90d' && 'Last 90 Days'}
                  {range === 'all' && 'All Time'}
                </button>
              ))}
            </div>

            {/* Trend Analysis Card */}
            {trendAnalysis && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6"
              >
                <Card className={`${
                  trendAnalysis.trend === 'improving' ? 'bg-gradient-to-br from-green-50 to-green-100 border-green-200' :
                  trendAnalysis.trend === 'declining' ? 'bg-gradient-to-br from-red-50 to-red-100 border-red-200' :
                  'bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200'
                }`}>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center mb-4">
                        {trendAnalysis.trend === 'improving' ? (
                          <TrendingUp className="w-8 h-8 text-green-600 mr-3" />
                        ) : trendAnalysis.trend === 'declining' ? (
                          <TrendingDown className="w-8 h-8 text-red-600 mr-3" />
                        ) : (
                          <Target className="w-8 h-8 text-blue-600 mr-3" />
                        )}
                        <h2 className="text-2xl font-bold text-gray-900">
                          {trendAnalysis.trend === 'improving' ? 'Improving Trend' :
                           trendAnalysis.trend === 'declining' ? 'Declining Trend' :
                           'Stable Trend'}
                        </h2>
                      </div>
                      <p className="text-lg font-semibold text-gray-800 mb-2">
                        Average change: {trendAnalysis.change > 0 ? '+' : ''}{trendAnalysis.change} points
                      </p>
                      <ul className="space-y-2">
                        {trendAnalysis.insights.map((insight, index) => (
                          <li key={index} className="flex items-start text-gray-700">
                            <span className="mr-2">•</span>
                            <span>{insight}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Score Over Time */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Card>
                  <h2 className="text-2xl font-bold text-gray-900 mb-6">Score Over Time</h2>
                  {scoreData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <AreaChart data={scoreData}>
                        <defs>
                          <linearGradient id="colorScorePro" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#667eea" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="#764ba2" stopOpacity={0.1} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis dataKey="date" stroke="#6b7280" />
                        <YAxis domain={[0, 100]} stroke="#6b7280" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#fff',
                            border: '1px solid #e5e7eb',
                            borderRadius: '8px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="score"
                          stroke="#667eea"
                          strokeWidth={2}
                          fill="url(#colorScorePro)"
                        />
                        <Line
                          type="monotone"
                          dataKey="score"
                          stroke="#764ba2"
                          strokeWidth={2}
                          dot={{ fill: '#667eea', r: 4 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="text-center py-12 text-gray-500">
                      <p>No data available</p>
                      <p className="text-sm mt-2">Take some analyses to see your progress</p>
                    </div>
                  )}
                </Card>
              </motion.div>

              {/* Category Breakdown */}
              {categoryBreakdown.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <Card>
                    <h2 className="text-2xl font-bold text-gray-900 mb-6">Category Breakdown</h2>
                    <ResponsiveContainer width="100%" height={300}>
                      <RadarChart data={categoryBreakdown}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="category" />
                        <PolarRadiusAxis angle={90} domain={[0, 100]} />
                        <Radar
                          name="Score"
                          dataKey="score"
                          stroke="#667eea"
                          fill="#667eea"
                          fillOpacity={0.6}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </Card>
                </motion.div>
              )}
            </div>

            {/* Upgrade Prompt for Non-Pro Users */}
            {subscriptionTier !== 'pro' && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6"
              >
                <Card className="bg-gradient-to-r from-purple-500 to-purple-600 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xl font-bold mb-2">Unlock Pro Analytics</h3>
                      <p className="opacity-90">
                        Get detailed insights, trend analysis, and personalized recommendations
                      </p>
                    </div>
                    <Link href="/pricing">
                      <button className="px-6 py-3 bg-white text-purple-600 rounded-lg font-semibold hover:bg-gray-100 transition-colors">
                        Upgrade to Pro
                      </button>
                    </Link>
                  </div>
                </Card>
              </motion.div>
            )}
          </div>
        </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

