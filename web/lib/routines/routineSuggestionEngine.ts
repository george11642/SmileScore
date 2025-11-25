import { createClient } from '@/lib/supabase/client';

export type Analysis = {
  id: string;
  score: number;
  created_at: string;
  summary: {
    what_looks_good?: string[];
    needs_attention?: string[];
    concerns?: string[];
  };
  recommendations?: {
    daily_routines?: string[];
    weekly_routines?: string[];
  };
};

export type RoutineSuggestion = {
  type: 'first_analysis' | 'new_concern' | 'declining_trend' | 'low_health' | 'no_suggestion';
  message: string;
  actionLabel?: string;
  reason?: string;
  concerns?: string[];
  showAction: boolean;
};

/**
 * Check if this is the user's first analysis
 */
export async function isFirstAnalysis(userId: string): Promise<boolean> {
  const supabase = createClient();
  const { count } = await supabase
    .from('analyses')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);

  return (count || 0) === 1;
}

/**
 * Check if user has existing active routines
 */
export async function hasExistingRoutines(userId: string): Promise<boolean> {
  const supabase = createClient();
  const { count } = await supabase
    .from('user_routines')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_active', true);

  return (count || 0) > 0;
}

/**
 * Get user's previous analyses (excluding current one)
 */
export async function getPreviousAnalyses(
  userId: string,
  excludeAnalysisId?: string
): Promise<Analysis[]> {
  const supabase = createClient();
  let query = supabase
    .from('analyses')
    .select('id, score, created_at, summary, recommendations')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (excludeAnalysisId) {
    query = query.neq('id', excludeAnalysisId);
  }

  const { data } = await query;
  return (data as Analysis[]) || [];
}

/**
 * Detect new concerns by comparing current analysis with previous ones
 */
export function detectNewConcerns(
  currentAnalysis: Analysis,
  previousAnalyses: Analysis[]
): string[] {
  if (!currentAnalysis.summary?.concerns || currentAnalysis.summary.concerns.length === 0) {
    return [];
  }

  // Get all concerns from previous analyses
  const previousConcerns = new Set(
    previousAnalyses.flatMap((a) => a.summary?.concerns || [])
  );

  // Find concerns in current analysis not in previous
  const currentConcerns = currentAnalysis.summary.concerns;
  return currentConcerns.filter((c) => !previousConcerns.has(c));
}

/**
 * Detect if there's a declining trend (3+ consecutive analyses with score decline)
 */
export function detectDecliningTrend(analyses: Analysis[]): boolean {
  if (analyses.length < 3) return false;

  // Get last 3+ analyses sorted by date (oldest first)
  const recent = [...analyses]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .slice(-3);

  // Check if scores are consistently declining
  let declining = true;
  for (let i = 1; i < recent.length; i++) {
    if (recent[i].score >= recent[i - 1].score) {
      declining = false;
      break;
    }
  }

  // Also check that the total decline is significant (at least 5 points)
  const totalDecline = recent[recent.length - 1].score - recent[0].score;
  return declining && totalDecline <= -5;
}

/**
 * Main function to determine what routine suggestion to show
 */
export async function getRoutineSuggestion(
  userId: string,
  currentAnalysis: Analysis
): Promise<RoutineSuggestion> {
  // Check if first analysis
  const firstAnalysis = await isFirstAnalysis(userId);
  if (firstAnalysis) {
    return {
      type: 'first_analysis',
      message: 'Based on your analysis, here are recommended routines to get started.',
      actionLabel: 'Create Your Routine',
      showAction: true,
    };
  }

  // Check if user has existing routines
  const hasRoutines = await hasExistingRoutines(userId);
  if (!hasRoutines) {
    // User may have deleted old routines, offer to create new ones
    return {
      type: 'first_analysis',
      message: 'Create a routine based on this analysis to start tracking your habits.',
      actionLabel: 'Create Your Routine',
      showAction: true,
    };
  }

  // Get previous analyses for comparison
  const previousAnalyses = await getPreviousAnalyses(userId, currentAnalysis.id);

  // Check for new concerns
  const newConcerns = detectNewConcerns(currentAnalysis, previousAnalyses);
  if (newConcerns.length > 0) {
    const concernText = newConcerns.length === 1 ? newConcerns[0] : newConcerns.join(', ');
    return {
      type: 'new_concern',
      message: newConcerns.length === 1 
        ? 'We noticed a new concern. Consider updating your routine to address this.'
        : 'We noticed new concerns. Consider updating your routine to address them.',
      actionLabel: 'Update Routine',
      reason: `New concern detected: ${concernText}`,
      concerns: newConcerns,
      showAction: true,
    };
  }

  // Check for declining trend
  const allAnalyses = [...previousAnalyses, currentAnalysis].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  if (detectDecliningTrend(allAnalyses)) {
    const recentScores = allAnalyses.slice(-3).map((a) => a.score);
    const scoreDrop = recentScores[0] - recentScores[recentScores.length - 1];
    return {
      type: 'declining_trend',
      message: `Your scores have been declining over the last ${recentScores.length} analyses (dropped ${scoreDrop} points). Let's review your routine.`,
      actionLabel: 'Review Routine',
      reason: `Score declined ${scoreDrop} points over last ${recentScores.length} analyses`,
      showAction: true,
    };
  }

  // No suggestion needed - routine is working well
  return {
    type: 'no_suggestion',
    message: 'Your routine is working well! Keep up the great work.',
    showAction: false,
  };
}

