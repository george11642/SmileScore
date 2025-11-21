'use client';

import { Badge } from '@/components/ui/Badge';
import { CheckCircle2, Lock } from 'lucide-react';

type Achievement = {
  id: string;
  name: string;
  description: string;
  badge_icon: string;
  points_value: number;
};

type AchievementBadgeProps = {
  achievement: Achievement;
  earned: boolean;
  earnedAt?: string;
};

export function AchievementBadge({ achievement, earned, earnedAt }: AchievementBadgeProps) {
  return (
    <div
      className={`p-4 border-2 rounded-lg ${
        earned
          ? 'border-yellow-400 bg-gradient-to-br from-yellow-50 to-orange-50'
          : 'border-gray-200 bg-gray-50 opacity-60'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="text-3xl">{achievement.badge_icon}</div>
        {earned ? (
          <CheckCircle2 className="w-5 h-5 text-green-600" />
        ) : (
          <Lock className="w-5 h-5 text-gray-400" />
        )}
      </div>
      <h4 className="font-semibold text-gray-900 text-sm mb-1">{achievement.name}</h4>
      <p className="text-xs text-gray-600 mb-2">{achievement.description}</p>
      <Badge size="sm" variant={earned ? 'default' : 'outline'}>
        {achievement.points_value} pts
      </Badge>
      {earned && earnedAt && (
        <p className="text-xs text-gray-500 mt-2">
          Earned {new Date(earnedAt).toLocaleDateString()}
        </p>
      )}
    </div>
  );
}

