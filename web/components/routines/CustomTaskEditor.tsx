'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { X } from 'lucide-react';

type Task = {
  name: string;
  scheduled_time?: string;
  frequency?: string;
  optional?: boolean;
};

type CustomTaskEditorProps = {
  onSave: (task: Task) => void;
  onCancel: () => void;
};

export function CustomTaskEditor({ onSave, onCancel }: CustomTaskEditorProps) {
  const [taskName, setTaskName] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'every_other_day' | 'weekly' | 'custom'>('daily');
  const [optional, setOptional] = useState(false);

  const handleSave = () => {
    if (!taskName.trim()) {
      alert('Please enter a task name');
      return;
    }

    onSave({
      name: taskName,
      scheduled_time: scheduledTime || undefined,
      frequency,
      optional,
    });

    // Reset form
    setTaskName('');
    setScheduledTime('');
    setFrequency('daily');
    setOptional(false);
  };

  return (
    <Card className="fixed inset-4 md:inset-auto md:relative md:max-w-2xl md:mx-auto z-50 bg-white shadow-2xl">
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-gray-900">Add Custom Task</h3>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Task Name *
            </label>
            <input
              type="text"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              placeholder="e.g., Use mouthwash, Clean retainer"
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Scheduled Time
              </label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as any)}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="daily">Daily</option>
                <option value="every_other_day">Every Other Day</option>
                <option value="weekly">Weekly</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </div>

          <div>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={optional}
                onChange={(e) => setOptional(e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-gray-700">This task is optional</span>
            </label>
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              onClick={handleSave}
              className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600"
            >
              Add Task
            </Button>
            <Button
              variant="outline"
              onClick={onCancel}
              className="flex-1"
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

