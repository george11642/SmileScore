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
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { Camera, BarChart3, Calendar, Award, TrendingUp } from 'lucide-react-native';
import { handleError } from '../utils/errorHandler';

const { width } = Dimensions.get('window');

export default function DashboardScreen({ navigation }: any) {
  const { user } = useAuth();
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
    if (score >= 70) return '#10b981';
    if (score >= 50) return '#f59e0b';
    return '#ef4444';
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.skeletonHeader}>
          <View style={styles.skeletonTextLg} />
          <View style={styles.skeletonTextSm} />
        </View>
        <View style={styles.skeletonGrid}>
          <View style={styles.skeletonCard} />
          <View style={styles.skeletonCard} />
          <View style={styles.skeletonCard} />
          <View style={styles.skeletonCard} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#667eea" />}
    >
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.greeting}>Hello{userName ? `, ${userName}` : ''} 👋</Text>
          <Text style={styles.subtitle}>Track your oral hygiene journey</Text>
        </View>

        <Animated.View 
          style={[
            styles.statsGrid, 
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
          ]}
        >
          <View style={[styles.statCard, styles.mainCard]}>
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

          <View style={styles.statCard}>
            <View style={[styles.iconContainer, { backgroundColor: '#f0fdf4' }]}>
              <BarChart3 size={20} color="#16a34a" />
            </View>
            <Text style={styles.statValue}>{stats.totalAnalyses}</Text>
            <Text style={styles.statLabel}>Total Analyses</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.iconContainer, { backgroundColor: '#f5f3ff' }]}>
              <TrendingUp size={20} color="#7c3aed" />
            </View>
            <Text style={styles.statValue}>{stats.averageScore}</Text>
            <Text style={styles.statLabel}>Average Score</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.iconContainer, { backgroundColor: '#fff7ed' }]}>
              <Calendar size={20} color="#ea580c" />
            </View>
            <Text style={styles.statValue}>{stats.activeRoutines}</Text>
            <Text style={styles.statLabel}>Active Routines</Text>
          </View>
        </Animated.View>

        <View style={styles.actions}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          
          <TouchableOpacity
            style={[styles.actionButton, styles.primaryAction]}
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
              style={styles.secondaryActionCard}
              onPress={() => navigation.navigate('Analyses')}
              activeOpacity={0.9}
            >
              <BarChart3 size={24} color="#667eea" />
              <Text style={styles.secondaryActionText}>History</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryActionCard}
              onPress={() => navigation.navigate('Routines')}
              activeOpacity={0.9}
            >
              <Calendar size={24} color="#667eea" />
              <Text style={styles.secondaryActionText}>Routines</Text>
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
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  header: {
    marginBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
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
    backgroundColor: '#fff',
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
    backgroundColor: '#667eea',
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
    color: '#1e293b',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  actions: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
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
    backgroundColor: '#1e293b',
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
    backgroundColor: '#fff',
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
    color: '#1e293b',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  // Skeleton Styles
  skeletonHeader: {
    marginTop: 60,
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  skeletonTextLg: {
    width: 200,
    height: 32,
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    marginBottom: 10,
  },
  skeletonTextSm: {
    width: 150,
    height: 20,
    backgroundColor: '#e2e8f0',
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
    backgroundColor: '#e2e8f0',
    borderRadius: 20,
    marginBottom: 12,
  },
});

