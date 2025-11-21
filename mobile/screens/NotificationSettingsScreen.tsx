import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { Bell } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

export default function NotificationSettingsScreen() {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [loading, setLoading] = useState(true);
  const [enableTaskReminders, setEnableTaskReminders] = useState(true);
  const [enableStreakReminders, setEnableStreakReminders] = useState(true);
  const [enableAnalysisReminders, setEnableAnalysisReminders] = useState(true);
  const [adaptiveTiming, setAdaptiveTiming] = useState(true);
  const [quietHoursStart, setQuietHoursStart] = useState('22:00');
  const [quietHoursEnd, setQuietHoursEnd] = useState('08:00');

  useEffect(() => {
    if (user) {
      loadPreferences();
    }
  }, [user]);

  const loadPreferences = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('profiles')
        .select('notification_preferences, quiet_hours_start, quiet_hours_end, adaptive_timing_enabled')
        .eq('id', user.id)
        .single();

      if (data) {
        const prefs = data.notification_preferences as any;
        if (prefs) {
          setEnableTaskReminders(prefs.enable_task_reminders ?? true);
          setEnableStreakReminders(prefs.enable_streak_reminders ?? true);
          setEnableAnalysisReminders(prefs.enable_analysis_reminders ?? true);
        }
        setAdaptiveTiming(data.adaptive_timing_enabled ?? true);
        setQuietHoursStart(data.quiet_hours_start || '22:00');
        setQuietHoursEnd(data.quiet_hours_end || '08:00');
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoading(false);
    }
  };

  const savePreferences = async () => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          notification_preferences: {
            enable_task_reminders: enableTaskReminders,
            enable_streak_reminders: enableStreakReminders,
            enable_analysis_reminders: enableAnalysisReminders,
          },
          quiet_hours_start: quietHoursStart,
          quiet_hours_end: quietHoursEnd,
          adaptive_timing_enabled: adaptiveTiming,
        })
        .eq('id', user.id);

      if (error) throw error;

      Alert.alert('Success', 'Notification preferences saved!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save preferences');
    }
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Bell size={32} color={theme.colors.primary} />
          <Text style={[styles.title, { color: theme.colors.text }]}>Notification Settings</Text>
        </View>

        {/* Reminder Types */}
        <View style={[styles.section, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Reminder Types</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Task Reminders</Text>
              <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                Get reminded about your daily routines
              </Text>
            </View>
            <Switch
              value={enableTaskReminders}
              onValueChange={setEnableTaskReminders}
              trackColor={{ false: '#767577', true: theme.colors.primary }}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Streak Reminders</Text>
              <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                Notifications to maintain your streak
              </Text>
            </View>
            <Switch
              value={enableStreakReminders}
              onValueChange={setEnableStreakReminders}
              trackColor={{ false: '#767577', true: theme.colors.primary }}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Analysis Reminders</Text>
              <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                Monthly check-in reminders
              </Text>
            </View>
            <Switch
              value={enableAnalysisReminders}
              onValueChange={setEnableAnalysisReminders}
              trackColor={{ false: '#767577', true: theme.colors.primary }}
            />
          </View>
        </View>

        {/* Smart Features */}
        <View style={[styles.section, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Smart Features</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Adaptive Timing</Text>
              <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                Learn your habits and send reminders at optimal times
              </Text>
            </View>
            <Switch
              value={adaptiveTiming}
              onValueChange={setAdaptiveTiming}
              trackColor={{ false: '#767577', true: theme.colors.primary }}
            />
          </View>
        </View>

        {/* Quiet Hours */}
        <View style={[styles.section, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Quiet Hours</Text>
          <Text style={[styles.settingDesc, { color: theme.colors.textSecondary, marginBottom: 16 }]}>
            No notifications will be sent during these hours
          </Text>

          <View style={styles.timeRow}>
            <View style={styles.timeInput}>
              <Text style={[styles.timeLabel, { color: theme.colors.text }]}>Start</Text>
              <Text style={[styles.timeValue, { color: theme.colors.text }]}>{quietHoursStart}</Text>
            </View>
            <View style={styles.timeInput}>
              <Text style={[styles.timeLabel, { color: theme.colors.text }]}>End</Text>
              <Text style={[styles.timeValue, { color: theme.colors.text }]}>{quietHoursEnd}</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: theme.colors.primary }]}
          onPress={savePreferences}
        >
          <Text style={styles.saveButtonText}>Save Preferences</Text>
        </TouchableOpacity>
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  section: {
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  settingDesc: {
    fontSize: 13,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 16,
  },
  timeInput: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  timeLabel: {
    fontSize: 12,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timeValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  saveButton: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

