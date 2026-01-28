import React, { useEffect, useState, useMemo, useRef } from 'react';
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

// Web-specific image component that handles CORS better
const WebImage = Platform.OS === 'web' 
  ? ({ source, style, onError, onLoad, ...props }: any) => {
      const [imgSrc, setImgSrc] = useState(source.uri);
      const [hasError, setHasError] = useState(false);
      
      useEffect(() => {
        setImgSrc(source.uri);
        setHasError(false);
      }, [source.uri]);
      
      const handleError = (e: any) => {
        console.error('Web image error:', {
          error: e,
          url: source.uri,
          target: e?.target,
          status: e?.target?.status,
          statusText: e?.target?.statusText
        });
        setHasError(true);
        if (onError) onError(e);
      };
      
      const handleLoad = (e: any) => {
        if (onLoad) onLoad(e);
      };
      
      if (hasError || !imgSrc) {
        return (
          <View style={[style, { backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' }]}>
            <Text style={{ color: '#999', fontSize: 12 }}>Failed to load image</Text>
          </View>
        );
      }
      
      return (
        <img
          src={imgSrc}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            ...(style?.filter && { filter: style.filter }),
            ...(style?.opacity !== undefined && { opacity: style.opacity }),
          }}
          onError={handleError}
          onLoad={handleLoad}
          alt="Analysis photo"
        />
      );
    }
  : Image;
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { handleError } from '../utils/errorHandler';
import { getApiUrl } from '../lib/utils/apiUrl';
import { getRoutineSuggestion, type Analysis as AnalysisType, type RoutineSuggestion } from '../lib/routines/routineSuggestionEngine';
import { ShareCard } from '../components/ShareCard';
import { AnalysisLoadingScreen } from '../components/AnalysisLoadingScreen';
import { Share2 } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useFocusEffect } from '@react-navigation/native';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { checkSubscriptionAndPrompt } from '../lib/utils/subscriptionCheck';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

