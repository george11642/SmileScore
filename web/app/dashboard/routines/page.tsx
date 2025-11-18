'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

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
};

export default function RoutinesPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [templates, setTemplates] = useState<RoutineTemplate[]>([]);
  const [userRoutines, setUserRoutines] = useState<UserRoutine[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    // Load templates
    const { data: templatesData } = await supabase
      .from('routine_templates')
      .select('*')
      .order('name');

    // Load user's routines
    const { data: routinesData } = await supabase
      .from('user_routines')
      .select('*, routine_template:routine_templates(*)')
      .eq('user_id', user.id);

    if (templatesData) setTemplates(templatesData);
    if (routinesData) setUserRoutines(routinesData as any);
    setLoading(false);
  };

  const toggleRoutine = async (templateId: string, isActive: boolean) => {
    if (!user) return;

    if (isActive) {
      // Deactivate
      await supabase
        .from('user_routines')
        .update({ is_active: false })
        .eq('user_id', user.id)
        .eq('routine_template_id', templateId);
    } else {
      // Activate (insert if doesn't exist)
      await supabase.from('user_routines').upsert({
        user_id: user.id,
        routine_template_id: templateId,
        is_active: true,
      });
    }
    loadData();
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen flex items-center justify-center">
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
      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6">
            <h1 className="text-3xl font-bold">Your Routines</h1>
            <p className="mt-2 text-gray-600">
              Select routines to track your daily oral hygiene habits
            </p>
          </div>

          <div className="space-y-4">
            {templates.map((template) => {
              const userRoutine = userRoutines.find(
                (ur) => ur.routine_template_id === template.id
              );
              const isActive = userRoutine?.is_active || false;

              return (
                <div
                  key={template.id}
                  className={`bg-white rounded-lg shadow p-6 border-2 ${
                    isActive ? 'border-blue-500' : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-xl font-semibold mb-2">{template.name}</h3>
                      {template.description && (
                        <p className="text-gray-600 mb-4">{template.description}</p>
                      )}
                      <div className="mt-4">
                        <h4 className="font-semibold mb-2">Tasks:</h4>
                        <ul className="list-disc list-inside space-y-1 text-sm text-gray-700">
                          {Array.isArray(template.tasks) &&
                            template.tasks.map((task: any, index: number) => (
                              <li key={index}>{task.name}</li>
                            ))}
                        </ul>
                      </div>
                    </div>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={() => toggleRoutine(template.id, isActive)}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <span className="ml-2 text-sm text-gray-700">Active</span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          {userRoutines.some((ur) => ur.is_active) && (
            <div className="mt-8">
              <Link
                href="/dashboard/habits"
                className="inline-block px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                View Daily Habit Tracker
              </Link>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}

