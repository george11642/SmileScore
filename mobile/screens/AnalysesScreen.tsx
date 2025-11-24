import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { handleError } from '../utils/errorHandler';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';

type Analysis = {
  id: string;
  score: number;
  created_at: string;
};

export default function AnalysesScreen({ navigation }: any) {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user) {
      loadAnalyses();
    }
  }, [user]);

  const loadAnalyses = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('analyses')
        .select('id, score, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (data) {
        setAnalyses(data);
      }
    } catch (error) {
      handleError(error, 'loadAnalyses');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadAnalyses();
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return theme.colors.success;
    if (score >= 50) return theme.colors.accent;
    return theme.colors.notification;
  };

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
      header: {
        padding: rs(20),
        borderBottomWidth: 1,
      },
      title: {
        fontSize: rms(28),
        fontWeight: 'bold',
      },
      list: {
        padding: rs(16),
        paddingBottom: insets.bottom + rvs(20),
      },
      card: {
        borderRadius: responsiveBorderRadius(12),
        marginBottom: rvs(12),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.1,
          shadowRadius: rvs(4),
          elevation: 3,
        }),
      },
      cardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: rs(16),
      },
      scoreCircle: {
        width: rs(60),
        height: rvs(60),
        borderRadius: responsiveBorderRadius(30),
        borderWidth: rs(3),
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: rs(16),
      },
      scoreText: {
        fontSize: rms(24),
        fontWeight: 'bold',
      },
      cardInfo: {
        flex: 1,
      },
      dateText: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      timeText: {
        fontSize: rms(14),
      },
      emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: rs(40),
        marginTop: rvs(60),
      },
      emptyIcon: {
        fontSize: rms(64),
        marginBottom: rvs(16),
      },
      emptyText: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(8),
        textAlign: 'center',
      },
      emptySubtext: {
        fontSize: rms(14),
        textAlign: 'center',
        lineHeight: rms(20),
        marginBottom: rvs(24),
      },
      emptyButton: {
        borderRadius: responsiveBorderRadius(12),
        paddingVertical: rvs(16),
        paddingHorizontal: rs(32),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.15,
          shadowRadius: rvs(8),
          elevation: 4,
        }),
      },
      emptyButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
    });
  }, [scaling, insets.bottom]);

  const renderItem = ({ item }: { item: Analysis }) => {
    const scoreColor = getScoreColor(item.score);
    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
        onPress={() => navigation.navigate('AnalysisDetail', { id: item.id })}
        activeOpacity={0.7}
      >
        <View style={styles.cardContent}>
          <View style={[styles.scoreCircle, { borderColor: scoreColor }]}>
            <Text style={[styles.scoreText, { color: scoreColor }]}>
              {item.score}
            </Text>
          </View>
          <View style={styles.cardInfo}>
            <Text style={[styles.dateText, { color: theme.colors.text }]}>
              {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Date not available'}
            </Text>
            <Text style={[styles.timeText, { color: theme.colors.textSecondary }]}>
              {item.created_at ? new Date(item.created_at).toLocaleTimeString() : ''}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { backgroundColor: theme.colors.card, borderBottomColor: theme.colors.border }]}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Analysis History</Text>
      </View>
      {analyses.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📸</Text>
          <Text style={[styles.emptyText, { color: theme.colors.text }]}>No analyses yet</Text>
          <Text style={[styles.emptySubtext, { color: theme.colors.textSecondary }]}>
            Start tracking your oral health by taking your first photo analysis
          </Text>
          <TouchableOpacity
            style={[styles.emptyButton, { backgroundColor: theme.colors.primary }]}
            onPress={() => navigation.navigate('Camera')}
            activeOpacity={0.8}
          >
            <Text style={styles.emptyButtonText}>Take Your First Analysis</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={analyses}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      )}
    </View>
  );
}


