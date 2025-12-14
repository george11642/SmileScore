import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  Dimensions,
  KeyboardAvoidingView,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../lib/auth/context';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useColorScheme } from 'react-native';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { PremiumCard } from '../components/ui/PremiumCard';
import { HapticButton } from '../components/ui/HapticButton';
import {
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
import { MotiView, AnimatePresence } from 'moti';
import Animated, { useAnimatedStyle, withSpring, useSharedValue, withTiming } from 'react-native-reanimated';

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
  const { user, signOut } = useAuth();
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

  // Reanimated values
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withSpring((step + 1) / TOTAL_STEPS, { damping: 20, stiffness: 100 });
  }, [step]);

  // Check if profile exists on mount and when screen is focused - handle deleted account scenario
  const checkProfileExists = React.useCallback(async () => {
    if (!user) {
      // No user, navigate to login
      navigation.navigate('Login' as never);
      return;
    }
    
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .single();
      
      if (error || !profile) {
        // Account was deleted, clear session and redirect
        console.log('⚠️ [OnboardingScreen] Profile not found, account may have been deleted');
        try {
          await signOut();
        } catch (signOutError) {
          console.error('❌ [OnboardingScreen] Error signing out:', signOutError);
        }
        // Use setTimeout to ensure navigation happens after state updates
        setTimeout(() => {
          navigation.navigate('Login' as never);
        }, 100);
      }
    } catch (err) {
      console.error('❌ [OnboardingScreen] Error checking profile:', err);
      // On error, still try to sign out and redirect to be safe
      try {
        await signOut();
      } catch (signOutError) {
        console.error('❌ [OnboardingScreen] Error signing out:', signOutError);
      }
      setTimeout(() => {
        navigation.navigate('Login' as never);
      }, 100);
    }
  }, [user, signOut, navigation]);

  // Check on mount
  useEffect(() => {
    checkProfileExists();
  }, [checkProfileExists]);

  // Check when screen is focused (user navigates to this screen)
  useFocusEffect(
    React.useCallback(() => {
      checkProfileExists();
    }, [checkProfileExists])
  );

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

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
    
    setStep(step + 1);
  };

  const handlePrevious = () => {
    setStep(step - 1);
  };

  const handleStartAnalysis = async () => {
    console.log('🚀 [OnboardingScreen] handleStartAnalysis called');
    if (!user) {
      navigation.navigate('Login' as never);
      return;
    }

    setLoading(true);

    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) throw sessionError;
      
      if (!sessionData?.session) {
        Alert.alert('Please sign in again', 'We need to refresh your session before starting.');
        setLoading(false);
        return;
      }
      
      // First verify profile exists
      const { data: existingProfile, error: checkError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .single();
      
      if (checkError || !existingProfile) {
        // Profile doesn't exist - account was deleted
        console.log('⚠️ [OnboardingScreen] Profile not found, account may have been deleted');
        await signOut();
        Alert.alert(
          'Account Not Found',
          'Your account appears to have been deleted. Please sign in again or create a new account.',
          [{ text: 'OK', onPress: () => navigation.navigate('Login' as never) }]
        );
        setLoading(false);
        return;
      }
      
      const baseProfilePayload = {
        name,
        age_range: ageRange,
        sensitivity_concerns: sensitivityConcerns,
        goals,
        onboarding_completed: true,
      };

      const { data: coreData, error: coreError } = await supabase
        .from('profiles')
        .update(baseProfilePayload)
        .eq('id', user.id)
        .select('id, onboarding_completed');

      if (coreError) {
        // Check if it's a "not found" error
        if (coreError.code === 'PGRST116' || coreError.message.includes('not found')) {
          console.log('⚠️ [OnboardingScreen] Profile not found during update, account may have been deleted');
          await signOut();
          Alert.alert(
            'Account Not Found',
            'Your account appears to have been deleted. Please sign in again or create a new account.',
            [{ text: 'OK', onPress: () => navigation.navigate('Login' as never) }]
          );
          setLoading(false);
          return;
        }
        throw new Error(`Failed to save your profile. Error: ${coreError.message}`);
      }

      // Handle optional update failure gracefully if fields don't exist yet
      const extendedPayload = {
        brushing_frequency: brushingFrequency,
        flossing_frequency: flossingFrequency,
        mouthwash_usage: mouthwashUsage,
        toothbrush_type: toothbrushType,
        toothpaste_preferences: toothpastePreferences,
      };

      await supabase
        .from('profiles')
        .update(extendedPayload)
        .eq('id', user.id)
        .select('id')
        .then(({ error }) => {
          if (error && error.code !== '42703') {
            console.warn('⚠️ [OnboardingScreen] Optional profile fields failed to update:', error);
          }
        });

      // Wait for realtime or polling in RootNavigator to pick up change
      console.log('✅ [OnboardingScreen] Onboarding data saved successfully!');
      
    } catch (err: any) {
      console.error('❌ [OnboardingScreen] Error:', err);
      Alert.alert('Oops!', err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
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

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
      container: {
        flex: 1,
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
      headerTitle: {
        fontSize: rms(28),
        fontWeight: '800',
        fontFamily: 'PlusJakartaSans_800ExtraBold',
        marginBottom: rvs(8),
        textAlign: 'center',
      },
      stepIndicator: {
        fontSize: rms(14),
        fontFamily: 'PlusJakartaSans_500Medium',
      },
      progressContainer: {
        marginBottom: rvs(32),
        height: rvs(6),
        borderRadius: responsiveBorderRadius(4),
        backgroundColor: theme.colors.border,
        overflow: 'hidden',
      },
      progressFill: {
        height: '100%',
        borderRadius: responsiveBorderRadius(4),
        backgroundColor: theme.colors.primary,
      },
      stepSubtitle: {
        fontSize: rms(16),
        textAlign: 'center',
        lineHeight: rms(24),
        fontFamily: 'PlusJakartaSans_500Medium',
        marginBottom: rvs(32),
      },
      inputContainer: {
        marginTop: rvs(20),
      },
      input: {
        fontSize: rms(20),
        padding: rvs(16),
        borderRadius: responsiveBorderRadius(16),
        backgroundColor: theme.colors.card,
        color: theme.colors.text,
        borderWidth: 1,
        borderColor: theme.colors.border,
        fontFamily: 'PlusJakartaSans_600SemiBold',
      },
      gridContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: rs(12),
      },
      optionCard: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(12),
        marginBottom: rvs(12),
      },
      sectionLabel: {
        fontSize: rms(16),
        fontWeight: '700',
        fontFamily: 'PlusJakartaSans_700Bold',
        marginBottom: rvs(12),
        marginTop: rvs(24),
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
      },
      completionContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: rvs(40),
      }
    });
  }, [scaling, theme, insets]);

  return (
    <KeyboardAvoidingView 
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <MotiView
            from={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ type: 'timing', duration: 200 }}
          >
            <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
              {getStepTitle()}
            </Text>
            <Text style={[styles.stepIndicator, { color: theme.colors.textSecondary }]}>
              Step {step + 1} of {TOTAL_STEPS}
            </Text>
          </MotiView>
        </View>

        <View style={styles.progressContainer}>
          <Animated.View
            style={[styles.progressFill, progressStyle]}
          />
        </View>

        <MotiView
          key={`step-${step}-subtitle`}
          from={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ type: 'timing', duration: 150 }}
        >
          <Text style={[styles.stepSubtitle, { color: theme.colors.textSecondary }]}>
            {getStepSubtitle()}
          </Text>
        </MotiView>

        <AnimatePresence>
          {step === 0 && (
            <MotiView
              key="step-0"
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'timing', duration: 200 }}
            >
              <PremiumCard variant="default" style={{ padding: 24 }}>
                <Info size={20} color={theme.colors.primary} style={{ marginBottom: 12 }} />
                <Text style={{ color: theme.colors.text, fontSize: 16, lineHeight: 24, fontFamily: 'PlusJakartaSans_500Medium' }}>
                  We'll ask you a few quick questions to understand your oral health goals and create a personalized routine just for you.
                </Text>
              </PremiumCard>
              
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Enter your name"
                  placeholderTextColor={theme.colors.textSecondary}
                  autoFocus
                />
              </View>
            </MotiView>
          )}

          {step === 1 && (
            <MotiView
              key="step-1"
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'timing', duration: 200 }}
            >
              {AGE_RANGES.map((range, index) => (
                <PremiumCard
                  key={range.value}
                  variant={ageRange === range.value ? 'default' : 'outline'}
                  gradientColors={ageRange === range.value ? theme.gradients.glass : undefined}
                  onPress={() => setAgeRange(range.value)}
                  style={styles.optionCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 16 }}>
                      {range.label}
                    </Text>
                    {ageRange === range.value && <CheckCircle size={20} color={theme.colors.primary} />}
                  </View>
                </PremiumCard>
              ))}
            </MotiView>
          )}

          {step === 2 && (
            <MotiView
              key="step-2"
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'timing', duration: 200 }}
            >
              {SENSITIVITY_CONCERNS.map((concern, index) => (
                <PremiumCard
                  key={concern.value}
                  variant={sensitivityConcerns.includes(concern.value) ? 'default' : 'outline'}
                  onPress={() => toggleSelection(sensitivityConcerns, setSensitivityConcerns, concern.value)}
                  style={styles.optionCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 16, marginBottom: 4 }}>
                        {concern.label}
                      </Text>
                      <Text style={{ color: theme.colors.textSecondary, fontSize: 14 }}>
                        {concern.description}
                      </Text>
                    </View>
                    {sensitivityConcerns.includes(concern.value) && <CheckCircle size={24} color={theme.colors.primary} />}
                  </View>
                </PremiumCard>
              ))}
            </MotiView>
          )}

          {step === 3 && (
            <MotiView
              key="step-3"
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'timing', duration: 200 }}
            >
              <View style={styles.gridContainer}>
                {GOALS.map((goal, index) => (
                  <PremiumCard
                    key={goal.value}
                    variant={goals.includes(goal.value) ? 'default' : 'outline'}
                    onPress={() => toggleSelection(goals, setGoals, goal.value)}
                    style={{ width: '48%', marginBottom: 0 }}
                  >
                    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 12 }}>
                      <Text style={{ fontSize: 32 }}>{goal.icon}</Text>
                      <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14, textAlign: 'center' }}>
                        {goal.label}
                      </Text>
                      {goals.includes(goal.value) && (
                        <View style={{ position: 'absolute', top: 0, right: 0 }}>
                          <CheckCircle size={16} color={theme.colors.primary} />
                        </View>
                      )}
                    </View>
                  </PremiumCard>
                ))}
              </View>
            </MotiView>
          )}

          {step === 4 && (
            <MotiView
              key="step-4"
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'timing', duration: 200 }}
            >
              <Text style={[styles.sectionLabel, { color: theme.colors.text }]}>Brushing Frequency</Text>
              {BRUSHING_FREQUENCY.map((freq, i) => (
                <PremiumCard
                  key={freq.value}
                  variant={brushingFrequency === freq.value ? 'default' : 'outline'}
                  onPress={() => setBrushingFrequency(freq.value)}
                  style={styles.optionCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Text style={{ fontSize: 24 }}>{freq.icon}</Text>
                      <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 16 }}>{freq.label}</Text>
                    </View>
                    {brushingFrequency === freq.value && <CheckCircle size={20} color={theme.colors.primary} />}
                  </View>
                </PremiumCard>
              ))}

              <Text style={[styles.sectionLabel, { color: theme.colors.text }]}>Flossing</Text>
              {FLOSSING_FREQUENCY.map((freq, i) => (
                <PremiumCard
                  key={freq.value}
                  variant={flossingFrequency === freq.value ? 'default' : 'outline'}
                  onPress={() => setFlossingFrequency(freq.value)}
                  style={styles.optionCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Text style={{ fontSize: 24 }}>{freq.icon}</Text>
                      <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 16 }}>{freq.label}</Text>
                    </View>
                    {flossingFrequency === freq.value && <CheckCircle size={20} color={theme.colors.primary} />}
                  </View>
                </PremiumCard>
              ))}
              
              <Text style={[styles.sectionLabel, { color: theme.colors.text }]}>Other Habits</Text>
              <PremiumCard
                variant={mouthwashUsage ? 'default' : 'outline'}
                onPress={() => setMouthwashUsage(!mouthwashUsage)}
                style={styles.optionCard}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 16 }}>Do you use mouthwash?</Text>
                  {mouthwashUsage && <CheckCircle size={20} color={theme.colors.primary} />}
                </View>
              </PremiumCard>
              
              {mouthwashUsage && (
                <MotiView from={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ type: 'timing', duration: 150 }}>
                  <TextInput
                    style={[styles.input, { marginTop: 8, marginBottom: 12 }]}
                    value={mouthwashFrequency}
                    onChangeText={setMouthwashFrequency}
                    placeholder="How often? (e.g., daily)"
                    placeholderTextColor={theme.colors.textSecondary}
                  />
                </MotiView>
              )}

              <PremiumCard
                variant={tongueCleaning ? 'default' : 'outline'}
                onPress={() => setTongueCleaning(!tongueCleaning)}
                style={styles.optionCard}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 16 }}>Do you clean your tongue?</Text>
                  {tongueCleaning && <CheckCircle size={20} color={theme.colors.primary} />}
                </View>
              </PremiumCard>
            </MotiView>
          )}

          {step === 5 && (
            <MotiView
              key="step-5"
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'timing', duration: 200 }}
            >
              <Text style={[styles.sectionLabel, { color: theme.colors.text }]}>Toothbrush Type</Text>
              {TOOTHBRUSH_TYPE.map((type, i) => (
                <PremiumCard
                  key={type.value}
                  variant={toothbrushType === type.value ? 'default' : 'outline'}
                  onPress={() => setToothbrushType(type.value)}
                  style={styles.optionCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Text style={{ fontSize: 24 }}>{type.icon}</Text>
                      <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 16 }}>{type.label}</Text>
                    </View>
                    {toothbrushType === type.value && <CheckCircle size={20} color={theme.colors.primary} />}
                  </View>
                </PremiumCard>
              ))}

              <Text style={[styles.sectionLabel, { color: theme.colors.text }]}>Toothpaste</Text>
              {TOOTHPASTE_PREFERENCES.map((pref, i) => (
                <PremiumCard
                  key={pref.value}
                  variant={toothpastePreferences.includes(pref.value) ? 'default' : 'outline'}
                  onPress={() => toggleSelection(toothpastePreferences, setToothpastePreferences, pref.value)}
                  style={styles.optionCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Text style={{ fontSize: 24 }}>{pref.icon}</Text>
                      <Text style={{ color: theme.colors.text, fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 16 }}>{pref.label}</Text>
                    </View>
                    {toothpastePreferences.includes(pref.value) && <CheckCircle size={20} color={theme.colors.primary} />}
                  </View>
                </PremiumCard>
              ))}
            </MotiView>
          )}

          {step === 6 && (
            <MotiView
              key="step-6"
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ type: 'timing', duration: 200 }}
            >
              <View style={styles.completionContainer}>
                  <CheckCircle size={80} color={theme.colors.primary} />
                <Text style={{ 
                  fontSize: 24, 
                  fontFamily: 'PlusJakartaSans_700Bold', 
                  color: theme.colors.text,
                  textAlign: 'center',
                  marginTop: 24,
                  marginBottom: 12
                }}>
                  Perfect! We've got everything we need
                </Text>
                <Text style={{ 
                  fontSize: 16, 
                  fontFamily: 'PlusJakartaSans_500Medium', 
                  color: theme.colors.textSecondary,
                  textAlign: 'center',
                  marginBottom: 32
                }}>
                  Based on your preferences, we'll create a personalized routine just for you.
                </Text>
              </View>

              <PremiumCard variant="default" gradientColors={theme.gradients.surface}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
                  <View style={{ 
                    width: 48, height: 48, 
                    borderRadius: 12, 
                    backgroundColor: theme.colors.primaryLight + '20',
                    alignItems: 'center', 
                    justifyContent: 'center' 
                  }}>
                    <Camera size={24} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 18, fontFamily: 'PlusJakartaSans_700Bold', color: theme.colors.text, marginBottom: 4 }}>
                      Next: First Analysis
                    </Text>
                    <Text style={{ fontSize: 14, color: theme.colors.textSecondary, lineHeight: 20 }}>
                      We'll guide you through taking a few photos of your teeth to create your baseline score.
                    </Text>
                  </View>
                </View>
              </PremiumCard>
            </MotiView>
          )}
        </AnimatePresence>
      </ScrollView>

      <View style={styles.buttonContainer}>
        {step > 0 && step < TOTAL_STEPS - 1 && (
          <HapticButton
            title="Previous"
            variant="ghost"
            onPress={handlePrevious}
            icon={<ArrowLeft size={20} color={theme.colors.text} />}
            style={{ flex: 1 }}
          />
        )}
        
        {step < TOTAL_STEPS - 1 ? (
          <HapticButton
            title="Next"
            variant="primary"
            onPress={handleNext}
            style={{ flex: 2 }}
            gradientColors={theme.gradients.primary}
          />
        ) : (
          <HapticButton
            title="Let's get started"
            variant="primary"
            onPress={handleStartAnalysis}
            loading={loading}
            style={{ flex: 1 }}
            gradientColors={theme.gradients.primary}
            icon={<Sparkles size={20} color="#FFF" />}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
