'use client';

import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Star, TrendingUp } from 'lucide-react';

type PointsDisplayProps = {
  points: number;
  level: number;
};

export function PointsDisplay({ points, level }: PointsDisplayProps) {
  const pointsForNextLevel = level * 1000;
  const progress = (points % 1000) / 1000;

  return (
    <Card className="bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-200">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-4 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full">
            <Star className="w-8 h-8 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Level {level}</h2>
            <p className="text-gray-600 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              {points.toLocaleString()} points
            </p>
          </div>
        </div>
        <div className="flex-1 max-w-xs ml-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">Progress to Level {level + 1}</span>
            <span className="text-sm font-semibold text-gray-900">
              {Math.round(progress * 100)}%
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="bg-gradient-to-r from-yellow-400 to-orange-500 h-3 rounded-full transition-all duration-300"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {pointsForNextLevel - points} points to next level
          </p>
        </div>
      </div>
    </Card>
  );
}

