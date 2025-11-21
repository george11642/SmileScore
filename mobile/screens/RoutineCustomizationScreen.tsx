import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  Alert,
  Switch,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { scheduleTaskNotifications } from '../lib/notifications/scheduleNotifications';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { areTasksSimilar } from '../lib/routines/taskNormalization';
import {
  Clock,
  Plus,
  Trash2,
  Save,
  Calendar,
  Settings,
  Lock,
} from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

type Task = {
  name: string;
  frequency: 'daily' | 'every_other_day' | 'weekly' | 'custom';
  scheduled_time?: string;
  optional?: boolean;
  is_custom?: boolean;
};

type RoutineSet = {
  id: string;
  name: string;
  description?: string;
  tasks: Task[];
  days_of_week?: number[]; // For custom schedules
};

export default function RoutineCustomizationScreen({ route, navigation }: any) {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const routineId = route?.params?.routineId;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [routineSets, setRoutineSets] = useState<RoutineSet[]>([]);
  const [selectedSet, setSelectedSet] = useState<string | null>(null);
  const [showTimePicker, setShowTimePicker] = useState<string | null>(null);
  const [timePickerValue, setTimePickerValue] = useState(new Date());
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskFrequency, setNewTaskFrequency] = useState<'daily' | 'every_other_day' | 'weekly' | 'custom'>('daily');
  const [showAddTask, setShowAddTask] = useState(false);

  useEffect(() => {
    if (user) {
      checkProTier();
      loadRoutines();
    }
  }, [user]);

  const checkProTier = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('subscriptions')
        .select('tier')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      setIsPro(data?.tier === 'pro');
    } catch (error) {
      console.error('Error checking subscription tier:', error);
    }
  };

  const loadRoutines = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('user_routines')
        .select('routine_template_id, routine_template:routine_templates(*), customized_tasks')
        .eq('user_id', user.id)
        .eq('is_active', true);

      if (data) {
        const sets: RoutineSet[] = data.map((r: any) => {
          const template = r.routine_template;
          const customData = r.customized_tasks || {};

          return {
            id: r.id,
            name: customData.name || template?.name || 'My Routine',
            description: customData.description || template?.description,
            tasks: customData.tasks || template?.tasks || [],
            days_of_week: customData.days_of_week || [0, 1, 2, 3, 4, 5, 6], // All days by default
          };
        });

        setRoutineSets(sets);
        if (sets.length > 0 && !selectedSet) {
          setSelectedSet(sets[0].id);
        }
      }
    } catch (error) {
      console.error('Error loading routines:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTimeChange = (event: any, selectedTime?: Date) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(null);
    }
    if (selectedTime && showTimePicker) {
      const timeString = selectedTime.toTimeString().slice(0, 5);
      updateTaskTime(showTimePicker, timeString);
    }
  };

  const updateTaskTime = (taskName: string, time: string) => {
    if (!selectedSet) return;

    setRoutineSets((prev) =>
      prev.map((set) => {
        if (set.id === selectedSet) {
          return {
            ...set,
            tasks: set.tasks.map((task) =>
              task.name === taskName ? { ...task, scheduled_time: time } : task
            ),
          };
        }
        return set;
      })
    );
  };

  const updateTaskFrequency = (taskName: string, frequency: Task['frequency']) => {
    if (!selectedSet) return;

    setRoutineSets((prev) =>
      prev.map((set) => {
        if (set.id === selectedSet) {
          return {
            ...set,
            tasks: set.tasks.map((task) =>
              task.name === taskName ? { ...task, frequency } : task
            ),
          };
        }
        return set;
      })
    );
  };

  const toggleTaskOptional = (taskName: string) => {
    if (!selectedSet) return;

    setRoutineSets((prev) =>
      prev.map((set) => {
        if (set.id === selectedSet) {
          return {
            ...set,
            tasks: set.tasks.map((task) =>
              task.name === taskName ? { ...task, optional: !task.optional } : task
            ),
          };
        }
        return set;
      })
    );
  };

  const addCustomTask = () => {
    if (!newTaskName.trim() || !selectedSet) return;

    const currentSet = routineSets.find((s) => s.id === selectedSet);
    if (!currentSet) return;

    // Check for duplicate/similar tasks
    const trimmedName = newTaskName.trim();
    const hasDuplicate = currentSet.tasks.some((task) =>
      areTasksSimilar(trimmedName, task.name)
    );

    if (hasDuplicate) {
      Alert.alert(
        'Duplicate Task',
        `A similar task already exists in this routine. Would you like to add it anyway?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add Anyway',
            onPress: () => {
              const newTask: Task = {
                name: trimmedName,
                frequency: newTaskFrequency,
                optional: false,
                is_custom: true,
              };

              setRoutineSets((prev) =>
                prev.map((set) => {
                  if (set.id === selectedSet) {
                    return {
                      ...set,
                      tasks: [...set.tasks, newTask],
                    };
                  }
                  return set;
                })
              );

              setNewTaskName('');
              setNewTaskFrequency('daily');
              setShowAddTask(false);
            },
          },
        ]
      );
      return;
    }

    const newTask: Task = {
      name: trimmedName,
      frequency: newTaskFrequency,
      optional: false,
      is_custom: true,
    };

    setRoutineSets((prev) =>
      prev.map((set) => {
        if (set.id === selectedSet) {
          return {
            ...set,
            tasks: [...set.tasks, newTask],
          };
        }
        return set;
      })
    );

    setNewTaskName('');
    setNewTaskFrequency('daily');
    setShowAddTask(false);
  };

  const removeTask = (taskName: string) => {
    if (!selectedSet) return;

    Alert.alert('Remove Task', 'Are you sure you want to remove this task?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setRoutineSets((prev) =>
            prev.map((set) => {
              if (set.id === selectedSet) {
                return {
                  ...set,
                  tasks: set.tasks.filter((task) => task.name !== taskName),
                };
              }
              return set;
            })
          );
        },
      },
    ]);
  };

  const saveCustomizations = async () => {
    if (!user || !selectedSet) return;

    setSaving(true);

    try {
      const set = routineSets.find((s) => s.id === selectedSet);
      if (!set) return;

      const customData = {
        name: set.name,
        description: set.description,
        tasks: set.tasks,
        days_of_week: set.days_of_week,
      };

      const { error } = await supabase
        .from('user_routines')
        .update({ customized_tasks: customData })
        .eq('id', selectedSet)
        .eq('user_id', user.id);

      if (error) throw error;

      // Reschedule notifications with updated routine times
      await scheduleTaskNotifications(user.id);

      Alert.alert('Success', 'Routine customization saved! Notifications have been updated.');
    } catch (error: any) {
      console.error('Error saving customizations:', error);
      Alert.alert('Error', error.message || 'Failed to save customizations');
    } finally {
      setSaving(false);
    }
  };

  const createNewRoutineSet = () => {
    Alert.prompt(
      'New Routine Set',
      'Enter a name for this routine set (e.g., "Weekday Routine", "Weekend Routine")',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create',
          onPress: (name) => {
            if (name && name.trim()) {
              const newSet: RoutineSet = {
                id: `temp-${Date.now()}`,
                name: name.trim(),
                tasks: [],
                days_of_week: [0, 1, 2, 3, 4, 5, 6],
              };
              setRoutineSets([...routineSets, newSet]);
              setSelectedSet(newSet.id);
            }
          },
        },
      ],
      'plain-text'
    );
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!isPro) {
    return (
      <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.content}>
          <View style={[styles.proLockCard, { backgroundColor: theme.colors.card }]}>
            <Lock size={48} color={theme.colors.primary} />
            <Text style={[styles.proLockTitle, { color: theme.colors.text }]}>
              Pro Feature
            </Text>
            <Text style={[styles.proLockText, { color: theme.colors.textSecondary }]}>
              Routine customization is available for Pro tier subscribers. Upgrade to customize task times,
              add custom tasks, and create multiple routine sets.
            </Text>
            <TouchableOpacity
              style={[styles.upgradeButton, { backgroundColor: theme.colors.primary }]}
              onPress={() => navigation.navigate('Subscription')}
            >
              <Text style={styles.upgradeButtonText}>Upgrade to Pro</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    );
  }

  const currentSet = routineSets.find((s) => s.id === selectedSet);

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Customize Routines</Text>

        {/* Routine Set Selector */}
        <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
          <View style={styles.setSelectorHeader}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Routine Sets</Text>
            <TouchableOpacity
              style={[styles.addSetButton, { backgroundColor: theme.colors.primary }]}
              onPress={createNewRoutineSet}
            >
              <Plus size={18} color="#fff" />
              <Text style={styles.addSetButtonText}>New Set</Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.setScroll}>
            {routineSets.map((set) => (
              <TouchableOpacity
                key={set.id}
                style={[
                  styles.setButton,
                  selectedSet === set.id && styles.setButtonActive,
                  { 
                    backgroundColor: theme.colors.background,
                    borderColor: selectedSet === set.id ? theme.colors.primary : 'transparent',
                  },
                ]}
                onPress={() => setSelectedSet(set.id)}
              >
                <Text
                  style={[
                    styles.setButtonText,
                    {
                      color:
                        selectedSet === set.id ? theme.colors.primary : theme.colors.textSecondary,
                    },
                  ]}
                >
                  {set.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Task Customization */}
        {currentSet && (
          <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Tasks - {currentSet.name}
            </Text>

            {currentSet.tasks.map((task, index) => (
              <View key={index} style={[styles.taskItem, { backgroundColor: theme.colors.background }]}>
                <View style={styles.taskHeader}>
                  <Text style={[styles.taskName, { color: theme.colors.text }]}>{task.name}</Text>
                  {task.is_custom && (
                    <TouchableOpacity
                      onPress={() => removeTask(task.name)}
                      style={styles.deleteButton}
                    >
                      <Trash2 size={18} color={theme.colors.notification} />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Time Picker */}
                <TouchableOpacity
                  style={styles.timePickerButton}
                  onPress={() => {
                    if (task.scheduled_time) {
                      const [hours, minutes] = task.scheduled_time.split(':');
                      const date = new Date();
                      date.setHours(parseInt(hours), parseInt(minutes));
                      setTimePickerValue(date);
                    }
                    setShowTimePicker(task.name);
                  }}
                >
                  <Clock size={18} color={theme.colors.primary} />
                  <Text style={[styles.timePickerText, { color: theme.colors.text }]}>
                    {task.scheduled_time || 'Set time'}
                  </Text>
                </TouchableOpacity>

                {/* Frequency Selector */}
                <View style={styles.frequencyContainer}>
                  <Text style={[styles.frequencyLabel, { color: theme.colors.textSecondary }]}>
                    Frequency:
                  </Text>
                  <View style={styles.frequencyButtons}>
                    {(['daily', 'every_other_day', 'weekly'] as const).map((freq) => (
                      <TouchableOpacity
                        key={freq}
                        style={[
                          styles.frequencyButton,
                          task.frequency === freq && styles.frequencyButtonActive,
                          { 
                            backgroundColor: theme.colors.background,
                            borderColor: task.frequency === freq ? theme.colors.primary : theme.colors.border,
                          },
                        ]}
                        onPress={() => updateTaskFrequency(task.name, freq)}
                      >
                        <Text
                          style={[
                            styles.frequencyButtonText,
                            {
                              color:
                                task.frequency === freq
                                  ? theme.colors.primary
                                  : theme.colors.textSecondary,
                            },
                          ]}
                        >
                          {freq.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Optional Toggle */}
                <View style={styles.optionalContainer}>
                  <Text style={[styles.optionalLabel, { color: theme.colors.textSecondary }]}>
                    Optional:
                  </Text>
                  <Switch
                    value={task.optional || false}
                    onValueChange={() => toggleTaskOptional(task.name)}
                    trackColor={{ false: '#767577', true: theme.colors.primary }}
                  />
                </View>
              </View>
            ))}

            {/* Add Custom Task */}
            {showAddTask ? (
              <View style={[styles.addTaskForm, { backgroundColor: theme.colors.background }]}>
                <TextInput
                  style={[styles.taskInput, { backgroundColor: theme.colors.background, color: theme.colors.text }]}
                  placeholder="Task name"
                  placeholderTextColor={theme.colors.textSecondary}
                  value={newTaskName}
                  onChangeText={setNewTaskName}
                />
                <View style={styles.addTaskActions}>
                  <TouchableOpacity
                    style={[styles.addTaskButton, { backgroundColor: theme.colors.primary }]}
                    onPress={addCustomTask}
                  >
                    <Text style={styles.addTaskButtonText}>Add</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.cancelTaskButton, { borderColor: theme.colors.border }]}
                    onPress={() => {
                      setShowAddTask(false);
                      setNewTaskName('');
                    }}
                  >
                    <Text style={[styles.cancelTaskButtonText, { color: theme.colors.textSecondary }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.addTaskButton, { backgroundColor: theme.colors.background }]}
                onPress={() => setShowAddTask(true)}
              >
                <Plus size={18} color={theme.colors.primary} />
                <Text style={[styles.addTaskButtonText, { color: theme.colors.primary }]}>
                  Add Custom Task
                </Text>
              </TouchableOpacity>
            )}

            {/* Save Button */}
            <TouchableOpacity
              style={[styles.saveButton, { backgroundColor: theme.colors.primary }]}
              onPress={saveCustomizations}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Save size={20} color="#fff" />
                  <Text style={styles.saveButtonText}>Save Customizations</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Time Picker Modal */}
        {showTimePicker && (
          <DateTimePicker
            value={timePickerValue}
            mode="time"
            is24Hour={false}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={handleTimeChange}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 24,
  },
  card: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 3,
        }),
  },
  proLockCard: {
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    marginTop: 40,
  },
  proLockTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
  },
  proLockText: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  upgradeButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  upgradeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  setSelectorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addSetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
  },
  addSetButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  setScroll: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  setButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginRight: 8,
  },
  setButtonActive: {
    borderWidth: 2,
    borderColor: '#667eea', // Will be overridden by inline style
  },
  setButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  taskItem: {
    padding: 16,
    marginBottom: 16,
    borderRadius: 12,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  taskName: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  deleteButton: {
    padding: 4,
  },
  timePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    marginBottom: 12,
  },
  timePickerText: {
    fontSize: 14,
  },
  frequencyContainer: {
    marginBottom: 12,
  },
  frequencyLabel: {
    fontSize: 14,
    marginBottom: 8,
  },
  frequencyButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  frequencyButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  frequencyButtonActive: {
    borderWidth: 2,
  },
  frequencyButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  optionalContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  optionalLabel: {
    fontSize: 14,
  },
  addTaskForm: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
  },
  taskInput: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 16,
  },
  addTaskActions: {
    flexDirection: 'row',
    gap: 8,
  },
  addTaskButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  addTaskButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cancelTaskButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
  },
  cancelTaskButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 20,
    gap: 8,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

