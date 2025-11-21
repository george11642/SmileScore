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
import { ShareCard } from '../components/ShareCard';
import { Share2 } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

export default function AnalysisDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [addingToRoutines, setAddingToRoutines] = useState(false);
  const [routinesAdded, setRoutinesAdded] = useState(false);
  const [routineSuggestion, setRoutineSuggestion] = useState<RoutineSuggestion | null>(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(true);
  const [previousAnalysis, setPreviousAnalysis] = useState<any>(null);
  const [showShareCard, setShowShareCard] = useState(false);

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

        // Load previous analysis for comparison
        const { data: previous } = await supabase
          .from('analyses')
          .select('*')
          .eq('user_id', user.id)
          .lt('created_at', data.created_at)
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        if (previous) {
          setPreviousAnalysis(previous);
        }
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
    if (score >= 70) return theme.colors.success;
    if (score >= 50) return theme.colors.accent;
    return theme.colors.notification;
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
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!analysis) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.errorText, { color: theme.colors.text }]}>Analysis not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <View style={[styles.header, { backgroundColor: theme.colors.card, borderBottomColor: theme.colors.border }]}>
          <View style={[styles.scoreContainer, { backgroundColor: getScoreColor(analysis.score) }]}>
            <Text style={styles.scoreText}>{analysis.score}</Text>
            <Text style={styles.scoreLabel}>SmileScore</Text>
          </View>
          <View style={styles.headerInfo}>
            <Text style={[styles.dateText, { color: theme.colors.textSecondary }]}>{new Date(analysis.created_at).toLocaleDateString()}</Text>
            <View style={[styles.scoreBadge, { backgroundColor: theme.colors.background }]}>
              <Text style={[styles.scoreBadgeText, { color: theme.colors.text }]}>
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
              <View style={[styles.imageContainer, { backgroundColor: theme.colors.card }]}>
                <Image
                  source={{ uri: primaryPhoto.url }}
                  style={styles.image}
                  resizeMode="cover"
                  cachePolicy="memory-disk"
                />
                {photos.length > 1 && (
                  <View style={[styles.photoCountBadge, { backgroundColor: theme.colors.card }]}>
                    <Text style={[styles.photoCountText, { color: theme.colors.text }]}>{photos.length} photos</Text>
                  </View>
                )}
              </View>

              {/* Photo Thumbnails Gallery (if multiple photos) */}
              {photos.length > 1 && (
                <View style={styles.thumbnailsContainer}>
                  <Text style={[styles.thumbnailsTitle, { color: theme.colors.text }]}>All Angles</Text>
                  <FlatList
                    horizontal
                    data={photos}
                    keyExtractor={(item, index) => `${item.angle}-${index}`}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.thumbnailsList}
                    renderItem={({ item }) => (
                      <View style={[styles.thumbnailItem, { backgroundColor: theme.colors.card }]}>
                        <Image
                          source={{ uri: item.url }}
                          style={styles.thumbnailImage}
                          resizeMode="cover"
                          cachePolicy="memory-disk"
                        />
                        <Text style={[styles.thumbnailLabel, { color: theme.colors.text }]}>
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
            <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
              <View style={[styles.cardHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>✨ What Looks Good</Text>
              </View>
              {analysis.summary.what_looks_good.map((item: string, index: number) => (
                <View key={index} style={styles.listItemContainer}>
                  <Text style={[styles.checkIcon, { color: theme.colors.success }]}>✓</Text>
                  <Text style={[styles.listItemText, { color: theme.colors.text }]}>{item}</Text>
                </View>
              ))}
            </View>
          )}

          {analysis.summary?.needs_attention && analysis.summary.needs_attention.length > 0 && (
            <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
              <View style={[styles.cardHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>🎯 Needs Attention</Text>
              </View>
              {analysis.summary.needs_attention.map((item: string, index: number) => (
                <View key={index} style={styles.listItemContainer}>
                  <Text style={[styles.alertIcon, { color: theme.colors.accent }]}>!</Text>
                  <Text style={[styles.listItemText, { color: theme.colors.text }]}>{item}</Text>
                </View>
              ))}
            </View>
          )}

          {analysis.recommendations && hasRecommendations() && (
            <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
              <View style={[styles.cardHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>📋 Your Plan</Text>
                {routinesAdded && (
                  <View style={[styles.addedBadge, { backgroundColor: theme.colors.success + '20' }]}>
                    <Text style={[styles.addedBadgeText, { color: theme.colors.success }]}>✓ Added</Text>
                  </View>
                )}
              </View>
              
              {analysis.recommendations.daily_routines && (
                <View style={styles.routineSection}>
                  <Text style={[styles.routineTitle, { color: theme.colors.text }]}>Daily Routine</Text>
                  {analysis.recommendations.daily_routines.map((item: string, index: number) => (
                    <View key={index} style={styles.listItemContainer}>
                      <View style={[styles.bulletPoint, { backgroundColor: theme.colors.primary }]} />
                      <Text style={[styles.listItemText, { color: theme.colors.text }]}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}
              
              {analysis.recommendations.weekly_routines && (
                <View style={styles.routineSection}>
                  <Text style={[styles.routineTitle, { color: theme.colors.text }]}>Weekly Routine</Text>
                  {analysis.recommendations.weekly_routines.map((item: string, index: number) => (
                    <View key={index} style={styles.listItemContainer}>
                      <View style={[styles.bulletPoint, { backgroundColor: theme.colors.primary }]} />
                      <Text style={[styles.listItemText, { color: theme.colors.text }]}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Routine Suggestion */}
              {!loadingSuggestion && routineSuggestion && routineSuggestion.showAction && !routinesAdded && (
                <View style={[styles.suggestionContainer, { backgroundColor: theme.colors.background }]}>
                  <View style={styles.suggestionHeader}>
                    <Text style={styles.suggestionIcon}>
                      {routineSuggestion.type === 'first_analysis' ? '✨' : 
                       routineSuggestion.type === 'new_concern' ? '⚠️' : 
                       routineSuggestion.type === 'declining_trend' ? '📉' : '💡'}
                    </Text>
                    <View style={styles.suggestionTextContainer}>
                      <Text style={[styles.suggestionMessage, { color: theme.colors.text }]}>{routineSuggestion.message}</Text>
                      {routineSuggestion.reason && (
                        <Text style={[styles.suggestionReason, { color: theme.colors.textSecondary }]}>{routineSuggestion.reason}</Text>
                      )}
                    </View>
                  </View>
                  <TouchableOpacity
                    style={[styles.suggestionButton, { backgroundColor: theme.colors.primary }]}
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
                    <View style={[styles.concernsContainer, { borderTopColor: theme.colors.border }]}>
                      <Text style={[styles.concernsTitle, { color: theme.colors.text }]}>New concerns:</Text>
                      {routineSuggestion.concerns.map((concern, idx) => (
                        <Text key={idx} style={[styles.concernItem, { color: theme.colors.textSecondary }]}>• {concern}</Text>
                      ))}
                    </View>
                  )}
                </View>
              )}
              {!loadingSuggestion && routineSuggestion && !routineSuggestion.showAction && (
                <View style={[styles.noSuggestionContainer, { backgroundColor: theme.colors.success + '20', borderColor: theme.colors.success }]}>
                  <Text style={[styles.noSuggestionText, { color: theme.colors.success }]}>✓ {routineSuggestion.message}</Text>
                </View>
              )}
              {!loadingSuggestion && !routineSuggestion && !routinesAdded && (
                <TouchableOpacity
                  style={[styles.addButton, { backgroundColor: theme.colors.primary }]}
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

        {/* Share Card Section */}
        <View style={styles.shareSection}>
          <TouchableOpacity
            style={[styles.shareButton, { backgroundColor: theme.colors.card }]}
            onPress={() => setShowShareCard(!showShareCard)}
          >
            <Share2 size={20} color={theme.colors.primary} />
            <Text style={[styles.shareButtonText, { color: theme.colors.text }]}>
              {showShareCard ? 'Hide Share Card' : 'Share Your Progress'}
            </Text>
          </TouchableOpacity>

          {showShareCard && analysis && (
            <View style={styles.shareCardContainer}>
              <ShareCard
                analysisId={analysis.id}
                score={analysis.score}
                previousScore={previousAnalysis?.score}
                daysDiff={
                  previousAnalysis
                    ? Math.floor(
                        (new Date(analysis.created_at).getTime() -
                          new Date(previousAnalysis.created_at).getTime()) /
                          (1000 * 60 * 60 * 24)
                      )
                    : undefined
                }
              />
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
    marginBottom: 8,
  },
  scoreBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  scoreBadgeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  imageContainer: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
    backgroundColor: 'transparent', // Will be overridden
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
    borderBottomColor: 'transparent', // Will be overridden
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  listItemContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  checkIcon: {
    fontSize: 16,
    marginRight: 12,
    marginTop: 2,
    fontWeight: 'bold',
  },
  alertIcon: {
    fontSize: 16,
    marginRight: 12,
    marginTop: 2,
    fontWeight: 'bold',
  },
  bulletPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 12,
    marginTop: 8,
  },
  listItemText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  routineSection: {
    marginTop: 8,
  },
  routineTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  errorText: {
    fontSize: 16,
  },
  addButton: {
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
    fontWeight: '500',
  },
  suggestionContainer: {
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
    marginBottom: 4,
  },
  suggestionReason: {
    fontSize: 13,
    marginTop: 4,
  },
  suggestionButton: {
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
    borderTopColor: 'transparent', // Will be overridden
  },
  concernsTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  concernItem: {
    fontSize: 13,
    marginBottom: 4,
  },
  noSuggestionContainer: {
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: 'transparent', // Will be overridden
    backgroundColor: 'transparent', // Will be overridden
  },
  noSuggestionText: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  shareSection: {
    marginTop: 24,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
    marginBottom: 16,
  },
  shareButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  shareCardContainer: {
    marginTop: 8,
  },
});

