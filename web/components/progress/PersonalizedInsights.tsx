'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { generatePersonalizedInsights, Insight } from '@/lib/analysis/insightsGenerator';
import { Badge } from '@/components/ui/Badge';
import { Lightbulb, AlertCircle, Info } from 'lucide-react';

export function PersonalizedInsights() {
  const { user } = useAuth();
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadInsights();
    }
  }, [user]);

  const loadInsights = async () => {
    if (!user) return;

    try {
      const results = await generatePersonalizedInsights(user.id);
      setInsights(results);
    } catch (error) {
      console.error('Error generating insights:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Generating insights...</div>;
  }

  if (insights.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>No insights available yet</p>
        <p className="text-sm mt-2">Complete more habits and analyses to get personalized insights</p>
      </div>
    );
  }

  const getIcon = (priority: string) => {
    switch (priority) {
      case 'high':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'medium':
        return <Info className="w-5 h-5 text-blue-600" />;
      default:
        return <Lightbulb className="w-5 h-5 text-yellow-600" />;
    }
  };

  return (
    <div className="space-y-4">
      {insights.map((insight, index) => (
        <div
          key={index}
          className={`border rounded-lg p-4 ${
            insight.priority === 'high'
              ? 'border-red-200 bg-red-50'
              : insight.priority === 'medium'
              ? 'border-blue-200 bg-blue-50'
              : 'border-gray-200 bg-gray-50'
          }`}
        >
          <div className="flex items-start gap-3">
            {getIcon(insight.priority)}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-semibold text-gray-900">{insight.title}</h4>
                <Badge
                  variant={insight.priority === 'high' ? 'danger' : insight.priority === 'medium' ? 'info' : 'default'}
                  size="sm"
                >
                  {insight.priority}
                </Badge>
              </div>
              <p className="text-sm text-gray-700 mb-2">{insight.description}</p>
              {insight.recommendation && (
                <p className="text-sm font-medium text-gray-900">
                  💡 {insight.recommendation}
                </p>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

