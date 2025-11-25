'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { CheckCircle2, Circle, Sparkles, Calendar, TrendingUp, Activity } from 'lucide-react';
import { PersonalizedRoutineTuner } from '@/components/routines/PersonalizedRoutineTuner';
import { getLatestRoutineHealth, type RoutineHealth } from '@/lib/routines/routineHealth';

type RoutineTemplate = {
  id: string;
  name: string;
  type: string;
  description: string | null;
  tasks: any;
};

type UserRoutine = {
  id: string;
  routine_template_id: string;
  is_active: boolean;
  routine_template: RoutineTemplate;
  source_analysis_id?: string;
};

type RoutineHealthMap = {
  [routineId: string]: RoutineHealth | null;
};

export default function RoutinesPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [templates, setTemplates] = useState<RoutineTemplate[]>([]);
  const [userRoutines, setUserRoutines] = useState<UserRoutine[]>([]);
  const [loading, setLoading] = useState(true);
  const [routineHealths, setRoutineHealths] = useState<RoutineHealthMap>({});

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    const { data: templatesData } = await supabase
      .from('routine_templates')
      .select('*')
      .order('name');

    const { data: routinesData } = await supabase
      .from('user_routines')
      .select('*, routine_template:routine_templates(*)')
      .eq('user_id', user.id);

    if (templatesData) setTemplates(templatesData);
    if (routinesData) {
      const routines = routinesData as any;
      setUserRoutines(routines);
      
      // Load health metrics for active routines (try to get from DB first, fallback to calculation)
      const healthMap: RoutineHealthMap = {};
      for (const routine of routines) {
        if (routine.is_active && routine.id) {
          try {
            // Try to get latest from database first (faster)
            let health = await getLatestRoutineHealth(user.id, routine.id);
            
            // If no stored metrics exist or they're older than 24 hours, recalculate
            if (!health) {
              const { calculateRoutineHealth } = await import('@/lib/routines/routineHealth');
              health = await calculateRoutineHealth(user.id, routine.id);
            }
            
            healthMap[routine.id] = health;
          } catch (error) {
            console.error(`Error loading health for routine ${routine.id}:`, error);
            healthMap[routine.id] = null;
          }
        }
      }
      setRoutineHealths(healthMap);
    }
    setLoading(false);
  };

  const toggleRoutine = async (templateId: string, isActive: boolean) => {
    if (!user) return;

    if (isActive) {
      await supabase
        .from('user_routines')
        .update({ is_active: false })
        .eq('user_id', user.id)
        .eq('routine_template_id', templateId);
    } else {
      await supabase.from('user_routines').upsert({
        user_id: user.id,
        routine_template_id: templateId,
        is_active: true,
      });
    }
    loadData();
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      basic_hygiene: 'bg-blue-100 text-blue-800',
      whitening_focused: 'bg-purple-100 text-purple-800',
      anti_sensitivity: 'bg-green-100 text-green-800',
      braces_friendly: 'bg-orange-100 text-orange-800',
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
  };

  const getHealthColor = (healthScore: number) => {
    if (healthScore >= 80) return 'text-green-600 bg-green-50';
    if (healthScore >= 60) return 'text-blue-600 bg-blue-50';
    if (healthScore >= 40) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading routines...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <SubscriptionGate>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
              Your Routines
            </h1>
            <p className="text-gray-600">
              Select routines to track your daily oral hygiene habits
            </p>
          </div>

          {/* Personalized Recommendations for Pro Users */}
          <PersonalizedRoutineTuner />

          {/* Customize Routines Link for Pro Users */}
          <div className="mb-6">
            <Link href="/dashboard/routines/customize">
              <Card hover className="bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200 cursor-pointer">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 flex items-center">
                      Customize Your Routines
                      <Badge variant="info" size="sm" className="ml-2 bg-purple-600 text-white">
                        ⭐ Pro
                      </Badge>
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      Adjust task times, add custom tasks, and create multiple routine sets
                    </p>
                  </div>
                  <Sparkles className="w-6 h-6 text-purple-600" />
                </div>
              </Card>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {templates.map((template, index) => {
              const userRoutine = userRoutines.find(
                (ur) => ur.routine_template_id === template.id
              );
              const isActive = userRoutine?.is_active || false;

              return (
                <motion.div
                  key={template.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className={`h-full transition-all ${isActive ? 'ring-2 ring-blue-500' : ''}`}>
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center mb-2">
                          <h3 className="text-2xl font-bold text-gray-900 mr-3">
                            {template.name}
                          </h3>
                          <Badge variant="info" size="sm" className={getTypeColor(template.type)}>
                            {template.type.replace('_', ' ')}
                          </Badge>
                        </div>
                        {template.description && (
                          <p className="text-gray-600 mb-4">{template.description}</p>
                        )}
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer ml-4">
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={() => toggleRoutine(template.id, isActive)}
                          className="sr-only peer"
                        />
                        <div className="w-14 h-7 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-gradient-to-r peer-checked:from-blue-600 peer-checked:to-purple-600"></div>
                      </label>
                    </div>

                    <div className="mt-6">
                      <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center">
                        <Sparkles className="w-4 h-4 mr-2 text-blue-600" />
                        Tasks Included:
                      </h4>
                      <div className="space-y-2">
                        {Array.isArray(template.tasks) &&
                          template.tasks.map((task: any, taskIndex: number) => (
                            <div
                              key={taskIndex}
                              className="flex items-center text-sm text-gray-700 bg-gray-50 rounded-lg p-2"
                            >
                              <Calendar className="w-4 h-4 mr-2 text-blue-600" />
                              <span className="flex-1">{task.name}</span>
                              {task.optional && (
                                <Badge variant="default" size="sm" className="ml-2">
                                  Optional
                                </Badge>
                              )}
                            </div>
                          ))}
                      </div>
                    </div>

                    {isActive && userRoutine && routineHealths[userRoutine.id] && (
                      <div className="mt-6 pt-6 border-t border-gray-200">
                        <div className="mb-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-semibold text-gray-700 flex items-center">
                              <Activity className="w-4 h-4 mr-2" />
                              Routine Effectiveness
                            </span>
                            <Badge
                              variant="default"
                              className={getHealthColor(routineHealths[userRoutine.id]!.healthScore)}
                            >
                              {routineHealths[userRoutine.id]!.healthScore}%
                            </Badge>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full transition-all ${
                                routineHealths[userRoutine.id]!.healthScore >= 80
                                  ? 'bg-green-500'
                                  : routineHealths[userRoutine.id]!.healthScore >= 60
                                  ? 'bg-blue-500'
                                  : routineHealths[userRoutine.id]!.healthScore >= 40
                                  ? 'bg-yellow-500'
                                  : 'bg-red-500'
                              }`}
                              style={{ width: `${routineHealths[userRoutine.id]!.healthScore}%` }}
                            />
                          </div>
                          {routineHealths[userRoutine.id]!.insights.length > 0 && (
                            <div className="mt-3 space-y-1">
                              {routineHealths[userRoutine.id]!.insights.slice(0, 2).map((insight, idx) => (
                                <p key={idx} className="text-xs text-gray-600 flex items-start">
                                  <TrendingUp className="w-3 h-3 mr-1 mt-0.5 flex-shrink-0" />
                                  {insight}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                        <Link
                          href="/dashboard/habits"
                          className="text-blue-600 hover:text-blue-700 font-medium text-sm flex items-center"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          View habit tracker →
                        </Link>
                      </div>
                    )}
                    {isActive && userRoutine && !routineHealths[userRoutine.id] && (
                      <div className="mt-6 pt-6 border-t border-gray-200">
                        <Link
                          href="/dashboard/habits"
                          className="text-blue-600 hover:text-blue-700 font-medium text-sm flex items-center"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          View habit tracker →
                        </Link>
                      </div>
                    )}
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {userRoutines.some((ur) => ur.is_active) && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="mt-8"
            >
              <Link href="/dashboard/habits">
                <Card hover className="text-center bg-gradient-to-r from-blue-600 to-purple-600 text-white">
                  <h3 className="text-2xl font-bold mb-2">Ready to Track Your Habits?</h3>
                  <p className="text-blue-100">Start tracking your daily routine completion</p>
                </Card>
              </Link>
            </motion.div>
          )}
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}
