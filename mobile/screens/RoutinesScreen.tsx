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
import { CheckCircle2, Circle, Flame } from 'lucide-react-native';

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

export default function RoutinesScreen() {
  const { user } = useAuth();
  const [routines, setRoutines] = useState<RoutineWithTasks[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'today' | 'all'>('today');
  const [todayCompletedTasks, setTodayCompletedTasks] = useState<Set<string>>(new Set());
  const [taskStreaks, setTaskStreaks] = useState<TaskStreak[]>([]);
  const [completionPercentage, setCompletionPercentage] = useState(0);
  const [overallStreak, setOverallStreak] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user) {
      loadRoutines();
    }
  }, [user]);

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
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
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
    <View style={styles.container}>
      {/* Stats Header */}
      {routines.length > 0 && (
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{completionPercentage}%</Text>
            <Text style={styles.statLabel}>Complete</Text>
          </View>
          <View style={styles.statCard}>
            <View style={styles.streakContainer}>
              <Flame size={20} color="#f59e0b" />
              <Text style={styles.statValue}>{overallStreak}</Text>
            </View>
            <Text style={styles.statLabel}>Day Streak</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {routines.reduce((sum, r) => sum + r.tasks.filter((t) => !t.optional).length, 0)}
            </Text>
            <Text style={styles.statLabel}>Total Tasks</Text>
          </View>
        </View>
      )}

      {/* Tabs */}
      {routines.length > 0 && (
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'today' && styles.activeTab]}
            onPress={() => setActiveTab('today')}
          >
            <Text style={[styles.tabText, activeTab === 'today' && styles.activeTabText]}>
              Today
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'all' && styles.activeTab]}
            onPress={() => setActiveTab('all')}
          >
            <Text style={[styles.tabText, activeTab === 'all' && styles.activeTabText]}>
              All Routines
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {routines.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No active routines</Text>
            <Text style={styles.emptySubtext}>
              Add routines from an analysis or select routines from the web app
            </Text>
          </View>
        ) : activeTab === 'today' ? (
          <>
            {/* Daily Tasks */}
            {todayTasks.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Daily Tasks</Text>
                {todayTasks.map(({ routine, task }, index) => {
                  const completed = isTaskCompleted(routine.id, task.name);
                  const streak = getTaskStreak(routine.id, task.name);
                  return (
                    <TouchableOpacity
                      key={`${routine.id}-${task.name}-${index}`}
                      style={[styles.taskItem, completed && styles.taskItemCompleted]}
                      onPress={() => handleToggleTask(routine.id, task.name)}
                    >
                      <View style={styles.taskContent}>
                        {completed ? (
                          <CheckCircle2 size={24} color="#10b981" />
                        ) : (
                          <Circle size={24} color="#94a3b8" />
                        )}
                        <View style={styles.taskTextContainer}>
                          <Text style={[styles.taskName, completed && styles.taskNameCompleted]}>
                            {task.name}
                          </Text>
                          <Text style={styles.routineNameSmall}>{routine.name}</Text>
                        </View>
                      </View>
                      {streak && streak.currentStreak > 0 && !task.optional && (
                        <View style={styles.streakBadge}>
                          <Flame size={14} color="#f59e0b" />
                          <Text style={styles.streakText}>{streak.currentStreak}</Text>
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
                <Text style={styles.sectionTitle}>Weekly Tasks</Text>
                {weeklyTasks.map(({ routine, task }, index) => {
                  const completed = isTaskCompleted(routine.id, task.name);
                  return (
                    <TouchableOpacity
                      key={`${routine.id}-${task.name}-${index}`}
                      style={[styles.taskItem, completed && styles.taskItemCompleted]}
                      onPress={() => handleToggleTask(routine.id, task.name)}
                    >
                      <View style={styles.taskContent}>
                        {completed ? (
                          <CheckCircle2 size={24} color="#10b981" />
                        ) : (
                          <Circle size={24} color="#94a3b8" />
                        )}
                        <View style={styles.taskTextContainer}>
                          <Text style={[styles.taskName, completed && styles.taskNameCompleted]}>
                            {task.name}
                          </Text>
                          <Text style={styles.routineNameSmall}>{routine.name}</Text>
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
            <View key={routine.id} style={styles.routineCard}>
              <Text style={styles.routineName}>{routine.name}</Text>
              {routine.description && (
                <Text style={styles.routineDescription}>{routine.description}</Text>
              )}
              <View style={styles.tasksContainer}>
                {routine.tasks.map((task, index) => {
                  const completed = isTaskCompleted(routine.id, task.name);
                  const streak = getTaskStreak(routine.id, task.name);
                  return (
                    <TouchableOpacity
                      key={index}
                      style={[styles.taskItem, completed && styles.taskItemCompleted]}
                      onPress={() => handleToggleTask(routine.id, task.name)}
                    >
                      <View style={styles.taskContent}>
                        {completed ? (
                          <CheckCircle2 size={20} color="#10b981" />
                        ) : (
                          <Circle size={20} color="#94a3b8" />
                        )}
                        <Text style={[styles.taskName, completed && styles.taskNameCompleted]}>
                          {task.name}
                        </Text>
                      </View>
                      {streak && streak.currentStreak > 0 && !task.optional && (
                        <View style={styles.streakBadge}>
                          <Flame size={12} color="#f59e0b" />
                          <Text style={styles.streakTextSmall}>{streak.currentStreak}</Text>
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
    backgroundColor: '#f8fafc',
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
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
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
    color: '#1e293b',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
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
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#667eea',
  },
  tabText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#64748b',
  },
  activeTabText: {
    color: '#667eea',
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12,
  },
  routineCard: {
    backgroundColor: '#fff',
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
    color: '#1e293b',
    marginBottom: 8,
  },
  routineNameSmall: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  routineDescription: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 12,
  },
  tasksContainer: {
    marginTop: 8,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  taskItemCompleted: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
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
    color: '#1e293b',
  },
  taskNameCompleted: {
    textDecorationLine: 'line-through',
    color: '#64748b',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400e',
  },
  streakTextSmall: {
    fontSize: 10,
    fontWeight: '600',
    color: '#92400e',
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
    marginTop: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
  },
});

