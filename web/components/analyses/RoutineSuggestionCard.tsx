'use client';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, TrendingDown, Sparkles, Settings } from 'lucide-react';
import Link from 'next/link';
import type { RoutineSuggestion } from '@/lib/routines/routineSuggestionEngine';

type RoutineSuggestionCardProps = {
  suggestion: RoutineSuggestion;
  onAction?: () => void;
  actionLoading?: boolean;
};

export function RoutineSuggestionCard({
  suggestion,
  onAction,
  actionLoading = false,
}: RoutineSuggestionCardProps) {
  const getIcon = () => {
    switch (suggestion.type) {
      case 'first_analysis':
        return <Sparkles className="w-6 h-6 text-blue-600" />;
      case 'new_concern':
        return <AlertTriangle className="w-6 h-6 text-orange-600" />;
      case 'declining_trend':
        return <TrendingDown className="w-6 h-6 text-red-600" />;
      case 'low_health':
        return <AlertTriangle className="w-6 h-6 text-yellow-600" />;
      default:
        return <CheckCircle2 className="w-6 h-6 text-green-600" />;
    }
  };

  const getCardStyle = () => {
    switch (suggestion.type) {
      case 'first_analysis':
        return 'bg-gradient-to-br from-blue-50 to-purple-50 border-blue-200';
      case 'new_concern':
        return 'bg-orange-50 border-orange-200';
      case 'declining_trend':
        return 'bg-red-50 border-red-200';
      case 'low_health':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-green-50 border-green-200';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className={getCardStyle()}>
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 mt-1">{getIcon()}</div>
          <div className="flex-1">
            <p className="text-gray-900 font-medium mb-2">{suggestion.message}</p>
            {suggestion.reason && (
              <p className="text-sm text-gray-600 mb-4">{suggestion.reason}</p>
            )}
            {suggestion.concerns && suggestion.concerns.length > 0 && (
              <div className="mb-4">
                <p className="text-sm font-medium text-gray-700 mb-2">New concerns detected:</p>
                <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                  {suggestion.concerns.map((concern, idx) => (
                    <li key={idx}>{concern}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-wrap gap-3 mt-4">
              {suggestion.showAction && onAction && (
                <Button
                  onClick={onAction}
                  disabled={actionLoading}
                  className="bg-gradient-to-r from-blue-600 to-purple-600"
                >
                  {actionLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2 inline-block"></div>
                      Processing...
                    </>
                  ) : (
                    suggestion.actionLabel || 'Update Routine'
                  )}
                </Button>
              )}
              <Link href="/dashboard/routines">
                <Button variant="outline" className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Manage Routines
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

