'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { motion } from 'framer-motion';
import { Calendar, Image as ImageIcon, TrendingUp, ArrowLeft, ArrowRight } from 'lucide-react';

type AnalysisPhoto = {
  id: string;
  photo_url: string;
  photo_storage_path: string;
  score: number;
  created_at: string;
  date: string;
};

type PhotoComparisonProps = {
  selectedAngle?: string;
};

export function PhotoComparison({ selectedAngle }: PhotoComparisonProps) {
  const { user } = useAuth();
  const supabase = createClient();
  const [analyses, setAnalyses] = useState<AnalysisPhoto[]>([]);
  const [selectedAnalyses, setSelectedAnalyses] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'timeline' | 'side-by-side'>('timeline');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadAnalyses();
    }
  }, [user]);

  const loadAnalyses = async () => {
    if (!user) return;

    const { data: analysesData } = await supabase
      .from('analyses')
      .select('id, photo_url, photo_storage_path, score, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (analysesData) {
      const formatted = analysesData.map((a) => ({
        ...a,
        date: new Date(a.created_at).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      }));
      setAnalyses(formatted);
      if (formatted.length >= 2) {
        setSelectedAnalyses([formatted[0].id, formatted[1].id]);
      }
    }

    setLoading(false);
  };

  const toggleAnalysisSelection = (analysisId: string) => {
    if (selectedAnalyses.includes(analysisId)) {
      setSelectedAnalyses(selectedAnalyses.filter((id) => id !== analysisId));
    } else if (selectedAnalyses.length < 2) {
      setSelectedAnalyses([...selectedAnalyses, analysisId]);
    } else {
      setSelectedAnalyses([selectedAnalyses[1], analysisId]);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600 bg-green-50';
    if (score >= 50) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Loading photos...</div>;
  }

  if (analyses.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <ImageIcon className="w-12 h-12 mx-auto mb-4 text-gray-400" />
        <p>No analysis photos available</p>
        <p className="text-sm mt-2">Take some analyses to compare your progress</p>
      </div>
    );
  }

  const selectedData = analyses.filter((a) => selectedAnalyses.includes(a.id));
  const scoreChange =
    selectedData.length === 2
      ? selectedData[0].score - selectedData[1].score
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            variant={viewMode === 'timeline' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('timeline')}
          >
            Timeline View
          </Button>
          <Button
            variant={viewMode === 'side-by-side' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('side-by-side')}
          >
            Side-by-Side
          </Button>
        </div>
        {selectedData.length === 2 && (
          <div className="flex items-center gap-2">
            <Badge
              variant={scoreChange > 0 ? 'default' : scoreChange < 0 ? 'danger' : 'default'}
              size="lg"
            >
              <TrendingUp className="w-4 h-4 mr-1" />
              {scoreChange > 0 ? '+' : ''}
              {scoreChange} points
            </Badge>
          </div>
        )}
      </div>

      {viewMode === 'timeline' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {analyses.map((analysis) => (
              <motion.div
                key={analysis.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`relative cursor-pointer border-2 rounded-lg overflow-hidden transition-all ${
                  selectedAnalyses.includes(analysis.id)
                    ? 'border-blue-500 ring-2 ring-blue-200'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => toggleAnalysisSelection(analysis.id)}
              >
                <div className="aspect-square bg-gray-100 relative">
                  <img
                    src={analysis.photo_url}
                    alt={`Analysis from ${analysis.date}`}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/placeholder-image.png';
                    }}
                  />
                  <div className="absolute top-2 left-2">
                    <Badge className={getScoreColor(analysis.score)} size="sm">
                      {analysis.score}
                    </Badge>
                  </div>
                  <div className="absolute bottom-2 left-2 right-2">
                    <div className="bg-black bg-opacity-50 rounded px-2 py-1">
                      <p className="text-white text-xs">{analysis.date}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
          <p className="text-sm text-gray-600 text-center">
            Click on photos to select them for comparison
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {selectedData.length === 0 ? (
            <div className="col-span-2 text-center py-12 text-gray-500">
              <p>Select two analyses to compare side-by-side</p>
              <p className="text-sm mt-2">Go to Timeline View and click on photos to select them</p>
            </div>
          ) : (
            <>
              {selectedData.map((analysis, index) => (
                <motion.div
                  key={analysis.id}
                  initial={{ opacity: 0, x: index === 0 ? -20 : 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-4"
                >
                  <Card>
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {index === 0 ? 'Recent' : 'Previous'}
                        </h3>
                        <p className="text-sm text-gray-600 flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {analysis.date}
                        </p>
                      </div>
                      <Badge className={getScoreColor(analysis.score)} size="lg">
                        Score: {analysis.score}
                      </Badge>
                    </div>
                    <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                      <img
                        src={analysis.photo_url}
                        alt={`Analysis from ${analysis.date}`}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/placeholder-image.png';
                        }}
                      />
                    </div>
                  </Card>
                </motion.div>
              ))}
              {selectedData.length === 1 && (
                <div className="flex items-center justify-center">
                  <div className="text-center text-gray-500">
                    <p>Select another analysis to compare</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {selectedData.length === 2 && (
        <Card className="bg-gradient-to-br from-blue-50 to-purple-50 border-blue-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Comparison Summary</h3>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600">Time difference:</span>
              <span className="font-medium">
                {Math.round(
                  (new Date(selectedData[0].created_at).getTime() -
                    new Date(selectedData[1].created_at).getTime()) /
                    (1000 * 60 * 60 * 24)
                )}{' '}
                days
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Score change:</span>
              <span
                className={`font-bold ${
                  scoreChange > 0 ? 'text-green-600' : scoreChange < 0 ? 'text-red-600' : 'text-gray-600'
                }`}
              >
                {scoreChange > 0 ? '+' : ''}
                {scoreChange} points
              </span>
            </div>
            {scoreChange > 0 && (
              <p className="text-sm text-green-700 mt-2">
                🎉 Great progress! Your score has improved over this period.
              </p>
            )}
            {scoreChange < 0 && (
              <p className="text-sm text-red-700 mt-2">
                Consider reviewing your daily habits and routines.
              </p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

