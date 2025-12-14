import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
  Animated,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { checkSubscriptionAndPrompt, checkSubscription as checkSubscriptionUtil } from '../lib/utils/subscriptionCheck';
import { Lock } from 'lucide-react-native';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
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
import { triggerHaptic } from '../utils/haptics';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';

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
  const { scaling, insets } = useResponsive();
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
  const [hasSubscription, setHasSubscription] = useState(false);
  const [consolidationSuggestions, setConsolidationSuggestions] = useState<Array<{
    routineIds: string[];
    routineNames: string[];
    similarity: number;
    suggestion: string;
  }>>([]);
  const [showCleanupAlert, setShowCleanupAlert] = useState(false);
  const [taskFilter, setTaskFilter] = useState<'all' | 'daily' | 'weekly'>('all');
  const [isCleaningDuplicates, setIsCleaningDuplicates] = useState(false);
  
  // Animation for task completion
  const taskAnimations = useRef<Map<string, Animated.Value>>(new Map()).current;

  useEffect(() => {
    if (user) {
      checkProTier();
      loadSubscriptionStatus();
      loadRoutines();
      checkForConsolidation();
    }
  }, [user]);

  const loadSubscriptionStatus = async () => {
    if (!user) return;
    try {
      const hasSub = await checkSubscriptionUtil(user.id);
      console.log('Subscription status:', hasSub);
      setHasSubscription(hasSub);
    } catch (error) {
      console.error('Error checking subscription:', error);
      // Default to true to not block users on error
      setHasSubscription(true);
    }
  };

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
    if (!user) {
      Alert.alert('Error', 'Please log in to clean up duplicates.');
      return;
    }
    
    if (isCleaningDuplicates) {
      return; // Prevent multiple simultaneous cleanups
    }
    
    try {
      setIsCleaningDuplicates(true);
      console.log('Starting cleanup for user:', user.id);
      
      const { cleanupAllRoutines } = await import('../lib/routines/routineCleanup');
      const result = await cleanupAllRoutines(user.id);
      console.log('Cleanup result:', result);
      
      if (result.tasksMerged > 0) {
        // Reload routines after cleanup
        await loadRoutines();
        Alert.alert(
          'Success', 
          `Cleaned up ${result.tasksMerged} duplicate task(s) in ${result.routinesUpdated} routine(s).`,
          [{ text: 'OK' }]
        );
        setShowCleanupAlert(true);
        setTimeout(() => setShowCleanupAlert(false), 3000);
      } else {
        Alert.alert('Info', 'No duplicate tasks found. Your routines are already clean!', [{ text: 'OK' }]);
      }
    } catch (error: any) {
      console.error('Error during cleanup:', error);
      const errorMessage = error?.message || error?.toString() || 'Failed to clean up duplicates. Please try again.';
      Alert.alert('Error', errorMessage, [{ text: 'OK' }]);
    } finally {
      setIsCleaningDuplicates(false);
    }
  };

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

  const handleToggleTask = async (routineId: string, taskName: string) => {
    if (!user) {
      console.log('handleToggleTask: No user');
      Alert.alert('Error', 'Please log in to track tasks.');
      return;
    }

    console.log('handleToggleTask called:', { routineId, taskName });

    // Find the routine to get the correct IDs
    const routine = routines.find(r => r.id === routineId || (r as any).user_routine_id === routineId);
    
    if (!routine) {
      console.error('Routine not found:', routineId);
      Alert.alert('Error', 'Routine not found. Please refresh and try again.');
      return;
    }

    const actualRoutineId = (routine as any)?.user_routine_id || routineId;
    const routineTemplateId = (routine as any)?.routine_template_id;
    const isCustomRoutine = (routine as any)?.is_custom;
    const customRoutineId = (routine as any)?.custom_routine_id;
    
    console.log('Routine details:', { 
      actualRoutineId, 
      routineTemplateId, 
      isCustomRoutine, 
      customRoutineId,
      routineName: (routine as any)?.name 
    });
    
    if (!routineTemplateId) {
      console.error('No routine_template_id found for routine:', routine);
      Alert.alert('Error', 'Invalid routine configuration. Please try again.');
      return;
    }
    
    // For custom routines, prefix task name with custom_routine_id to make it unique
    const taskNameForLog = isCustomRoutine && customRoutineId 
      ? `custom_${customRoutineId}:${taskName}`
      : taskName;
    
    const taskKey = `${actualRoutineId}:${taskName}`;
    const isCompleted = todayCompletedTasks.has(taskKey);

    console.log('Task toggle:', { taskKey, taskNameForLog, isCompleted });

    // Haptic feedback
    triggerHaptic(isCompleted ? 'light' : 'success');
    
    // Animation
    if (!taskAnimations.has(taskKey)) {
      taskAnimations.set(taskKey, new Animated.Value(1));
    }
    const animValue = taskAnimations.get(taskKey)!;
    
    Animated.sequence([
      Animated.spring(animValue, {
        toValue: 0.95,
        useNativeDriver: Platform.OS !== 'web',
        tension: 300,
        friction: 10,
      }),
      Animated.spring(animValue, {
        toValue: 1,
        useNativeDriver: Platform.OS !== 'web',
        tension: 300,
        friction: 10,
      }),
    ]).start();

    // Optimistically update UI first
        const newCompleted = new Set(todayCompletedTasks);
        if (isCompleted) {
          newCompleted.delete(taskKey);
        } else {
          newCompleted.add(taskKey);
        }
        setTodayCompletedTasks(newCompleted);

    try {
      console.log('Calling toggleTaskCompletion:', { userId: user.id, routineTemplateId, taskNameForLog });
      const success = await toggleTaskCompletion(user.id, routineTemplateId, taskNameForLog);
      console.log('toggleTaskCompletion result:', success);
      
      if (!success) {
        // Revert optimistic update on failure
        console.log('Task toggle failed, reverting...');
        const revertedSet = new Set(todayCompletedTasks);
        if (isCompleted) {
          revertedSet.add(taskKey);
        } else {
          revertedSet.delete(taskKey);
        }
        setTodayCompletedTasks(revertedSet);
        Alert.alert('Error', 'Failed to save task. Please try again.');
      } else {
        // Reload data to update streaks and percentages
        setTimeout(() => {
          loadRoutines();
        }, 300);
      }
    } catch (error: any) {
      console.error('Error toggling task:', error);
      // Revert optimistic update on error
      const revertedSet = new Set(todayCompletedTasks);
      if (isCompleted) {
        revertedSet.add(taskKey);
      } else {
        revertedSet.delete(taskKey);
      }
      setTodayCompletedTasks(revertedSet);
      Alert.alert('Error', error?.message || 'Failed to save task. Please try again.');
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

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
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
        padding: rs(20),
        paddingBottom: rvs(40),
      },
      statsContainer: {
        flexDirection: 'row',
        padding: rs(16),
        borderBottomWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(1) },
          shadowOpacity: 0.1,
          shadowRadius: rvs(3),
          elevation: 2,
        }),
      },
      statCard: {
        flex: 1,
        alignItems: 'center',
      },
      statValue: {
        fontSize: rms(24),
        fontWeight: '700',
        marginBottom: rvs(4),
      },
      statLabel: {
        fontSize: rms(12),
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      streakContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(4),
      },
      tabContainer: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: rs(16),
      },
      actionBar: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: rs(16),
        paddingVertical: rvs(12),
        gap: rs(12),
      },
      filterBar: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: rs(16),
        paddingVertical: rvs(10),
        gap: rs(8),
      },
      filterButton: {
        paddingVertical: rvs(8),
        paddingHorizontal: rs(20),
        borderRadius: responsiveBorderRadius(20),
        borderWidth: 1,
        minWidth: rs(80),
        alignItems: 'center',
      },
      filterButtonText: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      tabsRow: {
        flexDirection: 'row',
        flex: 1,
      },
      tab: {
        flex: 1,
        paddingVertical: rvs(16),
        alignItems: 'center',
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
      },
      actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: rvs(10),
        paddingHorizontal: rs(16),
        borderRadius: responsiveBorderRadius(10),
        gap: rs(6),
        borderWidth: 1,
        flex: 1,
        justifyContent: 'center',
      },
      actionButtonText: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      tabText: {
        fontSize: rms(16),
        fontWeight: '500',
      },
      section: {
        marginBottom: rvs(24),
      },
      sectionTitle: {
        fontSize: rms(18),
        fontWeight: '700',
        marginBottom: rvs(12),
      },
      routineCard: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(20),
        marginBottom: rvs(20),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(12),
          elevation: 5,
        }),
      },
      routineName: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(8),
      },
      routineNameSmall: {
        fontSize: rms(12),
        marginTop: rvs(2),
      },
      routineDescription: {
        fontSize: rms(14),
        marginBottom: rvs(12),
      },
      tasksContainer: {
        marginTop: rvs(8),
      },
      taskItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: responsiveBorderRadius(16),
        padding: rvs(16),
        marginBottom: rvs(12),
        borderWidth: 1.5,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.06,
          shadowRadius: rvs(8),
          elevation: 3,
        }),
      },
      taskContent: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
      },
      taskTextContainer: {
        marginLeft: rs(12),
        flex: 1,
      },
      taskName: {
        fontSize: rms(15),
        fontWeight: '500',
      },
      taskNameCompleted: {
        textDecorationLine: 'line-through',
      },
      blurredTaskText: {
        ...(Platform.OS === 'web' ? {
          filter: 'blur(8px)',
          WebkitFilter: 'blur(8px)',
          opacity: 0.4,
        } : {
          opacity: 0.3,
        }),
      },
      streakBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: rs(8),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(12),
        gap: rs(4),
      },
      streakText: {
        fontSize: rms(12),
        fontWeight: '600',
      },
      streakTextSmall: {
        fontSize: rms(10),
        fontWeight: '600',
      },
      emptyContainer: {
        alignItems: 'center',
        padding: rs(40),
        marginTop: rvs(60),
      },
      emptyIcon: {
        fontSize: rms(64),
        marginBottom: rvs(16),
      },
      emptyText: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(8),
        textAlign: 'center',
      },
      emptySubtext: {
        fontSize: rms(14),
        textAlign: 'center',
        lineHeight: rms(20),
        marginBottom: rvs(24),
      },
      emptyButton: {
        borderRadius: responsiveBorderRadius(12),
        paddingVertical: rvs(16),
        paddingHorizontal: rs(32),
        alignItems: 'center',
        marginTop: rvs(8),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.15,
          shadowRadius: rvs(8),
          elevation: 4,
        }),
      },
      emptyButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      suggestionCard: {
        margin: rs(16),
        padding: rvs(12),
        borderRadius: responsiveBorderRadius(12),
        borderWidth: 1,
      },
      suggestionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(8),
        marginBottom: rvs(8),
      },
      suggestionTitle: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      suggestionText: {
        fontSize: rms(12),
        marginTop: rvs(4),
        lineHeight: rms(18),
      },
      cleanupAlert: {
        margin: rs(16),
        padding: rvs(12),
        borderRadius: responsiveBorderRadius(12),
        borderWidth: 1,
      },
      cleanupAlertText: {
        fontSize: rms(14),
        fontWeight: '600',
        textAlign: 'center',
      },
    });
  }, [scaling, insets.bottom]);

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
          {hasSubscription && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
              onPress={() => navigation.navigate('RoutineCustomization')}
              activeOpacity={0.7}
            >
              <Settings size={16} color={theme.colors.primary} />
              <Text style={[styles.actionButtonText, { color: theme.colors.primary }]}>Customize</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.actionButton, 
              { backgroundColor: theme.colors.accent + '15', borderColor: theme.colors.accent },
              isCleaningDuplicates && { opacity: 0.6 }
            ]}
            onPress={handleAutoCleanup}
            disabled={isCleaningDuplicates}
            activeOpacity={0.7}
          >
            <Text style={[styles.actionButtonText, { color: theme.colors.accent }]}>
              {isCleaningDuplicates ? 'Cleaning...' : 'Clean Duplicates'}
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
            activeOpacity={0.7}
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
              activeOpacity={0.7}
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
              activeOpacity={0.7}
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

      <ScrollView style={styles.scrollView} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + scaling.verticalScale(40) }]}>
        {routines.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📅</Text>
            <Text style={[styles.emptyText, { color: theme.colors.text }]}>No active routines</Text>
            <Text style={[styles.emptySubtext, { color: theme.colors.textSecondary }]}>
              Create your first routine to start tracking your oral hygiene habits
            </Text>
            <TouchableOpacity
              style={[
                styles.emptyButton, 
                { 
                  backgroundColor: hasSubscription ? theme.colors.primary : theme.colors.textSecondary,
                  opacity: hasSubscription ? 1 : 0.7,
                }
              ]}
              onPress={async () => {
                const hasSub = await checkSubscriptionAndPrompt(navigation);
                if (hasSub) {
                  navigation.navigate('RoutineCustomization');
                }
              }}
              activeOpacity={0.8}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaling.scale(8) }}>
                {!hasSubscription && <Lock size={18} color="#fff" />}
              <Text style={styles.emptyButtonText}>Create Routine</Text>
              </View>
            </TouchableOpacity>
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
                  const taskKey = `${routine.id}:${task.name}`;
                  if (!taskAnimations.has(taskKey)) {
                    taskAnimations.set(taskKey, new Animated.Value(1));
                  }
                  const animValue = taskAnimations.get(taskKey)!;
                  // For free users: show first task (index 0) normally, blur the rest
                  const shouldBlur = !hasSubscription && index > 0;
                  return (
                    <Animated.View
                      key={`${routine.id}-${task.name}-${index}`}
                      style={[
                        {
                          transform: [
                            {
                              scale: animValue,
                            },
                          ],
                        },
                      ]}
                    >
                      <TouchableOpacity
                        style={[
                          styles.taskItem,
                          { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                          completed && { backgroundColor: theme.colors.successLight, borderColor: theme.colors.success + '60', borderWidth: 2 },
                          !hasSubscription && { opacity: 0.6 }
                        ]}
                        onPress={() => handleToggleTask(routine.id, task.name)}
                        activeOpacity={0.7}
                      >
                      <View style={styles.taskContent}>
                        {!hasSubscription ? (
                          <Lock size={20} color={theme.colors.textSecondary} />
                        ) : completed ? (
                          <CheckCircle2 size={24} color={theme.colors.success} />
                        ) : (
                          <Circle size={24} color={theme.colors.textSecondary} />
                        )}
                        <View style={styles.taskTextContainer}>
                          <Text style={[
                            styles.taskName, 
                            { color: completed ? theme.colors.textSecondary : theme.colors.text }, 
                            completed && styles.taskNameCompleted,
                            shouldBlur && styles.blurredTaskText
                          ]}>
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
                    </Animated.View>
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
                  // For free users: show first task (index 0) normally, blur the rest
                  const shouldBlur = !hasSubscription && index > 0;
                  return (
                    <TouchableOpacity
                      key={`${routine.id}-${task.name}-${index}`}
                      style={[
                        styles.taskItem,
                        { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                        completed && { backgroundColor: theme.colors.success + '20', borderColor: theme.colors.success + '40' },
                        !hasSubscription && { opacity: 0.6 }
                      ]}
                      onPress={() => handleToggleTask(routine.id, task.name)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.taskContent}>
                        {!hasSubscription ? (
                          <Lock size={20} color={theme.colors.textSecondary} />
                        ) : completed ? (
                          <CheckCircle2 size={24} color={theme.colors.success} />
                        ) : (
                          <Circle size={24} color={theme.colors.textSecondary} />
                        )}
                        <View style={styles.taskTextContainer}>
                          <Text style={[
                            styles.taskName, 
                            { color: completed ? theme.colors.textSecondary : theme.colors.text }, 
                            completed && styles.taskNameCompleted,
                            shouldBlur && styles.blurredTaskText
                          ]}>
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
