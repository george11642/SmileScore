import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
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

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Dentist Integration</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Export reports and track appointments
        </Text>
      </View>

      {/* Tabs */}
      <View style={[styles.tabContainer, { backgroundColor: theme.colors.card }]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'reports' && styles.activeTab]}
          onPress={() => setActiveTab('reports')}
        >
          <FileText size={20} color={activeTab === 'reports' ? theme.colors.primary : theme.colors.textSecondary} />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'reports' ? theme.colors.primary : theme.colors.textSecondary },
            ]}
          >
            Reports
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'appointments' && styles.activeTab]}
          onPress={() => setActiveTab('appointments')}
        >
          <Calendar size={20} color={activeTab === 'appointments' ? theme.colors.primary : theme.colors.textSecondary} />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'appointments' ? theme.colors.primary : theme.colors.textSecondary },
            ]}
          >
            Appointments
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'checklist' && styles.activeTab]}
          onPress={() => setActiveTab('checklist')}
        >
          <ClipboardList
            size={20}
            color={activeTab === 'checklist' ? theme.colors.primary : theme.colors.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'checklist' ? theme.colors.primary : theme.colors.textSecondary },
            ]}
          >
            Checklist
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.content}
        contentContainerStyle={{ paddingTop: insets.top + scaling.verticalScale(20), paddingBottom: insets.bottom + scaling.verticalScale(20) }}
      >
        {activeTab === 'reports' && (
          <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Generate Report</Text>
            <Text style={[styles.cardDesc, { color: theme.colors.textSecondary }]}>
              Create a comprehensive PDF report of your analysis history
            </Text>
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.button, { backgroundColor: theme.colors.primary }]}
                onPress={handleGeneratePDF}
                disabled={generating}
              >
                {generating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Download size={20} color="#fff" />
                    <Text style={styles.buttonText}>Generate PDF</Text>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.buttonOutline, { borderColor: theme.colors.primary }]}
                onPress={handleShare}
              >
                <Share2 size={20} color={theme.colors.primary} />
                <Text style={[styles.buttonTextOutline, { color: theme.colors.primary }]}>Share</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === 'appointments' && (
          <>
            <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Appointments</Text>
                <TouchableOpacity
                  style={[styles.addButton, { backgroundColor: theme.colors.primary }]}
                  onPress={() => setShowAppointmentForm(true)}
                >
                  <Plus size={18} color="#fff" />
                  <Text style={styles.addButtonText}>Add</Text>
                </TouchableOpacity>
              </View>
            </View>

            {showAppointmentForm && (
              <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
                <Text style={[styles.formTitle, { color: theme.colors.text }]}>New Appointment</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.colors.background, color: theme.colors.text }]}
                  placeholder="Dentist Name"
                  placeholderTextColor={theme.colors.textSecondary}
                  value={newAppointment.dentist_name}
                  onChangeText={(text) => setNewAppointment({ ...newAppointment, dentist_name: text })}
                />
                <TouchableOpacity
                  style={[styles.dateButton, { backgroundColor: theme.colors.background }]}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Calendar size={18} color={theme.colors.primary} />
                  <Text style={[styles.dateButtonText, { color: theme.colors.text }]}>
                    Date: {newAppointment.appointment_date.toLocaleDateString()}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.dateButton, { backgroundColor: theme.colors.background }]}
                  onPress={() => setShowTimePicker(true)}
                >
                  <Calendar size={18} color={theme.colors.primary} />
                  <Text style={[styles.dateButtonText, { color: theme.colors.text }]}>
                    Time: {newAppointment.appointment_time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </TouchableOpacity>
                <TextInput
                  style={[styles.input, styles.textArea, { backgroundColor: theme.colors.background, color: theme.colors.text }]}
                  placeholder="Notes (optional)"
                  placeholderTextColor={theme.colors.textSecondary}
                  value={newAppointment.notes}
                  onChangeText={(text) => setNewAppointment({ ...newAppointment, notes: text })}
                  multiline
                  numberOfLines={3}
                />
                <View style={styles.formActions}>
                  <TouchableOpacity
                    style={[styles.formButton, { backgroundColor: theme.colors.primary }]}
                    onPress={saveAppointment}
                  >
                    <Text style={styles.formButtonText}>Save</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.formButton, styles.cancelButton, { borderColor: theme.colors.border }]}
                    onPress={() => {
                      setShowAppointmentForm(false);
                      setNewAppointment({
                        dentist_name: '',
                        appointment_date: new Date(),
                        appointment_time: new Date(),
                        notes: '',
                      });
                    }}
                  >
                    <Text style={[styles.formButtonText, { color: theme.colors.textSecondary }]}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {loadingAppointments ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
              </View>
            ) : appointments.length === 0 ? (
              <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
                <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                  No appointments scheduled
                </Text>
              </View>
            ) : (
              appointments.map((appointment) => (
                <View key={appointment.id} style={[styles.card, { backgroundColor: theme.colors.card }]}>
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
                    <TouchableOpacity
                      onPress={() => deleteAppointment(appointment.id)}
                      style={styles.deleteAppointmentButton}
                    >
                      <Trash2 size={18} color={theme.colors.notification} />
                    </TouchableOpacity>
                  </View>
                </View>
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
            <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
              <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Pre-Visit Checklist</Text>
              <Text style={[styles.cardDesc, { color: theme.colors.textSecondary }]}>
                Prepare for your dental visit with a personalized checklist based on your recent analyses
              </Text>
            </View>

            {loadingChecklist ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
              </View>
            ) : (
              <>
                {['preparation', 'questions', 'documents'].map((category) => {
                  const categoryItems = checklist.filter((item) => item.category === category);
                  if (categoryItems.length === 0) return null;

                  return (
                    <View key={category} style={[styles.card, { backgroundColor: theme.colors.card }]}>
                      <Text style={[styles.checklistCategory, { color: theme.colors.text }]}>
                        {category.charAt(0).toUpperCase() + category.slice(1)}
                      </Text>
                      {categoryItems.map((item) => (
                        <TouchableOpacity
                          key={item.id}
                          style={styles.checklistItem}
                          onPress={() => toggleChecklistItem(item.id)}
                        >
                          {item.checked ? (
                            <CheckCircle size={24} color={theme.colors.success} />
                          ) : (
                            <Circle size={24} color={theme.colors.textSecondary} />
                          )}
                          <Text
                            style={[
                              styles.checklistText,
                              { color: theme.colors.text },
                              item.checked && styles.checklistTextChecked,
                            ]}
                          >
                            {item.text}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 20,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#667eea',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  card: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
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
  cardTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  cardDesc: {
    fontSize: 14,
    marginBottom: 20,
    lineHeight: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  buttonOutline: {
    backgroundColor: 'transparent',
    borderWidth: 2,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonTextOutline: {
    fontSize: 16,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 6,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  input: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 16,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  dateButtonText: {
    fontSize: 16,
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  formButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
  },
  formButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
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
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  appointmentDate: {
    fontSize: 14,
    marginBottom: 4,
  },
  appointmentNotes: {
    fontSize: 14,
    marginTop: 8,
    fontStyle: 'italic',
  },
  deleteAppointmentButton: {
    padding: 8,
  },
  emptyText: {
    textAlign: 'center',
    padding: 20,
    fontSize: 14,
  },
  centerContainer: {
    padding: 40,
    alignItems: 'center',
  },
  checklistCategory: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'capitalize',
  },
  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  checklistText: {
    flex: 1,
    fontSize: 15,
  },
  checklistTextChecked: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
});

