'use client';

import { useState } from 'react';
import { Clock, Calendar } from 'lucide-react';

type Task = {
  name: string;
  scheduled_time?: string;
  frequency?: string;
  optional?: boolean;
};

type TaskSchedulerProps = {
  task: Task;
  onUpdate: (updates: Partial<Task>) => void;
};

export function TaskScheduler({ task, onUpdate }: TaskSchedulerProps) {
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showFrequencyPicker, setShowFrequencyPicker] = useState(false);

  const frequencies = [
    { value: 'daily', label: 'Daily' },
    { value: 'every_other_day', label: 'Every Other Day' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'custom', label: 'Custom' },
  ];

  const formatTime = (time: string) => {
    if (!time) return 'Not set';
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-600 mb-1">Scheduled Time</label>
          <button
            type="button"
            onClick={() => setShowTimePicker(!showTimePicker)}
            className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50"
          >
            <Clock className="w-4 h-4 text-gray-500" />
            <span>{formatTime(task.scheduled_time || '')}</span>
          </button>
          {showTimePicker && (
            <div className="mt-2">
              <input
                type="time"
                value={task.scheduled_time || ''}
                onChange={(e) => {
                  onUpdate({ scheduled_time: e.target.value });
                  setShowTimePicker(false);
                }}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-600 mb-1">Frequency</label>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowFrequencyPicker(!showFrequencyPicker)}
              className="flex items-center gap-2 w-full px-3 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50"
            >
              <Calendar className="w-4 h-4 text-gray-500" />
              <span className="flex-1 text-left">
                {frequencies.find((f) => f.value === task.frequency)?.label || 'Daily'}
              </span>
            </button>
            {showFrequencyPicker && (
              <div className="absolute z-10 mt-1 w-full bg-white border border-gray-300 rounded-md shadow-lg">
                {frequencies.map((freq) => (
                  <button
                    key={freq.value}
                    type="button"
                    onClick={() => {
                      onUpdate({ frequency: freq.value });
                      setShowFrequencyPicker(false);
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-gray-50 first:rounded-t-md last:rounded-b-md"
                  >
                    {freq.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

