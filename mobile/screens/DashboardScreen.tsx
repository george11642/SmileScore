import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Animated,
  Dimensions,
  Platform
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { Camera, BarChart3, Calendar, Award, TrendingUp } from 'lucide-react-native';
import { handleError } from '../utils/errorHandler';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

const { width } = Dimensions.get('window');

export default function DashboardScreen({ navigation }: any) {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [stats, setStats] = useState({
    latestScore: 0,
    totalAnalyses: 0,
    averageScore: 0,
    activeRoutines: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userName, setUserName] = useState('');

  // Animation values
  const fadeAnim = useState(new Animated.Value(0))[0];
  const slideAnim = useState(new Animated.Value(20))[0];

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    try {
      // Load profile for name
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .single();
      
      if (profileError) {
        console.error('Error loading profile:', profileError);
        // Don't show error to user, just use default name
      } else if (profile?.name) {
        setUserName(profile.name);
      }

      const { data: analyses } = await supabase
        .from('analyses')
        .select('score')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      const { data: routines } = await supabase
        .from('user_routines')
        .select('id')
        .eq('user_id', user.id)
        .eq('is_active', true);

      const latestScore = analyses && analyses.length > 0 ? analyses[0].score : 0;
      const totalAnalyses = analyses?.length || 0;
      const averageScore =
        analyses && analyses.length > 0
          ? Math.round(analyses.reduce((sum, a) => sum + a.score, 0) / analyses.length)
          : 0;

      setStats({
        latestScore,
        totalAnalyses,
        averageScore,
        activeRoutines: routines?.length || 0,
      });

      // Start animations after data loads
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 600,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();

    } catch (error) {
      handleError(error, 'loadStats');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return theme.colors.success;
    if (score >= 50) return theme.colors.accent;
    return theme.colors.notification;
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.skeletonHeader}>
          <View style={[styles.skeletonTextLg, { backgroundColor: theme.colors.border }]} />
          <View style={[styles.skeletonTextSm, { backgroundColor: theme.colors.border }]} />
        </View>
        <View style={styles.skeletonGrid}>
          <View style={[styles.skeletonCard, { backgroundColor: theme.colors.border }]} />
          <View style={[styles.skeletonCard, { backgroundColor: theme.colors.border }]} />
          <View style={[styles.skeletonCard, { backgroundColor: theme.colors.border }]} />
          <View style={[styles.skeletonCard, { backgroundColor: theme.colors.border }]} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: theme.colors.text }]}>Hello{userName ? `, ${userName}` : ''} 👋</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>Track your oral hygiene journey</Text>
        </View>

        <Animated.View 
          style={[
            styles.statsGrid, 
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
          ]}
        >
          <View style={[styles.statCard, styles.mainCard, { backgroundColor: theme.colors.primary }]}>
            <View style={styles.statHeader}>
              <Text style={styles.mainCardLabel}>Latest Score</Text>
              <Award size={20} color="#fff" style={{ opacity: 0.8 }} />
            </View>
            <Text style={styles.mainCardValue}>{stats.latestScore}</Text>
            <View style={styles.scoreIndicator}>
              <Text style={styles.scoreIndicatorText}>
                {stats.latestScore >= 70 ? 'Excellent' : stats.latestScore >= 50 ? 'Good' : 'Needs Work'}
              </Text>
            </View>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.success + '20' }]}>
              <BarChart3 size={20} color={theme.colors.success} />
            </View>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{stats.totalAnalyses}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Total Analyses</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.primary + '20' }]}>
              <TrendingUp size={20} color={theme.colors.primary} />
            </View>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{stats.averageScore}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Average Score</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.accent + '20' }]}>
              <Calendar size={20} color={theme.colors.accent} />
            </View>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{stats.activeRoutines}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Active Routines</Text>
          </View>
        </Animated.View>

        <View style={styles.actions}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Quick Actions</Text>
          
          <TouchableOpacity
            style={[styles.actionButton, styles.primaryAction, { backgroundColor: theme.colors.primary }]}
            onPress={() => navigation.navigate('Camera')}
            activeOpacity={0.9}
          >
            <View style={styles.actionIconPrimary}>
              <Camera size={24} color="#fff" />
            </View>
            <View style={styles.actionInfo}>
              <Text style={styles.actionButtonTextPrimary}>New Analysis</Text>
              <Text style={styles.actionButtonSubtextPrimary}>Take a photo to get your score</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.secondaryActionsRow}>
            <TouchableOpacity
              style={[styles.secondaryActionCard, { backgroundColor: theme.colors.card }]}
              onPress={() => navigation.navigate('Analyses')}
              activeOpacity={0.9}
            >
              <BarChart3 size={24} color={theme.colors.primary} />
              <Text style={[styles.secondaryActionText, { color: theme.colors.text }]}>History</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryActionCard, { backgroundColor: theme.colors.card }]}
              onPress={() => navigation.navigate('Routines')}
              activeOpacity={0.9}
            >
              <Calendar size={24} color={theme.colors.primary} />
              <Text style={[styles.secondaryActionText, { color: theme.colors.text }]}>Routines</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingTop: 20,
  },
  header: {
    marginBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 32,
    gap: 12,
  },
  statCard: {
    width: (width - 52) / 2, // 20px padding * 2 + 12px gap
    borderRadius: 20,
    padding: 16,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    }),
    marginBottom: 4,
  },
  mainCard: {
    width: '100%',
    padding: 24,
    marginBottom: 4,
  },
  statHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  mainCardLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  mainCardValue: {
    fontSize: 48,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 4,
  },
  scoreIndicator: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  scoreIndicatorText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  actions: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  actionButton: {
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 4,
    }),
  },
  primaryAction: {
  },
  actionIconPrimary: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  actionInfo: {
    flex: 1,
  },
  actionButtonTextPrimary: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  actionButtonSubtextPrimary: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    marginTop: 2,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryActionCard: {
    flex: 1,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  // Skeleton Styles
  skeletonHeader: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  skeletonTextLg: {
    width: 200,
    height: 32,
    borderRadius: 8,
    marginBottom: 10,
  },
  skeletonTextSm: {
    width: 150,
    height: 20,
    borderRadius: 6,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 12,
  },
  skeletonCard: {
    width: (width - 52) / 2,
    height: 120,
    borderRadius: 20,
    marginBottom: 12,
  },
});

