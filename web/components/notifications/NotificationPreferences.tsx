'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Bell, Clock, Moon, Sparkles } from 'lucide-react';

type NotificationPreferences = {
  taskReminders: boolean;
  streakReminders: boolean;
  analysisReminders: boolean;
  motivationalMessages: boolean;
  milestoneCelebrations: boolean;
};

export function NotificationPreferences() {
  const { user } = useAuth();
  const supabase = createClient();
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    taskReminders: true,
    streakReminders: true,
    analysisReminders: true,
    motivationalMessages: true,
    milestoneCelebrations: true,
  });
  const [quietHoursStart, setQuietHoursStart] = useState('22:00');
  const [quietHoursEnd, setQuietHoursEnd] = useState('08:00');
  const [adaptiveTiming, setAdaptiveTiming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      loadPreferences();
    }
  }, [user]);

  const loadPreferences = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('notification_preferences, quiet_hours_start, quiet_hours_end, adaptive_timing_enabled')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      if (data) {
        const prefs = data.notification_preferences as any || {};
        setPreferences({
          taskReminders: prefs.taskReminders ?? true,
          streakReminders: prefs.streakReminders ?? true,
          analysisReminders: prefs.analysisReminders ?? true,
          motivationalMessages: prefs.motivationalMessages ?? true,
          milestoneCelebrations: prefs.milestoneCelebrations ?? true,
        });

        if (data.quiet_hours_start) setQuietHoursStart(data.quiet_hours_start);
        if (data.quiet_hours_end) setQuietHoursEnd(data.quiet_hours_end);
        if (data.adaptive_timing_enabled !== undefined) setAdaptiveTiming(data.adaptive_timing_enabled);
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoading(false);
    }
  };

  const savePreferences = async () => {
    if (!user) return;
    setSaving(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          notification_preferences: preferences,
          quiet_hours_start: quietHoursStart || null,
          quiet_hours_end: quietHoursEnd || null,
          adaptive_timing_enabled: adaptiveTiming,
        })
        .eq('id', user.id);

      if (error) throw error;

      alert('Preferences saved successfully!');
    } catch (error: any) {
      alert(error.message || 'Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  const togglePreference = (key: keyof NotificationPreferences) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Loading preferences...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
          <Bell className="w-5 h-5 mr-2 text-blue-600" />
          Notification Types
        </h2>
        <div className="space-y-3">
          {[
            { key: 'taskReminders' as const, label: 'Task Reminders', description: 'Get reminded about your daily oral hygiene tasks' },
            { key: 'streakReminders' as const, label: 'Streak Reminders', description: 'Notifications to maintain your habit streaks' },
            { key: 'analysisReminders' as const, label: 'Analysis Reminders', description: 'Monthly check-in reminders for new analyses' },
            { key: 'motivationalMessages' as const, label: 'Motivational Messages', description: 'Encouraging messages when your streak is at risk' },
            { key: 'milestoneCelebrations' as const, label: 'Milestone Celebrations', description: 'Celebrate your achievements and milestones' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-start p-4 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50"
            >
              <input
                type="checkbox"
                checked={preferences[item.key]}
                onChange={() => togglePreference(item.key)}
                className="mt-1 mr-3"
              />
              <div className="flex-1">
                <div className="font-medium text-gray-900">{item.label}</div>
                <div className="text-sm text-gray-600">{item.description}</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div className="border-t pt-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
          <Moon className="w-5 h-5 mr-2 text-purple-600" />
          Quiet Hours
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Start Time</label>
            <input
              type="time"
              value={quietHoursStart}
              onChange={(e) => setQuietHoursStart(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">End Time</label>
            <input
              type="time"
              value={quietHoursEnd}
              onChange={(e) => setQuietHoursEnd(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>
        <p className="text-sm text-gray-600 mt-2">
          Notifications will be delayed until after quiet hours end
        </p>
      </div>

      <div className="border-t pt-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
          <Sparkles className="w-5 h-5 mr-2 text-yellow-600" />
          Smart Features
        </h2>
        <label className="flex items-start p-4 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
          <input
            type="checkbox"
            checked={adaptiveTiming}
            onChange={(e) => setAdaptiveTiming(e.target.checked)}
            className="mt-1 mr-3"
          />
          <div className="flex-1">
            <div className="font-medium text-gray-900">Adaptive Timing</div>
            <div className="text-sm text-gray-600">
              Automatically adjust reminder times based on when you typically complete tasks
            </div>
          </div>
        </label>
      </div>

      <div className="flex justify-end pt-4 border-t">
        <Button onClick={savePreferences} disabled={saving}>
          {saving ? 'Saving...' : 'Save Preferences'}
        </Button>
      </div>
    </div>
  );
}

