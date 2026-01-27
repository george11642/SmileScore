import React, { useEffect, useState, useMemo } from 'react';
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
import { scheduleTaskNotifications } from '../lib/notifications/scheduleNotifications';
import {
  scheduleDailyCareReminder,
  cancelDailyCareReminder,
  getDailyReminderTime,
} from '../lib/notifications/dailyReminder';
import { Bell } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { GlassView } from '../components/ui/GlassView';
import { PremiumCard } from '../components/ui/PremiumCard';
import { HapticButton } from '../components/ui/HapticButton';
import { MotiView } from 'moti';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

/**
 * Convert 24-hour format (HH:MM) to 12-hour format (h:MM AM/PM)
 */
function formatTo12Hour(time24: string): string {
  const [hours, minutes] = time24.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const hours12 = hours % 12 || 12;
  return `${hours12}:${String(minutes).padStart(2, '0')} ${period}`;
}

/**
 * Convert 12-hour format (h:MM AM/PM) to 24-hour format (HH:MM)
 */
function formatTo24Hour(time12: string): string {
  const match = time12.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return time12; // Return as-is if format is invalid
  
  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const period = match[3].toUpperCase();
  
  if (period === 'PM' && hours !== 12) {
    hours += 12;
  } else if (period === 'AM' && hours === 12) {
    hours = 0;
  }
  
  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

/**
 * Convert 24-hour format (HH:MM) to Date object for time picker
 */
function timeStringToDate(time: string): Date {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
}

/**
 * Convert Date object to 24-hour format (HH:MM)
 */
function dateToTimeString(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export default function NotificationSettingsScreen() {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isDark = colorScheme === 'dark';
  
  const toggleScale = useSharedValue(1);
  
  const handleToggle = (value: boolean, setter: (val: boolean) => void) => {
    toggleScale.value = withSpring(1.1, { damping: 10 }, () => {
      toggleScale.value = withSpring(1, { damping: 10 });
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setter(value);
  };
  
  const toggleAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: toggleScale.value }],
  }));
  const [loading, setLoading] = useState(true);
  const [enableTaskReminders, setEnableTaskReminders] = useState(true);
  const [enableStreakReminders, setEnableStreakReminders] = useState(true);
  const [enableAnalysisReminders, setEnableAnalysisReminders] = useState(true);
  const [adaptiveTiming, setAdaptiveTiming] = useState(true);
  const [quietHoursStart, setQuietHoursStart] = useState('22:00');
  const [quietHoursEnd, setQuietHoursEnd] = useState('08:00');
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [startTimePickerValue, setStartTimePickerValue] = useState(timeStringToDate('22:00'));
  const [endTimePickerValue, setEndTimePickerValue] = useState(timeStringToDate('08:00'));

  // Daily reminder state
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState({ hour: 9, minute: 0 });
  const [showReminderTimePicker, setShowReminderTimePicker] = useState(false);
  const [reminderTimePickerValue, setReminderTimePickerValue] = useState(timeStringToDate('09:00'));

  useEffect(() => {
    if (user) {
      loadPreferences();
      loadReminderSettings();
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
        setAdaptiveTiming(data.adaptive_timing_enabled ?? true); // Default to true
        const startTime = data.quiet_hours_start || '22:00';
        const endTime = data.quiet_hours_end || '08:00';
        setQuietHoursStart(startTime);
        setQuietHoursEnd(endTime);
        setStartTimePickerValue(timeStringToDate(startTime));
        setEndTimePickerValue(timeStringToDate(endTime));
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadReminderSettings = async () => {
    try {
      const settings = await getDailyReminderTime();
      if (settings) {
        setReminderEnabled(settings.enabled);
        setReminderTime({ hour: settings.hour, minute: settings.minute });
        const timeString = `${String(settings.hour).padStart(2, '0')}:${String(settings.minute).padStart(2, '0')}`;
        setReminderTimePickerValue(timeStringToDate(timeString));
      }
    } catch (error) {
      console.error('Error loading reminder settings:', error);
    }
  };

  const handleReminderToggle = async (enabled: boolean) => {
    setReminderEnabled(enabled);
    if (enabled) {
      await scheduleDailyCareReminder(reminderTime.hour, reminderTime.minute, user?.id);
    } else {
      await cancelDailyCareReminder(user?.id);
    }
  };

  const handleReminderTimeChange = async (event: any, date: Date | undefined) => {
    if (Platform.OS === 'android') {
      setShowReminderTimePicker(false);
    }

    if (date) {
      const hour = date.getHours();
      const minute = date.getMinutes();
      setReminderTime({ hour, minute });
      setReminderTimePickerValue(date);

      if (reminderEnabled) {
        await scheduleDailyCareReminder(hour, minute, user?.id);
      }

      if (Platform.OS === 'ios') {
        setShowReminderTimePicker(false);
      }
    } else if (Platform.OS === 'ios') {
      setShowReminderTimePicker(false);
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

      // Reschedule notifications with updated preferences
      await scheduleTaskNotifications(user.id);

      Alert.alert('Success', 'Notification preferences saved! Task reminders have been updated.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save preferences');
    }
  };

  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }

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
      content: {
        padding: rs(20),
        paddingTop: insets.top + rvs(20),
        paddingBottom: insets.bottom + rvs(20),
      },
      header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(24),
        gap: rs(12),
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
      },
      sectionTitle: {
        fontSize: rms(18),
        fontWeight: '600',
        marginBottom: rvs(16),
      },
      settingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: rvs(12),
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0',
      },
      settingInfo: {
        flex: 1,
        marginRight: rs(16),
      },
      settingLabel: {
        fontSize: rms(16),
        fontWeight: '500',
        marginBottom: rvs(4),
      },
      settingDesc: {
        fontSize: rms(13),
      },
      timeRow: {
        flexDirection: 'row',
        gap: rs(16),
      },
      timeInput: {
        flex: 1,
        padding: rs(16),
        borderRadius: responsiveBorderRadius(12),
        alignItems: 'center',
      },
      timeLabel: {
        fontSize: rms(12),
        marginBottom: rvs(8),
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      timeValue: {
        fontSize: rms(24),
        fontWeight: '700',
      },
      saveButton: {
        borderRadius: responsiveBorderRadius(12),
        padding: rs(16),
        alignItems: 'center',
        marginTop: rvs(8),
      },
      saveButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
    });
  }, [scaling, insets.top, insets.bottom]);

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} showsVerticalScrollIndicator={false}>
      {/* Glass Header */}
      <GlassView
        intensity={isDark ? 20 : 15}
        style={{
          paddingTop: insets.top + 20,
          paddingBottom: 20,
          paddingHorizontal: scaling.scale(20),
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border + '40',
        }}
      >
        <MotiView
          from={{ opacity: 0, translateY: -10 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}
        >
          <View style={styles.header}>
            <Bell size={32} color={theme.colors.primary} />
            <Text style={[styles.title, { color: theme.colors.text }]}>Notification Settings</Text>
          </View>
        </MotiView>
      </GlassView>

      <View style={styles.content}>
        {/* Reminder Types */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 100 }}
        >
          <PremiumCard variant="glass" style={{ marginBottom: scaling.verticalScale(20) }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Reminder Types</Text>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Task Reminders</Text>
                <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                  Get reminded about your daily routines at scheduled times (e.g., brush teeth at 8 AM)
                </Text>
              </View>
              <Animated.View style={toggleAnimatedStyle}>
                <Switch
                  value={enableTaskReminders}
                  onValueChange={(val) => handleToggle(val, setEnableTaskReminders)}
                  trackColor={{ false: '#767577', true: theme.colors.primary }}
                />
              </Animated.View>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Streak Reminders</Text>
                <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                  Notifications to maintain your streak
                </Text>
              </View>
              <Animated.View style={toggleAnimatedStyle}>
                <Switch
                  value={enableStreakReminders}
                  onValueChange={(val) => handleToggle(val, setEnableStreakReminders)}
                  trackColor={{ false: '#767577', true: theme.colors.primary }}
                />
              </Animated.View>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Analysis Reminders</Text>
                <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                  Monthly check-in reminders
                </Text>
              </View>
              <Animated.View style={toggleAnimatedStyle}>
                <Switch
                  value={enableAnalysisReminders}
                  onValueChange={(val) => handleToggle(val, setEnableAnalysisReminders)}
                  trackColor={{ false: '#767577', true: theme.colors.primary }}
                />
              </Animated.View>
            </View>
          </PremiumCard>
        </MotiView>

        {/* Daily Care Reminder */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 150 }}
        >
          <PremiumCard variant="glass" style={{ marginBottom: scaling.verticalScale(20) }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Daily Care Reminder</Text>
            <Text style={[styles.settingDesc, { color: theme.colors.textSecondary, marginBottom: 16 }]}>
              Get a daily reminder at your preferred time to complete your oral care routine
            </Text>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Enable Daily Reminder</Text>
                <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                  Receive a notification every day at the time you set below
                </Text>
              </View>
              <Animated.View style={toggleAnimatedStyle}>
                <Switch
                  value={reminderEnabled}
                  onValueChange={handleReminderToggle}
                  trackColor={{ false: '#767577', true: theme.colors.primary }}
                />
              </Animated.View>
            </View>

            {reminderEnabled && (
              <View style={{ marginTop: scaling.verticalScale(16) }}>
                <Text style={[styles.timeLabel, { color: theme.colors.textSecondary, marginBottom: 8 }]}>
                  Reminder Time
                </Text>
                <TouchableOpacity
                  style={[styles.timeInput, { backgroundColor: theme.colors.background }]}
                  onPress={() => setShowReminderTimePicker(true)}
                >
                  <Text style={[styles.timeValue, { color: theme.colors.text }]}>
                    {formatTo12Hour(`${String(reminderTime.hour).padStart(2, '0')}:${String(reminderTime.minute).padStart(2, '0')}`)}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Reminder Time Picker */}
            {showReminderTimePicker && (
              <DateTimePicker
                value={reminderTimePickerValue}
                mode="time"
                is24Hour={false}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleReminderTimeChange}
              />
            )}
          </PremiumCard>
        </MotiView>

        {/* Smart Features */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 250 }}
        >
          <PremiumCard variant="glass" style={{ marginBottom: scaling.verticalScale(20) }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Smart Features</Text>

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingLabel, { color: theme.colors.text }]}>Adaptive Timing</Text>
                <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
                  Learn your habits and send reminders at optimal times
                </Text>
              </View>
              <Animated.View style={toggleAnimatedStyle}>
                <Switch
                  value={adaptiveTiming}
                  onValueChange={(val) => handleToggle(val, setAdaptiveTiming)}
                  trackColor={{ false: '#767577', true: theme.colors.primary }}
                />
              </Animated.View>
            </View>
          </PremiumCard>
        </MotiView>

        {/* Quiet Hours */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 350 }}
        >
          <PremiumCard variant="glass" style={{ marginBottom: scaling.verticalScale(20) }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Quiet Hours</Text>
            <Text style={[styles.settingDesc, { color: theme.colors.textSecondary, marginBottom: 16 }]}>
              No notifications will be sent during these hours
            </Text>

          <View style={styles.timeRow}>
            <TouchableOpacity
              style={[styles.timeInput, { backgroundColor: theme.colors.background }]}
              onPress={() => setShowStartTimePicker(true)}
            >
              <Text style={[styles.timeLabel, { color: theme.colors.textSecondary }]}>Start</Text>
              <Text style={[styles.timeValue, { color: theme.colors.text }]}>
                {formatTo12Hour(quietHoursStart)}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.timeInput, { backgroundColor: theme.colors.background }]}
              onPress={() => setShowEndTimePicker(true)}
            >
              <Text style={[styles.timeLabel, { color: theme.colors.textSecondary }]}>End</Text>
              <Text style={[styles.timeValue, { color: theme.colors.text }]}>
                {formatTo12Hour(quietHoursEnd)}
              </Text>
            </TouchableOpacity>
          </View>

            {/* Time Pickers */}
            {showStartTimePicker && (
              <DateTimePicker
                value={startTimePickerValue}
                mode="time"
                is24Hour={false}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedTime) => {
                  if (Platform.OS === 'android') {
                    setShowStartTimePicker(false);
                  }
                  if (selectedTime) {
                    const time24 = dateToTimeString(selectedTime);
                    setQuietHoursStart(time24);
                    setStartTimePickerValue(selectedTime);
                    if (Platform.OS === 'ios') {
                      setShowStartTimePicker(false);
                    }
                  } else if (Platform.OS === 'ios') {
                    setShowStartTimePicker(false);
                  }
                }}
              />
            )}

            {showEndTimePicker && (
              <DateTimePicker
                value={endTimePickerValue}
                mode="time"
                is24Hour={false}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedTime) => {
                  if (Platform.OS === 'android') {
                    setShowEndTimePicker(false);
                  }
                  if (selectedTime) {
                    const time24 = dateToTimeString(selectedTime);
                    setQuietHoursEnd(time24);
                    setEndTimePickerValue(selectedTime);
                    if (Platform.OS === 'ios') {
                      setShowEndTimePicker(false);
                    }
                  } else if (Platform.OS === 'ios') {
                    setShowEndTimePicker(false);
                  }
                }}
              />
            )}
          </PremiumCard>
        </MotiView>

        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 450 }}
        >
          <HapticButton
            title="Save Preferences"
            onPress={savePreferences}
            size="lg"
          />
        </MotiView>
      </View>
    </ScrollView>
  );
}