export default function AnalysisDetailScreen({ route, navigation }: any) {
  const { id } = route.params;
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  
  // Create scaling shortcuts for use in JSX
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;
  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [addingToRoutines, setAddingToRoutines] = useState(false);
  const [routinesAdded, setRoutinesAdded] = useState(false);
  const [routineSuggestion, setRoutineSuggestion] = useState<RoutineSuggestion | null>(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(true);
  const [previousAnalysis, setPreviousAnalysis] = useState<any>(null);
  const [showShareCard, setShowShareCard] = useState(false);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [photosWithSignedUrls, setPhotosWithSignedUrls] = useState<any[]>([]);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const pollingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    if (id && user) {
      loadAnalysis();
      checkSubscription();
    }

    // Cleanup polling on unmount
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
      if (pollingTimeoutRef.current) {
        clearTimeout(pollingTimeoutRef.current);
        pollingTimeoutRef.current = null;
      }
    };
  }, [id, user]);

  // Refresh subscription status when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      if (user) {
        checkSubscription();
      }
    }, [user])
  );

  const checkSubscription = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('id, current_period_end')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .maybeSingle();

      // Handle 406 or other HTTP errors gracefully
      if (error && error.code !== 'PGRST116') {
        console.warn('Subscription check error:', error);
        setHasSubscription(false);
        return;
      }

      // Check if subscription exists and hasn't expired
      let hasSub = !!data;
      if (hasSub && data.current_period_end) {
        const expirationDate = new Date(data.current_period_end);
        const now = new Date();
        if (expirationDate <= now) {
          // Subscription has expired
          hasSub = false;
        }
      }
      console.log('Subscription check:', { hasSub, error: error?.message, userId: user.id });
      setHasSubscription(hasSub);
    } catch (error) {
      // No subscription found or other error
      console.log('Subscription check failed:', error);
      setHasSubscription(false);
    }
  };

  const generateSignedUrls = async (photos: any[]): Promise<any[]> => {
    if (!photos || photos.length === 0) return [];

    const signedPhotos = await Promise.all(
      photos.map(async (photo) => {
        // Extract storage path - handle both formats
        let storagePath = photo.storage_path;
        
        // If no storage_path, try to extract from URL or use existing URL
        if (!storagePath) {
          // For legacy format or photos without storage_path
          if (photo.url) {
            // If we have a URL but no storage_path, we can't generate a signed URL
            // Return the photo as-is (might be a public URL from before)
            console.warn('Photo missing storage_path, using existing URL:', photo);
            return photo;
          }
          return photo;
        }

        // Remove 'user-photos/' prefix if present (storage_path might include it)
        const cleanPath = storagePath.replace(/^user-photos\//, '');
        
        try {
          const { data, error } = await supabase.storage
            .from('user-photos')
            .createSignedUrl(cleanPath, 3600); // 1 hour expiration
          
          if (error) {
            console.error('Error generating signed URL:', error, { storagePath, cleanPath });
            return { ...photo, url: null, error: error.message };
          }
          
          return { ...photo, url: data.signedUrl };
        } catch (error: any) {
          console.error('Exception generating signed URL:', error, { storagePath, cleanPath });
          return { ...photo, url: null, error: error.message };
        }
      })
    );
    
    return signedPhotos;
  };

  useEffect(() => {
    if (analysis && user) {
      loadRoutineSuggestion();
    }
  }, [analysis, user]);

  const loadAnalysis = async () => {
    if (!user) return;

    try {
      const { data: rawData } = await supabase
        .from('analyses')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .single();
      
      // BUGFIX: Handle case where .single() returns an array instead of object
      const data = Array.isArray(rawData) ? rawData[0] : rawData;

      if (data) {
        console.log('Analysis loaded:', {
          id: data.id,
          status: data.status,
          processing_stage: data.processing_stage,
          is_locked: data.is_locked,
          hasPhotos: !!(data.photos && data.photos.length > 0),
          hasPhotoUrl: !!data.photo_url,
          photosCount: data.photos?.length || 0
        });
        setAnalysis(data);

        // Check if analysis is still processing
        // Handle backward compatibility: if status is null/undefined, assume completed
        const analysisStatus = data.status || 'completed';
        if (analysisStatus === 'processing' || analysisStatus === 'pending') {
          startPolling();
        } else if (analysisStatus === 'failed') {
          setAnalysisError('Analysis processing failed. Please try again.');
        }

        // Generate signed URLs for photos
        const photos = data.photos && Array.isArray(data.photos) && data.photos.length > 0
          ? data.photos
          : data.photo_url
          ? [{ url: data.photo_url, angle: 'front', storage_path: data.photo_storage_path || '' }]
          : [];

        if (photos.length > 0) {
          const signedPhotos = await generateSignedUrls(photos);
          console.log('Generated signed URLs:', { count: signedPhotos.length, photos: signedPhotos });
          setPhotosWithSignedUrls(signedPhotos);
          setSelectedPhotoIndex(0); // Reset to first photo when loading new analysis
        } else {
          setPhotosWithSignedUrls([]);
          setSelectedPhotoIndex(0);
        }

        // Load previous analysis for comparison (only if analysis is completed)
        if (data.status === 'completed') {
          if (data.created_at && data.id) {
            const { data: previous } = await supabase
              .from('analyses')
              .select('*')
              .eq('user_id', user.id)
              .neq('id', data.id)
              .lt('created_at', data.created_at)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();

            if (previous) {
              setPreviousAnalysis(previous);
            }
          } else if (data.id) {
            // If no created_at but have ID, just get the most recent analysis that's not this one
            const { data: previous } = await supabase
              .from('analyses')
              .select('*')
              .eq('user_id', user.id)
              .neq('id', data.id)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle();

            if (previous) {
              setPreviousAnalysis(previous);
            }
          }
        }
      }
    } catch (error) {
      handleError(error, 'loadAnalysis');
      setAnalysisError('Failed to load analysis. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const startPolling = () => {
    // Clear any existing polling
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    if (pollingTimeoutRef.current) {
      clearTimeout(pollingTimeoutRef.current);
      pollingTimeoutRef.current = null;
    }

    // Set timeout for 2 minutes
    const timeout = setTimeout(() => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
      setAnalysisError('Analysis is taking longer than expected. Please refresh or try again.');
    }, 120000); // 2 minutes

    pollingTimeoutRef.current = timeout;

    // Poll every 1.5 seconds
    const interval = setInterval(async () => {
      if (!user || !id) return;

      try {
        const { data: rawData } = await supabase
          .from('analyses')
          .select('status, processing_stage')
          .eq('id', id)
          .eq('user_id', user.id)
          .single();

        const data = Array.isArray(rawData) ? rawData[0] : rawData;

        if (data) {
          // Update analysis state with new status
          setAnalysis((prev: any) => ({
            ...prev,
            status: data.status,
            processing_stage: data.processing_stage,
          }));

          if (data.status === 'completed') {
            // Stop polling and reload full analysis
            clearInterval(interval);
            clearTimeout(timeout);
            pollingIntervalRef.current = null;
            pollingTimeoutRef.current = null;
            // Reload full analysis data
            loadAnalysis();
          } else if (data.status === 'failed') {
            // Stop polling on failure
            clearInterval(interval);
            clearTimeout(timeout);
            pollingIntervalRef.current = null;
            pollingTimeoutRef.current = null;
            setAnalysisError('Analysis processing failed. Please try again.');
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
        // Continue polling on error (might be temporary network issue)
      }
    }, 1500); // Poll every 1.5 seconds

    pollingIntervalRef.current = interval;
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

    // Check subscription before adding to routines
    const hasSubscription = await checkSubscriptionAndPrompt(navigation);
    if (!hasSubscription) {
      return;
    }

    setAddingToRoutines(true);

    try {
      // Get session token for authentication
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        Alert.alert('Error', 'Not authenticated. Please log in again.');
        return;
      }

      const apiUrl = getApiUrl();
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

  // Helper function to normalize items that may be strings or objects with {angles, observation}
  const getItemText = (item: string | { angles?: string; observation?: string } | any): string => {
    if (typeof item === 'string') {
      return item;
    }
    if (item && typeof item === 'object') {
      // Handle object format: {angles, observation}
      if (item.observation) {
        return item.observation;
      }
      // Fallback: try to stringify or return empty
      return String(item);
    }
    return '';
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
      content: {
        padding: rs(20),
        paddingTop: insets.top + rvs(20),
        paddingBottom: insets.bottom + rvs(40),
      },
      header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(24),
        borderRadius: responsiveBorderRadius(20),
        padding: rs(24),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.08)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(16),
          elevation: 5,
        }),
      },
      scoreContainer: {
        width: rs(110),
        height: rvs(110),
        borderRadius: rs(55),
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: rs(24),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.15,
          shadowRadius: rvs(12),
          elevation: 6,
        }),
      },
      scoreText: {
        fontSize: rms(36),
        fontWeight: '800',
        color: '#fff',
      },
      scoreLabel: {
        fontSize: rms(10),
        color: '#fff',
        opacity: 0.9,
        fontWeight: '600',
        textTransform: 'uppercase',
      },
      headerInfo: {
        flex: 1,
      },
      dateText: {
        fontSize: rms(14),
        marginBottom: rvs(8),
      },
      scoreBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: rs(12),
        paddingVertical: rvs(6),
        borderRadius: responsiveBorderRadius(20),
      },
      scoreBadgeText: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      imageContainer: {
        borderRadius: responsiveBorderRadius(24),
        overflow: 'hidden',
        marginBottom: rvs(24),
        backgroundColor: 'transparent',
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(6) },
          shadowOpacity: 0.12,
          shadowRadius: rvs(24),
          elevation: 8,
        }),
        aspectRatio: 4/3,
      },
      image: {
        width: '100%',
        height: '100%',
        backgroundColor: 'transparent',
      },
      imagePlaceholder: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: rvs(200),
      },
      placeholderText: {
        fontSize: rms(14),
        textAlign: 'center',
      },
      recommendationsContainer: {
        gap: rvs(16),
      },
      card: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(24),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.06,
          shadowRadius: rvs(8),
          elevation: 4,
        }),
      },
      cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: rvs(16),
        paddingBottom: rvs(12),
        borderBottomWidth: 1,
        borderBottomColor: 'transparent',
      },
      cardTitle: {
        fontSize: rms(18),
        fontWeight: '700',
      },
      listItemContainer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: rvs(12),
      },
      checkIcon: {
        fontSize: rms(16),
        marginRight: rs(12),
        marginTop: rvs(2),
        fontWeight: 'bold',
      },
      alertIcon: {
        fontSize: rms(16),
        marginRight: rs(12),
        marginTop: rvs(2),
        fontWeight: 'bold',
      },
      bulletPoint: {
        width: rs(6),
        height: rs(6),
        borderRadius: rs(3),
        marginRight: rs(12),
        marginTop: rvs(8),
      },
      listItemText: {
        flex: 1,
        fontSize: rms(15),
        lineHeight: rms(22),
      },
      routineSection: {
        marginTop: rvs(8),
      },
      routineTitle: {
        fontSize: rms(14),
        fontWeight: '600',
        marginBottom: rvs(12),
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      errorText: {
        fontSize: rms(16),
      },
      addButton: {
        borderRadius: responsiveBorderRadius(12),
        paddingVertical: rvs(14),
        paddingHorizontal: rs(24),
        marginTop: rvs(20),
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: rs(48),
      },
      addButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      addedBadge: {
        paddingHorizontal: rs(12),
        paddingVertical: rvs(6),
        borderRadius: responsiveBorderRadius(12),
        marginLeft: 'auto',
      },
      addedBadgeText: {
        color: '#fff',
        fontSize: rms(12),
        fontWeight: '600',
      },
      photoGalleryContainer: {
        marginBottom: rvs(24),
      },
      photoCountBadge: {
        position: 'absolute',
        top: rvs(12),
        right: rs(12),
        paddingHorizontal: rs(12),
        paddingVertical: rvs(6),
        borderRadius: responsiveBorderRadius(16),
      },
      photoCountText: {
        color: '#fff',
        fontSize: rms(12),
        fontWeight: '600',
      },
      thumbnailsContainer: {
        marginTop: rvs(16),
        width: '100%',
      },
      thumbnailsTitle: {
        fontSize: rms(14),
        fontWeight: '600',
        marginBottom: rvs(12),
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      thumbnailsFlatList: {
        width: '100%',
        flexGrow: 0,
      },
      thumbnailsList: {
        paddingRight: rs(20),
        paddingLeft: 0,
        alignItems: 'center',
      },
      thumbnailItem: {
        marginRight: rs(12),
        alignItems: 'center',
        width: rs(90),
        flexShrink: 0,
        padding: rs(6),
        borderRadius: responsiveBorderRadius(16),
        borderWidth: 2,
      },
      thumbnailItemSelected: {
        backgroundColor: theme.colors.primaryLight + '15',
        borderColor: theme.colors.primary,
      },
      thumbnailImage: {
        width: rs(90),
        height: rs(90),
        borderRadius: responsiveBorderRadius(14),
        backgroundColor: theme.colors.borderLight,
        marginBottom: rvs(8),
      },
      thumbnailImageSelected: {
        borderWidth: 2.5,
        borderColor: theme.colors.primary,
      },
      thumbnailLabel: {
        fontSize: rms(12),
        fontWeight: '500',
      },
      thumbnailLabelSelected: {
        fontWeight: '700',
        color: '#3b82f6',
      },
      suggestionContainer: {
        borderRadius: responsiveBorderRadius(16),
        padding: rs(20),
        borderWidth: 2,
        borderColor: theme.colors.accent,
        backgroundColor: theme.colors.accentLight,
      },
      suggestionHeader: {
        flexDirection: 'row',
        marginBottom: rvs(12),
      },
      suggestionIcon: {
        fontSize: rms(24),
        marginRight: rs(12),
      },
      suggestionTextContainer: {
        flex: 1,
      },
      suggestionMessage: {
        fontSize: rms(15),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      suggestionReason: {
        fontSize: rms(13),
        marginTop: rvs(4),
      },
      suggestionButton: {
        borderRadius: responsiveBorderRadius(10),
        paddingVertical: rvs(12),
        paddingHorizontal: rs(20),
        alignItems: 'center',
        marginTop: rvs(8),
      },
      suggestionButtonText: {
        color: '#fff',
        fontSize: rms(15),
        fontWeight: '600',
      },
      concernsContainer: {
        marginTop: rvs(12),
        paddingTop: rvs(12),
        borderTopWidth: 1,
        borderTopColor: 'transparent',
      },
      concernsTitle: {
        fontSize: rms(13),
        fontWeight: '600',
        marginBottom: rvs(6),
      },
      concernItem: {
        fontSize: rms(13),
        marginBottom: rvs(4),
      },
      noSuggestionContainer: {
        borderRadius: responsiveBorderRadius(12),
        padding: rs(16),
        marginTop: rvs(20),
        borderWidth: 1,
        borderColor: 'transparent',
        backgroundColor: 'transparent',
      },
      noSuggestionText: {
        fontSize: rms(15),
        fontWeight: '600',
        textAlign: 'center',
      },
      shareSection: {
        marginTop: rvs(24),
      },
      shareButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: rvs(16),
        paddingHorizontal: rs(24),
        borderRadius: responsiveBorderRadius(16),
        gap: rs(10),
        marginBottom: rvs(16),
        borderWidth: 1,
      },
      shareButtonText: {
        fontSize: rms(16),
        fontWeight: '600',
      },
      shareCardContainer: {
        marginTop: rvs(8),
      },
      blurredImage: {
        ...(Platform.OS === 'web' ? {
          filter: 'blur(20px)',
          WebkitFilter: 'blur(20px)',
          opacity: 0.4,
        } : {
          opacity: 0.5,
        }),
      },
      blurredText: {
        ...(Platform.OS === 'web' ? {
          filter: 'blur(8px)',
          WebkitFilter: 'blur(8px)',
          opacity: 0.3,
        } : {
          opacity: 0.3,
        }),
      },
      routinePreviewContainer: {
        marginTop: rvs(12),
        marginBottom: rvs(4),
      },
      paywallOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: Platform.OS === 'web' ? 'rgba(0, 0, 0, 0.3)' : 'rgba(0, 0, 0, 0.5)',
      },
      paywallContent: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(24),
        margin: rs(20),
        alignItems: 'center',
        maxWidth: rs(400),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.3,
          shadowRadius: rvs(12),
          elevation: 8,
        }),
      },
      paywallTitle: {
        fontSize: rms(20),
        fontWeight: '700',
        marginBottom: rvs(8),
        textAlign: 'center',
      },
      paywallText: {
        fontSize: rms(14),
        textAlign: 'center',
        marginBottom: rvs(20),
        lineHeight: rms(20),
      },
      paywallButton: {
        borderRadius: responsiveBorderRadius(12),
        paddingVertical: rvs(14),
        paddingHorizontal: rs(32),
        minWidth: rs(200),
        alignItems: 'center',
      },
      paywallButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      thumbnailLockOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        borderRadius: responsiveBorderRadius(12),
      },
      lockIcon: {
        fontSize: rms(24),
      },
      unlockButton: {
        borderRadius: responsiveBorderRadius(12),
        paddingVertical: rvs(14),
        paddingHorizontal: rs(32),
        minWidth: rs(200),
        alignItems: 'center',
      },
      unlockButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      unlockTeaser: {
        borderRadius: responsiveBorderRadius(10),
        padding: rvs(12),
        marginTop: rvs(12),
        borderWidth: 1,
        alignItems: 'center',
      },
      unlockTeaserText: {
        fontSize: rms(14),
        fontWeight: '600',
        textAlign: 'center',
      },
    });
  }, [scaling, insets.top, insets.bottom]);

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

  // Show loading screen if analysis is still processing
  // Handle backward compatibility: if status is null/undefined, assume completed
  const analysisStatus = analysis.status || 'completed';
  if (analysisStatus === 'processing' || analysisStatus === 'pending') {
    return (
      <AnalysisLoadingScreen
        processingStage={analysis.processing_stage || 'uploading'}
        error={analysisError}
      />
    );
  }

  // Show error screen if analysis failed
  if (analysisStatus === 'failed' || analysisError) {
    return (
      <AnalysisLoadingScreen
        processingStage={null}
        error={analysisError || 'Analysis processing failed. Please try again.'}
      />
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.content}>
        <Card variant="elevated" padding="lg" style={{ marginBottom: rvs(24) }}>
          <View style={styles.header}>
            <View style={[styles.scoreContainer, { backgroundColor: getScoreColor(analysis.score) }]}>
              <Text style={styles.scoreText}>{analysis.score}</Text>
              <Text style={styles.scoreLabel}>SmileScore</Text>
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.dateText, { color: theme.colors.textSecondary, fontSize: rms(15), marginBottom: rvs(8) }]}>
                {analysis.created_at ? new Date(analysis.created_at).toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                }) : 'Date not available'}
              </Text>
              <Badge 
                variant={analysis.score >= 70 ? 'success' : analysis.score >= 50 ? 'warning' : 'error'}
                size="md"
              >
                {analysis.score >= 70 ? '✨ Excellent' : analysis.score >= 50 ? '👍 Good' : '💪 Needs Work'}
              </Badge>
            </View>
          </View>
        </Card>

        {/* Photo Gallery - support both new photos array and legacy photo_url */}
        {(() => {
          // Use photos with signed URLs if available, otherwise fallback to analysis data
          const photos = photosWithSignedUrls.length > 0
            ? photosWithSignedUrls
            : analysis.photos && Array.isArray(analysis.photos) && analysis.photos.length > 0
            ? analysis.photos
            : analysis.photo_url
            ? [{ url: analysis.photo_url, angle: 'front', storage_path: analysis.photo_storage_path || '' }]
            : [];

          // Filter out photos without valid URLs
          const validPhotos = photos.filter((photo: any) => photo.url);

          if (validPhotos.length === 0) return null;

          // Use selected photo index, ensuring it's within bounds
          const currentIndex = Math.min(selectedPhotoIndex, validPhotos.length - 1);
          const primaryPhoto = validPhotos[currentIndex];
          // Only lock if analysis is explicitly locked AND user doesn't have subscription
          // Default to showing images if subscription check hasn't completed yet
          const isLocked = analysis.is_locked === true && hasSubscription === false;

          console.log('Photo rendering:', {
            photoUrl: primaryPhoto.url,
            isLocked,
            hasSubscription,
            is_locked: analysis.is_locked,
            photosCount: validPhotos.length,
            photoData: primaryPhoto,
            allPhotos: validPhotos
          });

          return (
            <View style={styles.photoGalleryContainer}>
              {/* Primary Photo Display */}
              <View style={[styles.imageContainer, { backgroundColor: '#f0f0f0' }]}>
                {primaryPhoto.url ? (
                  Platform.OS === 'web' ? (
                    <WebImage
                      source={{ uri: primaryPhoto.url }}
                      style={[styles.image, isLocked && styles.blurredImage]}
                      onError={(error: any) => {
                        console.error('Primary image load error:', error, primaryPhoto.url, { 
                          angle: primaryPhoto.angle,
                          storage_path: primaryPhoto.storage_path,
                          error: primaryPhoto.error 
                        });
                      }}
                      onLoad={() => {
                        console.log('Primary image loaded successfully:', primaryPhoto.url, { angle: primaryPhoto.angle });
                      }}
                    />
                  ) : (
                    <Image
                      source={{ uri: primaryPhoto.url }}
                      style={[styles.image, isLocked && styles.blurredImage]}
                      resizeMode="cover"
                      onError={(error) => {
                        console.error('Primary image load error:', error, primaryPhoto.url, {
                          angle: primaryPhoto.angle,
                          storage_path: primaryPhoto.storage_path,
                          error: primaryPhoto.error
                        });
                      }}
                      onLoad={() => {
                        console.log('Primary image loaded successfully:', primaryPhoto.url, { angle: primaryPhoto.angle });
                      }}
                    />
                  )
                ) : (
                  <View style={[styles.imagePlaceholder, { backgroundColor: theme.colors.border }]}>
                    <Text style={[styles.placeholderText, { color: theme.colors.textSecondary }]}>
                      {primaryPhoto.error ? 'Error loading image' : 'Image not available'}
                    </Text>
                    {primaryPhoto.error && (
                      <Text style={[styles.placeholderText, { color: theme.colors.textSecondary, fontSize: 12, marginTop: 4 }]}>
                        {primaryPhoto.error}
                      </Text>
                    )}
                  </View>
                )}
                {isLocked && (
                  <View style={styles.paywallOverlay}>
                    <View style={[styles.paywallContent, { backgroundColor: theme.colors.card }]}>
                      <Text style={[styles.paywallTitle, { color: theme.colors.text }]}>🔒 Unlock Full Analysis</Text>
                      <Text style={[styles.paywallText, { color: theme.colors.textSecondary }]}>
                        Subscribe to view your full analysis results and recommendations
                      </Text>
                      <TouchableOpacity
                        style={[styles.paywallButton, { backgroundColor: theme.colors.primary }]}
                        onPress={() => navigation.navigate('Pricing')}
                      >
                        <Text style={styles.paywallButtonText}>View Plans</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
                {validPhotos.length > 1 && (
                  <View style={[styles.photoCountBadge, { backgroundColor: theme.colors.card }]}>
                    <Text style={[styles.photoCountText, { color: theme.colors.text }]}>{validPhotos.length} photos</Text>
                  </View>
                )}
              </View>

              {/* Photo Thumbnails Gallery (if multiple photos) */}
              {validPhotos.length > 1 && (
                <View style={styles.thumbnailsContainer}>
                  <Text style={[styles.thumbnailsTitle, { color: theme.colors.text }]}>All Angles</Text>
                  <FlatList
                    horizontal
                    data={validPhotos}
                    keyExtractor={(item, index) => `${item.angle || 'photo'}-${index}-${item.url ? 'has-url' : 'no-url'}`}
                    showsHorizontalScrollIndicator={true}
                    contentContainerStyle={styles.thumbnailsList}
                    style={styles.thumbnailsFlatList}
                    ItemSeparatorComponent={() => <View style={{ width: 0 }} />}
                    renderItem={({ item, index }) => {
                      const isLocked = analysis.is_locked && !hasSubscription;
                      const isSelected = index === selectedPhotoIndex;
                      console.log(`Rendering thumbnail ${index}:`, { angle: item.angle, hasUrl: !!item.url, url: item.url?.substring(0, 50), isSelected });
                      return (
                        <TouchableOpacity
                          style={[
                            styles.thumbnailItem,
                            { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                            isSelected && styles.thumbnailItemSelected
                          ]}
                          onPress={() => {
                            console.log('Thumbnail pressed:', { index, angle: item.angle });
                            setSelectedPhotoIndex(index);
                          }}
                          activeOpacity={0.8}
                        >
                          {item.url ? (
                            Platform.OS === 'web' ? (
                              <WebImage
                                source={{ uri: item.url }}
                                style={[
                                  styles.thumbnailImage,
                                  isLocked && styles.blurredImage,
                                  isSelected && styles.thumbnailImageSelected
                                ]}
                                onError={(error: any) => {
                                  console.error('Thumbnail load error:', error, item.url, { angle: item.angle, index });
                                }}
                                onLoad={() => {
                                  console.log('Thumbnail loaded:', { angle: item.angle, index });
                                }}
                              />
                            ) : (
                              <Image
                                source={{ uri: item.url }}
                                style={[
                                  styles.thumbnailImage,
                                  isLocked && styles.blurredImage,
                                  isSelected && styles.thumbnailImageSelected
                                ]}
                                resizeMode="cover"
                                onError={(error) => {
                                  console.error('Thumbnail load error:', error, item.url, { angle: item.angle, index });
                                }}
                                onLoad={() => {
                                  console.log('Thumbnail loaded:', { angle: item.angle, index });
                                }}
                              />
                            )
                          ) : (
                            <View style={[styles.thumbnailImage, { backgroundColor: theme.colors.border, justifyContent: 'center', alignItems: 'center' }]}>
                              <Text style={[styles.placeholderText, { color: theme.colors.textSecondary, fontSize: 10 }]}>
                                {item.error ? 'Error' : 'No image'}
                              </Text>
                            </View>
                          )}
                          {isLocked && item.url && (
                            <View style={styles.thumbnailLockOverlay}>
                              <Text style={styles.lockIcon}>🔒</Text>
                            </View>
                          )}
                          <Text style={[
                            styles.thumbnailLabel,
                            { color: theme.colors.text },
                            isSelected && styles.thumbnailLabelSelected
                          ]}>
                            {item.angle ? item.angle.charAt(0).toUpperCase() + item.angle.slice(1) : 'Photo'}
                          </Text>
                        </TouchableOpacity>
                      );
                    }}
                  />
                </View>
              )}
            </View>
          );
        })()}

        <View style={styles.recommendationsContainer}>
          {analysis.summary?.what_looks_good && analysis.summary.what_looks_good.length > 0 && (
            <Card variant="elevated" padding="lg" style={{ marginBottom: rvs(20) }}>
              <View style={[styles.cardHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>✨ What Looks Good</Text>
              </View>
              {(() => {
                const isLocked = analysis.is_locked && !hasSubscription;
                const itemsToShow = isLocked ? 1 : analysis.summary.what_looks_good.length;
                const remainingCount = isLocked ? analysis.summary.what_looks_good.length - itemsToShow : 0;
                
                return (
                  <>
                    {analysis.summary.what_looks_good.slice(0, itemsToShow).map((item: string | { angles?: string; observation?: string } | any, index: number) => (
                      <View key={index} style={styles.listItemContainer}>
                        <Text style={[styles.checkIcon, { color: theme.colors.success }]}>✓</Text>
                        <Text style={[styles.listItemText, { color: theme.colors.text }]}>{getItemText(item)}</Text>
                      </View>
                    ))}
                    {isLocked && remainingCount > 0 && (
                      <TouchableOpacity
                        style={[styles.unlockTeaser, { backgroundColor: theme.colors.primary + '15', borderColor: theme.colors.primary }]}
                        onPress={() => navigation.navigate('Pricing')}
                      >
                        <Text style={[styles.unlockTeaserText, { color: theme.colors.primary }]}>
                          🔓 Unlock to see {remainingCount} more positive observation{remainingCount > 1 ? 's' : ''}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </>
                );
              })()}
            </Card>
          )}

          {analysis.summary?.needs_attention && analysis.summary.needs_attention.length > 0 && (
            <Card variant="elevated" padding="lg" style={{ marginBottom: scaling.verticalScale(20) }}>
              <View style={[styles.cardHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>🎯 Needs Attention</Text>
              </View>
              {(() => {
                const isLocked = analysis.is_locked && !hasSubscription;
                const itemsToShow = isLocked ? 1 : analysis.summary.needs_attention.length;
                const remainingCount = isLocked ? analysis.summary.needs_attention.length - itemsToShow : 0;
                
                return (
                  <>
                    {analysis.summary.needs_attention.slice(0, itemsToShow).map((item: string | { angles?: string; observation?: string } | any, index: number) => (
                      <View key={index} style={styles.listItemContainer}>
                        <Text style={[styles.alertIcon, { color: theme.colors.accent }]}>!</Text>
                        <Text style={[styles.listItemText, { color: theme.colors.text }]}>{getItemText(item)}</Text>
                      </View>
                    ))}
                    {isLocked && remainingCount > 0 && (
                      <TouchableOpacity
                        style={[styles.unlockTeaser, { backgroundColor: theme.colors.accent + '15', borderColor: theme.colors.accent }]}
                        onPress={() => navigation.navigate('Pricing')}
                      >
                        <Text style={[styles.unlockTeaserText, { color: theme.colors.accent }]}>
                          🔓 Unlock to see {remainingCount} more area{remainingCount > 1 ? 's' : ''} that need attention
                        </Text>
                      </TouchableOpacity>
                    )}
                  </>
                );
              })()}
            </Card>
          )}

          {analysis.recommendations && hasRecommendations() && (
            <Card variant="elevated" padding="lg" style={{ marginBottom: scaling.verticalScale(20) }}>
              <View style={[styles.cardHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.cardTitle, { color: theme.colors.text }]}>📋 Your Plan</Text>
                {routinesAdded && (
                  <Badge variant="success" size="md">
                    ✓ Added
                  </Badge>
                )}
              </View>
              
              {/* Contextual suggestion message */}
              {!loadingSuggestion && routineSuggestion && routineSuggestion.showAction && !routinesAdded && (
                <View style={styles.suggestionHeader}>
                  <Text style={styles.suggestionIcon}>
                    {routineSuggestion.type === 'first_analysis' ? '✨' : 
                     routineSuggestion.type === 'new_concern' ? '⚠️' : 
                     routineSuggestion.type === 'declining_trend' ? '📉' : '💡'}
                  </Text>
                  <View style={styles.suggestionTextContainer}>
                    <Text style={[styles.suggestionMessage, { color: theme.colors.text }]}>
                      {routineSuggestion.type === 'first_analysis' 
                        ? 'Create a trackable routine from these recommendations to start building healthy habits.'
                        : routineSuggestion.message}
                    </Text>
                  </View>
                </View>
              )}
              
              {(() => {
                const isLocked = analysis.is_locked && !hasSubscription;
                const dailyRoutines = analysis.recommendations.daily_routines || [];
                const weeklyRoutines = analysis.recommendations.weekly_routines || [];
                const dailyToShow = isLocked ? 1 : dailyRoutines.length;
                const weeklyToShow = isLocked ? 1 : weeklyRoutines.length;
                const dailyRemaining = isLocked ? dailyRoutines.length - dailyToShow : 0;
                const weeklyRemaining = isLocked ? weeklyRoutines.length - weeklyToShow : 0;
                
                return (
                  <>
                    {dailyRoutines.length > 0 && (
                      <View style={styles.routineSection}>
                        <Text style={[styles.routineTitle, { color: theme.colors.text }]}>Daily Routine</Text>
                        {dailyRoutines.slice(0, dailyToShow).map((item: string, index: number) => (
                          <View key={index} style={styles.listItemContainer}>
                            <View style={[styles.bulletPoint, { backgroundColor: theme.colors.primary }]} />
                            <Text style={[styles.listItemText, { color: theme.colors.text }]}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                    
                    {weeklyRoutines.length > 0 && (
                      <View style={styles.routineSection}>
                        <Text style={[styles.routineTitle, { color: theme.colors.text }]}>Weekly Routine</Text>
                        {weeklyRoutines.slice(0, weeklyToShow).map((item: string, index: number) => (
                          <View key={index} style={styles.listItemContainer}>
                            <View style={[styles.bulletPoint, { backgroundColor: theme.colors.primary }]} />
                            <Text style={[styles.listItemText, { color: theme.colors.text }]}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                    
                    {isLocked && (dailyRoutines.length > 0 || weeklyRoutines.length > 0) && (
                      <TouchableOpacity
                        style={[styles.unlockButton, { backgroundColor: theme.colors.primary, marginTop: 16 }]}
                        onPress={() => navigation.navigate('Pricing')}
                      >
                        <Text style={styles.unlockButtonText}>🔓 Unlock Full Recommendations</Text>
                      </TouchableOpacity>
                    )}
                    
                    {/* Action button when suggestion exists */}
                    {!loadingSuggestion && routineSuggestion && routineSuggestion.showAction && !routinesAdded && (
                      <Button
                        onPress={handleAddToRoutines}
                        variant="primary"
                        size="md"
                        loading={addingToRoutines}
                        disabled={addingToRoutines}
                        fullWidth
                        style={{ marginTop: scaling.verticalScale(16) }}
                      >
                        {routineSuggestion.actionLabel || 'Create Your Routine'}
                      </Button>
                    )}
                    
                    {/* Concerns display */}
                    {!loadingSuggestion && routineSuggestion && routineSuggestion.concerns && routineSuggestion.concerns.length > 0 && (
                      <View style={[styles.concernsContainer, { borderTopColor: theme.colors.border, marginTop: scaling.verticalScale(12) }]}>
                        <Text style={[styles.concernsTitle, { color: theme.colors.text }]}>New concerns:</Text>
                        {routineSuggestion.concerns.map((concern, idx) => (
                          <Text key={idx} style={[styles.concernItem, { color: theme.colors.textSecondary }]}>• {concern}</Text>
                        ))}
                      </View>
                    )}
                  </>
                );
              })()}
            </Card>
          )}

          {!loadingSuggestion && routineSuggestion && !routineSuggestion.showAction && (
            <Card variant="elevated" padding="lg" style={{ marginBottom: scaling.verticalScale(20) }}>
              <View style={[styles.noSuggestionContainer, { backgroundColor: theme.colors.success + '20', borderColor: theme.colors.success }]}>
                <Text style={[styles.noSuggestionText, { color: theme.colors.success }]}>✓ {routineSuggestion.message}</Text>
              </View>
            </Card>
          )}
          
          {!loadingSuggestion && !routineSuggestion && !routinesAdded && analysis?.recommendations && hasRecommendations() && (
            <Card variant="elevated" padding="lg" style={{ marginBottom: scaling.verticalScale(20) }}>
              <Button
                onPress={handleAddToRoutines}
                variant="primary"
                size="lg"
                loading={addingToRoutines}
                disabled={addingToRoutines}
                fullWidth
              >
                Add to My Routines
              </Button>
            </Card>
          )}
        </View>

        {/* Share Card Section */}
        <View style={styles.shareSection}>
          {/* View Full Breakdown Button (for subscribed users) */}
          {hasSubscription && analysis?.categories && analysis.categories.length > 0 && (
            <Button
              onPress={() => navigation.navigate('AnalysisResults', { analysis })}
              variant="primary"
              size="md"
              fullWidth
              style={{ marginBottom: scaling.verticalScale(16) }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>
                View Full Breakdown
              </Text>
            </Button>
          )}

          <Button
            onPress={() => setShowShareCard(!showShareCard)}
            variant="outline"
            size="md"
            fullWidth
            style={{ marginBottom: scaling.verticalScale(16) }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: scaling.scale(10) }}>
              <Share2 size={20} color={theme.colors.primary} />
              <Text style={{ color: theme.colors.primary, fontWeight: '600' }}>
                {showShareCard ? 'Hide Share Card' : 'Share Your Progress'}
              </Text>
            </View>
          </Button>

          {showShareCard && analysis && (
            <View style={styles.shareCardContainer}>
              <ShareCard
                analysisId={analysis.id}
                score={analysis.score}
                previousScore={previousAnalysis?.score}
                daysDiff={
                  previousAnalysis
                    ? (analysis.created_at && previousAnalysis.created_at ? 
                        Math.floor(
                          (new Date(analysis.created_at).getTime() -
                            new Date(previousAnalysis.created_at).getTime()) /
                            (1000 * 60 * 60 * 24)
                        )
                      : 0)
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

// Styles moved to useMemo inside component - see useMemo block before return statements