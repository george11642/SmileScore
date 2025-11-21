import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  Platform,
  TouchableOpacity,
  Alert,
  FlatList,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { handleError } from '../utils/errorHandler';
import { getRoutineSuggestion, type Analysis as AnalysisType, type RoutineSuggestion } from '../lib/routines/routineSuggestionEngine';

export default function AnalysisDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const { user } = useAuth();
  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [addingToRoutines, setAddingToRoutines] = useState(false);
  const [routinesAdded, setRoutinesAdded] = useState(false);
  const [routineSuggestion, setRoutineSuggestion] = useState<RoutineSuggestion | null>(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(true);

  useEffect(() => {
    if (id && user) {
      loadAnalysis();
    }
  }, [id, user]);

  useEffect(() => {
    if (analysis && user) {
      loadRoutineSuggestion();
    }
  }, [analysis, user]);

  const loadAnalysis = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('analyses')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .single();

      if (data) {
        setAnalysis(data);
      }
    } catch (error) {
      handleError(error, 'loadAnalysis');
    } finally {
      setLoading(false);
    }
  };

  const loadRoutineSuggestion = async () => {
    if (!analysis || !user) return;

    setLoadingSuggestion(true);
    try {
      // Convert analysis to the format expected by suggestion engine
      const analysisForEngine: AnalysisType = {
        id: analysis.id,
        score: analysis.score,
        created_at: analysis.created_at,
        summary: {
          what_looks_good: analysis.summary?.what_looks_good || [],
          needs_attention: analysis.summary?.needs_attention || [],
          concerns: analysis.summary?.concerns || [],
        },
        recommendations: analysis.recommendations,
      };

      const suggestion = await getRoutineSuggestion(user.id, analysisForEngine);
      setRoutineSuggestion(suggestion);
    } catch (error) {
      console.error('Error loading routine suggestion:', error);
    } finally {
      setLoadingSuggestion(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return '#10b981';
    if (score >= 50) return '#f59e0b';
    return '#ef4444';
  };

  const handleAddToRoutines = async () => {
    if (!user || !analysis || !analysis.recommendations) return;

    setAddingToRoutines(true);

    try {
      // Get session token for authentication
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        Alert.alert('Error', 'Not authenticated. Please log in again.');
        return;
      }

      const apiUrl = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/routines/from-analysis`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          analysis_id: analysis.id,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to add routines');
      }

      const result = await response.json();
      setRoutinesAdded(true);
      
      Alert.alert(
        'Success!',
        result.message || 'Routines added successfully',
        [
          {
            text: 'View Routines',
            onPress: () => navigation.navigate('Routines'),
          },
          { text: 'OK' },
        ]
      );
    } catch (error: any) {
      handleError(error, 'handleAddToRoutines');
      Alert.alert('Error', error.message || 'Failed to add routines to your tracker');
    } finally {
      setAddingToRoutines(false);
    }
  };

  const hasRecommendations = () => {
    return (
      analysis?.recommendations &&
      ((analysis.recommendations.daily_routines && analysis.recommendations.daily_routines.length > 0) ||
        (analysis.recommendations.weekly_routines && analysis.recommendations.weekly_routines.length > 0))
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  if (!analysis) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Analysis not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={[styles.scoreContainer, { backgroundColor: getScoreColor(analysis.score) }]}>
            <Text style={styles.scoreText}>{analysis.score}</Text>
            <Text style={styles.scoreLabel}>SmileScore</Text>
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.dateText}>{new Date(analysis.created_at).toLocaleDateString()}</Text>
            <View style={styles.scoreBadge}>
              <Text style={styles.scoreBadgeText}>
                {analysis.score >= 70 ? 'Excellent' : analysis.score >= 50 ? 'Good' : 'Needs Work'}
              </Text>
            </View>
          </View>
        </View>

        {/* Photo Gallery - support both new photos array and legacy photo_url */}
        {(() => {
          // Get photos from new format or fallback to legacy format
          const photos = analysis.photos && Array.isArray(analysis.photos) && analysis.photos.length > 0
            ? analysis.photos
            : analysis.photo_url
            ? [{ url: analysis.photo_url, angle: 'front', storage_path: analysis.photo_storage_path || '' }]
            : [];

          if (photos.length === 0) return null;

          const primaryPhoto = photos[0];

          return (
            <View style={styles.photoGalleryContainer}>
              {/* Primary Photo Display */}
              <View style={styles.imageContainer}>
                <Image
                  source={{ uri: primaryPhoto.url }}
                  style={styles.image}
                  resizeMode="cover"
                  cachePolicy="memory-disk"
                />
                {photos.length > 1 && (
                  <View style={styles.photoCountBadge}>
                    <Text style={styles.photoCountText}>{photos.length} photos</Text>
                  </View>
                )}
              </View>

              {/* Photo Thumbnails Gallery (if multiple photos) */}
              {photos.length > 1 && (
                <View style={styles.thumbnailsContainer}>
                  <Text style={styles.thumbnailsTitle}>All Angles</Text>
                  <FlatList
                    horizontal
                    data={photos}
                    keyExtractor={(item, index) => `${item.angle}-${index}`}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.thumbnailsList}
                    renderItem={({ item }) => (
                      <View style={styles.thumbnailItem}>
                        <Image
                          source={{ uri: item.url }}
                          style={styles.thumbnailImage}
                          resizeMode="cover"
                          cachePolicy="memory-disk"
                        />
                        <Text style={styles.thumbnailLabel}>
                          {item.angle ? item.angle.charAt(0).toUpperCase() + item.angle.slice(1) : 'Photo'}
                        </Text>
                      </View>
                    )}
                  />
                </View>
              )}
            </View>
          );
        })()}

        <View style={styles.recommendationsContainer}>
          {analysis.summary?.what_looks_good && analysis.summary.what_looks_good.length > 0 && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>✨ What Looks Good</Text>
              </View>
              {analysis.summary.what_looks_good.map((item: string, index: number) => (
                <View key={index} style={styles.listItemContainer}>
                  <Text style={styles.checkIcon}>✓</Text>
                  <Text style={styles.listItemText}>{item}</Text>
                </View>
              ))}
            </View>
          )}

          {analysis.summary?.needs_attention && analysis.summary.needs_attention.length > 0 && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>🎯 Needs Attention</Text>
              </View>
              {analysis.summary.needs_attention.map((item: string, index: number) => (
                <View key={index} style={styles.listItemContainer}>
                  <Text style={styles.alertIcon}>!</Text>
                  <Text style={styles.listItemText}>{item}</Text>
                </View>
              ))}
            </View>
          )}

          {analysis.recommendations && hasRecommendations() && (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>📋 Your Plan</Text>
                {routinesAdded && (
                  <View style={styles.addedBadge}>
                    <Text style={styles.addedBadgeText}>✓ Added</Text>
                  </View>
                )}
              </View>
              
              {analysis.recommendations.daily_routines && (
                <View style={styles.routineSection}>
                  <Text style={styles.routineTitle}>Daily Routine</Text>
                  {analysis.recommendations.daily_routines.map((item: string, index: number) => (
                    <View key={index} style={styles.listItemContainer}>
                      <View style={styles.bulletPoint} />
                      <Text style={styles.listItemText}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}
              
              {analysis.recommendations.weekly_routines && (
                <View style={styles.routineSection}>
                  <Text style={styles.routineTitle}>Weekly Routine</Text>
                  {analysis.recommendations.weekly_routines.map((item: string, index: number) => (
                    <View key={index} style={styles.listItemContainer}>
                      <View style={styles.bulletPoint} />
                      <Text style={styles.listItemText}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Routine Suggestion */}
              {!loadingSuggestion && routineSuggestion && routineSuggestion.showAction && !routinesAdded && (
                <View style={styles.suggestionContainer}>
                  <View style={styles.suggestionHeader}>
                    <Text style={styles.suggestionIcon}>
                      {routineSuggestion.type === 'first_analysis' ? '✨' : 
                       routineSuggestion.type === 'new_concern' ? '⚠️' : 
                       routineSuggestion.type === 'declining_trend' ? '📉' : '💡'}
                    </Text>
                    <View style={styles.suggestionTextContainer}>
                      <Text style={styles.suggestionMessage}>{routineSuggestion.message}</Text>
                      {routineSuggestion.reason && (
                        <Text style={styles.suggestionReason}>{routineSuggestion.reason}</Text>
                      )}
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.suggestionButton}
                    onPress={handleAddToRoutines}
                    disabled={addingToRoutines}
                  >
                    {addingToRoutines ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.suggestionButtonText}>
                        {routineSuggestion.actionLabel || 'Update Routine'}
                      </Text>
                    )}
                  </TouchableOpacity>
                  {routineSuggestion.concerns && routineSuggestion.concerns.length > 0 && (
                    <View style={styles.concernsContainer}>
                      <Text style={styles.concernsTitle}>New concerns:</Text>
                      {routineSuggestion.concerns.map((concern, idx) => (
                        <Text key={idx} style={styles.concernItem}>• {concern}</Text>
                      ))}
                    </View>
                  )}
                </View>
              )}
              {!loadingSuggestion && routineSuggestion && !routineSuggestion.showAction && (
                <View style={styles.noSuggestionContainer}>
                  <Text style={styles.noSuggestionText}>✓ {routineSuggestion.message}</Text>
                </View>
              )}
              {!loadingSuggestion && !routineSuggestion && !routinesAdded && (
                <TouchableOpacity
                  style={styles.addButton}
                  onPress={handleAddToRoutines}
                  disabled={addingToRoutines}
                >
                  {addingToRoutines ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.addButtonText}>Add to My Routines</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>
          )}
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 10,
      elevation: 3,
    }),
  },
  scoreContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  scoreText: {
    fontSize: 36,
    fontWeight: '800',
    color: '#fff',
  },
  scoreLabel: {
    fontSize: 10,
    color: '#fff',
    opacity: 0.9,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  headerInfo: {
    flex: 1,
  },
  dateText: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 8,
  },
  scoreBadge: {
    backgroundColor: '#f1f5f9',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  scoreBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  imageContainer: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
    backgroundColor: '#fff',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 5,
    }),
    aspectRatio: 4/3,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  recommendationsContainer: {
    gap: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 1px 4px rgba(0, 0, 0, 0.05)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    }),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
  },
  listItemContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  checkIcon: {
    color: '#10b981',
    fontSize: 16,
    marginRight: 12,
    marginTop: 2,
    fontWeight: 'bold',
  },
  alertIcon: {
    color: '#f59e0b',
    fontSize: 16,
    marginRight: 12,
    marginTop: 2,
    fontWeight: 'bold',
  },
  bulletPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#667eea',
    marginRight: 12,
    marginTop: 8,
  },
  listItemText: {
    flex: 1,
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
  },
  routineSection: {
    marginTop: 8,
  },
  routineTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  errorText: {
    fontSize: 16,
    color: '#64748b',
  },
  addButton: {
    backgroundColor: '#667eea',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
    marginTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  addedBadge: {
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 'auto',
  },
  addedBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  photoGalleryContainer: {
    marginBottom: 24,
  },
  photoCountBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  photoCountText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  thumbnailsContainer: {
    marginTop: 16,
  },
  thumbnailsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  thumbnailsList: {
    paddingRight: 20,
  },
  thumbnailItem: {
    marginRight: 12,
    alignItems: 'center',
  },
  thumbnailImage: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
    marginBottom: 6,
  },
  thumbnailLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  suggestionContainer: {
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  suggestionHeader: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  suggestionIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  suggestionTextContainer: {
    flex: 1,
  },
  suggestionMessage: {
    fontSize: 15,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 4,
  },
  suggestionReason: {
    fontSize: 13,
    color: '#78350f',
    marginTop: 4,
  },
  suggestionButton: {
    backgroundColor: '#667eea',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginTop: 8,
  },
  suggestionButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  concernsContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#fbbf24',
  },
  concernsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 6,
  },
  concernItem: {
    fontSize: 13,
    color: '#78350f',
    marginBottom: 4,
  },
  noSuggestionContainer: {
    backgroundColor: '#d1fae5',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  noSuggestionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#065f46',
    textAlign: 'center',
  },
});

