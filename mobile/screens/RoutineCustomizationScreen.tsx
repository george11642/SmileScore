import React, { useEffect, useState, useMemo } from 'react';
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
  Modal,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { checkSubscriptionAndPrompt } from '../lib/utils/subscriptionCheck';
import { scheduleTaskNotifications } from '../lib/notifications/scheduleNotifications';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { areTasksSimilar } from '../lib/routines/taskNormalization';
import { generateTaskWithAI, validateTaskName } from '../lib/ai/taskGeneration';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import {
  Clock,
  Plus,
  Trash2,
  Save,
  Calendar,
  Settings,
  Lock,
  ChevronDown,
  Sparkles,
  CheckCircle2,
} from 'lucide-react-native';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Badge } from '../components/ui/Badge';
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
  routine_set_type?: 'daily' | 'weekly' | 'custom'; // Track routine type: Daily, Weekly, or Custom
};

export default function RoutineCustomizationScreen({ route, navigation }: any) {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const routineId = route?.params?.routineId;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [routineSets, setRoutineSets] = useState<RoutineSet[]>([]);
  const [selectedSet, setSelectedSet] = useState<string | null>(null);
  const [showTimePicker, setShowTimePicker] = useState<string | null>(null);
  const [timePickerValue, setTimePickerValue] = useState(new Date());
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskFrequency, setNewTaskFrequency] = useState<'daily' | 'every_other_day' | 'weekly' | 'custom'>('daily');
  const [showAddTask, setShowAddTask] = useState(false);
  const [showNewRoutineModal, setShowNewRoutineModal] = useState(false);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [newRoutineReason, setNewRoutineReason] = useState('');
  const [newRoutineDays, setNewRoutineDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]); // Default: all days
  const [newRoutineScheduleType, setNewRoutineScheduleType] = useState<'daily' | 'weekly' | 'monthly' | 'custom'>('custom');
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [generatingTask, setGeneratingTask] = useState(false);
  const [generatingRoutineTasks, setGeneratingRoutineTasks] = useState(false);

  useEffect(() => {
    if (user) {
      checkProTier();
      checkSubscriptionStatus();
      loadRoutines();
    }
  }, [user]);

  const checkProTier = async () => {
    if (!user) return;

    try {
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
            setIsPro(false);
            return;
          }
        }
        setIsPro(data.tier === 'pro');
      } else {
        setIsPro(false);
      }
    } catch (error) {
      console.error('Error checking subscription tier:', error);
      setIsPro(false);
    }
  };

  const checkSubscriptionStatus = async () => {
    if (!user) return;
    try {
      const { checkSubscription: checkSub } = await import('../lib/utils/subscriptionCheck');
      const hasSub = await checkSub(user.id);
      setHasSubscription(hasSub);
    } catch (error) {
      console.error('Error checking subscription:', error);
      setHasSubscription(false);
    }
  };

  const loadRoutines = async () => {
    if (!user) return;

    try {
      // Load custom_routines, but handle gracefully if table doesn't exist
      let customRoutines: any[] = [];
      try {
        const customRoutinesResult = await supabase
          .from('custom_routines')
          .select('id, name, tasks, routine_set_type, days_of_week')
          .eq('user_id', user.id)
          .eq('is_active', true);
        
        if (customRoutinesResult.error) {
          // Table might not exist, just log and continue
          console.warn('custom_routines table may not exist:', customRoutinesResult.error);
        } else {
          customRoutines = customRoutinesResult.data || [];
        }
      } catch (error) {
        console.warn('Error loading custom_routines:', error);
      }

      // Clean up duplicates: Keep only the first daily and first weekly, mark others as inactive
      const dailyRoutines = customRoutines.filter((r: any) => r.routine_set_type === 'daily');
      const weeklyRoutines = customRoutines.filter((r: any) => r.routine_set_type === 'weekly');
      
      // Deactivate duplicate daily routines (keep the first one)
      if (dailyRoutines.length > 1) {
        const toDeactivate = dailyRoutines.slice(1);
        for (const dup of toDeactivate) {
          await supabase
            .from('custom_routines')
            .update({ is_active: false })
            .eq('id', dup.id)
            .eq('user_id', user.id);
        }
      }
      
      // Deactivate duplicate weekly routines (keep the first one)
      if (weeklyRoutines.length > 1) {
        const toDeactivate = weeklyRoutines.slice(1);
        for (const dup of toDeactivate) {
          await supabase
            .from('custom_routines')
            .update({ is_active: false })
            .eq('id', dup.id)
            .eq('user_id', user.id);
        }
      }
      
      // Reload after cleanup
      const { data: cleanedRoutines } = await supabase
        .from('custom_routines')
        .select('id, name, tasks, routine_set_type, days_of_week')
        .eq('user_id', user.id)
        .eq('is_active', true);
      
      if (cleanedRoutines) {
        customRoutines = cleanedRoutines;
      }
      
      // Separate routines by type
      // Note: We use 'daily' for daily routine and 'weekly' for weekly routine
      let dailyRoutine = customRoutines.find((r: any) => r.routine_set_type === 'daily');
      let weeklyRoutine = customRoutines.find((r: any) => r.routine_set_type === 'weekly');
      
      // Load tasks from user_routines to populate empty daily/weekly routines
      let userRoutinesTasks: any[] = [];
      try {
        const userRoutinesResult = await supabase
          .from('user_routines')
          .select('id, routine_template_id, routine_template:routine_templates(*), customized_tasks')
          .eq('user_id', user.id)
          .eq('is_active', true);
        
        if (userRoutinesResult.data && userRoutinesResult.data.length > 0) {
          userRoutinesTasks = userRoutinesResult.data.map((r: any) => {
            const template = r.routine_template;
            const customData = r.customized_tasks || {};
            const tasks = Array.isArray(customData.tasks) 
              ? customData.tasks 
              : (customData.tasks?.tasks || template?.tasks || []);

            return {
              tasks: tasks,
              sourceId: r.id,
            };
          });
        }
      } catch (error) {
        console.warn('Error loading user_routines tasks:', error);
      }
      
      // Combine all tasks from user_routines
      const allUserTasks = userRoutinesTasks.flatMap((ur: any) => ur.tasks || []);
      
      // Separate daily and weekly tasks
      const dailyTasks = allUserTasks.filter((task: any) => 
        !task.frequency || task.frequency === 'daily' || task.frequency === 'every_other_day'
      );
      const weeklyTasks = allUserTasks.filter((task: any) => 
        task.frequency === 'weekly'
      );
      
      // Populate empty daily routine with daily tasks
      if (dailyRoutine && (!dailyRoutine.tasks || !Array.isArray(dailyRoutine.tasks) || dailyRoutine.tasks.length === 0)) {
        if (dailyTasks.length > 0) {
          try {
            const { data: updated, error } = await supabase
              .from('custom_routines')
              .update({ tasks: dailyTasks })
              .eq('id', dailyRoutine.id)
              .eq('user_id', user.id)
              .select()
              .single();
            
            if (!error && updated) {
              dailyRoutine = updated;
            }
          } catch (error) {
            console.error('Error populating daily routine:', error);
          }
        }
      }
      
      // Populate empty weekly routine with weekly tasks
      if (weeklyRoutine && (!weeklyRoutine.tasks || !Array.isArray(weeklyRoutine.tasks) || weeklyRoutine.tasks.length === 0)) {
        if (weeklyTasks.length > 0) {
          try {
            const { data: updated, error } = await supabase
              .from('custom_routines')
              .update({ tasks: weeklyTasks })
              .eq('id', weeklyRoutine.id)
              .eq('user_id', user.id)
              .select()
              .single();
            
            if (!error && updated) {
              weeklyRoutine = updated;
            }
          } catch (error) {
            console.error('Error populating weekly routine:', error);
          }
        }
      }
      
      // Reload after populating if we made changes
      if ((dailyRoutine && dailyTasks.length > 0) || (weeklyRoutine && weeklyTasks.length > 0)) {
        const { data: reloaded } = await supabase
          .from('custom_routines')
          .select('id, name, tasks, routine_set_type, days_of_week')
          .eq('user_id', user.id)
          .eq('is_active', true);
        
        if (reloaded) {
          customRoutines = reloaded;
          dailyRoutine = customRoutines.find((r: any) => r.routine_set_type === 'daily');
          weeklyRoutine = customRoutines.find((r: any) => r.routine_set_type === 'weekly');
        }
      }
      
      // Migration: If daily/weekly don't exist, migrate existing routines
      // Priority: user_routines first (older routines), then custom_routines
      if (!dailyRoutine || !weeklyRoutine) {
        // First, check if there are routines from user_routines to migrate (these are older)
        let userRoutinesToMigrate: any[] = [];
        try {
          const userRoutinesResult = await supabase
            .from('user_routines')
            .select('id, routine_template_id, routine_template:routine_templates(*), customized_tasks')
            .eq('user_id', user.id)
            .eq('is_active', true)
            .order('created_at', { ascending: true }); // Oldest first
          
          if (userRoutinesResult.data && userRoutinesResult.data.length > 0) {
            userRoutinesToMigrate = userRoutinesResult.data.map((r: any) => {
        const template = r.routine_template;
        const customData = r.customized_tasks || {};
              const tasks = Array.isArray(customData.tasks) 
                ? customData.tasks 
                : (customData.tasks?.tasks || template?.tasks || []);

        return {
          name: customData.name || template?.name || 'My Routine',
                tasks: tasks,
                source: 'user_routines',
                sourceId: r.id,
        };
      });
          }
        } catch (error) {
          console.warn('Error loading user_routines for migration:', error);
        }
        
        // Find custom_routines without a type or with old types to migrate
        const routinesToMigrate = customRoutines.filter((r: any) => 
          !r.routine_set_type || 
          (r.routine_set_type !== 'daily' && r.routine_set_type !== 'weekly' && r.routine_set_type !== 'custom')
        );
        
        // Combine: user_routines first (priority for migration), then custom_routines
        const allRoutinesToMigrate = [
          ...userRoutinesToMigrate,
          ...routinesToMigrate.map((r: any) => ({ ...r, source: 'custom_routines' })),
        ];
        
        // Migrate first existing routine to daily if daily doesn't exist
        if (!dailyRoutine && allRoutinesToMigrate.length > 0) {
          const routineToMigrate = allRoutinesToMigrate[0];
          try {
            if (routineToMigrate.source === 'custom_routines') {
              // Update existing custom_routine
              const { data: updated, error } = await supabase
                .from('custom_routines')
                .update({
                  name: 'Daily Routine',
                  routine_set_type: 'daily',
                })
                .eq('id', routineToMigrate.id)
                .eq('user_id', user.id)
                .select()
                .single();
              
              if (!error && updated) {
                dailyRoutine = updated;
                allRoutinesToMigrate.shift(); // Remove from migration list
              }
            } else if (routineToMigrate.source === 'user_routines') {
              // Create new custom_routine from user_routine
              const { data: created, error } = await supabase
                .from('custom_routines')
                .insert({
                  user_id: user.id,
                  name: 'Daily Routine',
                  routine_set_type: 'daily',
                  tasks: routineToMigrate.tasks || [],
                  is_active: true,
                })
                .select()
                .single();
              
              if (!error && created) {
                dailyRoutine = created;
                allRoutinesToMigrate.shift(); // Remove from migration list
              }
            }
          } catch (error) {
            console.error('Error migrating routine to daily:', error);
          }
        }
        
        // Migrate next existing routine to weekly if weekly doesn't exist
        if (!weeklyRoutine && allRoutinesToMigrate.length > 0) {
          const routineToMigrate = allRoutinesToMigrate[0];
          try {
            if (routineToMigrate.source === 'custom_routines') {
              // Update existing custom_routine
              const { data: updated, error } = await supabase
                .from('custom_routines')
                .update({
                  name: 'Weekly Routine',
                  routine_set_type: 'weekly',
                })
                .eq('id', routineToMigrate.id)
                .eq('user_id', user.id)
                .select()
                .single();
              
              if (!error && updated) {
                weeklyRoutine = updated;
                allRoutinesToMigrate.shift(); // Remove from migration list
              }
            } else if (routineToMigrate.source === 'user_routines') {
              // Create new custom_routine from user_routine
              const { data: created, error } = await supabase
                .from('custom_routines')
                .insert({
                  user_id: user.id,
                  name: 'Weekly Routine',
                  routine_set_type: 'weekly',
                  tasks: routineToMigrate.tasks || [],
                  is_active: true,
                })
                .select()
                .single();
              
              if (!error && created) {
                weeklyRoutine = created;
                allRoutinesToMigrate.shift(); // Remove from migration list
              }
            }
          } catch (error) {
            console.error('Error migrating routine to weekly:', error);
          }
        }
        
        // Mark remaining custom_routines as custom, or create custom routines from user_routines
        for (const routine of allRoutinesToMigrate) {
          try {
            if (routine.source === 'custom_routines') {
              await supabase
                .from('custom_routines')
                .update({
                  routine_set_type: 'custom',
                })
                .eq('id', routine.id)
                .eq('user_id', user.id);
            } else if (routine.source === 'user_routines') {
              // Create custom routine from user_routine
              await supabase
                .from('custom_routines')
                .insert({
                  user_id: user.id,
                  name: routine.name || 'Custom Routine',
                  routine_set_type: 'custom',
                  tasks: routine.tasks || [],
                  is_active: true,
                });
            }
          } catch (error) {
            console.error('Error processing routine:', error);
          }
        }
        
        // Reload routines after migration to get updated state
        if (allRoutinesToMigrate.length > 0 || dailyRoutine || weeklyRoutine) {
          const { data: reloaded } = await supabase
            .from('custom_routines')
            .select('id, name, tasks, routine_set_type, days_of_week')
            .eq('user_id', user.id)
            .eq('is_active', true);
          
          if (reloaded) {
            customRoutines = reloaded;
            // Re-check after reload to avoid creating duplicates
            dailyRoutine = customRoutines.find((r: any) => r.routine_set_type === 'daily');
            weeklyRoutine = customRoutines.find((r: any) => r.routine_set_type === 'weekly');
          }
        }
      }
      
      // Filter custom routines - exclude any that have "Daily Routine" or "Weekly Routine" in name
      // These should be handled by the daily/weekly routines above
      const customRoutineList = customRoutines.filter((r: any) => 
        r.routine_set_type === 'custom' && 
        !r.name.includes('Daily Routine') && 
        !r.name.includes('Weekly Routine')
      );

      // Ensure we have exactly one daily routine
      let dailySet: RoutineSet;
      if (dailyRoutine) {
        // Use tasks from routine, or fallback to dailyTasks if routine is still empty
        const routineTasks = Array.isArray(dailyRoutine.tasks) && dailyRoutine.tasks.length > 0 
          ? dailyRoutine.tasks 
          : dailyTasks;
        
        dailySet = {
          id: `custom_${dailyRoutine.id}`,
          name: dailyRoutine.name || 'Daily Routine',
          description: undefined,
          tasks: routineTasks,
          days_of_week: [0, 1, 2, 3, 4, 5, 6],
          routine_set_type: 'daily',
        };
        
        // If routine was empty and we have tasks, update it
        if (routineTasks.length > 0 && (!dailyRoutine.tasks || dailyRoutine.tasks.length === 0)) {
          try {
            await supabase
              .from('custom_routines')
              .update({ tasks: routineTasks })
              .eq('id', dailyRoutine.id)
              .eq('user_id', user.id);
          } catch (error) {
            console.error('Error updating daily routine with tasks:', error);
          }
        }
      } else {
        // Create default daily routine if it doesn't exist
        try {
          const { data: newDaily, error } = await supabase
            .from('custom_routines')
            .insert({
              user_id: user.id,
              name: 'Daily Routine',
              routine_set_type: 'daily',
              tasks: [],
              is_active: true,
            })
            .select()
            .single();

          if (error && !error.message?.includes('duplicate')) {
            console.error('Error creating daily routine:', error);
          }

          if (newDaily) {
            dailySet = {
              id: `custom_${newDaily.id}`,
              name: 'Daily Routine',
              description: undefined,
              tasks: [],
              days_of_week: [0, 1, 2, 3, 4, 5, 6],
              routine_set_type: 'daily',
            };
          } else {
            // Fallback if creation fails
            dailySet = {
              id: 'daily_default',
              name: 'Daily Routine',
              description: undefined,
              tasks: [],
              days_of_week: [0, 1, 2, 3, 4, 5, 6],
              routine_set_type: 'daily',
            };
          }
        } catch (error) {
          console.error('Error creating daily routine:', error);
          dailySet = {
            id: 'daily_default',
            name: 'Daily Routine',
            description: undefined,
            tasks: [],
            days_of_week: [0, 1, 2, 3, 4, 5, 6],
            routine_set_type: 'daily',
          };
        }
      }

      // Ensure we have exactly one weekly routine
      let weeklySet: RoutineSet;
      if (weeklyRoutine) {
        // Use tasks from routine, or fallback to weeklyTasks if routine is still empty
        const routineTasks = Array.isArray(weeklyRoutine.tasks) && weeklyRoutine.tasks.length > 0 
          ? weeklyRoutine.tasks 
          : weeklyTasks;
        
        weeklySet = {
          id: `custom_${weeklyRoutine.id}`,
          name: weeklyRoutine.name || 'Weekly Routine',
          description: undefined,
          tasks: routineTasks,
          days_of_week: [0, 1, 2, 3, 4, 5, 6],
          routine_set_type: 'weekly',
        };
        
        // If routine was empty and we have tasks, update it
        if (routineTasks.length > 0 && (!weeklyRoutine.tasks || weeklyRoutine.tasks.length === 0)) {
          try {
            await supabase
              .from('custom_routines')
              .update({ tasks: routineTasks })
              .eq('id', weeklyRoutine.id)
              .eq('user_id', user.id);
          } catch (error) {
            console.error('Error updating weekly routine with tasks:', error);
          }
        }
      } else {
        // Create default weekly routine if it doesn't exist
        try {
          const { data: newWeekly, error } = await supabase
            .from('custom_routines')
            .insert({
              user_id: user.id,
              name: 'Weekly Routine',
              routine_set_type: 'weekly',
              tasks: [],
              is_active: true,
            })
            .select()
            .single();

          if (error && !error.message?.includes('duplicate')) {
            console.error('Error creating weekly routine:', error);
          }

          if (newWeekly) {
            weeklySet = {
              id: `custom_${newWeekly.id}`,
              name: 'Weekly Routine',
              description: undefined,
              tasks: [],
              days_of_week: [0, 1, 2, 3, 4, 5, 6],
              routine_set_type: 'weekly',
            };
          } else {
            // Fallback if creation fails
            weeklySet = {
              id: 'weekly_default',
              name: 'Weekly Routine',
              description: undefined,
              tasks: [],
              days_of_week: [0, 1, 2, 3, 4, 5, 6],
              routine_set_type: 'weekly',
            };
          }
        } catch (error) {
          console.error('Error creating weekly routine:', error);
          weeklySet = {
            id: 'weekly_default',
            name: 'Weekly Routine',
            description: undefined,
            tasks: [],
            days_of_week: [0, 1, 2, 3, 4, 5, 6],
            routine_set_type: 'weekly',
          };
        }
      }

      // Map custom routines to RoutineSet format
      const customRoutineSets: RoutineSet[] = customRoutineList.map((r: any) => ({
        id: `custom_${r.id}`,
        name: r.name,
        description: undefined,
        tasks: Array.isArray(r.tasks) ? r.tasks : [],
        days_of_week: Array.isArray(r.days_of_week) ? r.days_of_week : [0, 1, 2, 3, 4, 5, 6],
        routine_set_type: 'custom',
      }));

      // Combine: daily, weekly, then custom routines (only these three types)
      const allSets = [dailySet, weeklySet, ...customRoutineSets].filter(set => 
        set.routine_set_type === 'daily' || 
        set.routine_set_type === 'weekly' || 
        set.routine_set_type === 'custom'
      );
      setRoutineSets(allSets);
      if (allSets.length > 0 && !selectedSet) {
        setSelectedSet(allSets[0].id);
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
      if (Platform.OS === 'ios') {
        setShowTimePicker(null);
      }
    } else if (Platform.OS === 'ios' && event.type === 'dismissed') {
      setShowTimePicker(null);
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

  const addCustomTask = async () => {
    if (!selectedSet) {
      Alert.alert('Error', 'Please select a routine set first');
      return;
    }

    if (!user) {
      Alert.alert('Error', 'User not authenticated');
      return;
    }

    const currentSet = routineSets.find((s) => s.id === selectedSet);
    if (!currentSet) {
      Alert.alert('Error', 'Routine set not found');
      return;
    }

    let taskName = newTaskName.trim();

    // If empty or just whitespace, generate with AI
    if (!taskName) {
      setGeneratingTask(true);
      try {
        const existingTaskNames = currentSet.tasks.map(t => t.name);
        let generatedName: string | null = null;
        let attempts = 0;
        const maxAttempts = 3;
        
        // Retry up to 3 times if duplicate detected
        while (attempts < maxAttempts && (!generatedName || currentSet.tasks.some((task) => areTasksSimilar(generatedName!, task.name)))) {
          generatedName = await generateTaskWithAI('', existingTaskNames, user.id);
          attempts++;
          
          if (generatedName && currentSet.tasks.some((task) => areTasksSimilar(generatedName!, task.name))) {
            // If duplicate, try again with updated context
            existingTaskNames.push(generatedName);
          }
        }
        
        if (generatedName && validateTaskName(generatedName) && !currentSet.tasks.some((task) => areTasksSimilar(generatedName!, task.name))) {
          taskName = generatedName;
        } else {
          Alert.alert('Error', 'Failed to generate unique task. Please try entering a task name manually.');
          setGeneratingTask(false);
          return;
        }
      } catch (error) {
        console.error('Error generating task:', error);
        Alert.alert('Error', 'Failed to generate task. Please try entering a task name manually.');
        setGeneratingTask(false);
        return;
      } finally {
        setGeneratingTask(false);
      }
    } else {
      // User provided input - generate/improve with AI
      setGeneratingTask(true);
      try {
        const existingTaskNames = currentSet.tasks.map(t => t.name);
        let generatedName: string | null = null;
        let attempts = 0;
        const maxAttempts = 3;
        
        // Retry up to 3 times if duplicate detected
        while (attempts < maxAttempts && (!generatedName || currentSet.tasks.some((task) => areTasksSimilar(generatedName!, task.name)))) {
          generatedName = await generateTaskWithAI(taskName, existingTaskNames, user.id);
          attempts++;
          
          if (generatedName && currentSet.tasks.some((task) => areTasksSimilar(generatedName!, task.name))) {
            // If duplicate, try again with updated context
            existingTaskNames.push(generatedName);
          }
        }
        
        if (generatedName && validateTaskName(generatedName) && !currentSet.tasks.some((task) => areTasksSimilar(generatedName!, task.name))) {
          taskName = generatedName;
        }
        // If generation fails or is duplicate, use the user's input as-is
      } catch (error) {
        console.error('Error generating task:', error);
        // Continue with user's input if AI fails
      } finally {
        setGeneratingTask(false);
      }
    }

    // Check for duplicate/similar tasks
    const hasDuplicate = currentSet.tasks.some((task) =>
      areTasksSimilar(taskName, task.name)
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
                name: taskName,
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
      name: taskName,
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

  const removeTask = async (taskName: string) => {
    if (!selectedSet || !user) return;

    // Store original state for potential revert
    const originalSets = [...routineSets];
    const set = routineSets.find((s) => s.id === selectedSet);
    if (!set) return;

    // Update local state immediately for instant UI feedback
          setRoutineSets((prev) =>
      prev.map((s) => {
        if (s.id === selectedSet) {
                return {
            ...s,
            tasks: s.tasks.filter((task) => task.name !== taskName),
                };
              }
        return s;
            })
          );

    // Save to database in background
          try {
            const isCustomRoutine = selectedSet.startsWith('custom_');
            const routineId = selectedSet.replace(/^(user_|custom_)/, '');

            if (isCustomRoutine) {
              const updatedTasks = set.tasks.filter((task) => task.name !== taskName);
              
              const { error } = await supabase
                .from('custom_routines')
                .update({
                  tasks: updatedTasks,
                })
                .eq('id', routineId)
                .eq('user_id', user.id);

              if (error) {
                console.error('Error removing task from custom_routines:', error);
                // Revert state on error
          setRoutineSets(originalSets);
              }
            } else {
              const customData = {
                name: set.name,
                description: set.description,
                tasks: set.tasks.filter((task) => task.name !== taskName),
                days_of_week: set.days_of_week,
              };

              const { error } = await supabase
                .from('user_routines')
                .update({ customized_tasks: customData })
                .eq('id', routineId)
                .eq('user_id', user.id);

              if (error) {
                console.error('Error removing task from user_routines:', error);
                // Revert state on error
          setRoutineSets(originalSets);
              }
            }
          } catch (error) {
            console.error('Error removing task:', error);
            // Revert state on error
      setRoutineSets(originalSets);
          }
  };

  const saveCustomizations = async () => {
    if (!user || !selectedSet) {
      Alert.alert('Error', 'Please select a routine set');
      return;
    }

    // Check subscription before saving
    const hasSubscription = await checkSubscriptionAndPrompt(navigation);
    if (!hasSubscription) {
      return;
    }

    setSaving(true);

    try {
      const set = routineSets.find((s) => s.id === selectedSet);
      if (!set) {
        Alert.alert('Error', 'Routine set not found');
        return;
      }

      // Validate that tasks array exists
      if (!Array.isArray(set.tasks)) {
        Alert.alert('Error', 'Invalid task data');
        setSaving(false);
        return;
      }

      // Validate task names
      for (const task of set.tasks) {
        if (!task.name || !task.name.trim()) {
          Alert.alert('Error', 'All tasks must have a name');
          setSaving(false);
          return;
        }
      }

      // Determine if this is a user_routine or custom_routine
      const isCustomRoutine = selectedSet.startsWith('custom_');
      const routineId = selectedSet.replace(/^(user_|custom_)/, '');

      if (isCustomRoutine) {
        // Update custom_routines table
        // Determine routine type from the set's routine_set_type property
        let routineType = set.routine_set_type || 'custom';
        if (selectedSet === 'daily_default' || set.routine_set_type === 'daily') {
          routineType = 'daily';
        } else if (selectedSet === 'weekly_default' || set.routine_set_type === 'weekly') {
          routineType = 'weekly';
        }
        
        // Only update if it's not a default (which means it exists in DB)
        if (selectedSet !== 'daily_default' && selectedSet !== 'weekly_default') {
        const { error } = await supabase
          .from('custom_routines')
          .update({
            name: set.name,
            tasks: set.tasks,
            routine_set_type: routineType,
          })
          .eq('id', routineId)
          .eq('user_id', user.id);

          if (error) {
            console.error('Error updating custom_routines:', error);
            throw error;
          }
        } else {
          // For default routines, create them in the database
          const { data: newRoutine, error } = await supabase
            .from('custom_routines')
            .insert({
              user_id: user.id,
              name: set.name,
              routine_set_type: routineType,
              tasks: set.tasks,
              is_active: true,
            })
            .select()
            .single();

          if (error) {
            console.error('Error creating routine:', error);
            throw error;
          }

          // Update the selectedSet to use the new ID and reload routines
          if (newRoutine) {
            await loadRoutines();
            setSelectedSet(`custom_${newRoutine.id}`);
          }
        }
      } else {
        // Update user_routines customized_tasks
        const customData = {
          name: set.name,
          description: set.description,
          tasks: set.tasks,
          days_of_week: set.days_of_week,
        };

        const { error } = await supabase
          .from('user_routines')
          .update({ customized_tasks: customData })
          .eq('id', routineId)
          .eq('user_id', user.id);

        if (error) throw error;
      }

      // Reschedule notifications with updated routine times
      await scheduleTaskNotifications(user.id);

      // Reload routines to reflect changes
      await loadRoutines();

      // Navigate back to the main routines screen
      navigation.goBack();
      
      // Show success message after navigation
      Alert.alert('Success', 'Routine customization saved! Notifications have been updated.');
    } catch (error: any) {
      console.error('Error saving customizations:', error);
      Alert.alert('Error', error.message || 'Failed to save customizations');
    } finally {
      setSaving(false);
    }
  };

  const createNewRoutineSet = async () => {
    if (!user) {
      Alert.alert('Error', 'User not authenticated');
      return;
    }

    // Check subscription before creating routine
    const hasSubscription = await checkSubscriptionAndPrompt(navigation);
    if (!hasSubscription) {
      return;
    }

    if (!newRoutineName.trim()) {
      Alert.alert('Error', 'Please enter a routine name');
      return;
    }

    // Validate routine name length
    if (newRoutineName.trim().length > 50) {
      Alert.alert('Error', 'Routine name must be 50 characters or less');
      return;
    }

    try {
      setSaving(true);
      setGeneratingRoutineTasks(true);
      
      // All new routines are custom (daily and weekly are fixed)
      const routineType = 'custom';

      // Generate tasks based on the reason if provided
      let generatedTasks: Task[] = [];
      if (newRoutineReason.trim()) {
        // Generate 3-5 tasks based on the reason
        const numTasks = 4;
        const existingTaskNames: string[] = [];
        
        for (let i = 0; i < numTasks; i++) {
          const taskInput = i === 0 
            ? `Create a dental hygiene task for: ${newRoutineReason.trim()}`
            : `Create another unique dental hygiene task for: ${newRoutineReason.trim()}`;
          
          const generatedName = await generateTaskWithAI(taskInput, existingTaskNames, user.id);
          
          if (generatedName && validateTaskName(generatedName) && !existingTaskNames.some(name => areTasksSimilar(generatedName, name))) {
            generatedTasks.push({
              name: generatedName,
              frequency: 'daily',
              optional: false,
              is_custom: true,
            });
            existingTaskNames.push(generatedName);
          }
          
          // Small delay to avoid rate limiting
          if (i < numTasks - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      }

      // Determine days_of_week based on schedule type
      let daysOfWeek: number[] = newRoutineDays;
      if (newRoutineScheduleType === 'daily') {
        daysOfWeek = [0, 1, 2, 3, 4, 5, 6]; // All days
      } else if (newRoutineScheduleType === 'weekly') {
        daysOfWeek = [0, 1, 2, 3, 4, 5, 6]; // All days (weekly frequency)
      } else if (newRoutineScheduleType === 'monthly') {
        daysOfWeek = [0]; // First day of month (will be handled differently)
      }
      // For 'custom', use the selected days

      // Create new custom routine in database with generated tasks
      const { data: newRoutine, error } = await supabase
        .from('custom_routines')
        .insert({
          user_id: user.id,
          name: newRoutineName.trim(),
          routine_set_type: routineType,
          tasks: generatedTasks,
          days_of_week: daysOfWeek,
          is_active: true,
        })
        .select()
        .single();

      if (error) {
        // Check if it's a table not found error
        if (error.message?.includes('relation') || error.message?.includes('does not exist')) {
          Alert.alert(
            'Error',
            'Custom routines feature is not available. Please contact support or use existing routines.'
          );
          console.error('custom_routines table may not exist:', error);
        } else {
          throw error;
        }
        return;
      }

      if (!newRoutine) {
        Alert.alert('Error', 'Failed to create routine set');
        return;
      }

      // Reload routines to get the new one with proper ID
      await loadRoutines();
      
      // Select the newly created routine
      setSelectedSet(`custom_${newRoutine.id}`);

      // Reset modal state
      setShowNewRoutineModal(false);
      setNewRoutineName('');
      setNewRoutineReason('');
      setNewRoutineDays([0, 1, 2, 3, 4, 5, 6]);
      setNewRoutineScheduleType('custom');

      const taskCount = generatedTasks.length;
      Alert.alert(
        'Success', 
        taskCount > 0 
          ? `New routine set created with ${taskCount} AI-generated task${taskCount > 1 ? 's' : ''}!`
          : 'New routine set created!'
      );
    } catch (error: any) {
      console.error('Error creating routine set:', error);
      Alert.alert('Error', error.message || 'Failed to create routine set. Please try again.');
    } finally {
      setSaving(false);
      setGeneratingRoutineTasks(false);
    }
  };

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    const safeInsetsTop = insets?.top ?? 0;
    const safeInsetsBottom = insets?.bottom ?? 0;
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
      },
      content: {
        padding: rs(20),
        paddingTop: safeInsetsTop + rvs(20),
        paddingBottom: safeInsetsBottom + rvs(40),
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
        marginBottom: rvs(24),
      },
      card: {
        borderRadius: responsiveBorderRadius(16),
        padding: rs(20),
        marginBottom: rvs(20),
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(2) },
              shadowOpacity: 0.1,
              shadowRadius: rvs(4),
              elevation: 3,
            }),
      },
      proLockCard: {
        borderRadius: responsiveBorderRadius(16),
        padding: rs(40),
        alignItems: 'center',
        marginTop: rvs(40),
      },
      proLockTitle: {
        fontSize: rms(24),
        fontWeight: '700',
        marginTop: rvs(16),
        marginBottom: rvs(8),
      },
      proLockText: {
        fontSize: rms(16),
        textAlign: 'center',
        lineHeight: rms(24),
        marginBottom: rvs(24),
      },
      upgradeButton: {
        paddingVertical: rvs(12),
        paddingHorizontal: rs(24),
        borderRadius: responsiveBorderRadius(12),
      },
      upgradeButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      sectionTitle: {
        fontSize: rms(18),
        fontWeight: '700',
        marginBottom: rvs(16),
      },
      setSelectorHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: rvs(12),
      },
      addSetButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: rvs(8),
        paddingHorizontal: rs(12),
        borderRadius: responsiveBorderRadius(8),
        gap: rs(6),
      },
      addSetButtonText: {
        color: '#fff',
        fontSize: rms(14),
        fontWeight: '600',
      },
      setScroll: {
        marginHorizontal: rs(-20),
        paddingHorizontal: rs(20),
      },
      setButton: {
        paddingVertical: rvs(12),
        paddingHorizontal: rs(20),
        borderRadius: responsiveBorderRadius(12),
        marginRight: rs(12),
        borderWidth: 1,
        minWidth: rs(100),
        alignItems: 'center',
      },
      setButtonActive: {
        borderWidth: 2.5,
      },
      setButtonText: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      taskItem: {
        padding: rs(16),
        marginBottom: rvs(12),
        borderRadius: responsiveBorderRadius(12),
        borderWidth: 1,
      },
      taskHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: rvs(8),
      },
      taskHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(8),
      },
      expandButton: {
        padding: rs(6),
        borderRadius: responsiveBorderRadius(6),
      },
      advancedSection: {
        marginTop: rvs(12),
        paddingTop: rvs(12),
        borderTopWidth: 1,
        borderTopColor: 'rgba(128, 128, 128, 0.15)',
      },
      taskName: {
        fontSize: rms(16),
        fontWeight: '600',
        flex: 1,
        lineHeight: rms(22),
      },
      deleteButton: {
        padding: rs(6),
        borderRadius: responsiveBorderRadius(6),
      },
      timeButton: {
        padding: rs(6),
        borderRadius: responsiveBorderRadius(6),
      },
      timePickerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(8),
        paddingVertical: rvs(10),
        paddingHorizontal: rs(12),
        borderRadius: responsiveBorderRadius(8),
        marginBottom: rvs(8),
        borderWidth: 1,
      },
      timePickerText: {
        fontSize: rms(14),
        fontWeight: '500',
      },
      frequencyContainer: {
        marginBottom: rvs(12),
      },
      frequencyLabel: {
        fontSize: rms(14),
        marginBottom: rvs(8),
      },
      frequencyButtons: {
        flexDirection: 'row',
        gap: rs(8),
        flexWrap: 'wrap',
      },
      frequencyButton: {
        paddingVertical: rvs(10),
        paddingHorizontal: rs(16),
        borderRadius: responsiveBorderRadius(10),
        borderWidth: 1.5,
        minWidth: rs(90),
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center',
      },
      frequencyButtonActive: {
        borderWidth: 2,
      },
      frequencyButtonText: {
        fontSize: rms(13),
        fontWeight: '600',
      },
      optionalContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: rvs(8),
      },
      optionalLabel: {
        fontSize: rms(14),
      },
      optionalSubtext: {
        fontSize: rms(12),
      },
      addTaskForm: {
        marginTop: rvs(16),
        padding: rs(16),
        borderRadius: responsiveBorderRadius(12),
      },
      taskInput: {
        padding: rvs(12),
        borderRadius: responsiveBorderRadius(8),
        marginBottom: rvs(12),
        fontSize: rms(16),
      },
      addTaskActions: {
        flexDirection: 'row',
        gap: rs(8),
      },
      addTaskButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: rvs(12),
        borderRadius: responsiveBorderRadius(8),
        gap: rs(8),
      },
      addTaskButtonText: {
        color: '#fff',
        fontSize: rms(14),
        fontWeight: '600',
      },
      cancelTaskButton: {
        flex: 1,
        paddingVertical: rvs(12),
        borderRadius: responsiveBorderRadius(8),
        borderWidth: 2,
        alignItems: 'center',
      },
      cancelTaskButtonText: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      generatingText: {
        fontSize: rms(12),
        marginTop: rvs(8),
        textAlign: 'center',
        fontStyle: 'italic',
      },
      saveButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: rvs(14),
        borderRadius: responsiveBorderRadius(12),
        marginTop: rvs(20),
        gap: rs(8),
      },
      saveButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: rs(20),
      },
      modalContent: {
        width: '100%',
        maxWidth: rs(400),
        borderRadius: responsiveBorderRadius(16),
        padding: rs(24),
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 4px 6px rgba(0, 0, 0, 0.3)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(4) },
              shadowOpacity: 0.3,
              shadowRadius: rvs(8),
              elevation: 10,
            }),
      },
      modalTitle: {
        fontSize: rms(24),
        fontWeight: '700',
        marginBottom: rvs(8),
      },
      modalSubtitle: {
        fontSize: rms(14),
        marginBottom: rvs(20),
        lineHeight: rms(20),
      },
      modalLabel: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      modalRoutineTypeButtons: {
        flexDirection: 'row',
        gap: rs(12),
        marginBottom: rvs(16),
      },
      modalRoutineTypeButton: {
        flex: 1,
        paddingVertical: rvs(14),
        paddingHorizontal: rs(16),
        borderRadius: responsiveBorderRadius(10),
        borderWidth: 2,
        alignItems: 'center',
      },
      modalRoutineTypeButtonActive: {
        borderWidth: 2,
      },
      modalRoutineTypeButtonText: {
        fontSize: rms(16),
        fontWeight: '600',
      },
      modalInput: {
        padding: rvs(12),
        borderRadius: responsiveBorderRadius(8),
        marginBottom: rvs(20),
        fontSize: rms(16),
        borderWidth: 1,
      },
      modalActions: {
        flexDirection: 'row',
        gap: rs(12),
      },
      modalCancelButton: {
        flex: 1,
        paddingVertical: rvs(12),
        borderRadius: responsiveBorderRadius(8),
        borderWidth: 1,
        alignItems: 'center',
      },
      modalCancelButtonText: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      scheduleTypeContainer: {
        flexDirection: 'row',
        gap: rs(8),
        marginTop: rvs(8),
        marginBottom: rvs(16),
      },
      scheduleTypeButton: {
        flex: 1,
        paddingVertical: rvs(10),
        paddingHorizontal: rs(12),
        borderRadius: responsiveBorderRadius(8),
        borderWidth: 1,
        alignItems: 'center',
      },
      scheduleTypeButtonText: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      daysSelectorContainer: {
        marginTop: rvs(8),
        marginBottom: rvs(16),
      },
      daysRow: {
        flexDirection: 'row',
        gap: rs(8),
        marginBottom: rvs(12),
        justifyContent: 'space-between',
      },
      dayButton: {
        width: rs(40),
        height: rs(40),
        borderRadius: rs(20),
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
      },
      dayButtonText: {
        fontSize: rms(12),
        fontWeight: '600',
      },
      presetButtonsRow: {
        flexDirection: 'row',
        gap: rs(8),
      },
      presetButton: {
        flex: 1,
        paddingVertical: rvs(8),
        paddingHorizontal: rs(12),
        borderRadius: responsiveBorderRadius(8),
        borderWidth: 1,
        alignItems: 'center',
      },
      presetButtonText: {
        fontSize: rms(12),
        fontWeight: '600',
      },
      modalCreateButton: {
        flex: 1,
        paddingVertical: rvs(12),
        borderRadius: responsiveBorderRadius(8),
        alignItems: 'center',
      },
      modalCreateButtonText: {
        color: '#fff',
        fontSize: rms(14),
        fontWeight: '600',
      },
      emptyTasksContainer: {
        padding: rs(40),
        alignItems: 'center',
        borderRadius: responsiveBorderRadius(12),
        marginTop: rvs(8),
      },
      emptyTasksIcon: {
        fontSize: rms(48),
        marginBottom: rvs(12),
      },
      emptyTasksTitle: {
        fontSize: rms(18),
        fontWeight: '700',
        marginBottom: rvs(8),
      },
      emptyTasksText: {
        fontSize: rms(14),
        textAlign: 'center',
        lineHeight: rms(20),
      },
    });
  }, [scaling, insets]);

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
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
              style={[styles.addSetButton, { backgroundColor: hasSubscription ? theme.colors.primary : theme.colors.textSecondary, opacity: hasSubscription ? 1 : 0.6 }]}
              onPress={async () => {
                if (!hasSubscription) {
                  await checkSubscriptionAndPrompt(navigation);
                  return;
                }
                setShowNewRoutineModal(true);
              }}
            >
              {!hasSubscription && <Lock size={14} color="#fff" style={{ marginRight: 4 }} />}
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

            {currentSet.tasks.length === 0 ? (
              <EmptyState
                icon="📋"
                title="No tasks yet"
                description="Add your first task to get started with this routine"
                style={{ paddingVertical: 32 }}
              />
            ) : (
              currentSet.tasks.map((task, index) => {
                const taskKey = `${task.name}-${index}`;
                const isExpanded = expandedTasks.has(taskKey);
                
                return (
                  <Card key={index} variant="outlined" padding="md" style={{ marginBottom: scaling.verticalScale(12) }}>
                    <View style={styles.taskHeader}>
                      <View style={{ flex: 1, marginRight: scaling.scale(12) }}>
                        <Text style={[styles.taskName, { color: theme.colors.text }]}>{task.name}</Text>
                        {task.scheduled_time && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: scaling.verticalScale(4), gap: scaling.scale(6) }}>
                            <Clock size={14} color={theme.colors.textSecondary} />
                            <Text style={{ fontSize: scaling.moderateScale(12), color: theme.colors.textSecondary }}>
                              {task.scheduled_time}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.taskHeaderActions}>
                        {task.optional && (
                          <Badge variant="neutral" size="sm" style={{ marginRight: scaling.scale(4) }}>
                            Optional
                          </Badge>
                        )}
                        <TouchableOpacity
                          onPress={() => {
                            if (task.scheduled_time) {
                              const [hours, minutes] = task.scheduled_time.split(':');
                              const date = new Date();
                              date.setHours(parseInt(hours), parseInt(minutes));
                              setTimePickerValue(date);
                            }
                            setShowTimePicker(task.name);
                          }}
                          style={[styles.timeButton, { backgroundColor: task.scheduled_time ? theme.colors.primaryLight + '20' : theme.colors.backgroundSecondary }]}
                          activeOpacity={0.7}
                        >
                          <Clock size={16} color={task.scheduled_time ? theme.colors.primary : theme.colors.textSecondary} />
                        </TouchableOpacity>
                        {task.is_custom && (
                          <TouchableOpacity
                            onPress={() => removeTask(task.name)}
                            style={[styles.deleteButton, { backgroundColor: theme.colors.notificationLight }]}
                            activeOpacity={0.7}
                          >
                            <Trash2 size={16} color={theme.colors.notification} />
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          onPress={() => {
                            const newExpanded = new Set(expandedTasks);
                            if (isExpanded) {
                              newExpanded.delete(taskKey);
                            } else {
                              newExpanded.add(taskKey);
                            }
                            setExpandedTasks(newExpanded);
                          }}
                          style={[styles.expandButton, { backgroundColor: theme.colors.backgroundSecondary }]}
                          activeOpacity={0.7}
                        >
                          <ChevronDown 
                            size={18} 
                            color={theme.colors.textSecondary}
                            style={{ transform: [{ rotate: isExpanded ? '180deg' : '0deg' }] }}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>

                  {/* Advanced Options - Collapsible */}
                  {isExpanded && (
                    <View style={styles.advancedSection}>
                      {/* Frequency Selector */}
                      <View style={styles.frequencyContainer}>
                        <Text style={[styles.frequencyLabel, { color: theme.colors.text, fontWeight: '600' }]}>
                          Frequency
                        </Text>
                        <View style={styles.frequencyButtons}>
                          {(['daily', 'every_other_day', 'weekly'] as const).map((freq) => (
                            <TouchableOpacity
                              key={freq}
                              style={[
                                styles.frequencyButton,
                                task.frequency === freq && styles.frequencyButtonActive,
                                { 
                                  backgroundColor: task.frequency === freq ? theme.colors.primaryLight + '20' : theme.colors.backgroundSecondary,
                                  borderColor: task.frequency === freq ? theme.colors.primary : theme.colors.border,
                                },
                              ]}
                              onPress={() => updateTaskFrequency(task.name, freq)}
                              activeOpacity={0.7}
                            >
                              {task.frequency === freq && (
                                <CheckCircle2 size={14} color={theme.colors.primary} style={{ marginRight: scaling.scale(4) }} />
                              )}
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
                                {freq.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>

                      {/* Optional Toggle */}
                      <View style={styles.optionalContainer}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.optionalLabel, { color: theme.colors.text, fontWeight: '600' }]}>
                            Optional Task
                          </Text>
                          <Text style={[styles.optionalSubtext, { color: theme.colors.textSecondary, fontSize: scaling.moderateScale(12), marginTop: scaling.verticalScale(2) }]}>
                            Mark as optional if this task is not required daily
                          </Text>
                        </View>
                        <Switch
                          value={task.optional || false}
                          onValueChange={() => toggleTaskOptional(task.name)}
                          trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                          thumbColor="#fff"
                        />
                      </View>
                    </View>
                  )}
                  </Card>
              );
              })
            )}

            {/* Add Custom Task */}
            {showAddTask ? (
              <View style={[styles.addTaskForm, { backgroundColor: theme.colors.background }]}>
                <TextInput
                  style={[
                    styles.taskInput,
                    {
                      backgroundColor: theme.colors.background,
                      color: theme.colors.text,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                    },
                  ]}
                  placeholder="Describe task or leave empty for AI suggestion"
                  placeholderTextColor={theme.colors.textSecondary}
                  value={newTaskName}
                  onChangeText={setNewTaskName}
                  autoFocus={Platform.OS !== 'ios'}
                  returnKeyType="done"
                  onSubmitEditing={addCustomTask}
                  editable={!generatingTask}
                />
                <View style={styles.addTaskActions}>
                  <TouchableOpacity
                    style={[
                      styles.addTaskButton,
                      { backgroundColor: theme.colors.primary, opacity: generatingTask ? 0.6 : 1 },
                    ]}
                    onPress={addCustomTask}
                    disabled={generatingTask}
                  >
                    {generatingTask ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={styles.addTaskButtonText}>Generate & Add</Text>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.cancelTaskButton, { borderColor: theme.colors.border }]}
                    onPress={() => {
                      setShowAddTask(false);
                      setNewTaskName('');
                    }}
                    disabled={generatingTask}
                  >
                    <Text style={[styles.cancelTaskButtonText, { color: theme.colors.textSecondary }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                </View>
                {generatingTask && (
                  <Text style={[styles.generatingText, { color: theme.colors.textSecondary }]}>
                    Generating task with AI...
                  </Text>
                )}
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.addTaskButton, { backgroundColor: theme.colors.backgroundSecondary, borderWidth: 2, borderColor: theme.colors.primary, borderStyle: 'dashed' }]}
                onPress={() => setShowAddTask(true)}
                activeOpacity={0.7}
              >
                <View style={{ backgroundColor: theme.colors.primaryLight + '20', borderRadius: responsiveBorderRadius(8), padding: scaling.scale(8), marginRight: scaling.scale(8) }}>
                  <Plus size={20} color={theme.colors.primary} />
                </View>
                <Text style={[styles.addTaskButtonText, { color: theme.colors.primary, fontWeight: '600' }]}>
                  Add Custom Task
                </Text>
              </TouchableOpacity>
            )}

            {/* Save Button */}
            <Button
              onPress={saveCustomizations}
              variant="primary"
              size="lg"
              loading={saving}
              disabled={saving}
              fullWidth
              style={{ marginTop: scaling.verticalScale(24) }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaling.scale(8) }}>
                <Save size={20} color="#fff" />
                <Text style={{ color: '#fff', fontSize: scaling.moderateScale(16), fontWeight: '600' }}>Save Customizations</Text>
              </View>
            </Button>
          </View>
        )}

        {/* Time Picker Modal */}
        <Modal
          visible={!!showTimePicker}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowTimePicker(null)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowTimePicker(null)}
          >
            <TouchableOpacity
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
              style={[styles.modalContent, { backgroundColor: theme.colors.card, alignItems: 'center', padding: scaling.scale(24) }]}
            >
              <Text style={[styles.modalTitle, { color: theme.colors.text, marginBottom: scaling.verticalScale(16) }]}>Set Time</Text>
              <DateTimePicker
                value={timePickerValue}
                mode="time"
                is24Hour={false}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleTimeChange}
              />
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* New Routine Set Modal */}
        <Modal
          visible={showNewRoutineModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowNewRoutineModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: theme.colors.card }]}>
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>New Custom Routine</Text>
              <Text style={[styles.modalSubtitle, { color: theme.colors.textSecondary }]}>
                Create a custom routine set. Daily and Weekly routines are already available.
              </Text>

              <Text style={[styles.modalLabel, { color: theme.colors.text, marginTop: 16 }]}>
                Routine Name
              </Text>
              <TextInput
                  style={[
                  styles.modalInput,
                    {
                      backgroundColor: theme.colors.background,
                    color: theme.colors.text,
                    borderColor: theme.colors.border,
                    marginTop: 8,
                  },
                ]}
                placeholder="Enter routine name (e.g., 'Morning Routine', 'Before Bed')"
                placeholderTextColor={theme.colors.textSecondary}
                value={newRoutineName}
                onChangeText={setNewRoutineName}
              />

              <Text style={[styles.modalLabel, { color: theme.colors.text, marginTop: 16 }]}>
                Schedule
              </Text>
              <View style={styles.scheduleTypeContainer}>
                {(['daily', 'weekly', 'monthly', 'custom'] as const).map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.scheduleTypeButton,
                      {
                        backgroundColor: newRoutineScheduleType === type ? theme.colors.primary : theme.colors.background,
                        borderColor: theme.colors.border,
                      },
                    ]}
                    onPress={() => {
                      setNewRoutineScheduleType(type);
                      if (type === 'daily') {
                        setNewRoutineDays([0, 1, 2, 3, 4, 5, 6]);
                      } else if (type === 'weekly') {
                        setNewRoutineDays([0, 1, 2, 3, 4, 5, 6]);
                      } else if (type === 'monthly') {
                        setNewRoutineDays([0]); // First day of month
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.scheduleTypeButtonText,
                        {
                          color: newRoutineScheduleType === type ? '#fff' : theme.colors.text,
                        },
                      ]}
                    >
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {newRoutineScheduleType === 'custom' && (
                <View style={styles.daysSelectorContainer}>
                  <Text style={[styles.modalLabel, { color: theme.colors.text, marginTop: 12, marginBottom: 8 }]}>
                    Select Days
                  </Text>
                  <View style={styles.daysRow}>
                    {[
                      { label: 'Sun', value: 0 },
                      { label: 'Mon', value: 1 },
                      { label: 'Tue', value: 2 },
                      { label: 'Wed', value: 3 },
                      { label: 'Thu', value: 4 },
                      { label: 'Fri', value: 5 },
                      { label: 'Sat', value: 6 },
                    ].map((day) => (
                      <TouchableOpacity
                        key={day.value}
                        style={[
                          styles.dayButton,
                          {
                            backgroundColor: newRoutineDays.includes(day.value)
                              ? theme.colors.primary
                              : theme.colors.background,
                            borderColor: theme.colors.border,
                          },
                        ]}
                        onPress={() => {
                          if (newRoutineDays.includes(day.value)) {
                            setNewRoutineDays(newRoutineDays.filter((d) => d !== day.value));
                          } else {
                            setNewRoutineDays([...newRoutineDays, day.value].sort());
                          }
                        }}
                      >
                        <Text
                          style={[
                            styles.dayButtonText,
                            {
                              color: newRoutineDays.includes(day.value) ? '#fff' : theme.colors.text,
                            },
                          ]}
                        >
                          {day.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <View style={styles.presetButtonsRow}>
                    <TouchableOpacity
                      style={[styles.presetButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                      onPress={() => setNewRoutineDays([1, 2, 3, 4, 5])}
                    >
                      <Text style={[styles.presetButtonText, { color: theme.colors.text }]}>Weekdays</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.presetButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                      onPress={() => setNewRoutineDays([0, 6])}
                    >
                      <Text style={[styles.presetButtonText, { color: theme.colors.text }]}>Weekends</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.presetButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
                      onPress={() => setNewRoutineDays([0, 1, 2, 3, 4, 5, 6])}
                    >
                      <Text style={[styles.presetButtonText, { color: theme.colors.text }]}>All Days</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <Text style={[styles.modalLabel, { color: theme.colors.text, marginTop: 16 }]}>
                Why are you creating this routine? (Optional)
                  </Text>
              <Text style={[styles.modalSubtitle, { color: theme.colors.textSecondary, fontSize: 12, marginTop: 4 }]}>
                Describe your goal or reason. We'll generate tasks based on this.
                  </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: theme.colors.background,
                    color: theme.colors.text,
                    borderColor: theme.colors.border,
                    marginTop: 8,
                    minHeight: 80,
                    textAlignVertical: 'top',
                  },
                ]}
                placeholder="e.g., 'I want to improve my gum health' or 'I have sensitive teeth and need gentle care'"
                placeholderTextColor={theme.colors.textSecondary}
                value={newRoutineReason}
                onChangeText={setNewRoutineReason}
                multiline
                numberOfLines={3}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalCancelButton, { borderColor: theme.colors.border }]}
                  onPress={() => {
                    setShowNewRoutineModal(false);
                    setNewRoutineName('');
                    setNewRoutineReason('');
                    setNewRoutineDays([0, 1, 2, 3, 4, 5, 6]);
                    setNewRoutineScheduleType('custom');
                  }}
                >
                  <Text style={[styles.modalCancelButtonText, { color: theme.colors.textSecondary }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalCreateButton, { backgroundColor: theme.colors.primary, opacity: (saving || generatingRoutineTasks || !newRoutineName.trim()) ? 0.6 : 1 }]}
                  onPress={createNewRoutineSet}
                  disabled={saving || generatingRoutineTasks || !newRoutineName.trim()}
                >
                  {saving || generatingRoutineTasks ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.modalCreateButtonText}>
                      {newRoutineReason.trim() ? 'Create & Generate Tasks' : 'Create'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
              {generatingRoutineTasks && (
                <Text style={[styles.generatingText, { color: theme.colors.textSecondary, marginTop: 12, textAlign: 'center' }]}>
                  Generating tasks based on your reason...
                </Text>
              )}
              </View>
            </View>
        </Modal>
      </View>
    </ScrollView>
  );
}

// Styles moved to useMemo inside component - see useMemo block before return statements

