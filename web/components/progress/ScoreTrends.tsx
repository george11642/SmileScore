'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import dynamic from 'next/dynamic';

const LineChart = dynamic(() => import('recharts').then((mod) => mod.LineChart), { ssr: false });
const Line = dynamic(() => import('recharts').then((mod) => mod.Line), { ssr: false });
const XAxis = dynamic(() => import('recharts').then((mod) => mod.XAxis), { ssr: false });
const YAxis = dynamic(() => import('recharts').then((mod) => mod.YAxis), { ssr: false });
const CartesianGrid = dynamic(() => import('recharts').then((mod) => mod.CartesianGrid), { ssr: false });
const Tooltip = dynamic(() => import('recharts').then((mod) => mod.Tooltip), { ssr: false });
const ResponsiveContainer = dynamic(() => import('recharts').then((mod) => mod.ResponsiveContainer), { ssr: false });
const ReferenceLine = dynamic(() => import('recharts').then((mod) => mod.ReferenceLine), { ssr: false });

type ScoreData = {
  date: string;
  score: number;
  trend?: 'improving' | 'declining' | 'stable';
};

export function ScoreTrends() {
  const { user } = useAuth();
  const supabase = createClient();
  const [scoreData, setScoreData] = useState<ScoreData[]>([]);
  const [trend, setTrend] = useState<'improving' | 'declining' | 'stable'>('stable');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    const { data: analyses } = await supabase
      .from('analyses')
      .select('score, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (analyses && analyses.length > 0) {
      const formatted = analyses.map((a, index) => {
        const prevScore = index > 0 ? analyses[index - 1].score : a.score;
        let trend: 'improving' | 'declining' | 'stable' = 'stable';
        if (a.score > prevScore + 2) trend = 'improving';
        else if (a.score < prevScore - 2) trend = 'declining';

        return {
          date: new Date(a.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          score: a.score,
          trend,
        };
      });

      setScoreData(formatted);

      // Calculate overall trend
      if (formatted.length >= 2) {
        const firstHalf = formatted.slice(0, Math.floor(formatted.length / 2));
        const secondHalf = formatted.slice(Math.floor(formatted.length / 2));
        const firstAvg = firstHalf.reduce((sum, d) => sum + d.score, 0) / firstHalf.length;
        const secondAvg = secondHalf.reduce((sum, d) => sum + d.score, 0) / secondHalf.length;
        const change = secondAvg - firstAvg;

        if (change > 2) setTrend('improving');
        else if (change < -2) setTrend('declining');
        else setTrend('stable');
      }
    }

    setLoading(false);
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Loading trends...</div>;
  }

  if (scoreData.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>No data available</p>
        <p className="text-sm mt-2">Take some analyses to see your score trends</p>
      </div>
    );
  }

  const avgScore = scoreData.reduce((sum, d) => sum + d.score, 0) / scoreData.length;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600">Overall Trend</p>
          <p className={`text-2xl font-bold ${
            trend === 'improving' ? 'text-green-600' :
            trend === 'declining' ? 'text-red-600' :
            'text-gray-600'
          }`}>
            {trend === 'improving' ? '↗ Improving' :
             trend === 'declining' ? '↘ Declining' :
             '→ Stable'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-600">Average Score</p>
          <p className="text-2xl font-bold text-gray-900">{Math.round(avgScore)}</p>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={scoreData}>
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
          <ReferenceLine y={avgScore} stroke="#9ca3af" strokeDasharray="5 5" label="Average" />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#667eea"
            strokeWidth={2}
            dot={{ fill: '#667eea', r: 4 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

