import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Animated,
  Platform
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { Camera, BarChart3, Calendar, Award, TrendingUp, Sparkles } from 'lucide-react-native';
import { handleError } from '../utils/errorHandler';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';
import { Badge } from '../components/ui/Badge';

export default function DashboardScreen({ navigation }: any) {
  const { user } = useAuth();
  const { scaling, insets, dimensions } = useResponsive();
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
  const slideAnim = useState(new Animated.Value(scaling.verticalScale(20)))[0];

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

  const cardWidth = useMemo(() => (dimensions.width - scaling.scale(52)) / 2, [dimensions.width, scaling]);

  // Create reactive styles
  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      content: {
        padding: rs(20),
        paddingTop: rvs(20),
      },
      header: {
        marginBottom: rvs(24),
      },
      greeting: {
        fontSize: rms(28),
        fontWeight: '800',
        marginBottom: rvs(4),
      },
      subtitle: {
        fontSize: rms(16),
      },
      statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginBottom: rvs(32),
        gap: rs(12),
      },
      statCard: {
        width: (dimensions.width - scaling.scale(52)) / 2,
        borderRadius: responsiveBorderRadius(20),
        padding: rs(20),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(12),
          elevation: 4,
        }),
        marginBottom: rvs(4),
        borderWidth: 1,
      },
      mainCard: {
        width: '100%',
        padding: rs(28),
        marginBottom: rvs(4),
      },
      statHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: rvs(8),
      },
      mainCardLabel: {
        fontSize: rms(14),
        color: 'rgba(255,255,255,0.8)',
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      mainCardValue: {
        fontSize: rms(48),
        fontWeight: '800',
        color: '#fff',
        marginBottom: rvs(4),
      },
      scoreIndicator: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignSelf: 'flex-start',
        paddingHorizontal: rs(12),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(12),
      },
      scoreIndicatorText: {
        color: '#fff',
        fontSize: rms(12),
        fontWeight: '600',
      },
      iconContainer: {
        width: rs(48),
        height: rvs(48),
        borderRadius: responsiveBorderRadius(14),
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: rvs(12),
      },
      statValue: {
        fontSize: rms(24),
        fontWeight: '700',
        marginBottom: rvs(4),
      },
      statLabel: {
        fontSize: rms(13),
        fontWeight: '500',
      },
      actions: {
        marginTop: rvs(8),
      },
      sectionTitle: {
        fontSize: rms(18),
        fontWeight: '700',
        marginBottom: rvs(16),
      },
      actionButton: {
        borderRadius: responsiveBorderRadius(20),
        padding: rvs(24),
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(16),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 6px 16px rgba(0, 0, 0, 0.12)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(6) },
          shadowOpacity: 0.12,
          shadowRadius: rvs(16),
          elevation: 6,
        }),
      },
      primaryAction: {
      },
      actionIconPrimary: {
        width: rs(56),
        height: rvs(56),
        borderRadius: responsiveBorderRadius(16),
        backgroundColor: 'rgba(255,255,255,0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: rs(20),
      },
      actionInfo: {
        flex: 1,
      },
      actionButtonTextPrimary: {
        color: '#fff',
        fontSize: rms(18),
        fontWeight: '700',
      },
      actionButtonSubtextPrimary: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: rms(14),
        marginTop: rvs(2),
      },
      secondaryActionsRow: {
        flexDirection: 'row',
        gap: rs(12),
      },
      secondaryActionCard: {
        flex: 1,
        borderRadius: responsiveBorderRadius(20),
        padding: rvs(24),
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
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
      secondaryActionText: {
        fontSize: rms(14),
        fontWeight: '600',
        marginTop: rvs(8),
      },
      skeletonHeader: {
        paddingHorizontal: rs(20),
        marginBottom: rvs(30),
      },
      skeletonGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: rs(20),
        gap: rs(12),
      },
    });
  }, [scaling, dimensions.width, dimensions.height]);

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={[styles.content, { paddingTop: insets.top }]}>
          <View style={styles.skeletonHeader}>
            <Skeleton width={200} height={32} style={{ marginBottom: 8 }} />
            <Skeleton width={150} height={20} />
          </View>
          <View style={styles.skeletonGrid}>
            <Skeleton width={cardWidth} height={scaling.verticalScale(180)} borderRadius={responsiveBorderRadius(20)} />
            <Skeleton width={cardWidth} height={scaling.verticalScale(120)} borderRadius={responsiveBorderRadius(20)} />
            <Skeleton width={cardWidth} height={scaling.verticalScale(120)} borderRadius={responsiveBorderRadius(20)} />
            <Skeleton width={cardWidth} height={scaling.verticalScale(120)} borderRadius={responsiveBorderRadius(20)} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + scaling.verticalScale(20) }}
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
          <View style={[styles.statCard, styles.mainCard, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primaryDark }]}>
            <View style={styles.statHeader}>
              <Text style={styles.mainCardLabel}>Latest Score</Text>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: responsiveBorderRadius(8), padding: 6 }}>
                <Award size={20} color="#fff" />
              </View>
            </View>
            <Text style={styles.mainCardValue}>{stats.latestScore}</Text>
            <View style={styles.scoreIndicator}>
              <Text style={styles.scoreIndicatorText}>
                {stats.latestScore >= 70 ? '✨ Excellent' : stats.latestScore >= 50 ? '👍 Good' : '💪 Needs Work'}
              </Text>
            </View>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.successLight }]}>
              <BarChart3 size={24} color={theme.colors.success} />
            </View>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{stats.totalAnalyses}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Total Analyses</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.primaryLight + '20' }]}>
              <TrendingUp size={24} color={theme.colors.primary} />
            </View>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{stats.averageScore}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Average Score</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <View style={[styles.iconContainer, { backgroundColor: theme.colors.accentLight }]}>
              <Calendar size={24} color={theme.colors.accent} />
            </View>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{stats.activeRoutines}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Active Routines</Text>
          </View>
        </Animated.View>

        <View style={styles.actions}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Quick Actions</Text>
          
          <TouchableOpacity
            style={[styles.actionButton, styles.primaryAction, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primaryDark }]}
            onPress={() => navigation.navigate('Camera')}
            activeOpacity={0.85}
          >
            <View style={styles.actionIconPrimary}>
              <Camera size={28} color="#fff" />
            </View>
            <View style={styles.actionInfo}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={styles.actionButtonTextPrimary}>New Analysis</Text>
                <Sparkles size={16} color="#fff" style={{ opacity: 0.8 }} />
              </View>
              <Text style={styles.actionButtonSubtextPrimary}>Take a photo to get your score</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.secondaryActionsRow}>
            <TouchableOpacity
              style={[styles.secondaryActionCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
              onPress={() => navigation.navigate('Analyses')}
              activeOpacity={0.8}
            >
              <View style={{ backgroundColor: theme.colors.primaryLight + '15', borderRadius: responsiveBorderRadius(12), padding: 12, marginBottom: 8 }}>
                <BarChart3 size={24} color={theme.colors.primary} />
              </View>
              <Text style={[styles.secondaryActionText, { color: theme.colors.text }]}>History</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryActionCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
              onPress={() => navigation.navigate('Routines')}
              activeOpacity={0.8}
            >
              <View style={{ backgroundColor: theme.colors.accentLight, borderRadius: responsiveBorderRadius(12), padding: 12, marginBottom: 8 }}>
                <Calendar size={24} color={theme.colors.accent} />
              </View>
              <Text style={[styles.secondaryActionText, { color: theme.colors.text }]}>Routines</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}


