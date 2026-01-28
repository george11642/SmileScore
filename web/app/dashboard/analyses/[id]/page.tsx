'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { createClient } from '@/lib/supabase/client';
import { MedicalDisclaimer } from '@/components/auth/MedicalDisclaimer';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { ArrowLeft, Share2, CheckCircle, AlertCircle, Heart, TrendingUp, Lock, Sparkles } from 'lucide-react';
import { RoutineSuggestionCard } from '@/components/analyses/RoutineSuggestionCard';
import { getRoutineSuggestion, type Analysis as AnalysisType } from '@/lib/routines/routineSuggestionEngine';
import type { RoutineSuggestion } from '@/lib/routines/routineSuggestionEngine';
import { subscribeToAnalysis, unsubscribe, type AnalysisUpdate } from '@/lib/supabase/realtime';

type Photo = {
  url: string;
  storage_path: string;
  angle: string;
};

type Analysis = {
  id: string;
  photo_url: string;
  photo_storage_path?: string;
  photos?: Photo[];
  score: number;
  summary: {
    what_looks_good: string[];
    needs_attention: string[];
    concerns: string[];
  };
  recommendations: {
    daily_routines: string[];
    weekly_routines: string[];
  };
  created_at: string;
  is_locked?: boolean;
};

export default function AnalysisDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [previousAnalysis, setPreviousAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [addingToRoutines, setAddingToRoutines] = useState(false);
  const [routinesAdded, setRoutinesAdded] = useState(false);
  const [routineSuggestion, setRoutineSuggestion] = useState<RoutineSuggestion | null>(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(true);

  useEffect(() => {
    if (params.id) {
      loadAnalysis();
    }
  }, [params.id]);

  // Real-time subscription for analysis status updates
  useEffect(() => {
    if (!params.id || !analysis) return;

    // Subscribe to analysis updates (e.g., status changing from 'processing' to 'completed')
    const channel = subscribeToAnalysis(
      supabase,
      params.id as string,
      (update: AnalysisUpdate) => {
        // Update the analysis state with the new data
        setAnalysis((prev) => {
          if (!prev) return null;
          return { ...prev, ...update };
        });

        // If status changed to 'completed', trigger routine suggestion reload
        if (update.status === 'completed') {
          loadRoutineSuggestion();
        }
      }
    );

    // Cleanup subscription on unmount
    return () => {
      unsubscribe(channel);
    };
  }, [params.id, analysis?.id]);

  useEffect(() => {
    if (analysis) {
      loadRoutineSuggestion();
    }
  }, [analysis]);

  const loadAnalysis = async () => {
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return;

    // Load current analysis
    const { data: analysisData } = await supabase
      .from('analyses')
      .select('*')
      .eq('id', params.id)
      .eq('user_id', user.user.id)
      .single();

    if (analysisData) {
      setAnalysis(analysisData);

      // Load previous analysis for comparison
      const { data: prevData } = await supabase
        .from('analyses')
        .select('*')
        .eq('user_id', user.user.id)
        .lt('created_at', analysisData.created_at)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (prevData) {
        setPreviousAnalysis(prevData);
      }
    }
    setLoading(false);
  };

  const loadRoutineSuggestion = async () => {
    if (!analysis) return;

    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return;

    setLoadingSuggestion(true);
    try {
      // Convert analysis to the format expected by suggestion engine
      const analysisForEngine: AnalysisType = {
        id: analysis.id,
        score: analysis.score,
        created_at: analysis.created_at,
        summary: {
          what_looks_good: analysis.summary.what_looks_good,
          needs_attention: analysis.summary.needs_attention,
          concerns: analysis.summary.concerns,
        },
        recommendations: analysis.recommendations,
      };

      const suggestion = await getRoutineSuggestion(user.user.id, analysisForEngine);
      setRoutineSuggestion(suggestion);
    } catch (error) {
      console.error('Error loading routine suggestion:', error);
    } finally {
      setLoadingSuggestion(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600';
    if (score >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score >= 70) return 'bg-gradient-to-br from-green-400 to-green-600';
    if (score >= 50) return 'bg-gradient-to-br from-yellow-400 to-yellow-600';
    return 'bg-gradient-to-br from-red-400 to-red-600';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 70) return 'Excellent';
    if (score >= 50) return 'Good';
    return 'Needs Improvement';
  };

  const handleAddToRoutines = async () => {
    if (!analysis) return;

    setAddingToRoutines(true);

    try {
      const { data: result, error: routinesError } = await supabase.functions.invoke(
        'routines-generate',
        {
          body: {
            analysisId: analysis.id,
          },
        }
      );

      if (routinesError) {
        throw new Error(routinesError.message || 'Failed to add routines');
      }

      if (!result || !result.success) {
        throw new Error('No response from routines service');
      }

      setRoutinesAdded(true);

      // Show success and redirect
      setTimeout(() => {
        router.push('/dashboard/routines');
      }, 1500);
    } catch (error: any) {
      console.error('Error adding routines:', error);
      alert(error.message || 'Failed to add routines to your tracker');
    } finally {
      setAddingToRoutines(false);
    }
  };

  const hasRecommendations = () => {
    return (
      analysis?.recommendations &&
      ((analysis.recommendations.daily_routines && analysis.recommendations.daily_routines.length > 0) ||
        (analysis.recommendations.weekly_routines && analysis.recommendations.weekly_routines.length > 0))
    );
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading analysis...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (!analysis) {
    return null;
  }

  const improvement = previousAnalysis ? analysis.score - previousAnalysis.score : null;
  const daysDiff = previousAnalysis
    ? Math.floor(
        (new Date(analysis.created_at).getTime() -
          new Date(previousAnalysis.created_at).getTime()) /
          (1000 * 60 * 60 * 24)
      )
    : null;

  const isLocked = analysis.is_locked === true;

  return (
    <ProtectedRoute>
      <SubscriptionGate>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          {/* Blurred content overlay when locked */}
          <div className={isLocked ? 'blur-sm pointer-events-none select-none' : ''}>
          {/* Header */}
          <div className="mb-6">
            <Link
              href="/dashboard/analyses"
              className="inline-flex items-center text-blue-600 hover:text-blue-700 font-medium mb-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to History
            </Link>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Analysis Results
                </h1>
                <p className="text-gray-600 mt-2">
                  {new Date(analysis.created_at).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
              <Link href={`/dashboard/analyses/${analysis.id}/share`}>
                <Button variant="outline">
                  <Share2 className="w-4 h-4 mr-2" />
                  Share
                </Button>
              </Link>
            </div>
          </div>

          <MedicalDisclaimer className="mb-6" />

          {/* Photo Gallery - support both new photos array and legacy photo_url */}
          {(() => {
            // Get photos from new format or fallback to legacy format
            const photos: Photo[] = analysis.photos && Array.isArray(analysis.photos) && analysis.photos.length > 0
              ? analysis.photos
              : analysis.photo_url
              ? [{ url: analysis.photo_url, angle: 'front', storage_path: analysis.photo_storage_path || '' }]
              : [];

            if (photos.length === 0) return null;

            const primaryPhoto = photos[0];

            return (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-8"
              >
                <Card>
                  {/* Primary Photo */}
                  <div className="relative">
                    <img
                      src={primaryPhoto.url}
                      alt="Analysis photo"
                      className="w-full rounded-lg shadow-lg"
                      loading="lazy"
                      decoding="async"
                    />
                    {photos.length > 1 && (
                      <div className="absolute top-4 right-4 bg-black/70 text-white px-3 py-1.5 rounded-full text-sm font-semibold">
                        {photos.length} photos
                      </div>
                    )}
                  </div>

                  {/* Photo Thumbnails Gallery (if multiple photos) */}
                  {photos.length > 1 && (
                    <div className="mt-6">
                      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
                        All Angles
                      </h3>
                      <div className="flex gap-4 overflow-x-auto pb-2">
                        {photos.map((photo, index) => (
                          <div key={`${photo.angle}-${index}`} className="flex-shrink-0 text-center">
                            <img
                              src={photo.url}
                              alt={`${photo.angle} view`}
                              className="w-20 h-20 rounded-lg object-cover mb-2 border-2 border-gray-200"
                              loading="lazy"
                            />
                            <p className="text-xs text-gray-600 font-medium">
                              {photo.angle ? photo.angle.charAt(0).toUpperCase() + photo.angle.slice(1) : 'Photo'}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              </motion.div>
            );
          })()}

          {/* Score Display */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <Card className="overflow-hidden p-0">
              <div className={`${getScoreBg(analysis.score)} text-white p-8 text-center`}>
                <div className="mb-4">
                  <Badge variant="default" size="lg" className="bg-white/20 text-white border-white/30">
                    {getScoreLabel(analysis.score)}
                  </Badge>
                </div>
                <div className={`text-8xl font-bold mb-2 ${getScoreColor(analysis.score)}`}>
                  {analysis.score}
                </div>
                <p className="text-xl opacity-90">out of 100</p>
                {improvement !== null && improvement !== 0 && daysDiff && (
                  <div className="mt-4 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 mr-2" />
                    <span className="text-lg">
                      {improvement > 0 ? '+' : ''}{improvement} points in {daysDiff} days
                    </span>
                  </div>
                )}
              </div>
            </Card>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* What Looks Good */}
            {analysis.summary.what_looks_good.length > 0 && (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Card>
                  <div className="flex items-center mb-4">
                    <div className="p-2 bg-green-100 rounded-lg mr-3">
                      <CheckCircle className="w-6 h-6 text-green-600" />
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900">What Looks Good</h3>
                  </div>
                  <ul className="space-y-3">
                    {analysis.summary.what_looks_good.map((item, index) => (
                      <li key={index} className="flex items-start">
                        <div className="flex-shrink-0 w-6 h-6 bg-green-100 rounded-full flex items-center justify-center mr-3 mt-0.5">
                          <div className="w-2 h-2 bg-green-600 rounded-full" />
                        </div>
                        <span className="text-gray-700">{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </motion.div>
            )}

            {/* What to Improve */}
            {analysis.summary.needs_attention.length > 0 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                <Card>
                  <div className="flex items-center mb-4">
                    <div className="p-2 bg-yellow-100 rounded-lg mr-3">
                      <AlertCircle className="w-6 h-6 text-yellow-600" />
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900">What to Improve</h3>
                  </div>
                  <ul className="space-y-3">
                    {analysis.summary.needs_attention.map((item, index) => (
                      <li key={index} className="flex items-start">
                        <div className="flex-shrink-0 w-6 h-6 bg-yellow-100 rounded-full flex items-center justify-center mr-3 mt-0.5">
                          <div className="w-2 h-2 bg-yellow-600 rounded-full" />
                        </div>
                        <span className="text-gray-700">{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </motion.div>
            )}
          </div>

          {/* Concerns */}
          {analysis.summary.concerns.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="mt-6"
            >
              <Card className="bg-yellow-50 border-2 border-yellow-200">
                <div className="flex items-center mb-4">
                  <div className="p-2 bg-yellow-200 rounded-lg mr-3">
                    <Heart className="w-6 h-6 text-yellow-800" />
                  </div>
                  <h3 className="text-xl font-bold text-yellow-900">
                    Consider Discussing with Your Dentist
                  </h3>
                </div>
                <ul className="space-y-2">
                  {analysis.summary.concerns.map((item, index) => (
                    <li key={index} className="flex items-start text-yellow-800">
                      <span className="mr-2">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </motion.div>
          )}

          {/* Recommendations */}
          {analysis.recommendations && hasRecommendations() && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="mt-6"
            >
              <Card>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-2xl font-bold text-gray-900">Your Plan</h3>
                  {routinesAdded && (
                    <Badge variant="default" className="bg-green-100 text-green-800 border-green-200">
                      ✓ Added to Routines
                    </Badge>
                  )}
                </div>

                {analysis.recommendations.daily_routines.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold text-gray-800 mb-3 flex items-center">
                      <div className="w-1 h-6 bg-blue-600 rounded-full mr-3" />
                      Daily Routines
                    </h4>
                    <ul className="space-y-2 ml-4">
                      {analysis.recommendations.daily_routines.map((item, index) => (
                        <li key={index} className="flex items-start text-gray-700">
                          <span className="mr-2 text-blue-600">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {analysis.recommendations.weekly_routines.length > 0 && (
                  <div className="mb-6">
                    <h4 className="text-lg font-semibold text-gray-800 mb-3 flex items-center">
                      <div className="w-1 h-6 bg-purple-600 rounded-full mr-3" />
                      Weekly Routines
                    </h4>
                    <ul className="space-y-2 ml-4">
                      {analysis.recommendations.weekly_routines.map((item, index) => (
                        <li key={index} className="flex items-start text-gray-700">
                          <span className="mr-2 text-purple-600">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              </Card>
            </motion.div>
          )}

          {/* Routine Suggestion Card */}
          {analysis.recommendations && hasRecommendations() && !loadingSuggestion && routineSuggestion && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="mt-6"
            >
              <RoutineSuggestionCard
                suggestion={routineSuggestion}
                onAction={routineSuggestion.showAction ? handleAddToRoutines : undefined}
                actionLoading={addingToRoutines}
              />
            </motion.div>
          )}

          {routinesAdded && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="mt-6"
            >
              <Card className="bg-green-50 border-green-200">
                <p className="text-green-600 font-medium mb-4">
                  ✓ Routines added successfully! Redirecting to your routines...
                </p>
                <Link href="/dashboard/routines">
                  <Button variant="outline" size="lg" className="w-full md:w-auto">
                    View My Routines
                  </Button>
                </Link>
              </Card>
            </motion.div>
          )}

          <MedicalDisclaimer className="mt-8" />
          </div>

          {/* Paywall Overlay when locked */}
          {isLocked && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-blue-50/95 via-purple-50/95 to-pink-50/95 backdrop-blur-sm"
            >
              <Card className="max-w-md w-full mx-4 text-center">
                <div className="flex justify-center mb-6">
                  <div className="p-4 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full">
                    <Lock className="w-12 h-12 text-white" />
                  </div>
                </div>
                <h2 className="text-3xl font-bold text-gray-900 mb-4">
                  Analysis Limit Reached
                </h2>
                <p className="text-gray-600 mb-6">
                  You've reached your monthly analysis limit. Upgrade to Pro for unlimited analyses and unlock this analysis now.
                </p>
                <div className="space-y-3">
                  <Button
                    onClick={() => router.push('/pricing')}
                    size="lg"
                    className="w-full"
                  >
                    <Sparkles className="w-5 h-5 mr-2 inline" />
                    Upgrade to Pro
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => router.push('/dashboard/analyses')}
                    className="w-full"
                  >
                    Back to Analyses
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}
