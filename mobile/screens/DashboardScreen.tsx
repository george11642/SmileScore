import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Platform,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { Camera, BarChart3, Calendar, Award, TrendingUp, Sparkles } from 'lucide-react-native';
import { handleError } from '../utils/errorHandler';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { Skeleton } from '../components/ui/Skeleton';
import { PremiumCard } from '../components/ui/PremiumCard';
import { HapticButton } from '../components/ui/HapticButton';
import { AnimatedText } from '../components/ui/AnimatedText';
import { GlassView } from '../components/ui/GlassView';
import { MotiView } from 'moti';
import Svg, { Circle } from 'react-native-svg';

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

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .single();
      
      if (profile?.name) {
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

  const cardWidth = useMemo(() => (dimensions.width - scaling.scale(52)) / 2, [dimensions.width, scaling]);
  
  // Circular Progress Props
  const radius = scaling.moderateScale(50);
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const progress = stats.latestScore / 100;
  const strokeDashoffset = circumference - progress * circumference;

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      headerContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 100,
      },
      headerContent: {
        paddingHorizontal: rs(20),
        paddingBottom: rvs(16),
        paddingTop: insets.top + rvs(12),
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      scrollContent: {
        padding: rs(20),
        paddingTop: insets.top + rvs(80),
        paddingBottom: insets.bottom + rvs(20),
      },
      greeting: {
        fontSize: rms(24),
        fontWeight: '800',
        fontFamily: 'PlusJakartaSans_800ExtraBold',
      },
      subtitle: {
        fontSize: rms(14),
        fontFamily: 'PlusJakartaSans_500Medium',
      },
      mainCard: {
        marginBottom: rvs(20),
      },
      mainCardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      },
      scoreContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        width: radius * 2 + strokeWidth * 2,
        height: radius * 2 + strokeWidth * 2,
      },
      absoluteCenter: {
        position: 'absolute',
        justifyContent: 'center',
        alignItems: 'center',
      },
      scoreText: {
        fontSize: rms(32),
        fontWeight: '800',
        fontFamily: 'PlusJakartaSans_800ExtraBold',
        color: '#FFFFFF',
      },
      scoreLabel: {
        fontSize: rms(12),
        color: 'rgba(255,255,255,0.8)',
        fontFamily: 'PlusJakartaSans_600SemiBold',
        marginTop: -4,
      },
      statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginBottom: rvs(24),
        gap: rs(12),
      },
      sectionTitle: {
        fontSize: rms(18),
        fontWeight: '700',
        fontFamily: 'PlusJakartaSans_700Bold',
        marginBottom: rvs(16),
      },
      actionRow: {
        gap: rvs(12),
      },
      iconBox: {
        width: rs(40),
        height: rs(40),
        borderRadius: responsiveBorderRadius(12),
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: rvs(8),
      },
      statValue: {
        fontSize: rms(24),
        fontWeight: '700',
        fontFamily: 'PlusJakartaSans_700Bold',
      },
      statLabel: {
        fontSize: rms(12),
        fontFamily: 'PlusJakartaSans_500Medium',
        marginTop: 2,
      },
    });
  }, [scaling, theme, insets, dimensions, radius, strokeWidth]);

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={[styles.scrollContent, { paddingTop: insets.top + 20 }]}>
           <Skeleton width={200} height={32} style={{ marginBottom: 8 }} />
           <Skeleton width={150} height={20} style={{ marginBottom: 30 }} />
           <Skeleton width="100%" height={180} borderRadius={20} style={{ marginBottom: 20 }} />
           <View style={styles.statsGrid}>
             <Skeleton width={cardWidth} height={120} borderRadius={20} />
             <Skeleton width={cardWidth} height={120} borderRadius={20} />
           </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <GlassView 
        intensity={Platform.OS === 'ios' ? 80 : 0} 
        style={styles.headerContainer}
      >
        <View style={styles.headerContent}>
          <View>
            <Text style={[styles.greeting, { color: theme.colors.text }]}>
              Hello{userName ? `, ${userName}` : ''} 👋
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              Track your oral hygiene journey
            </Text>
          </View>
        </View>
      </GlassView>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <PremiumCard
          gradientColors={theme.gradients.primary}
          style={styles.mainCard}
          delay={100}
          variant="default"
        >
          <View style={styles.mainCardContent}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <Award size={20} color="#fff" style={{ marginRight: 8, opacity: 0.9 }} />
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 }}>
                  LATEST SCORE
                </Text>
              </View>
              <Text style={{ color: '#fff', fontSize: 16, fontFamily: 'PlusJakartaSans_500Medium', opacity: 0.9, marginBottom: 16 }}>
                {stats.latestScore >= 70 ? 'Excellent work! ✨' : stats.latestScore >= 50 ? 'Good progress! 👍' : 'Needs attention 💪'}
              </Text>
              <HapticButton
                title="Details"
                variant="ghost"
                size="sm"
                onPress={() => navigation.navigate('Analyses')}
                textStyle={{ color: '#fff', textDecorationLine: 'underline' }}
                style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
              />
            </View>

            <View style={styles.scoreContainer}>
              <Svg height={radius * 2 + strokeWidth * 2} width={radius * 2 + strokeWidth * 2}>
                <Circle
                  cx={radius + strokeWidth}
                  cy={radius + strokeWidth}
                  r={radius}
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                />
                <Circle
                  cx={radius + strokeWidth}
                  cy={radius + strokeWidth}
                  r={radius}
                  stroke="#FFFFFF"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  rotation="-90"
                  origin={`${radius + strokeWidth}, ${radius + strokeWidth}`}
                />
              </Svg>
              <View style={styles.absoluteCenter}>
                <AnimatedText 
                  value={stats.latestScore} 
                  style={styles.scoreText} 
                />
                <Text style={styles.scoreLabel}>/100</Text>
              </View>
            </View>
          </View>
        </PremiumCard>

        <View style={styles.statsGrid}>
          <PremiumCard
            style={{ width: cardWidth }}
            delay={200}
            variant="default"
            activeScale={0.98}
          >
            <View style={[styles.iconBox, { backgroundColor: theme.colors.successLight }]}>
              <BarChart3 size={20} color={theme.colors.success} />
            </View>
            <AnimatedText 
              value={stats.totalAnalyses} 
              style={[styles.statValue, { color: theme.colors.text }]} 
            />
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
              Analyses
            </Text>
          </PremiumCard>

          <PremiumCard
            style={{ width: cardWidth }}
            delay={300}
            variant="default"
            activeScale={0.98}
          >
            <View style={[styles.iconBox, { backgroundColor: theme.colors.primaryLight + '20' }]}>
              <TrendingUp size={20} color={theme.colors.primary} />
            </View>
            <AnimatedText 
              value={stats.averageScore} 
              style={[styles.statValue, { color: theme.colors.text }]} 
            />
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
              Avg. Score
            </Text>
          </PremiumCard>

          <PremiumCard
            style={{ width: cardWidth }}
            delay={400}
            variant="default"
            activeScale={0.98}
          >
            <View style={[styles.iconBox, { backgroundColor: theme.colors.accentLight }]}>
              <Calendar size={20} color={theme.colors.accent} />
            </View>
            <AnimatedText 
              value={stats.activeRoutines} 
              style={[styles.statValue, { color: theme.colors.text }]} 
            />
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
              Routines
            </Text>
          </PremiumCard>
        </View>

        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ delay: 500, type: 'timing', duration: 500 }}
        >
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Quick Actions</Text>
          
          <View style={styles.actionRow}>
            <HapticButton
              title="New Analysis"
              icon={<Camera size={20} color="#fff" />}
              onPress={() => navigation.navigate('Camera')}
              size="lg"
              variant="primary"
              gradientColors={theme.gradients.primary}
              style={{ width: '100%' }}
            />
            
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <HapticButton
                title="History"
                icon={<BarChart3 size={18} color={theme.colors.text} />}
                onPress={() => navigation.navigate('Analyses')}
                variant="secondary"
                size="md"
                style={{ flex: 1 }}
              />
              <HapticButton
                title="Routines"
                icon={<Calendar size={18} color={theme.colors.text} />}
                onPress={() => navigation.navigate('Routines')}
                variant="secondary"
                size="md"
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </MotiView>

      </ScrollView>
    </View>
  );
}
