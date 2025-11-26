import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  Alert,
  TextInput,
  FlatList,
  Share,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import {
  FileText,
  Calendar,
  ClipboardList,
  Download,
  Share2,
  Plus,
  Trash2,
  CheckCircle,
  Circle,
  Mail,
} from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { PremiumCard } from '../components/ui/PremiumCard';
import { GlassView } from '../components/ui/GlassView';
import { HapticButton } from '../components/ui/HapticButton';
import { MotiView } from 'moti';
import { GlassInput } from '../components/ui/GlassInput';

type Tab = 'reports' | 'appointments' | 'checklist';

type Appointment = {
  id: string;
  dentist_name: string;
  appointment_date: string;
  appointment_time: string;
  notes?: string;
  reminder_set: boolean;
};

type ChecklistItem = {
  id: string;
  text: string;
  checked: boolean;
  category: 'preparation' | 'questions' | 'documents';
};

export default function DentistScreen() {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [activeTab, setActiveTab] = useState<Tab>('reports');
  const [generating, setGenerating] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [newAppointment, setNewAppointment] = useState({
    dentist_name: '',
    appointment_date: new Date(),
    appointment_time: new Date(),
    notes: '',
  });
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [loadingChecklist, setLoadingChecklist] = useState(false);

  useEffect(() => {
    if (user) {
      if (activeTab === 'appointments') {
        loadAppointments();
      } else if (activeTab === 'checklist') {
        generateChecklist();
      }
    }
  }, [user, activeTab]);

  const loadAppointments = async () => {
    if (!user) return;

    setLoadingAppointments(true);
    try {
      const { data } = await supabase
        .from('dental_appointments')
        .select('*')
        .eq('user_id', user.id)
        .order('appointment_date', { ascending: true });

      if (data) {
        setAppointments(data);
      }
    } catch (error) {
      console.error('Error loading appointments:', error);
    } finally {
      setLoadingAppointments(false);
    }
  };

  const generateChecklist = async () => {
    if (!user) return;

    setLoadingChecklist(true);
    try {
      // Load recent analyses
      const { data: analyses } = await supabase
        .from('analyses')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      const items: ChecklistItem[] = [];

      // Preparation items
      items.push(
        { id: '1', text: 'Review recent SmileScore analyses', checked: false, category: 'preparation' },
        { id: '2', text: 'Note any concerns or questions', checked: false, category: 'preparation' },
        { id: '3', text: 'Bring list of current medications', checked: false, category: 'preparation' },
        { id: '4', text: 'Bring insurance information', checked: false, category: 'preparation' }
      );

      // Questions based on analyses
      if (analyses && analyses.length > 0) {
        const recentAnalysis = analyses[0];
        const concerns = (recentAnalysis.summary as any)?.concerns || [];
        const needsAttention = (recentAnalysis.summary as any)?.needs_attention || [];

        if (concerns.length > 0 || needsAttention.length > 0) {
          items.push({
            id: '5',
            text: 'Ask about: ' + [...concerns, ...needsAttention].slice(0, 2).join(', '),
            checked: false,
            category: 'questions',
          });
        }

        // Score trend question
        if (analyses.length >= 2) {
          const trend = analyses[0].score - analyses[analyses.length - 1].score;
          if (trend < 0) {
            items.push({
              id: '6',
              text: 'Discuss recent score decline and potential causes',
              checked: false,
              category: 'questions',
            });
          }
        }
      }

      // Documents
      items.push(
        { id: '7', text: 'Export and bring analysis history report', checked: false, category: 'documents' },
        { id: '8', text: 'Bring any relevant dental records', checked: false, category: 'documents' }
      );

      setChecklist(items);
    } catch (error) {
      console.error('Error generating checklist:', error);
    } finally {
      setLoadingChecklist(false);
    }
  };

  const handleGeneratePDF = async () => {
    if (!user) return;
    setGenerating(true);

    try {
      // Load analyses
      const { data: analyses } = await supabase
        .from('analyses')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!analyses || analyses.length === 0) {
        Alert.alert('No Data', 'You need at least one analysis to generate a report.');
        return;
      }

      // Generate HTML report
      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; }
              h1 { color: #667eea; }
              .analysis { margin-bottom: 30px; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; }
              .score { font-size: 24px; font-weight: bold; color: #667eea; }
              .date { color: #64748b; font-size: 14px; }
              .section { margin-top: 15px; }
              .section-title { font-weight: bold; margin-bottom: 8px; }
              ul { margin: 5px 0; padding-left: 20px; }
              .disclaimer { margin-top: 30px; padding: 15px; background: #fef3c7; border-radius: 8px; font-size: 12px; }
            </style>
          </head>
          <body>
            <h1>SmileScore Analysis Report</h1>
            <p>Generated: ${new Date().toLocaleDateString()}</p>
            <div class="disclaimer">
              <strong>Disclaimer:</strong> This report is not a replacement for professional dental care. 
              Please consult with a qualified dentist for diagnosis and treatment.
            </div>
            ${analyses
              .map(
                (analysis) => `
              <div class="analysis">
                <div class="score">Score: ${analysis.score}</div>
                <div class="date">Date: ${analysis.created_at ? new Date(analysis.created_at).toLocaleDateString() : 'Date not available'}</div>
                ${(analysis.summary as any)?.what_looks_good ? `
                  <div class="section">
                    <div class="section-title">What Looks Good:</div>
                    <ul>
                      ${((analysis.summary as any).what_looks_good || []).map((item: string) => `<li>${item}</li>`).join('')}
                    </ul>
                  </div>
                ` : ''}
                ${(analysis.summary as any)?.needs_attention ? `
                  <div class="section">
                    <div class="section-title">Needs Attention:</div>
                    <ul>
                      ${((analysis.summary as any).needs_attention || []).map((item: string) => `<li>${item}</li>`).join('')}
                    </ul>
                  </div>
                ` : ''}
                ${(analysis.recommendations as any)?.daily_routines ? `
                  <div class="section">
                    <div class="section-title">Daily Recommendations:</div>
                    <ul>
                      ${((analysis.recommendations as any).daily_routines || []).map((item: string) => `<li>${item}</li>`).join('')}
                    </ul>
                  </div>
                ` : ''}
              </div>
            `
              )
              .join('')}
          </body>
        </html>
      `;

      // Generate PDF
      const { uri } = await Print.printToFileAsync({ html });
      
      // Share the PDF
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share Analysis Report',
        });
      } else {
        Alert.alert('Success', 'PDF report generated. Please use the web app to download.');
      }
    } catch (error: any) {
      console.error('PDF generation error:', error);
      Alert.alert('Error', error.message || 'Failed to generate report');
    } finally {
      setGenerating(false);
    }
  };

  const handleShare = async () => {
    if (!user) return;

    try {
      const { data: analyses } = await supabase
        .from('analyses')
        .select('score, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(3);

      if (!analyses || analyses.length === 0) {
        Alert.alert('No Data', 'You need at least one analysis to share.');
        return;
      }

      const summary = `SmileScore Analysis Summary:\n\n` +
        analyses.map((a, i) => 
          `${i + 1}. Score: ${a.score} (${a.created_at ? new Date(a.created_at).toLocaleDateString() : 'Date N/A'})`
        ).join('\n') +
        `\n\nThis is not medical advice. Please consult with a dentist.`;

      await Share.share({
        message: summary,
        title: 'SmileScore Analysis Summary',
      });
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to share');
    }
  };

  const saveAppointment = async () => {
    if (!user || !newAppointment.dentist_name) {
      Alert.alert('Error', 'Please enter dentist name');
      return;
    }

    try {
      const appointmentData = {
        user_id: user.id,
        dentist_name: newAppointment.dentist_name,
        appointment_date: newAppointment.appointment_date.toISOString().split('T')[0],
        appointment_time: newAppointment.appointment_time.toTimeString().slice(0, 5),
        notes: newAppointment.notes,
        reminder_set: false,
      };

      const { error } = await supabase.from('dental_appointments').insert(appointmentData);

      if (error) throw error;

      Alert.alert('Success', 'Appointment saved!');
      setShowAppointmentForm(false);
      setNewAppointment({
        dentist_name: '',
        appointment_date: new Date(),
        appointment_time: new Date(),
        notes: '',
      });
      loadAppointments();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save appointment');
    }
  };

  const deleteAppointment = async (id: string) => {
    Alert.alert('Delete Appointment', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const { error } = await supabase.from('dental_appointments').delete().eq('id', id);
            if (error) throw error;
            loadAppointments();
          } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to delete appointment');
          }
        },
      },
    ]);
  };

  const toggleChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }

  // Create scaling shortcuts for use in JSX
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  const styles = useMemo(() => {
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      header: {
        padding: rs(20),
        paddingBottom: rvs(12),
        paddingTop: insets.top + rvs(12),
        borderBottomWidth: 1,
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
        marginBottom: rvs(8),
      },
      subtitle: {
        fontSize: rms(16),
      },
      tabContainer: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        paddingHorizontal: rs(8),
        paddingVertical: rvs(8),
        gap: rs(8),
      },
      tab: {
        flex: 1,
        borderRadius: responsiveBorderRadius(12),
      },
      content: {
        flex: 1,
        padding: rs(20),
      },
      cardTitle: {
        fontSize: rms(20),
        fontWeight: '600',
        marginBottom: rvs(8),
      },
      cardDesc: {
        fontSize: rms(14),
        marginBottom: rvs(20),
        lineHeight: rms(20),
      },
      buttonRow: {
        flexDirection: 'row',
        gap: rs(12),
        marginTop: rvs(8),
      },
      sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      formTitle: {
        fontSize: rms(18),
        fontWeight: '600',
        marginBottom: rvs(16),
      },
      formActions: {
        flexDirection: 'row',
        gap: rs(12),
        marginTop: rvs(8),
      },
      appointmentHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
      },
      appointmentInfo: {
        flex: 1,
      },
      appointmentDentist: {
        fontSize: rms(18),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      appointmentDate: {
        fontSize: rms(14),
        marginBottom: rvs(4),
      },
      appointmentNotes: {
        fontSize: rms(14),
        marginTop: rvs(8),
        fontStyle: 'italic',
      },
      emptyText: {
        textAlign: 'center',
        padding: rs(20),
        fontSize: rms(14),
      },
      centerContainer: {
        padding: rs(40),
        alignItems: 'center',
      },
      checklistCategory: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(12),
        textTransform: 'capitalize',
      },
      checklistItem: {
        paddingVertical: rvs(12),
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        marginBottom: rvs(8),
      },
      checklistText: {
        flex: 1,
        fontSize: rms(15),
      },
      checklistTextChecked: {
        textDecorationLine: 'line-through',
        opacity: 0.6,
      },
    });
  }, [scaling, insets.top, theme, rs, rvs, rms]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      {/* Glass Header */}
      <GlassView
        intensity={Platform.OS === 'ios' ? 80 : 0}
        style={styles.header}
      >
        <MotiView
          from={{ opacity: 0, translateY: -10 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>Dentist Integration</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Export reports and track appointments
          </Text>
        </MotiView>
      </GlassView>

      {/* Tabs */}
      <GlassView
        intensity={Platform.OS === 'ios' ? 20 : 0}
        style={[styles.tabContainer, { borderBottomColor: theme.colors.border }]}
      >
        <HapticButton
          title="Reports"
          variant={activeTab === 'reports' ? 'primary' : 'ghost'}
          size="sm"
          onPress={() => setActiveTab('reports')}
          icon={<FileText size={20} color={activeTab === 'reports' ? '#fff' : theme.colors.textSecondary} />}
          textStyle={{ color: activeTab === 'reports' ? '#fff' : theme.colors.textSecondary }}
          style={[styles.tab, activeTab === 'reports' && { backgroundColor: theme.colors.primary }]}
          gradientColors={activeTab === 'reports' ? theme.gradients.primary : undefined}
        />
        <HapticButton
          title="Appointments"
          variant={activeTab === 'appointments' ? 'primary' : 'ghost'}
          size="sm"
          onPress={() => setActiveTab('appointments')}
          icon={<Calendar size={20} color={activeTab === 'appointments' ? '#fff' : theme.colors.textSecondary} />}
          textStyle={{ color: activeTab === 'appointments' ? '#fff' : theme.colors.textSecondary }}
          style={[styles.tab, activeTab === 'appointments' && { backgroundColor: theme.colors.primary }]}
          gradientColors={activeTab === 'appointments' ? theme.gradients.primary : undefined}
        />
        <HapticButton
          title="Checklist"
          variant={activeTab === 'checklist' ? 'primary' : 'ghost'}
          size="sm"
          onPress={() => setActiveTab('checklist')}
          icon={<ClipboardList size={20} color={activeTab === 'checklist' ? '#fff' : theme.colors.textSecondary} />}
          textStyle={{ color: activeTab === 'checklist' ? '#fff' : theme.colors.textSecondary }}
          style={[styles.tab, activeTab === 'checklist' && { backgroundColor: theme.colors.primary }]}
          gradientColors={activeTab === 'checklist' ? theme.gradients.primary : undefined}
        />
      </GlassView>

      <ScrollView 
        style={styles.content}
        contentContainerStyle={{ paddingTop: rvs(20), paddingBottom: insets.bottom + rvs(20) }}
      >
        {activeTab === 'reports' && (
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500 }}
          >
            <PremiumCard variant="default" style={{ marginBottom: rvs(16) }}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Generate Report</Text>
              <Text style={[styles.cardDesc, { color: theme.colors.textSecondary }]}>
                Create a comprehensive PDF report of your analysis history
              </Text>
              <View style={styles.buttonRow}>
                <HapticButton
                  title="Generate PDF"
                  variant="primary"
                  size="md"
                  onPress={handleGeneratePDF}
                  loading={generating}
                  disabled={generating}
                  icon={<Download size={20} color="#fff" />}
                  gradientColors={theme.gradients.primary}
                  style={{ flex: 1 }}
                />
                <HapticButton
                  title="Share"
                  variant="outline"
                  size="md"
                  onPress={handleShare}
                  icon={<Share2 size={20} color={theme.colors.primary} />}
                  style={{ flex: 1 }}
                />
              </View>
            </PremiumCard>
          </MotiView>
        )}

        {activeTab === 'appointments' && (
          <>
            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500 }}
            >
              <PremiumCard variant="default" style={{ marginBottom: rvs(16) }}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Appointments</Text>
                  <HapticButton
                    title="Add"
                    variant="primary"
                    size="sm"
                    onPress={() => setShowAppointmentForm(true)}
                    icon={<Plus size={18} color="#fff" />}
                    gradientColors={theme.gradients.primary}
                  />
                </View>
              </PremiumCard>
            </MotiView>

            {showAppointmentForm && (
              <MotiView
                from={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', damping: 15 }}
              >
                <PremiumCard variant="default" style={{ marginBottom: rvs(16) }}>
                  <Text style={[styles.formTitle, { color: theme.colors.text }]}>New Appointment</Text>
                  <GlassInput
                    placeholder="Dentist Name"
                    value={newAppointment.dentist_name}
                    onChangeText={(text) => setNewAppointment({ ...newAppointment, dentist_name: text })}
                    style={{ marginBottom: rvs(12) }}
                  />
                  <HapticButton
                    title={`Date: ${newAppointment.appointment_date.toLocaleDateString()}`}
                    variant="secondary"
                    size="md"
                    onPress={() => setShowDatePicker(true)}
                    icon={<Calendar size={18} color={theme.colors.primary} />}
                    style={{ marginBottom: rvs(12) }}
                  />
                  <HapticButton
                    title={`Time: ${newAppointment.appointment_time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                    variant="secondary"
                    size="md"
                    onPress={() => setShowTimePicker(true)}
                    icon={<Calendar size={18} color={theme.colors.primary} />}
                    style={{ marginBottom: rvs(12) }}
                  />
                  <GlassInput
                    placeholder="Notes (optional)"
                    value={newAppointment.notes}
                    onChangeText={(text) => setNewAppointment({ ...newAppointment, notes: text })}
                    multiline
                    numberOfLines={3}
                    style={{ marginBottom: rvs(12), minHeight: rvs(80) }}
                  />
                  <View style={styles.formActions}>
                    <HapticButton
                      title="Save"
                      variant="primary"
                      size="md"
                      onPress={saveAppointment}
                      gradientColors={theme.gradients.primary}
                      style={{ flex: 1 }}
                    />
                    <HapticButton
                      title="Cancel"
                      variant="outline"
                      size="md"
                      onPress={() => {
                        setShowAppointmentForm(false);
                        setNewAppointment({
                          dentist_name: '',
                          appointment_date: new Date(),
                          appointment_time: new Date(),
                          notes: '',
                        });
                      }}
                      style={{ flex: 1 }}
                    />
                  </View>
                </PremiumCard>
              </MotiView>
            )}

            {loadingAppointments ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
              </View>
            ) : appointments.length === 0 ? (
              <PremiumCard variant="default">
                <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                  No appointments scheduled
                </Text>
              </PremiumCard>
            ) : (
              appointments.map((appointment, index) => (
                <MotiView
                  key={appointment.id}
                  from={{ opacity: 0, translateX: -20 }}
                  animate={{ opacity: 1, translateX: 0 }}
                  transition={{ type: 'timing', duration: 400, delay: index * 100 }}
                >
                  <PremiumCard variant="default" style={{ marginBottom: rvs(16) }}>
                    <View style={styles.appointmentHeader}>
                      <View style={styles.appointmentInfo}>
                        <Text style={[styles.appointmentDentist, { color: theme.colors.text }]}>
                          {appointment.dentist_name}
                        </Text>
                        <Text style={[styles.appointmentDate, { color: theme.colors.textSecondary }]}>
                          {new Date(appointment.appointment_date).toLocaleDateString()} at {appointment.appointment_time}
                        </Text>
                        {appointment.notes && (
                          <Text style={[styles.appointmentNotes, { color: theme.colors.textSecondary }]}>
                            {appointment.notes}
                          </Text>
                        )}
                      </View>
                      <HapticButton
                        variant="ghost"
                        size="sm"
                        onPress={() => deleteAppointment(appointment.id)}
                        icon={<Trash2 size={18} color={theme.colors.notification} />}
                        style={{ padding: 0 }}
                      />
                    </View>
                  </PremiumCard>
                </MotiView>
              ))
            )}

            {showDatePicker && (
              <DateTimePicker
                value={newAppointment.appointment_date}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (date) {
                    setNewAppointment({ ...newAppointment, appointment_date: date });
                  }
                }}
                minimumDate={new Date()}
              />
            )}

            {showTimePicker && (
              <DateTimePicker
                value={newAppointment.appointment_time}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, time) => {
                  setShowTimePicker(Platform.OS === 'ios');
                  if (time) {
                    setNewAppointment({ ...newAppointment, appointment_time: time });
                  }
                }}
              />
            )}
          </>
        )}

        {activeTab === 'checklist' && (
          <>
            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500 }}
            >
              <PremiumCard variant="default" style={{ marginBottom: rvs(16) }}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Pre-Visit Checklist</Text>
                <Text style={[styles.cardDesc, { color: theme.colors.textSecondary }]}>
                  Prepare for your dental visit with a personalized checklist based on your recent analyses
                </Text>
              </PremiumCard>
            </MotiView>

            {loadingChecklist ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
              </View>
            ) : (
              <>
                {['preparation', 'questions', 'documents'].map((category, catIndex) => {
                  const categoryItems = checklist.filter((item) => item.category === category);
                  if (categoryItems.length === 0) return null;

                  return (
                    <MotiView
                      key={category}
                      from={{ opacity: 0, translateY: 20 }}
                      animate={{ opacity: 1, translateY: 0 }}
                      transition={{ type: 'timing', duration: 500, delay: catIndex * 100 }}
                    >
                      <PremiumCard variant="default" style={{ marginBottom: rvs(16) }}>
                        <Text style={[styles.checklistCategory, { color: theme.colors.text }]}>
                          {category.charAt(0).toUpperCase() + category.slice(1)}
                        </Text>
                        {categoryItems.map((item, itemIndex) => (
                          <MotiView
                            key={item.id}
                            from={{ opacity: 0, translateX: -10 }}
                            animate={{ opacity: 1, translateX: 0 }}
                            transition={{ type: 'timing', duration: 300, delay: itemIndex * 50 }}
                          >
                            <HapticButton
                              variant="ghost"
                              size="sm"
                              onPress={() => toggleChecklistItem(item.id)}
                              style={styles.checklistItem}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                {item.checked ? (
                                  <CheckCircle size={24} color={theme.colors.success} />
                                ) : (
                                  <Circle size={24} color={theme.colors.textSecondary} />
                                )}
                                <Text
                                  style={[
                                    styles.checklistText,
                                    { color: theme.colors.text, marginLeft: rs(12) },
                                    item.checked && styles.checklistTextChecked,
                                  ]}
                                >
                                  {item.text}
                                </Text>
                              </View>
                            </HapticButton>
                          </MotiView>
                        ))}
                      </PremiumCard>
                    </MotiView>
                  );
                })}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

