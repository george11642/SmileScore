import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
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
import { CheckCircle2, Circle, Flame, Settings } from 'lucide-react-native';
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
  const [activeTab, setActiveTab] = useState<'today' | 'all'>('today');
  const [todayCompletedTasks, setTodayCompletedTasks] = useState<Set<string>>(new Set());
  const [taskStreaks, setTaskStreaks] = useState<TaskStreak[]>([]);
  const [completionPercentage, setCompletionPercentage] = useState(0);
  const [overallStreak, setOverallStreak] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isPro, setIsPro] = useState(false);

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

  const handleToggleTask = async (routineId: string, taskName: string) => {
    if (!user) return;

    const taskKey = `${routineId}:${taskName}`;
    const isCompleted = todayCompletedTasks.has(taskKey);

    try {
      const success = await toggleTaskCompletion(user.id, routineId, taskName);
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
    return taskStreaks.find(
      (s) => s.routine_template_id === routineId && s.task_name === taskName
    );
  };

  const loadRoutines = async () => {
    if (!user) return;

    setRefreshing(true);
    try {
      const { data } = await supabase
        .from('user_routines')
        .select('routine_template:routine_templates(*)')
        .eq('user_id', user.id)
        .eq('is_active', true);

      if (data) {
        const routinesData = data.map((r: any) => r.routine_template).filter(Boolean);
        setRoutines(routinesData);

        // Load today's completed tasks
        const completed = await getTodayCompletedTasks(user.id);
        const completedSet = new Set(
          completed.map((t) => `${t.routine_template_id}:${t.task_name}`)
        );
        setTodayCompletedTasks(completedSet);

        // Calculate streaks for all tasks
        const streaks: TaskStreak[] = [];
        for (const routine of routinesData) {
          if (!Array.isArray(routine.tasks)) continue;
          for (const task of routine.tasks) {
            if (task.optional) continue;
            try {
              const streak = await calculateTaskStreak(user.id, routine.id, task.name);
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
      }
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

  const todayTasks = routines.flatMap((routine) =>
    routine.tasks
      .filter((task) => !task.frequency || task.frequency === 'daily')
      .map((task) => ({ routine, task }))
  );

  const weeklyTasks = routines.flatMap((routine) =>
    routine.tasks
      .filter((task) => task.frequency === 'weekly')
      .map((task) => ({ routine, task }))
  );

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
              {routines.reduce((sum, r) => sum + r.tasks.filter((t) => !t.optional).length, 0)}
            </Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Total Tasks</Text>
          </View>
        </View>
      )}

      {/* Tabs */}
      {routines.length > 0 && (
        <View style={[styles.tabContainer, { backgroundColor: theme.colors.card, borderBottomColor: theme.colors.border }]}>
          <View style={styles.tabsRow}>
            <TouchableOpacity
              style={[styles.tab, activeTab === 'today' && { borderBottomColor: theme.colors.primary }]}
              onPress={() => setActiveTab('today')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'today' ? theme.colors.primary : theme.colors.textSecondary }]}>
                Today
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, activeTab === 'all' && { borderBottomColor: theme.colors.primary }]}
              onPress={() => setActiveTab('all')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'all' ? theme.colors.primary : theme.colors.textSecondary }]}>
                All Routines
              </Text>
            </TouchableOpacity>
          </View>
          {isPro && (
            <TouchableOpacity
              style={[styles.customizeButton, { backgroundColor: theme.colors.background }]}
              onPress={() => navigation.navigate('RoutineCustomization')}
            >
              <Settings size={18} color={theme.colors.primary} />
              <Text style={[styles.customizeButtonText, { color: theme.colors.primary }]}>Customize</Text>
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
        ) : activeTab === 'today' ? (
          <>
            {/* Daily Tasks */}
            {todayTasks.length > 0 && (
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
                          <Text style={[styles.routineNameSmall, { color: theme.colors.textSecondary }]}>{routine.name}</Text>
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
            {weeklyTasks.length > 0 && (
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
                          <Text style={[styles.routineNameSmall, { color: theme.colors.textSecondary }]}>{routine.name}</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        ) : (
          // All Routines View
          routines.map((routine) => (
            <View key={routine.id} style={[styles.routineCard, { backgroundColor: theme.colors.card }]}>
              <Text style={[styles.routineName, { color: theme.colors.text }]}>{routine.name}</Text>
              {routine.description && (
                <Text style={[styles.routineDescription, { color: theme.colors.textSecondary }]}>{routine.description}</Text>
              )}
              <View style={styles.tasksContainer}>
                {routine.tasks.map((task, index) => {
                  const completed = isTaskCompleted(routine.id, task.name);
                  const streak = getTaskStreak(routine.id, task.name);
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.taskItem,
                        { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
                        completed && { backgroundColor: theme.colors.success + '20', borderColor: theme.colors.success + '40' }
                      ]}
                      onPress={() => handleToggleTask(routine.id, task.name)}
                    >
                      <View style={styles.taskContent}>
                        {completed ? (
                          <CheckCircle2 size={20} color={theme.colors.success} />
                        ) : (
                          <Circle size={20} color={theme.colors.textSecondary} />
                        )}
                        <Text style={[styles.taskName, { color: completed ? theme.colors.textSecondary : theme.colors.text }, completed && styles.taskNameCompleted]}>
                          {task.name}
                        </Text>
                      </View>
                      {streak && streak.currentStreak > 0 && !task.optional && (
                        <View style={[styles.streakBadge, { backgroundColor: theme.colors.accent + '30' }]}>
                          <Flame size={12} color={theme.colors.accent} />
                          <Text style={[styles.streakTextSmall, { color: theme.colors.accent }]}>{streak.currentStreak}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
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
  customizeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
    marginLeft: 12,
  },
  customizeButtonText: {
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
});

