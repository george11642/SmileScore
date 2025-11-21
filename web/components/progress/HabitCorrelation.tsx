'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { calculateHabitCorrelation, HabitCorrelationResult } from '@/lib/analysis/habitCorrelation';
import { Badge } from '@/components/ui/Badge';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export function HabitCorrelation() {
  const { user } = useAuth();
  const [correlations, setCorrelations] = useState<HabitCorrelationResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadCorrelations();
    }
  }, [user]);

  const loadCorrelations = async () => {
    if (!user) return;

    try {
      const results = await calculateHabitCorrelation(user.id);
      setCorrelations(results);
    } catch (error) {
      console.error('Error calculating habit correlation:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Analyzing habits...</div>;
  }

  if (correlations.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>No correlation data available</p>
        <p className="text-sm mt-2">Complete habits and take analyses to see correlations</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600 mb-4">
        See which habits have the most impact on your scores
      </p>
      {correlations.slice(0, 5).map((correlation, index) => (
        <div
          key={correlation.habit}
          className="border border-gray-200 rounded-lg p-4"
        >
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-semibold text-gray-900">{correlation.habit}</h4>
                <Badge
                  variant={correlation.impact === 'high' ? 'danger' : correlation.impact === 'medium' ? 'info' : 'default'}
                  size="sm"
                >
                  {correlation.impact === 'high' ? 'High Impact' :
                   correlation.impact === 'medium' ? 'Medium Impact' :
                   'Low Impact'}
                </Badge>
              </div>
              <p className="text-sm text-gray-600">{correlation.description}</p>
            </div>
            <div className="ml-4">
              {correlation.correlation > 0.1 ? (
                <TrendingUp className="w-5 h-5 text-green-600" />
              ) : correlation.correlation < -0.1 ? (
                <TrendingDown className="w-5 h-5 text-red-600" />
              ) : (
                <Minus className="w-5 h-5 text-gray-400" />
              )}
            </div>
          </div>
          <div className="mt-2">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full ${
                  correlation.correlation > 0 ? 'bg-green-500' : 'bg-red-500'
                }`}
                style={{
                  width: `${Math.abs(correlation.correlation) * 100}%`,
                }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Correlation: {correlation.correlation > 0 ? '+' : ''}
              {correlation.correlation.toFixed(2)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

