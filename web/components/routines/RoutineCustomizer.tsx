'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { TaskScheduler } from './TaskScheduler';
import { CustomTaskEditor } from './CustomTaskEditor';
import { motion } from 'framer-motion';
import { ArrowLeft, Clock, Plus, Save, Trash2 } from 'lucide-react';

type Task = {
  name: string;
  scheduled_time?: string;
  frequency?: string;
  optional?: boolean;
};

type RoutineCustomizerProps = {
  routineId: string;
  routineType: 'template' | 'custom';
  onBack: () => void;
  onSave: () => void;
};

export function RoutineCustomizer({
  routineId,
  routineType,
  onBack,
  onSave,
}: RoutineCustomizerProps) {
  const { user } = useAuth();
  const supabase = createClient();
  const [routineName, setRoutineName] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [routineSetType, setRoutineSetType] = useState<'weekday' | 'weekend' | 'custom'>('custom');
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [showTaskEditor, setShowTaskEditor] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (routineId && routineId !== 'new') {
      loadRoutine();
    } else {
      setRoutineName('My Custom Routine');
      setTasks([]);
      setLoading(false);
    }
  }, [routineId]);

  const loadRoutine = async () => {
    if (!user || !routineId) return;

    if (routineType === 'template') {
      const { data } = await supabase
        .from('user_routines')
        .select('*, routine_template:routine_templates(*)')
        .eq('id', routineId)
        .single();

      if (data) {
        setRoutineName(data.routine_template.name);
        const baseTasks = Array.isArray(data.routine_template.tasks) ? data.routine_template.tasks : [];
        const customizedTasks = data.customized_tasks || [];
        setTasks(customizedTasks.length > 0 ? customizedTasks : baseTasks);
      }
    } else {
      const { data } = await supabase
        .from('custom_routines')
        .select('*')
        .eq('id', routineId)
        .single();

      if (data) {
        setRoutineName(data.name);
        setRoutineSetType(data.routine_set_type || 'custom');
        setTasks(Array.isArray(data.tasks) ? data.tasks : []);
      }
    }

    // Load schedules
    const { data: schedules } = await supabase
      .from('routine_task_schedules')
      .select('*')
      .or(`user_routine_id.eq.${routineId},custom_routine_id.eq.${routineId}`);

    if (schedules) {
      const tasksWithSchedules = tasks.map((task) => {
        const schedule = schedules.find((s) => s.task_name === task.name);
        return {
          ...task,
          scheduled_time: schedule?.scheduled_time || task.scheduled_time,
          frequency: schedule?.frequency || task.frequency || 'daily',
        };
      });
      setTasks(tasksWithSchedules);
    }

    setLoading(false);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    try {
      if (routineId === 'new') {
        // Create new custom routine
        const { data: newRoutine, error } = await supabase
          .from('custom_routines')
          .insert({
            user_id: user.id,
            name: routineName,
            routine_set_type: routineSetType,
            tasks,
            is_active: true,
          })
          .select()
          .single();

        if (error) throw error;

        // Save schedules
        for (const task of tasks) {
          if (task.scheduled_time || task.frequency) {
            await supabase.from('routine_task_schedules').insert({
              custom_routine_id: newRoutine.id,
              task_name: task.name,
              scheduled_time: task.scheduled_time || null,
              frequency: task.frequency || 'daily',
            });
          }
        }
      } else if (routineType === 'template') {
        // Update template routine with customizations
        await supabase
          .from('user_routines')
          .update({ customized_tasks: tasks })
          .eq('id', routineId);

        // Update or create schedules
        for (const task of tasks) {
          if (task.scheduled_time || task.frequency) {
            await supabase
              .from('routine_task_schedules')
              .upsert({
                user_routine_id: routineId,
                task_name: task.name,
                scheduled_time: task.scheduled_time || null,
                frequency: task.frequency || 'daily',
              });
          }
        }
      } else {
        // Update custom routine
        await supabase
          .from('custom_routines')
          .update({
            name: routineName,
            routine_set_type: routineSetType,
            tasks,
          })
          .eq('id', routineId);

        // Update schedules
        for (const task of tasks) {
          if (task.scheduled_time || task.frequency) {
            await supabase
              .from('routine_task_schedules')
              .upsert({
                custom_routine_id: routineId,
                task_name: task.name,
                scheduled_time: task.scheduled_time || null,
                frequency: task.frequency || 'daily',
              });
          }
        }
      }

      onSave();
      onBack();
    } catch (error: any) {
      alert(error.message || 'Failed to save routine');
    } finally {
      setSaving(false);
    }
  };

  const addTask = (task: Task) => {
    setTasks([...tasks, task]);
    setShowTaskEditor(false);
  };

  const updateTask = (index: number, updates: Partial<Task>) => {
    const updated = [...tasks];
    updated[index] = { ...updated[index], ...updates };
    setTasks(updated);
  };

  const removeTask = (index: number) => {
    setTasks(tasks.filter((_, i) => i !== index));
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">Loading routine...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="w-4 h-4 mr-2" />
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>

      <Card>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Routine Name</label>
            <input
              type="text"
              value={routineName}
              onChange={(e) => setRoutineName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {routineId === 'new' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Routine Set Type</label>
              <div className="flex gap-4">
                {(['weekday', 'weekend', 'custom'] as const).map((type) => (
                  <label key={type} className="flex items-center">
                    <input
                      type="radio"
                      name="routineSetType"
                      value={type}
                      checked={routineSetType === type}
                      onChange={(e) => setRoutineSetType(e.target.value as any)}
                      className="mr-2"
                    />
                    <span className="capitalize">{type}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Tasks</h3>
              <Button
                size="sm"
                onClick={() => setShowTaskEditor(true)}
                className="bg-gradient-to-r from-blue-600 to-purple-600"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Task
              </Button>
            </div>

            <div className="space-y-3">
              {tasks.map((task, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="border border-gray-200 rounded-lg p-4"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="font-semibold text-gray-900">{task.name}</h4>
                        {task.optional && <Badge size="sm">Optional</Badge>}
                      </div>
                      <TaskScheduler
                        task={task}
                        onUpdate={(updates) => updateTask(index, updates)}
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeTask(index)}
                      className="ml-4 text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </motion.div>
              ))}

              {tasks.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <p>No tasks yet. Add your first task to get started.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {showTaskEditor && (
        <CustomTaskEditor
          onSave={addTask}
          onCancel={() => setShowTaskEditor(false)}
        />
      )}
    </div>
  );
}

