import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import {
  toggleTaskCompletion,
  getTodayCompletedTasks,
  calculateTaskStreak,
  getTodayCompletionPercentage,
  getOverallStreak,
  TaskStreak,
} from '../lib/routines/habits';
import { normalizeTaskName, areTasksSimilar } from '../lib/routines/taskNormalization';
import { cleanupAllRoutines, findConsolidatableRoutines } from '../lib/routines/routineCleanup';
import { CheckCircle2, Circle, Flame, Settings, AlertCircle } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

type RoutineWithTasks = {
  id: string;
  name: string;
  description: string | null;
  tasks: Array<{
    name: string;
    frequency?: string;
    optional?: boolean;
  }>;
};

export default function RoutinesScreen({ navigation }: any) {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [routines, setRoutines] = useState<RoutineWithTasks[]>([]);
  const [loading, setLoading] = useState(true);
  const [todayCompletedTasks, setTodayCompletedTasks] = useState<Set<string>>(new Set());
  const [taskStreaks, setTaskStreaks] = useState<TaskStreak[]>([]);
  const [completionPercentage, setCompletionPercentage] = useState(0);
  const [overallStreak, setOverallStreak] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [consolidationSuggestions, setConsolidationSuggestions] = useState<Array<{
    routineIds: string[];
    routineNames: string[];
    similarity: number;
    suggestion: string;
  }>>([]);
  const [showCleanupAlert, setShowCleanupAlert] = useState(false);
  const [taskFilter, setTaskFilter] = useState<'all' | 'daily' | 'weekly'>('all');

  useEffect(() => {
    if (user) {
      checkProTier();
      loadRoutines();
      checkForConsolidation();
    }
  }, [user]);

  const checkForConsolidation = async () => {
    if (!user) return;
    try {
      const suggestions = await findConsolidatableRoutines(user.id);
      setConsolidationSuggestions(suggestions);
    } catch (error) {
      console.error('Error checking for consolidation:', error);
    }
  };

  const handleAutoCleanup = async () => {
    if (!user) return;
    try {
      setRefreshing(true);
      console.log('Starting cleanup for user:', user.id);
      const result = await cleanupAllRoutines(user.id);
      console.log('Cleanup result:', result);
      
      if (result.tasksMerged > 0) {
        // Reload routines after cleanup
        await loadRoutines();
        Alert.alert(
          'Success', 
          `Cleaned up ${result.tasksMerged} duplicate task(s) in ${result.routinesUpdated} routine(s).`
        );
      } else {
        Alert.alert('Info', 'No duplicate tasks found. Your routines are already clean!');
      }
    } catch (error: any) {
      console.error('Error during cleanup:', error);
      Alert.alert('Error', error?.message || 'Failed to clean up duplicates. Please try again.');
    } finally {
      setRefreshing(false);
    }
  };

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

  const handleToggleTask = async (routineId: string, taskName: string) => {
    if (!user) return;

    // Find the routine to get the correct IDs
    const routine = routines.find(r => r.id === routineId || (r as any).user_routine_id === routineId);
    const actualRoutineId = (routine as any)?.user_routine_id || routineId;
    const routineTemplateId = (routine as any)?.routine_template_id || routine?.id;
    const isCustomRoutine = (routine as any)?.is_custom;
    const customRoutineId = (routine as any)?.custom_routine_id;
    
    if (!routineTemplateId) {
      console.error('No routine_template_id found for routine:', routine);
      return;
    }
    
    // For custom routines, prefix task name with custom_routine_id to make it unique
    const taskNameForLog = isCustomRoutine && customRoutineId 
      ? `custom_${customRoutineId}:${taskName}`
      : taskName;
    
    const taskKey = `${actualRoutineId}:${taskName}`;
    const isCompleted = todayCompletedTasks.has(taskKey);

    try {
      const success = await toggleTaskCompletion(user.id, routineTemplateId, taskNameForLog);
      if (success) {
        // Update local state immediately
        const newCompleted = new Set(todayCompletedTasks);
        if (isCompleted) {
          newCompleted.delete(taskKey);
        } else {
          newCompleted.add(taskKey);
        }
        setTodayCompletedTasks(newCompleted);

        // Reload data to update streaks and percentages
        setTimeout(() => {
          loadRoutines();
        }, 300);
      }
    } catch (error) {
      console.error('Error toggling task:', error);
    }
  };

  const isTaskCompleted = (routineId: string, taskName: string): boolean => {
    return todayCompletedTasks.has(`${routineId}:${taskName}`);
  };

  const getTaskStreak = (routineId: string, taskName: string): TaskStreak | undefined => {
    const routine = routines.find(r => r.id === routineId);
    const isCustom = (routine as any)?.is_custom;
    const customRoutineId = (routine as any)?.custom_routine_id;
    const routineTemplateId = (routine as any)?.routine_template_id;
    
    // For custom routines, search with the prefixed task name
    const taskNameForSearch = isCustom && customRoutineId
      ? `custom_${customRoutineId}:${taskName}`
      : taskName;
    
    return taskStreaks.find(
      (s) => s.routine_template_id === routineTemplateId && s.task_name === taskNameForSearch
    );
  };

  const loadRoutines = async () => {
    if (!user) return;

    setRefreshing(true);
    try {
      // Load routines
      // Load routines from user_routines (template-based)
      const { data } = await supabase
        .from('user_routines')
        .select('id, routine_template:routine_templates(*), customized_tasks')
        .eq('user_id', user.id)
        .eq('is_active', true);

      const routinesData: any[] = [];
      
      if (data) {
        // Merge template tasks with customized_tasks
        const templateRoutines = data.map((r: any) => {
          const template = r.routine_template;
          const customized = r.customized_tasks;
          
          // Handle both array and object formats for customized_tasks
          let tasks = template?.tasks || [];
          if (customized) {
            if (Array.isArray(customized)) {
              tasks = customized; // Direct array format
            } else if (customized.tasks && Array.isArray(customized.tasks)) {
              tasks = customized.tasks; // Object with tasks property
            }
          }
          
          return {
            ...template,
            id: r.id, // Use user_routine id, not template id
            user_routine_id: r.id, // Keep reference to user_routine
            routine_template_id: template?.id || r.routine_template_id, // Store template ID for habit_logs
            tasks: tasks,
            is_custom: false, // Mark as template-based
          };
        }).filter(Boolean);
        
        routinesData.push(...templateRoutines);
      }

      // Load custom routines from custom_routines table
      try {
        // Get the "Custom Routine" template ID for habit tracking
        const { data: customTemplate } = await supabase
          .from('routine_templates')
          .select('id')
          .eq('name', 'Custom Routine')
          .single();

        const customTemplateId = customTemplate?.id;

        const { data: customRoutinesData } = await supabase
          .from('custom_routines')
          .select('id, name, tasks, routine_set_type, days_of_week')
          .eq('user_id', user.id)
          .eq('is_active', true);

        if (customRoutinesData && customTemplateId) {
          const today = new Date();
          const todayDayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, etc.

          const customRoutines = customRoutinesData
            .filter((cr: any) => {
              // Show daily and weekly routines always
              if (cr.routine_set_type === 'daily' || cr.routine_set_type === 'weekly') {
                return true;
              }
              // For custom routines, check if today is in their days_of_week
              if (cr.routine_set_type === 'custom' && cr.days_of_week) {
                return Array.isArray(cr.days_of_week) && cr.days_of_week.includes(todayDayOfWeek);
              }
              // If no days_of_week specified, show it (fallback)
              return true;
            })
            .map((cr: any) => ({
              id: `custom_${cr.id}`,
              name: cr.name,
              description: null,
              tasks: Array.isArray(cr.tasks) ? cr.tasks : [],
              // Use the "Custom Routine" template ID for habit_logs, but store custom_routine_id in task_name prefix
              routine_template_id: customTemplateId,
              is_custom: true,
              custom_routine_id: cr.id,
              routine_set_type: cr.routine_set_type,
              days_of_week: cr.days_of_week || [],
            }));

          routinesData.push(...customRoutines);
        }
      } catch (error) {
        console.warn('Error loading custom routines (table may not exist):', error);
      }
      
      setRoutines(routinesData);

      // Load today's completed tasks
      const completed = await getTodayCompletedTasks(user.id);
      // Map template IDs to user_routine IDs for matching
      const templateToRoutineMap = new Map(
        routinesData.map((r: any) => [(r as any).routine_template_id, r.id])
      );
      
      // Create a map of custom routine IDs for matching custom task names
      const customRoutineMap = new Map(
        routinesData
          .filter((r: any) => r.is_custom && r.custom_routine_id)
          .map((r: any) => [r.custom_routine_id, r.id])
      );
      
      const completedSet = new Set(
        completed.map((t) => {
          // Check if this is a custom routine task (format: custom_[routine_id]:[task_name])
          if (t.task_name.startsWith('custom_')) {
            const match = t.task_name.match(/^custom_([^:]+):(.+)$/);
            if (match) {
              const [, customRoutineId, actualTaskName] = match;
              const routineId = customRoutineMap.get(customRoutineId);
              if (routineId) {
                return `${routineId}:${actualTaskName}`;
              }
            }
          }
          
          // Regular template-based routine
          const userRoutineId = templateToRoutineMap.get(t.routine_template_id) || t.routine_template_id;
          return `${userRoutineId}:${t.task_name}`;
        })
      );
      setTodayCompletedTasks(completedSet);

      // Calculate streaks for all tasks
      const streaks: TaskStreak[] = [];
      for (const routine of routinesData) {
        if (!Array.isArray(routine.tasks)) continue;
        for (const task of routine.tasks) {
          if (task.optional) continue;
          try {
            // Use routine_template_id for streak calculation (habit_logs uses template_id)
            const templateId = (routine as any).routine_template_id || routine.id;
            // For custom routines, use the prefixed task name format
            const taskNameForStreak = (routine as any).is_custom && (routine as any).custom_routine_id
              ? `custom_${(routine as any).custom_routine_id}:${task.name}`
              : task.name;
            const streak = await calculateTaskStreak(user.id, templateId, taskNameForStreak);
            streaks.push(streak);
          } catch (error) {
            console.error('Error calculating streak:', error);
          }
        }
      }
      setTaskStreaks(streaks);

      // Calculate completion percentage
      const percentage = await getTodayCompletionPercentage(user.id, routinesData);
      setCompletionPercentage(percentage);

      // Calculate overall streak
      const streak = await getOverallStreak(user.id, routinesData);
      setOverallStreak(streak);
    } catch (error) {
      console.error('Error loading routines:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  // Smart deduplication for daily tasks using task normalization and similarity
  const todayTasks = (() => {
    const allTasks = routines.flatMap((routine) =>
    routine.tasks
      .filter((task) => !task.frequency || task.frequency === 'daily')
      .map((task) => ({ routine, task }))
  );
    
    // Deduplicate using both normalization and similarity matching
    const seen = new Map<string, typeof allTasks[0]>();
    const unique: typeof allTasks = [];
    
    for (const item of allTasks) {
      const normalized = normalizeTaskName(item.task.name);
      let found = false;
      
      // Check if we've seen this normalized name
      const existing = seen.get(normalized);
      if (existing) {
        found = true;
        // Keep the more descriptive one
        const existingName = existing.task.name;
        const currentName = item.task.name;
        
        if (currentName.length > existingName.length && currentName.length <= 100) {
          const index = unique.findIndex(u => u === existing);
          if (index !== -1) {
            unique[index] = item;
            seen.set(normalized, item);
          }
        }
      } else {
        // Check for similar tasks using fuzzy matching
        for (const [normKey, existingItem] of seen.entries()) {
          if (areTasksSimilar(item.task.name, existingItem.task.name)) {
            found = true;
            // Keep the more descriptive one
            const existingName = existingItem.task.name;
            const currentName = item.task.name;
            
            if (currentName.length > existingName.length && currentName.length <= 100) {
              const index = unique.findIndex(u => u === existingItem);
              if (index !== -1) {
                unique[index] = item;
                seen.set(normKey, item);
              }
            }
            break;
          }
        }
      }
      
      if (!found) {
        seen.set(normalized, item);
        unique.push(item);
      }
    }
    
    return unique;
  })();

  const weeklyTasks = (() => {
    const allTasks = routines.flatMap((routine) =>
      routine.tasks
        .filter((task) => task.frequency === 'weekly')
        .map((task) => ({ routine, task }))
    );
    
    // Deduplicate using both normalization and similarity matching
    const seen = new Map<string, typeof allTasks[0]>();
    const unique: typeof allTasks = [];
    
    for (const item of allTasks) {
      const normalized = normalizeTaskName(item.task.name);
      let found = false;
      
      // Check if we've seen this normalized name
      const existing = seen.get(normalized);
      if (existing) {
        found = true;
        // Keep the more descriptive one
        const existingName = existing.task.name;
        const currentName = item.task.name;
        
        if (currentName.length > existingName.length && currentName.length <= 100) {
          const index = unique.findIndex(u => u === existing);
          if (index !== -1) {
            unique[index] = item;
            seen.set(normalized, item);
          }
        }
      } else {
        // Check for similar tasks using fuzzy matching
        for (const [normKey, existingItem] of seen.entries()) {
          if (areTasksSimilar(item.task.name, existingItem.task.name)) {
            found = true;
            // Keep the more descriptive one
            const existingName = existingItem.task.name;
            const currentName = item.task.name;
            
            if (currentName.length > existingName.length && currentName.length <= 100) {
              const index = unique.findIndex(u => u === existingItem);
              if (index !== -1) {
                unique[index] = item;
                seen.set(normKey, item);
              }
            }
            break;
          }
        }
      }
      
      if (!found) {
        seen.set(normalized, item);
        unique.push(item);
      }
    }
    
    return unique;
  })();

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: theme.colors.background }]}>
      {/* Stats Header */}
      {routines.length > 0 && (
        <View style={[styles.statsContainer, { backgroundColor: theme.colors.card, borderBottomColor: theme.colors.border }]}>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{completionPercentage}%</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Complete</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.streakContainer}>
              <Flame size={20} color={theme.colors.accent} />
              <Text style={[styles.statValue, { color: theme.colors.text }]}>{overallStreak}</Text>
            </View>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Day Streak</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>
              {todayTasks.length}
            </Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Daily Tasks</Text>
          </View>
        </View>
      )}

      {/* Consolidation Suggestions */}
      {consolidationSuggestions.length > 0 && (
        <View style={[styles.suggestionCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.accent }]}>
          <View style={styles.suggestionHeader}>
            <AlertCircle size={18} color={theme.colors.accent} />
            <Text style={[styles.suggestionTitle, { color: theme.colors.text }]}>Routine Consolidation</Text>
          </View>
          {consolidationSuggestions.slice(0, 2).map((suggestion, idx) => (
            <Text key={idx} style={[styles.suggestionText, { color: theme.colors.textSecondary }]}>
              {suggestion.suggestion}
            </Text>
          ))}
        </View>
      )}

      {/* Cleanup Alert */}
      {showCleanupAlert && (
        <View style={[styles.cleanupAlert, { backgroundColor: theme.colors.success + '20', borderColor: theme.colors.success }]}>
          <Text style={[styles.cleanupAlertText, { color: theme.colors.success }]}>
            ✓ Duplicate tasks cleaned up!
          </Text>
        </View>
      )}


      {/* Action Buttons - Moved outside tabs for better layout */}
      {routines.length > 0 && (
        <View style={[styles.actionBar, { backgroundColor: theme.colors.card, borderBottomColor: theme.colors.border }]}>
          {isPro && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
              onPress={() => navigation.navigate('RoutineCustomization')}
            >
              <Settings size={16} color={theme.colors.primary} />
              <Text style={[styles.actionButtonText, { color: theme.colors.primary }]}>Customize</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: theme.colors.accent + '15', borderColor: theme.colors.accent }]}
            onPress={handleAutoCleanup}
            disabled={refreshing}
          >
            <Text style={[styles.actionButtonText, { color: theme.colors.accent, opacity: refreshing ? 0.5 : 1 }]}>
              {refreshing ? 'Cleaning...' : 'Clean Duplicates'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Task Type Toggle */}
      {routines.length > 0 && (todayTasks.length > 0 || weeklyTasks.length > 0) && (
        <View style={[styles.filterBar, { backgroundColor: theme.colors.card, borderBottomColor: theme.colors.border }]}>
          <TouchableOpacity
            style={[
              styles.filterButton,
              { 
                backgroundColor: taskFilter === 'all' ? theme.colors.primary : theme.colors.background,
                borderColor: taskFilter === 'all' ? theme.colors.primary : theme.colors.border
              }
            ]}
            onPress={() => setTaskFilter('all')}
          >
            <Text style={[
              styles.filterButtonText,
              { color: taskFilter === 'all' ? '#fff' : theme.colors.text }
            ]}>
              All
            </Text>
          </TouchableOpacity>
          {todayTasks.length > 0 && (
            <TouchableOpacity
              style={[
                styles.filterButton,
                { 
                  backgroundColor: taskFilter === 'daily' ? theme.colors.primary : theme.colors.background,
                  borderColor: taskFilter === 'daily' ? theme.colors.primary : theme.colors.border
                }
              ]}
              onPress={() => setTaskFilter('daily')}
            >
              <Text style={[
                styles.filterButtonText,
                { color: taskFilter === 'daily' ? '#fff' : theme.colors.text }
              ]}>
                Daily
              </Text>
            </TouchableOpacity>
          )}
          {weeklyTasks.length > 0 && (
            <TouchableOpacity
              style={[
                styles.filterButton,
                { 
                  backgroundColor: taskFilter === 'weekly' ? theme.colors.primary : theme.colors.background,
                  borderColor: taskFilter === 'weekly' ? theme.colors.primary : theme.colors.border
                }
              ]}
              onPress={() => setTaskFilter('weekly')}
            >
              <Text style={[
                styles.filterButtonText,
                { color: taskFilter === 'weekly' ? '#fff' : theme.colors.text }
              ]}>
                Weekly
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {routines.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: theme.colors.text }]}>No active routines</Text>
            <Text style={[styles.emptySubtext, { color: theme.colors.textSecondary }]}>
              Add routines from an analysis or select routines from the web app
            </Text>
          </View>
        ) : (
          <>
            {/* Daily Tasks */}
            {todayTasks.length > 0 && (taskFilter === 'all' || taskFilter === 'daily') && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Daily Tasks</Text>
                {todayTasks.map(({ routine, task }, index) => {
                  const completed = isTaskCompleted(routine.id, task.name);
                  const streak = getTaskStreak(routine.id, task.name);
                  return (
                    <TouchableOpacity
                      key={`${routine.id}-${task.name}-${index}`}
                      style={[
                        styles.taskItem,
                        { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                        completed && { backgroundColor: theme.colors.success + '20', borderColor: theme.colors.success + '40' }
                      ]}
                      onPress={() => handleToggleTask(routine.id, task.name)}
                    >
                      <View style={styles.taskContent}>
                        {completed ? (
                          <CheckCircle2 size={24} color={theme.colors.success} />
                        ) : (
                          <Circle size={24} color={theme.colors.textSecondary} />
                        )}
                        <View style={styles.taskTextContainer}>
                          <Text style={[styles.taskName, { color: completed ? theme.colors.textSecondary : theme.colors.text }, completed && styles.taskNameCompleted]}>
                            {task.name}
                          </Text>
                        </View>
                      </View>
                      {streak && streak.currentStreak > 0 && !task.optional && (
                        <View style={[styles.streakBadge, { backgroundColor: theme.colors.accent + '30' }]}>
                          <Flame size={14} color={theme.colors.accent} />
                          <Text style={[styles.streakText, { color: theme.colors.accent }]}>{streak.currentStreak}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Weekly Tasks */}
            {weeklyTasks.length > 0 && (taskFilter === 'all' || taskFilter === 'weekly') && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Weekly Tasks</Text>
                {weeklyTasks.map(({ routine, task }, index) => {
                  const completed = isTaskCompleted(routine.id, task.name);
                  return (
                    <TouchableOpacity
                      key={`${routine.id}-${task.name}-${index}`}
                      style={[
                        styles.taskItem,
                        { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                        completed && { backgroundColor: theme.colors.success + '20', borderColor: theme.colors.success + '40' }
                      ]}
                      onPress={() => handleToggleTask(routine.id, task.name)}
                    >
                      <View style={styles.taskContent}>
                        {completed ? (
                          <CheckCircle2 size={24} color={theme.colors.success} />
                        ) : (
                          <Circle size={24} color={theme.colors.textSecondary} />
                        )}
                        <View style={styles.taskTextContainer}>
                          <Text style={[styles.taskName, { color: completed ? theme.colors.textSecondary : theme.colors.text }, completed && styles.taskNameCompleted]}>
                            {task.name}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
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
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 3,
      elevation: 2,
    }),
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  streakContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  actionBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  filterBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterButton: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    minWidth: 80,
    alignItems: 'center',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  tabsRow: {
    flexDirection: 'row',
    flex: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 6,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  tabText: {
    fontSize: 16,
    fontWeight: '500',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  routineCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    }),
  },
  routineName: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  routineNameSmall: {
    fontSize: 12,
    marginTop: 2,
  },
  routineDescription: {
    fontSize: 14,
    marginBottom: 12,
  },
  tasksContainer: {
    marginTop: 8,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  taskContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  taskTextContainer: {
    marginLeft: 12,
    flex: 1,
  },
  taskName: {
    fontSize: 15,
    fontWeight: '500',
  },
  taskNameCompleted: {
    textDecorationLine: 'line-through',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '600',
  },
  streakTextSmall: {
    fontSize: 10,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
    marginTop: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  suggestionCard: {
    margin: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  suggestionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  suggestionText: {
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },
  cleanupAlert: {
    margin: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  cleanupAlertText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});

