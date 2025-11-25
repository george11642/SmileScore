import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Animated,
  Platform,
  Dimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../lib/auth/context';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useColorScheme } from 'react-native';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import {
  User,
  Calendar,
  AlertCircle,
  Target,
  Smile,
  Sparkles,
  Check,
  ChevronRight,
  Info,
  ArrowLeft,
  CheckCircle,
  Camera,
} from 'lucide-react-native';

const { width } = Dimensions.get('window');

const BRUSHING_FREQUENCY = [
  { value: '1x_per_day', label: '1x per day', icon: '🌅' },
  { value: '2x_per_day', label: '2x per day', icon: '🌞' },
  { value: '3plus_per_day', label: '3+ times per day', icon: '✨' },
] as const;

const FLOSSING_FREQUENCY = [
  { value: 'daily', label: 'Daily', icon: '📅' },
  { value: 'weekly', label: 'Weekly', icon: '📆' },
  { value: 'rarely', label: 'Rarely', icon: '⏰' },
  { value: 'never', label: 'Never', icon: '🚫' },
] as const;

const BRUSHING_TIMING = [
  { value: 'morning', label: 'Morning', icon: '🌅' },
  { value: 'night', label: 'Night', icon: '🌙' },
  { value: 'after_meals', label: 'After meals', icon: '🍽️' },
  { value: 'multiple', label: 'Multiple times', icon: '🔄' },
] as const;

const TOOTHBRUSH_TYPE = [
  { value: 'manual', label: 'Manual', icon: '🪥' },
  { value: 'electric', label: 'Electric', icon: '⚡' },
  { value: 'both', label: 'Both', icon: '🔄' },
] as const;

const TOOTHPASTE_PREFERENCES = [
  { value: 'whitening', label: 'Whitening', icon: '✨' },
  { value: 'sensitivity', label: 'Sensitivity', icon: '🛡️' },
  { value: 'fluoride', label: 'Fluoride', icon: '💪' },
  { value: 'natural', label: 'Natural', icon: '🌿' },
] as const;

const AGE_RANGES = [
  { value: 'under_18', label: 'Under 18' },
  { value: '18_24', label: '18-24' },
  { value: '25_34', label: '25-34' },
  { value: '35_44', label: '35-44' },
  { value: '45_54', label: '45-54' },
  { value: '55_64', label: '55-64' },
  { value: '65_plus', label: '65+' },
] as const;

const SENSITIVITY_CONCERNS = [
  { value: 'sensitive_teeth', label: 'Sensitive Teeth', description: 'Pain when eating hot or cold foods' },
  { value: 'gum_bleeding', label: 'Gum Bleeding', description: 'Bleeding when brushing or flossing' },
  { value: 'whitening_sensitivity', label: 'Whitening Sensitivity', description: 'Sensitivity from whitening products' },
] as const;

const GOALS = [
  { value: 'whiter_teeth', label: 'Whiter Teeth', icon: '✨' },
  { value: 'less_bleeding', label: 'Less Bleeding', icon: '🩹' },
  { value: 'fresher_breath', label: 'Fresher Breath', icon: '💨' },
  { value: 'better_brushing', label: 'Better Brushing', icon: '🪥' },
  { value: 'braces_friendly', label: 'Braces Friendly', icon: '🦷' },
] as const;

const TOTAL_STEPS = 7;

