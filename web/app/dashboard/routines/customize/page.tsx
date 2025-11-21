'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { RoutineCustomizer } from '@/components/routines/RoutineCustomizer';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { motion } from 'framer-motion';
import { ArrowLeft, Settings } from 'lucide-react';
import Link from 'next/link';

type UserRoutine = {
  id: string;
  routine_template_id: string;
  is_active: boolean;
  customized_tasks: any;
  routine_template: {
    id: string;
    name: string;
    tasks: any;
  };
};

type CustomRoutine = {
  id: string;
  name: string;
  routine_set_type: string;
  tasks: any;
  is_active: boolean;
};

export default function CustomizeRoutinesPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [userRoutines, setUserRoutines] = useState<UserRoutine[]>([]);
  const [customRoutines, setCustomRoutines] = useState<CustomRoutine[]>([]);
  const [selectedRoutine, setSelectedRoutine] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    const { data: routinesData } = await supabase
      .from('user_routines')
      .select('*, routine_template:routine_templates(*)')
      .eq('user_id', user.id)
      .eq('is_active', true);

    const { data: customData } = await supabase
      .from('custom_routines')
      .select('*')
      .eq('user_id', user.id);

    if (routinesData) setUserRoutines(routinesData as any);
    if (customData) setCustomRoutines(customData);
    setLoading(false);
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
      <SubscriptionGate requiredTier="pro">
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <Link href="/dashboard/routines">
                <Button variant="outline" className="mb-4">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Routines
                </Button>
              </Link>
              <div className="flex items-center">
                <Settings className="w-8 h-8 text-blue-600 mr-3" />
                <div>
                  <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                    Customize Routines
                  </h1>
                  <p className="text-gray-600 mt-1">
                    Adjust task times, add custom tasks, and create multiple routine sets
                  </p>
                </div>
              </div>
            </div>

            {selectedRoutine ? (
              <RoutineCustomizer
                routineId={selectedRoutine}
                routineType={userRoutines.find((r) => r.id === selectedRoutine) ? 'template' : 'custom'}
                onBack={() => setSelectedRoutine(null)}
                onSave={loadData}
              />
            ) : (
              <div className="space-y-6">
                {userRoutines.length > 0 && (
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-4">Active Template Routines</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {userRoutines.map((routine) => (
                        <motion.div
                          key={routine.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                        >
                          <Card hover className="cursor-pointer" onClick={() => setSelectedRoutine(routine.id)}>
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="text-xl font-bold text-gray-900">{routine.routine_template.name}</h3>
                                <p className="text-sm text-gray-600 mt-1">
                                  {Array.isArray(routine.routine_template.tasks)
                                    ? `${routine.routine_template.tasks.length} tasks`
                                    : 'Template routine'}
                                </p>
                              </div>
                              <Settings className="w-5 h-5 text-blue-600" />
                            </div>
                          </Card>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {customRoutines.length > 0 && (
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-4">Custom Routines</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {customRoutines.map((routine) => (
                        <motion.div
                          key={routine.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                        >
                          <Card hover className="cursor-pointer" onClick={() => setSelectedRoutine(routine.id)}>
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="text-xl font-bold text-gray-900">{routine.name}</h3>
                                <p className="text-sm text-gray-600 mt-1">
                                  {routine.routine_set_type} • {Array.isArray(routine.tasks) ? routine.tasks.length : 0} tasks
                                </p>
                              </div>
                              <Settings className="w-5 h-5 text-blue-600" />
                            </div>
                          </Card>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                <Card className="bg-gradient-to-br from-purple-50 to-blue-50 border-purple-200">
                  <div className="text-center py-8">
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Create New Custom Routine</h3>
                    <p className="text-gray-600 mb-4">
                      Build a completely custom routine from scratch
                    </p>
                    <Button
                      onClick={() => setSelectedRoutine('new')}
                      className="bg-gradient-to-r from-blue-600 to-purple-600"
                    >
                      Create Custom Routine
                    </Button>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

