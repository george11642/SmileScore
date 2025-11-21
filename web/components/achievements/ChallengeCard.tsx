'use client';

import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { CheckCircle2, Calendar } from 'lucide-react';

type Challenge = {
  id: string;
  name: string;
  description: string;
  challenge_type: string;
  start_date: string;
  end_date: string;
  progress?: any;
  completed_at?: string;
};

type ChallengeCardProps = {
  challenge: Challenge;
};

export function ChallengeCard({ challenge }: ChallengeCardProps) {
  const isCompleted = !!challenge.completed_at;
  const progressPercent = challenge.progress?.percent || 0;

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <Card className={isCompleted ? 'bg-green-50 border-green-200' : ''}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-semibold text-gray-900">{challenge.name}</h4>
            {isCompleted && <CheckCircle2 className="w-5 h-5 text-green-600" />}
          </div>
          <p className="text-sm text-gray-600 mb-2">{challenge.description}</p>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Calendar className="w-4 h-4" />
            <span>
              {formatDate(challenge.start_date)} - {formatDate(challenge.end_date)}
            </span>
          </div>
        </div>
        <Badge size="sm" variant={isCompleted ? 'default' : 'outline'}>
          {challenge.challenge_type}
        </Badge>
      </div>
      {!isCompleted && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-gray-600">Progress</span>
            <span className="text-xs font-semibold text-gray-900">{progressPercent}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}
    </Card>
  );
}

