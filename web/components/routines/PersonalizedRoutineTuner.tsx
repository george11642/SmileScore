'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { motion } from 'framer-motion';
import { Sparkles, Wand2, TrendingUp, Target } from 'lucide-react';

type PersonalizedRecommendation = {
  routineId: string;
  routineName: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
  suggestedTasks: string[];
};

export function PersonalizedRoutineTuner() {
  const { user } = useAuth();
  const supabase = createClient();
  const [recommendations, setRecommendations] = useState<PersonalizedRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      loadSubscriptionTier();
      generateRecommendations();
    }
  }, [user]);

  const loadSubscriptionTier = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('subscriptions')
      .select('tier, current_period_end')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();
    if (data) {
      // Check if subscription has expired
      if (data.current_period_end) {
        const expirationDate = new Date(data.current_period_end);
        const now = new Date();
        if (expirationDate <= now) {
          // Subscription has expired
          setSubscriptionTier(null);
          return;
        }
      }
      setSubscriptionTier(data.tier);
    }
  };

  const generateRecommendations = async () => {
    if (!user) return;

    // Get user's profile and recent analyses
    const { data: profile } = await supabase
      .from('profiles')
      .select('goals, sensitivity_concerns')
      .eq('id', user.id)
      .single();

    const { data: recentAnalyses } = await supabase
      .from('analyses')
      .select('score, summary, recommendations')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5);

    const { data: routines } = await supabase
      .from('routine_templates')
      .select('*');

    if (!routines) {
      setLoading(false);
      return;
    }

    // Generate personalized recommendations based on:
    // 1. User goals
    // 2. Recent analysis scores
    // 3. Areas needing attention
    const personalized: PersonalizedRecommendation[] = [];

    const avgScore = recentAnalyses?.length
      ? recentAnalyses.reduce((sum, a) => sum + a.score, 0) / recentAnalyses.length
      : 70;

    const goals = profile?.goals || [];
    const concerns = profile?.sensitivity_concerns || [];

    routines.forEach((routine) => {
      let priority: 'high' | 'medium' | 'low' = 'low';
      let reason = '';
      const suggestedTasks: string[] = [];

      // Determine priority based on routine type and user profile
      if (routine.type === 'whitening_focused' && goals.includes('whiter_teeth')) {
        priority = 'high';
        reason = 'Matches your goal for whiter teeth';
        suggestedTasks.push('Morning brushing with whitening toothpaste');
        suggestedTasks.push('Weekly whitening strips');
      } else if (routine.type === 'anti_sensitivity' && concerns.includes('sensitive_teeth')) {
        priority = 'high';
        reason = 'Addresses your sensitivity concerns';
        suggestedTasks.push('Gentle brushing technique');
        suggestedTasks.push('Sensitivity-focused mouthwash');
      } else if (routine.type === 'basic_hygiene' && avgScore < 60) {
        priority = 'high';
        reason = 'Essential for improving your current score';
        suggestedTasks.push('Consistent daily brushing');
        suggestedTasks.push('Regular flossing');
      } else if (routine.type === 'braces_friendly' && goals.includes('braces_friendly')) {
        priority = 'medium';
        reason = 'Optimized for braces or aligners';
        suggestedTasks.push('Specialized cleaning techniques');
      } else {
        priority = 'low';
        reason = 'May complement your current routine';
      }

      if (priority !== 'low' || personalized.length < 2) {
        personalized.push({
          routineId: routine.id,
          routineName: routine.name,
          priority,
          reason,
          suggestedTasks: suggestedTasks.length > 0 ? suggestedTasks : routine.tasks?.slice(0, 2).map((t: any) => t.name) || [],
        });
      }
    });

    // Sort by priority
    personalized.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

    setRecommendations(personalized.slice(0, 3)); // Top 3 recommendations
    setLoading(false);
  };

  if (subscriptionTier !== 'pro') {
    return null; // Only show for Pro users
  }

  if (loading) {
    return (
      <Card>
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Generating personalized recommendations...</p>
        </div>
      </Card>
    );
  }

  if (recommendations.length === 0) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-6"
    >
      <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
        <div className="flex items-center mb-4">
          <div className="p-2 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg mr-3">
            <Wand2 className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-gray-900 flex items-center">
              Personalized Routine Recommendations
              <Badge variant="info" size="sm" className="ml-2 bg-purple-600 text-white">
                ⭐ Pro
              </Badge>
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              Based on your goals, concerns, and recent analysis scores
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {recommendations.map((rec, index) => (
            <motion.div
              key={rec.routineId}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-white rounded-lg p-4 border border-purple-100"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <div className="flex items-center mb-1">
                    <h4 className="font-semibold text-gray-900 mr-2">{rec.routineName}</h4>
                    <Badge
                      variant={rec.priority === 'high' ? 'danger' : rec.priority === 'medium' ? 'info' : 'default'}
                      size="sm"
                    >
                      {rec.priority === 'high' ? (
                        <><Target className="w-3 h-3 mr-1 inline" />High Priority</>
                      ) : rec.priority === 'medium' ? (
                        <><TrendingUp className="w-3 h-3 mr-1 inline" />Medium Priority</>
                      ) : (
                        'Low Priority'
                      )}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{rec.reason}</p>
                </div>
              </div>
              {rec.suggestedTasks.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-100">
                  <p className="text-xs font-semibold text-gray-700 mb-2">Suggested Focus Areas:</p>
                  <ul className="space-y-1">
                    {rec.suggestedTasks.map((task, taskIndex) => (
                      <li key={taskIndex} className="flex items-start text-sm text-gray-600">
                        <Sparkles className="w-3 h-3 mr-2 mt-0.5 text-purple-600 flex-shrink-0" />
                        <span>{task}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </Card>
    </motion.div>
  );
}

