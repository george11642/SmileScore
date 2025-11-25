'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { generatePreVisitSummary } from '@/lib/dentist/preVisitPrep';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ClipboardList, Download, CheckCircle2 } from 'lucide-react';

type PreVisitSummary = {
  recentScores: Array<{ date: string; score: number }>;
  trends: string[];
  questions: string[];
  habits: string[];
};

export function PreVisitChecklist() {
  const { user } = useAuth();
  const supabase = createClient();
  const [summary, setSummary] = useState<PreVisitSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadSummary();
    }
  }, [user]);

  const loadSummary = async () => {
    if (!user) return;

    try {
      const data = await generatePreVisitSummary(user.id);
      setSummary(data);
    } catch (error) {
      console.error('Error generating summary:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <div className="text-center py-12 text-gray-500">Generating checklist...</div>
      </Card>
    );
  }

  if (!summary) {
    return (
      <Card>
        <div className="text-center py-12 text-gray-500">
          <p>Unable to generate pre-visit checklist</p>
          <p className="text-sm mt-2">Complete some analyses and habits first</p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2 flex items-center">
            <ClipboardList className="w-6 h-6 mr-2 text-blue-600" />
            Pre-Visit Preparation
          </h2>
          <p className="text-gray-600">
            Summary of your recent progress and questions to discuss with your dentist
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Recent Scores</h3>
          <div className="space-y-2">
            {summary.recentScores.map((score, index) => (
              <div key={index} className="flex items-center justify-between">
                <span className="text-sm text-gray-700">{score.date}</span>
                <Badge className={score.score >= 70 ? 'bg-green-600' : score.score >= 50 ? 'bg-yellow-600' : 'bg-red-600'}>
                  {score.score}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        {summary.trends.length > 0 && (
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Trends & Insights</h3>
            <ul className="space-y-2">
              {summary.trends.map((trend, index) => (
                <li key={index} className="flex items-start text-sm text-gray-700">
                  <CheckCircle2 className="w-4 h-4 mr-2 mt-0.5 text-green-600 flex-shrink-0" />
                  <span>{trend}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {summary.questions.length > 0 && (
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Questions to Ask</h3>
            <ul className="space-y-2">
              {summary.questions.map((question, index) => (
                <li key={index} className="flex items-start text-sm text-gray-700">
                  <span className="mr-2 text-blue-600">•</span>
                  <span>{question}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {summary.habits.length > 0 && (
          <div>
            <h3 className="font-semibold text-gray-900 mb-3">Current Habits</h3>
            <ul className="space-y-1">
              {summary.habits.map((habit, index) => (
                <li key={index} className="text-sm text-gray-700">• {habit}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-4 border-t">
          <Button
            onClick={() => {
              const text = JSON.stringify(summary, null, 2);
              const blob = new Blob([text], { type: 'text/plain' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `pre-visit-checklist-${new Date().toISOString().split('T')[0]}.txt`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            variant="outline"
          >
            <Download className="w-4 h-4 mr-2" />
            Download Checklist
          </Button>
        </div>
      </div>
    </Card>
  );
}

