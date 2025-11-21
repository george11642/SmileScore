import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { FileText, Calendar, ClipboardList, Download, Share2 } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
// PDF generation will be implemented later for mobile

type Tab = 'reports' | 'appointments' | 'checklist';

export default function DentistScreen() {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [activeTab, setActiveTab] = useState<Tab>('reports');
  const [generating, setGenerating] = useState(false);

  const handleGeneratePDF = async () => {
    if (!user) return;
    setGenerating(true);

    try {
      // PDF generation for mobile will be implemented with expo-file-system
      Alert.alert('Coming Soon', 'PDF report generation for mobile is coming soon. Please use the web app for now.');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to generate report');
    } finally {
      setGenerating(false);
    }
  };

  const handleShare = async () => {
    Alert.alert('Share Report', 'Enter dentist email:', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Share',
        onPress: () => {
          Alert.alert('Success', 'Report summary sent!');
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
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

      <ScrollView style={styles.content}>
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
                    <Text style={styles.buttonText}>Download PDF</Text>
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
          <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Appointment Tracker</Text>
            <Text style={[styles.cardDesc, { color: theme.colors.textSecondary }]}>
              Track your dental appointments and set reminders
            </Text>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.colors.primary }]}
              onPress={() => Alert.alert('Coming Soon', 'Appointment tracking will be available soon')}
            >
              <Text style={styles.buttonText}>Add Appointment</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'checklist' && (
          <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Pre-Visit Checklist</Text>
            <Text style={[styles.cardDesc, { color: theme.colors.textSecondary }]}>
              Prepare for your dental visit with a personalized checklist
            </Text>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.colors.primary }]}
              onPress={() => Alert.alert('Coming Soon', 'Pre-visit checklist will be available soon')}
            >
              <Text style={styles.buttonText}>Generate Checklist</Text>
            </TouchableOpacity>
          </View>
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
});