export default function OnboardingScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling, insets } = useResponsive();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [ageRange, setAgeRange] = useState<string>('');
  const [sensitivityConcerns, setSensitivityConcerns] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [brushingFrequency, setBrushingFrequency] = useState<string>('');
  const [flossingFrequency, setFlossingFrequency] = useState<string>('');
  const [mouthwashUsage, setMouthwashUsage] = useState(false);
  const [mouthwashFrequency, setMouthwashFrequency] = useState<string>('');
  const [tongueCleaning, setTongueCleaning] = useState(false);
  const [brushingTiming, setBrushingTiming] = useState<string[]>([]);
  const [toothbrushType, setToothbrushType] = useState<string>('');
  const [toothpastePreferences, setToothpastePreferences] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const celebrationScale = useRef(new Animated.Value(0)).current;

  // Animate progress bar
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: (step + 1) / TOTAL_STEPS,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [step]);

  // Animate step transitions
  useEffect(() => {
    fadeAnim.setValue(0);
    slideAnim.setValue(50);
    
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // Trigger celebration animation when reaching completion step
    if (step === 6) {
      Animated.sequence([
        Animated.timing(celebrationScale, {
          toValue: 1.3,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(celebrationScale, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [step]);

  // Celebration animation on step completion
  const triggerCelebration = () => {
    Animated.sequence([
      Animated.timing(celebrationScale, {
        toValue: 1.2,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(celebrationScale, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      celebrationScale.setValue(0);
    });
  };

  const toggleSelection = (array: string[], setArray: (arr: string[]) => void, value: string) => {
    if (array.includes(value)) {
      setArray(array.filter((item) => item !== value));
    } else {
      setArray([...array, value]);
    }
  };

  const handleNext = () => {
    if (step === 0 && !name.trim()) {
      Alert.alert('Almost there!', 'Please enter your name so we can personalize your experience.');
      return;
    }
    if (step === 1 && !ageRange) {
      Alert.alert('Quick question', 'Please select your age range to help us provide age-appropriate recommendations.');
      return;
    }
    if (step === 4) {
      if (!brushingFrequency) {
        Alert.alert('Help us help you', 'Please let us know how often you brush your teeth.');
        return;
      }
      if (!flossingFrequency) {
        Alert.alert('Help us help you', 'Please let us know about your flossing habits.');
        return;
      }
    }
    if (step === 5 && !toothbrushType) {
      Alert.alert('One more thing', 'Please select your toothbrush type.');
      return;
    }
    
    triggerCelebration();
    setStep(step + 1);
  };

  const handlePrevious = () => {
    setStep(step - 1);
  };

  const handleStartAnalysis = async () => {
    console.log('🚀 [OnboardingScreen] handleStartAnalysis called');
    console.log('📊 [OnboardingScreen] Current user:', { id: user?.id, email: user?.email });
    
    if (!user) {
      console.warn('⚠️ [OnboardingScreen] No user found, redirecting to Login');
      navigation.navigate('Login' as never);
      return;
    }

    setLoading(true);
    console.log('⏳ [OnboardingScreen] Loading state set to true');

    try {
      // Make sure we have an authenticated session; without it RLS will silently block the write
      console.log('🔐 [OnboardingScreen] Checking authentication session...');
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error('❌ [OnboardingScreen] Session error:', sessionError);
        throw sessionError;
      }
      
      if (!sessionData?.session) {
        console.warn('⚠️ [OnboardingScreen] No active session found');
        Alert.alert('Please sign in again', 'We need to refresh your session before starting.');
        setLoading(false);
        return;
      }
      
      console.log('✅ [OnboardingScreen] Session validated:', {
        userId: sessionData.session.user.id,
        expiresAt: new Date(sessionData.session.expires_at! * 1000).toISOString(),
      });

      // 1) Upsert core fields (guarantees onboarding_completed flips and profile row exists)
      const baseProfilePayload = {
        name,
        age_range: ageRange,
        sensitivity_concerns: sensitivityConcerns,
        goals,
        onboarding_completed: true,
      };

      console.log('📝 [OnboardingScreen] Preparing core profile update with payload:', {
        name,
        age_range: ageRange,
        sensitivity_concerns_count: sensitivityConcerns.length,
        goals_count: goals.length,
        onboarding_completed: true,
      });

      console.log('🔄 [OnboardingScreen] Attempting UPDATE on profiles table...');
      const { data: coreData, error: coreError } = await supabase
        .from('profiles')
        .update(baseProfilePayload)
        .eq('id', user.id)
        .select('id, onboarding_completed');

      if (coreError) {
        console.error('❌ [OnboardingScreen] Core profile UPDATE failed:', {
          code: coreError.code,
          message: coreError.message,
          details: coreError.details,
          hint: coreError.hint,
        });
        throw new Error(`Failed to save your profile. Error: ${coreError.message} (Code: ${coreError.code || 'unknown'})`);
      }

      console.log('📊 [OnboardingScreen] UPDATE result:', { 
        rowsUpdated: coreData?.length || 0,
        onboarding_completed: coreData?.[0]?.onboarding_completed 
      });

      // Primary verification: Check UPDATE response immediately
      let onboardingVerified = false;
      if (coreData && coreData.length > 0 && coreData[0]?.onboarding_completed === true) {
        onboardingVerified = true;
        console.log('✅ [OnboardingScreen] Primary verification successful: onboarding_completed = true (from UPDATE response)');
      }

      // If no rows were updated (profile missing), upsert the core fields
      if (!coreData || coreData.length === 0) {
        console.log('⚠️ [OnboardingScreen] No rows updated, attempting UPSERT...');
        const upsertPayload = {
          id: user.id,
          email: user.email,
          ...baseProfilePayload,
        };
        
        console.log('📝 [OnboardingScreen] UPSERT payload:', {
          id: user.id,
          email: user.email,
          name,
          onboarding_completed: true,
        });

        const { data: upsertData, error: upsertError } = await supabase
          .from('profiles')
          .upsert(upsertPayload, { onConflict: 'id' })
          .select('id, onboarding_completed');

        if (upsertError) {
          console.error('❌ [OnboardingScreen] UPSERT failed:', {
            code: upsertError.code,
            message: upsertError.message,
            details: upsertError.details,
            hint: upsertError.hint,
          });
          throw new Error(`Failed to save your profile. Error: ${upsertError.message} (Code: ${upsertError.code || 'unknown'})`);
        }
        
        console.log('✅ [OnboardingScreen] UPSERT successful:', { 
          rowsAffected: upsertData?.length || 0,
          onboarding_completed: upsertData?.[0]?.onboarding_completed 
        });

        // Primary verification: Check UPSERT response
        if (upsertData && upsertData.length > 0 && upsertData[0]?.onboarding_completed === true) {
          onboardingVerified = true;
          console.log('✅ [OnboardingScreen] Primary verification successful: onboarding_completed = true (from UPSERT response)');
        }
      } else {
        console.log('✅ [OnboardingScreen] Core profile UPDATE successful');
      }

      // Secondary verification: If primary verification failed, retry with SELECT query
      if (!onboardingVerified) {
        console.log('⚠️ [OnboardingScreen] Primary verification failed, attempting secondary verification with retry logic...');
        
        // Add small delay to ensure transaction commit
        await new Promise(resolve => setTimeout(resolve, 150));
        
        // Retry logic with exponential backoff
        let verifyData = null;
        let verifyError = null;
        const maxRetries = 3;
        const baseDelay = 100;
        
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          console.log(`🔍 [OnboardingScreen] Verification attempt ${attempt}/${maxRetries}...`);
          
          const delay = baseDelay * Math.pow(2, attempt - 1);
          if (attempt > 1) {
            console.log(`⏳ [OnboardingScreen] Waiting ${delay}ms before retry...`);
            await new Promise(resolve => setTimeout(resolve, delay));
          }
          
          const { data, error } = await supabase
            .from('profiles')
            .select('onboarding_completed')
            .eq('id', user.id)
            .single();
          
          verifyData = data;
          verifyError = error;
          
          if (!verifyError && verifyData?.onboarding_completed === true) {
            onboardingVerified = true;
            console.log(`✅ [OnboardingScreen] Verification successful on attempt ${attempt}: onboarding_completed = true`);
            break;
          } else {
            console.warn(`⚠️ [OnboardingScreen] Verification attempt ${attempt} failed:`, {
              error: verifyError,
              data: verifyData,
              onboarding_completed_value: verifyData?.onboarding_completed,
              onboarding_completed_type: typeof verifyData?.onboarding_completed,
            });
          }
        }
        
        if (!onboardingVerified) {
          const errorDetails = {
            verifyError: verifyError ? {
              code: verifyError.code,
              message: verifyError.message,
              details: verifyError.details,
              hint: verifyError.hint,
            } : null,
            verifyData: verifyData,
            onboarding_completed_value: verifyData?.onboarding_completed,
            onboarding_completed_type: typeof verifyData?.onboarding_completed,
            attempts: maxRetries,
          };
          
          console.error('❌ [OnboardingScreen] All verification attempts failed:', errorDetails);
          
          let errorMessage = 'Your progress was not saved correctly. Please try again.';
          if (verifyError) {
            errorMessage = `Failed to verify your progress was saved. Error: ${verifyError.message} (Code: ${verifyError.code || 'unknown'})`;
          } else if (verifyData) {
            errorMessage = `Your progress was not saved correctly. Received value: ${verifyData.onboarding_completed} (type: ${typeof verifyData.onboarding_completed}). Please try again.`;
          }
          
          throw new Error(errorMessage);
        }
      }

      console.log('✅ [OnboardingScreen] Final verification successful: onboarding_completed = true');

      // 2) Best-effort update for the richer habit/equipment fields.
      // If the backend schema doesn't have these columns yet, don't block the flow.
      const extendedPayload = {
        brushing_frequency: brushingFrequency,
        flossing_frequency: flossingFrequency,
        mouthwash_usage: mouthwashUsage,
        toothbrush_type: toothbrushType,
        toothpaste_preferences: toothpastePreferences,
      };

      console.log('📝 [OnboardingScreen] Attempting best-effort extended fields update...');
      supabase
        .from('profiles')
        .update(extendedPayload)
        .eq('id', user.id)
        .select('id')
        .then(({ data, error }) => {
          if (error && error.code !== '42703') {
            console.warn('⚠️ [OnboardingScreen] Optional profile fields failed to update:', error);
          } else {
            console.log('✅ [OnboardingScreen] Extended fields updated successfully');
          }
        });

      console.log('✅ [OnboardingScreen] Onboarding data saved successfully!');
      console.log('⏳ [OnboardingScreen] Waiting for RootNavigator to detect change...');
      console.log('ℹ️ [OnboardingScreen] Navigation will happen via Realtime event or polling (1 second)');
      
      // Note: We cannot navigate directly because FirstAnalysisGuide is not in the current
      // navigation tree. Instead, we rely on:
      // 1. RootNavigator's Realtime listener (instant detection when events fire)
      // 2. RootNavigator's periodic polling fallback (checks every 1 second)
      // 
      // The RootNavigator will detect the onboarding_completed change and re-render 
      // with the correct navigation tree, taking the user to FirstAnalysisGuide.
      
      console.log('✅ [OnboardingScreen] Database update complete, navigation will happen automatically');
    } catch (err: any) {
      console.error('❌ [OnboardingScreen] Fatal error in handleStartAnalysis:', {
        name: err.name,
        message: err.message,
        code: err.code,
        stack: err.stack,
      });
      Alert.alert('Oops!', err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
      console.log('⏳ [OnboardingScreen] Loading state set to false');
    }
  };

  const getStepIcon = () => {
    switch (step) {
      case 0: return <Sparkles size={40} color={theme.colors.primary} />;
      case 1: return <Calendar size={32} color={theme.colors.primary} />;
      case 2: return <AlertCircle size={32} color={theme.colors.primary} />;
      case 3: return <Target size={32} color={theme.colors.primary} />;
      case 4: return <Smile size={32} color={theme.colors.primary} />;
      case 5: return <Sparkles size={32} color={theme.colors.primary} />;
      case 6: return <Sparkles size={32} color={theme.colors.primary} />;
      case 7: return <CheckCircle size={40} color={theme.colors.primary} />;
      default: return null;
    }
  };

  const getStepTitle = () => {
    switch (step) {
      case 0: return "Welcome to SmileScore!";
      case 1: return "What's your age range?";
      case 2: return 'Any sensitivity concerns?';
      case 3: return 'What are your goals?';
      case 4: return 'Current Habits';
      case 5: return 'Equipment Preferences';
      case 6: return "You're all set!";
      default: return '';
    }
  };

  const getStepSubtitle = () => {
    switch (step) {
      case 0: return 'Let\'s personalize your experience. First, what should we call you?';
      case 1: return 'This helps us provide age-appropriate recommendations';
      case 2: return 'Select all that apply - this helps us customize your routine';
      case 3: return 'Select all that apply - we\'ll tailor recommendations to your goals';
      case 4: return 'Tell us about your current oral hygiene habits';
      case 5: return 'Help us understand your oral care equipment';
      case 6: return 'Great! Now let\'s take your first photo analysis to get your baseline score';
      default: return '';
    }
  };

  const renderStep = () => {
    const stepContent = (
      <Animated.View
        style={[
          styles.stepContent,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {step === 0 && (
          <View style={styles.stepContainer}>
            <View style={[styles.welcomeCard, { backgroundColor: theme.colors.primary + '10', borderColor: theme.colors.primary + '30' }]}>
              <View style={styles.welcomeCardContent}>
                <Text style={[styles.welcomeCardText, { color: theme.colors.text }]}>
                  We'll ask you a few quick questions to understand your oral health goals and create a personalized routine just for you.
                </Text>
              </View>
            </View>
            <View style={[styles.inputContainer, { backgroundColor: theme.colors.card }]}>
              <TextInput
                style={[styles.input, { color: theme.colors.text }]}
                value={name}
                onChangeText={setName}
                placeholder="Enter your name"
                placeholderTextColor={theme.colors.textSecondary}
                autoFocus
              />
            </View>
            <View style={[styles.hintCard, { backgroundColor: theme.colors.primary + '10', borderColor: theme.colors.primary + '30' }]}>
              <Info size={16} color={theme.colors.primary} />
              <Text style={[styles.hintText, { color: theme.colors.text }]}>
                Don't worry, you can change this later in your profile settings.
              </Text>
            </View>
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepContainer}>
            {AGE_RANGES.map((range) => (
              <TouchableOpacity
                key={range.value}
                style={[
                  styles.optionCard,
                  { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  ageRange === range.value && {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => setAgeRange(range.value)}
                activeOpacity={0.7}
              >
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {range.label}
                </Text>
                {ageRange === range.value && (
                  <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                    <Check size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepContainer}>
            <View style={[styles.hintCard, { backgroundColor: theme.colors.primary + '10', borderColor: theme.colors.primary + '30', marginBottom: 16 }]}>
              <Info size={16} color={theme.colors.primary} />
              <Text style={[styles.hintText, { color: theme.colors.text }]}>
                This helps us recommend products and routines that work best for your needs.
              </Text>
            </View>
            {SENSITIVITY_CONCERNS.map((concern) => (
              <TouchableOpacity
                key={concern.value}
                style={[
                  styles.optionCard,
                  { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  sensitivityConcerns.includes(concern.value) && {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => toggleSelection(sensitivityConcerns, setSensitivityConcerns, concern.value)}
                activeOpacity={0.7}
              >
                <View style={styles.optionContent}>
                  <Text style={[styles.optionText, { color: theme.colors.text }]}>
                    {concern.label}
                  </Text>
                  <Text style={[styles.optionDescription, { color: theme.colors.textSecondary }]}>
                    {concern.description}
                  </Text>
                </View>
                {sensitivityConcerns.includes(concern.value) && (
                  <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                    <Check size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
            {sensitivityConcerns.length === 0 && (
              <TouchableOpacity
                style={[
                  styles.skipOption,
                  { borderColor: theme.colors.border },
                ]}
                onPress={() => {}}
                activeOpacity={0.7}
              >
                <Text style={[styles.skipOptionText, { color: theme.colors.textSecondary }]}>
                  No concerns - that's great! Tap "Next" to continue.
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepContainer}>
            {GOALS.map((goal) => (
              <TouchableOpacity
                key={goal.value}
                style={[
                  styles.optionCard,
                  { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  goals.includes(goal.value) && {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => toggleSelection(goals, setGoals, goal.value)}
                activeOpacity={0.7}
              >
                <Text style={styles.goalIcon}>{goal.icon}</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {goal.label}
                </Text>
                {goals.includes(goal.value) && (
                  <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                    <Check size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {step === 4 && (
          <View style={styles.stepContainer}>
            <Text style={[styles.sectionLabel, { color: theme.colors.text }]}>
              How often do you brush?
            </Text>
            {BRUSHING_FREQUENCY.map((freq) => (
              <TouchableOpacity
                key={freq.value}
                style={[
                  styles.optionCard,
                  { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  brushingFrequency === freq.value && {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => setBrushingFrequency(freq.value)}
                activeOpacity={0.7}
              >
                <Text style={styles.optionIcon}>{freq.icon}</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>{freq.label}</Text>
                {brushingFrequency === freq.value && (
                  <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                    <Check size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}

            <Text style={[styles.sectionLabel, { color: theme.colors.text, marginTop: 24 }]}>
              Do you floss?
            </Text>
            {FLOSSING_FREQUENCY.map((freq) => (
              <TouchableOpacity
                key={freq.value}
                style={[
                  styles.optionCard,
                  { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  flossingFrequency === freq.value && {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => setFlossingFrequency(freq.value)}
                activeOpacity={0.7}
              >
                <Text style={styles.optionIcon}>{freq.icon}</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>{freq.label}</Text>
                {flossingFrequency === freq.value && (
                  <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                    <Check size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={[
                styles.checkboxCard,
                { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                mouthwashUsage && {
                  backgroundColor: theme.colors.primary + '15',
                  borderColor: theme.colors.primary,
                  borderWidth: 2,
                },
              ]}
              onPress={() => setMouthwashUsage(!mouthwashUsage)}
              activeOpacity={0.7}
            >
              <Text style={[styles.optionText, { color: theme.colors.text }]}>
                Do you use mouthwash?
              </Text>
              {mouthwashUsage && (
                <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                  <Check size={16} color="#fff" />
                </View>
              )}
            </TouchableOpacity>
            {mouthwashUsage && (
              <View style={[styles.inputContainer, { backgroundColor: theme.colors.card, marginTop: 12 }]}>
                <TextInput
                  style={[styles.input, { color: theme.colors.text }]}
                  value={mouthwashFrequency}
                  onChangeText={setMouthwashFrequency}
                  placeholder="How often? (e.g., daily, weekly)"
                  placeholderTextColor={theme.colors.textSecondary}
                />
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.checkboxCard,
                { backgroundColor: theme.colors.card, borderColor: theme.colors.border, marginTop: 16 },
                tongueCleaning && {
                  backgroundColor: theme.colors.primary + '15',
                  borderColor: theme.colors.primary,
                  borderWidth: 2,
                },
              ]}
              onPress={() => setTongueCleaning(!tongueCleaning)}
              activeOpacity={0.7}
            >
              <Text style={[styles.optionText, { color: theme.colors.text }]}>
                Do you clean your tongue?
              </Text>
              {tongueCleaning && (
                <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                  <Check size={16} color="#fff" />
                </View>
              )}
            </TouchableOpacity>

            <Text style={[styles.sectionLabel, { color: theme.colors.text, marginTop: 24 }]}>
              When do you typically brush?
            </Text>
            {BRUSHING_TIMING.map((timing) => (
              <TouchableOpacity
                key={timing.value}
                style={[
                  styles.optionCard,
                  { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  brushingTiming.includes(timing.value) && {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => toggleSelection(brushingTiming, setBrushingTiming, timing.value)}
                activeOpacity={0.7}
              >
                <Text style={styles.optionIcon}>{timing.icon}</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {timing.label}
                </Text>
                {brushingTiming.includes(timing.value) && (
                  <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                    <Check size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {step === 5 && (
          <View style={styles.stepContainer}>
            <Text style={[styles.sectionLabel, { color: theme.colors.text }]}>Toothbrush type</Text>
            {TOOTHBRUSH_TYPE.map((type) => (
              <TouchableOpacity
                key={type.value}
                style={[
                  styles.optionCard,
                  { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  toothbrushType === type.value && {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => setToothbrushType(type.value)}
                activeOpacity={0.7}
              >
                <Text style={styles.optionIcon}>{type.icon}</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>{type.label}</Text>
                {toothbrushType === type.value && (
                  <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                    <Check size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}

            <Text style={[styles.sectionLabel, { color: theme.colors.text, marginTop: 24 }]}>
              Toothpaste preferences
            </Text>
            {TOOTHPASTE_PREFERENCES.map((pref) => (
              <TouchableOpacity
                key={pref.value}
                style={[
                  styles.optionCard,
                  { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
                  toothpastePreferences.includes(pref.value) && {
                    backgroundColor: theme.colors.primary + '15',
                    borderColor: theme.colors.primary,
                    borderWidth: 2,
                  },
                ]}
                onPress={() =>
                  toggleSelection(toothpastePreferences, setToothpastePreferences, pref.value)
                }
                activeOpacity={0.7}
              >
                <Text style={styles.optionIcon}>{pref.icon}</Text>
                <Text style={[styles.optionText, { color: theme.colors.text }]}>
                  {pref.label}
                </Text>
                {toothpastePreferences.includes(pref.value) && (
                  <View style={[styles.checkBadge, { backgroundColor: theme.colors.primary }]}>
                    <Check size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {step === 6 && (
          <View style={styles.stepContainer}>
            <View style={[styles.completionCard, { backgroundColor: theme.colors.primary + '15', borderColor: theme.colors.primary }]}>
              <Animated.View style={{ transform: [{ scale: celebrationScale }] }}>
                <CheckCircle size={64} color={theme.colors.primary} />
              </Animated.View>
              <Text style={[styles.completionTitle, { color: theme.colors.text }]}>
                Perfect! We've got everything we need
              </Text>
              <Text style={[styles.completionDescription, { color: theme.colors.textSecondary }]}>
                Based on your preferences, we'll create a personalized routine just for you.
              </Text>
            </View>

            <View style={[styles.nextStepCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
              <Camera size={32} color={theme.colors.primary} />
              <View style={styles.nextStepContent}>
                <Text style={[styles.nextStepTitle, { color: theme.colors.text }]}>
                  Next: Take Your First Photo Analysis
                </Text>
                <Text style={[styles.nextStepDescription, { color: theme.colors.textSecondary }]}>
                  We'll guide you through taking a few photos of your teeth. This creates your baseline score so you can track improvements over time.
                </Text>
              </View>
            </View>

            <View style={[styles.previewCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
              <View style={styles.previewItem}>
                <CheckCircle size={20} color={theme.colors.success} />
                <Text style={[styles.previewText, { color: theme.colors.text }]}>
                  Get your personalized SmileScore
                </Text>
              </View>
              <View style={styles.previewItem}>
                <CheckCircle size={20} color={theme.colors.success} />
                <Text style={[styles.previewText, { color: theme.colors.text }]}>
                  Receive tailored recommendations
                </Text>
              </View>
              <View style={styles.previewItem}>
                <CheckCircle size={20} color={theme.colors.success} />
                <Text style={[styles.previewText, { color: theme.colors.text }]}>
                  Start tracking your progress
                </Text>
              </View>
            </View>
          </View>
        )}
      </Animated.View>
    );

    return stepContent;
  };

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      gradientBackground: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        opacity: 0.05,
      },
      scrollContent: {
        padding: rs(20),
        paddingTop: insets.top + rvs(20),
        paddingBottom: insets.bottom + rvs(100),
      },
      header: {
        marginBottom: rvs(24),
        alignItems: 'center',
      },
      headerIcon: {
        marginBottom: rvs(12),
      },
      headerTitle: {
        fontSize: rms(28),
        fontWeight: 'bold',
        marginBottom: rvs(8),
        textAlign: 'center',
      },
      stepIndicator: {
        fontSize: rms(14),
        fontWeight: '500',
      },
      progressContainer: {
        marginBottom: rvs(32),
        height: rvs(8),
        borderRadius: responsiveBorderRadius(4),
        backgroundColor: theme.colors.border,
        overflow: 'hidden',
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 2,
        }),
      },
      progressFill: {
        height: '100%',
        borderRadius: responsiveBorderRadius(4),
        backgroundColor: theme.colors.primary,
      },
      stepContent: {
        marginBottom: rvs(24),
      },
      stepContainer: {
        gap: rvs(12),
      },
      stepHeader: {
        marginBottom: rvs(24),
        alignItems: 'center',
      },
      stepIcon: {
        marginBottom: rvs(16),
      },
      stepTitle: {
        fontSize: rms(24),
        fontWeight: '700',
        marginBottom: rvs(8),
        textAlign: 'center',
      },
      stepSubtitle: {
        fontSize: rms(15),
        textAlign: 'center',
        lineHeight: rms(22),
      },
      inputContainer: {
        borderRadius: responsiveBorderRadius(16),
        padding: rvs(16),
        borderWidth: 0,
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
        }),
      },
      input: {
        fontSize: rms(16),
        padding: 0,
      },
      optionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: rvs(18),
        borderRadius: responsiveBorderRadius(16),
        borderWidth: 1,
        gap: rvs(12),
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
        }),
      },
      optionContent: {
        flex: 1,
      },
      optionText: {
        fontSize: rms(16),
        fontWeight: '600',
        flex: 1,
      },
      optionDescription: {
        fontSize: rms(13),
        marginTop: rvs(4),
      },
      optionIcon: {
        fontSize: rms(24),
      },
      goalIcon: {
        fontSize: rms(28),
      },
      checkBadge: {
        width: rms(24),
        height: rms(24),
        borderRadius: rms(12),
        alignItems: 'center',
        justifyContent: 'center',
      },
      checkboxCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: rvs(18),
        borderRadius: responsiveBorderRadius(16),
        borderWidth: 1,
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
        }),
      },
      sectionLabel: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(12),
      },
      hintCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        padding: rvs(14),
        borderRadius: responsiveBorderRadius(12),
        borderWidth: 1,
        gap: rvs(10),
      },
      hintText: {
        flex: 1,
        fontSize: rms(13),
        lineHeight: rms(18),
      },
      skipOption: {
        padding: rvs(16),
        borderRadius: responsiveBorderRadius(12),
        borderWidth: 1,
        borderStyle: 'dashed',
        alignItems: 'center',
      },
      skipOptionText: {
        fontSize: rms(14),
        fontStyle: 'italic',
      },
      welcomeCard: {
        padding: rvs(20),
        borderRadius: responsiveBorderRadius(16),
        borderWidth: 1,
        marginBottom: rvs(20),
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
        }),
      },
      welcomeCardContent: {
        alignItems: 'center',
      },
      welcomeCardText: {
        fontSize: rms(15),
        lineHeight: rms(22),
        textAlign: 'center',
      },
      completionCard: {
        alignItems: 'center',
        padding: rvs(32),
        borderRadius: responsiveBorderRadius(20),
        borderWidth: 2,
        marginBottom: rvs(24),
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
          elevation: 4,
        }),
      },
      completionTitle: {
        fontSize: rms(24),
        fontWeight: '700',
        marginTop: rvs(16),
        marginBottom: rvs(8),
        textAlign: 'center',
      },
      completionDescription: {
        fontSize: rms(15),
        lineHeight: rms(22),
        textAlign: 'center',
      },
      nextStepCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        padding: rvs(20),
        borderRadius: responsiveBorderRadius(16),
        borderWidth: 1,
        marginBottom: rvs(16),
        gap: rs(16),
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
        }),
      },
      nextStepContent: {
        flex: 1,
      },
      nextStepTitle: {
        fontSize: rms(18),
        fontWeight: '600',
        marginBottom: rvs(8),
      },
      nextStepDescription: {
        fontSize: rms(14),
        lineHeight: rms(20),
      },
      previewCard: {
        padding: rvs(20),
        borderRadius: responsiveBorderRadius(16),
        borderWidth: 1,
        gap: rvs(12),
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
        }),
      },
      previewItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(12),
      },
      previewText: {
        fontSize: rms(15),
        fontWeight: '500',
      },
      buttonContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        padding: rs(20),
        paddingBottom: insets.bottom + rvs(20),
        gap: rs(12),
        backgroundColor: theme.colors.background,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
          elevation: 8,
        }),
      },
      button: {
        flex: 1,
        padding: rvs(16),
        borderRadius: responsiveBorderRadius(12),
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: rvs(52),
      },
      secondaryButton: {
        backgroundColor: theme.colors.card,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      primaryButton: {
        backgroundColor: theme.colors.primary,
        ...(Platform.OS !== 'web' && {
          shadowColor: theme.colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 8,
          elevation: 4,
        }),
      },
      buttonDisabled: {
        opacity: 0.6,
      },
      buttonText: {
        fontSize: rms(16),
        fontWeight: '600',
      },
      buttonIcon: {
        marginRight: rs(8),
      },
    });
  }, [scaling, theme, insets]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Animated.View style={[styles.headerIcon, { transform: [{ scale: celebrationScale }] }]}>
            {getStepIcon()}
          </Animated.View>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
            {getStepTitle()}
          </Text>
          <Text style={[styles.stepIndicator, { color: theme.colors.textSecondary }]}>
            Step {step + 1} of {TOTAL_STEPS}
          </Text>
        </View>

        <View style={styles.progressContainer}>
          <Animated.View
            style={[
              styles.progressFill,
              { width: progressWidth },
            ]}
          />
        </View>

        <View style={styles.stepHeader}>
          <Text style={[styles.stepSubtitle, { color: theme.colors.textSecondary }]}>
            {getStepSubtitle()}
          </Text>
        </View>

        {renderStep()}
      </ScrollView>

      <View style={styles.buttonContainer}>
        {step > 0 && step < TOTAL_STEPS - 1 && (
          <TouchableOpacity
            style={[styles.button, styles.secondaryButton]}
            onPress={handlePrevious}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ArrowLeft size={18} color={theme.colors.text} />
              <Text style={[styles.buttonText, { color: theme.colors.text, marginLeft: 8 }]}>
                Previous
              </Text>
            </View>
          </TouchableOpacity>
        )}
        {step < TOTAL_STEPS - 1 ? (
          <TouchableOpacity
            style={[styles.button, styles.primaryButton, { flex: step > 0 ? 1 : 1 }]}
            onPress={handleNext}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[styles.buttonText, { color: '#fff' }]}>Next</Text>
              <ChevronRight size={18} color="#fff" style={{ marginLeft: 4 }} />
            </View>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.button,
              styles.primaryButton,
              { flex: 1 },
              loading && styles.buttonDisabled,
            ]}
            onPress={handleStartAnalysis}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Camera size={18} color="#fff" />
                <Text style={[styles.buttonText, { color: '#fff', marginLeft: 8 }]}>
                  Let's see your smile score!
                </Text>
                <ChevronRight size={18} color="#fff" style={{ marginLeft: 4 }} />
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
