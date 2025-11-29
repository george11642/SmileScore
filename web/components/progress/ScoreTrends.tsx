'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import dynamic from 'next/dynamic';
import { Settings, TrendingUp, BarChart3 } from 'lucide-react';

const LineChart = dynamic(() => import('recharts').then((mod) => mod.LineChart), { ssr: false });
const Line = dynamic(() => import('recharts').then((mod) => mod.Line), { ssr: false });
const Area = dynamic(() => import('recharts').then((mod) => mod.Area), { ssr: false });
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

type ChartType = 'line' | 'area';

export function ScoreTrends() {
  const { user } = useAuth();
  const supabase = createClient();
  const [scoreData, setScoreData] = useState<ScoreData[]>([]);
  const [trend, setTrend] = useState<'improving' | 'declining' | 'stable'>('stable');
  const [loading, setLoading] = useState(true);
  
  // Feature toggles
  const [showAverageLine, setShowAverageLine] = useState(true);
  const [showGridLines, setShowGridLines] = useState(true);
  const [showDataPoints, setShowDataPoints] = useState(true);
  const [showTrendIndicators, setShowTrendIndicators] = useState(true);
  const [chartType, setChartType] = useState<ChartType>('line');
  const [showToggles, setShowToggles] = useState(false);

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

      {/* Feature Toggle Controls */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowToggles(!showToggles)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
            aria-label="Toggle chart settings"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
        </div>
        
        {/* Chart Type Toggle */}
        <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setChartType('line')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              chartType === 'line'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <TrendingUp className="w-4 h-4 inline mr-1" />
            Line
          </button>
          <button
            onClick={() => setChartType('area')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              chartType === 'area'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <BarChart3 className="w-4 h-4 inline mr-1" />
            Area
          </button>
        </div>
      </div>

      {/* Toggle Options Panel */}
      {showToggles && (
        <div className="mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showAverageLine}
                onChange={(e) => setShowAverageLine(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Average Line</span>
            </label>
            
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showGridLines}
                onChange={(e) => setShowGridLines(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Grid Lines</span>
            </label>
            
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showDataPoints}
                onChange={(e) => setShowDataPoints(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Data Points</span>
            </label>
            
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showTrendIndicators}
                onChange={(e) => setShowTrendIndicators(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Trend Indicators</span>
            </label>
          </div>
        </div>
      )}

      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={scoreData}>
          {showGridLines && <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />}
          <XAxis dataKey="date" stroke="#6b7280" />
          <YAxis domain={[0, 100]} stroke="#6b7280" />
          <Tooltip
            contentStyle={{
              backgroundColor: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
            }}
          />
          {showAverageLine && (
            <ReferenceLine y={avgScore} stroke="#9ca3af" strokeDasharray="5 5" label="Average" />
          )}
          {chartType === 'area' ? (
            <Area
              type="monotone"
              dataKey="score"
              stroke="#667eea"
              fill="#667eea"
              fillOpacity={0.2}
              strokeWidth={2}
              dot={showDataPoints ? { fill: '#667eea', r: 4 } : false}
              activeDot={showDataPoints ? { r: 6 } : false}
            />
          ) : (
            <Line
              type="monotone"
              dataKey="score"
              stroke="#667eea"
              strokeWidth={2}
              dot={showDataPoints ? { fill: '#667eea', r: 4 } : false}
              activeDot={showDataPoints ? { r: 6 } : false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>

      {/* Trend Indicators */}
      {showTrendIndicators && scoreData.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {scoreData.map((data, index) => {
            if (index === 0 || !data.trend || data.trend === 'stable') return null;
            return (
              <div
                key={index}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                  data.trend === 'improving'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {data.trend === 'improving' ? '↗' : '↘'}
                <span>{data.date}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

