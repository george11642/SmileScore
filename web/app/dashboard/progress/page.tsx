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
import { TrendingUp } from 'lucide-react';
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

type ScoreData = {
  date: string;
  score: number;
};

type CompletionData = {
  date: string;
  completion: number;
};

export default function ProgressPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [scoreData, setScoreData] = useState<ScoreData[]>([]);
  const [completionData, setCompletionData] = useState<CompletionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user, timeRange]);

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
      .select('score, created_at')
      .eq('user_id', user.id)
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: true });

    if (analyses) {
      const formatted = analyses.map((a) => ({
        date: new Date(a.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        score: a.score,
      }));
      setScoreData(formatted);
    }

    // Load habit completion data
    const { data: habits } = await supabase
      .from('habit_logs')
      .select('date, routine_template_id')
      .eq('user_id', user.id)
      .gte('date', startDate.toISOString().split('T')[0]);

    const { data: routines } = await supabase
      .from('user_routines')
      .select('routine_template_id')
      .eq('user_id', user.id)
      .eq('is_active', true);

    const totalTasksPerDay = (routines?.length || 0) * 5; // Approximate

    const completionByDate: Record<string, number> = {};
    habits?.forEach((h) => {
      if (!completionByDate[h.date]) {
        completionByDate[h.date] = 0;
      }
      completionByDate[h.date]++;
    });

    const formattedCompletion = Object.entries(completionByDate)
      .map(([date, count]) => ({
        date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        completion: totalTasksPerDay > 0 ? Math.round((count / totalTasksPerDay) * 100) : 0,
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    setCompletionData(formattedCompletion);
    setLoading(false);
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading progress...</p>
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
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
              Your Progress
            </h1>
            <p className="text-gray-600">Track your improvement over time</p>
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

          <div className="mb-6">
            <Link href="/dashboard/progress/insights">
              <Card hover className="bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200 cursor-pointer">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 flex items-center">
                      Advanced Progress Insights
                      <Badge variant="info" size="sm" className="ml-2 bg-purple-600 text-white">
                        ⭐ Pro
                      </Badge>
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      Get habit correlation analysis, personalized insights, and photo comparisons
                    </p>
                  </div>
                  <TrendingUp className="w-6 h-6 text-purple-600" />
                </div>
              </Card>
            </Link>
          </div>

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
                        <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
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
                        fill="url(#colorScore)"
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

            {/* Routine Completion */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card>
                <h2 className="text-2xl font-bold text-gray-900 mb-6">Routine Completion</h2>
                {completionData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={completionData}>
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
                      <Bar dataKey="completion" fill="#10b981" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    <p>No data available</p>
                    <p className="text-sm mt-2">Complete habits to see your progress</p>
                  </div>
                )}
              </Card>
            </motion.div>
          </div>
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

