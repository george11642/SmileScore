'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';

type HabitTask = {
  name: string;
  frequency: string;
  time?: string;
  optional?: boolean;
};

type RoutineWithTasks = {
  id: string;
  name: string;
  tasks: HabitTask[];
};

type HabitLog = {
  task_name: string;
  routine_template_id: string;
  date: string;
};

export default function HabitsPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [routines, setRoutines] = useState<RoutineWithTasks[]>([]);
  const [todayLogs, setTodayLogs] = useState<HabitLog[]>([]);
  const [loading, setLoading] = useState(true);
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    // Get active user routines with templates
    const { data: userRoutines } = await supabase
      .from('user_routines')
      .select('routine_template:routine_templates(*)')
      .eq('user_id', user.id)
      .eq('is_active', true);

    // Get today's habit logs
    const { data: logs } = await supabase
      .from('habit_logs')
      .select('task_name, routine_template_id, date')
      .eq('user_id', user.id)
      .eq('date', today);

    if (userRoutines) {
      const routinesData = userRoutines.map((ur: any) => ur.routine_template);
      setRoutines(routinesData);
    }
    if (logs) setTodayLogs(logs);
    setLoading(false);
  };

  const toggleTask = async (routineId: string, taskName: string) => {
    if (!user) return;

    const isCompleted = todayLogs.some(
      (log) => log.routine_template_id === routineId && log.task_name === taskName
    );

    if (isCompleted) {
      // Remove log
      await supabase
        .from('habit_logs')
        .delete()
        .eq('user_id', user.id)
        .eq('routine_template_id', routineId)
        .eq('task_name', taskName)
        .eq('date', today);
    } else {
      // Add log
      await supabase.from('habit_logs').insert({
        user_id: user.id,
        routine_template_id: routineId,
        task_name: taskName,
        date: today,
      });
    }
    loadData();
  };

  const isTaskCompleted = (routineId: string, taskName: string) => {
    return todayLogs.some(
      (log) => log.routine_template_id === routineId && log.task_name === taskName
    );
  };

  const getCompletionPercentage = () => {
    const totalTasks = routines.reduce(
      (sum, routine) => sum + routine.tasks.filter((t) => !t.optional).length,
      0
    );
    const completedTasks = routines.reduce(
      (sum, routine) =>
        sum +
        routine.tasks.filter(
          (t) => !t.optional && isTaskCompleted(routine.id, t.name)
        ).length,
      0
    );
    return totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading habits...</p>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (routines.length === 0) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mx-auto text-center">
            <h1 className="text-3xl font-bold mb-4">No Active Routines</h1>
            <p className="text-gray-600 mb-6">
              Please select at least one routine to start tracking your habits.
            </p>
            <a
              href="/dashboard/routines"
              className="inline-block px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Select Routines
            </a>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6">
            <h1 className="text-3xl font-bold">Today's Habits</h1>
            <p className="mt-2 text-gray-600">
              Track your daily oral hygiene routine
            </p>
          </div>

          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <div className="text-center">
              <div className="text-4xl font-bold text-blue-600 mb-2">
                {getCompletionPercentage()}%
              </div>
              <p className="text-gray-600">Complete</p>
            </div>
          </div>

          <div className="space-y-6">
            {routines.map((routine) => (
              <div key={routine.id} className="bg-white rounded-lg shadow p-6">
                <h2 className="text-xl font-semibold mb-4">{routine.name}</h2>
                <div className="space-y-3">
                  {routine.tasks.map((task, index) => (
                    <label
                      key={index}
                      className="flex items-center p-3 border border-gray-200 rounded-md hover:bg-gray-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={isTaskCompleted(routine.id, task.name)}
                        onChange={() => toggleTask(routine.id, task.name)}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <span className="ml-3 flex-1">
                        {task.name}
                        {task.optional && (
                          <span className="text-sm text-gray-500 ml-2">(Optional)</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

