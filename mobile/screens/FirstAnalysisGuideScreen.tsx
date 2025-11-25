import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import {
  Camera,
  Sparkles,
  CheckCircle,
  ArrowRight,
  Info,
  Zap,
  Target,
  TrendingUp,
  X,
} from 'lucide-react-native';
import { supabase } from '../lib/supabase/client';
import { useAuth } from '../lib/auth/context';

const { width } = Dimensions.get('window');

export default function FirstAnalysisGuideScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling, insets } = useResponsive();
  const [currentStep, setCurrentStep] = useState(0);
  
  // Create scaling shortcuts for use in JSX
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  // Animation values
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    fadeAnim.setValue(0);
    slideAnim.setValue(50);
    scaleAnim.setValue(0.9);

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
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [currentStep]);

  const handleGetStarted = () => {
    // Navigate to camera with tutorial mode
    navigation.navigate('Camera' as never, { isFirstTime: true } as never);
  };

  const handleSkip = async () => {
    if (!user) return;

    try {
      // Mark first analysis as completed (user skipped)
      await supabase
        .from('profiles')
        .update({ first_analysis_completed: true })
        .eq('id', user.id);

      // Navigate to dashboard
      navigation.reset({
        index: 0,
        routes: [{ name: 'MainTabs' as never }],
      });
    } catch (error) {
      console.error('Error skipping first analysis:', error);
    }
  };

  const steps = [
    {
      title: 'Ready to analyze your smile?',
      subtitle: 'Let\'s get your personalized oral health score',
      description: 'Take a few photos of your teeth and get an AI-powered analysis with personalized recommendations based on your goals.',
      icon: <Camera size={48} color={theme.colors.primary} />,
      features: [
        { icon: '📸', text: 'Quick photo capture' },
        { icon: '🤖', text: 'AI-powered analysis' },
        { icon: '📊', text: 'Personalized score' },
        { icon: '💡', text: 'Actionable recommendations' },
      ],
    },
    {
      title: 'How It Works',
      subtitle: 'Simple, fast, and accurate',
      description: 'We\'ll guide you through taking photos from different angles to get the most comprehensive analysis.',
      icon: <Camera size={48} color={theme.colors.primary} />,
      features: [
        { icon: '1️⃣', text: 'Take front view photo' },
        { icon: '2️⃣', text: 'Take side view photos' },
        { icon: '3️⃣', text: 'Get instant analysis' },
        { icon: '4️⃣', text: 'See your score & tips' },
      ],
    },
    {
      title: 'Why Take Photos?',
      subtitle: 'Get your baseline and track progress',
      description: 'Your first analysis establishes a baseline score. Track improvements over time as you follow your personalized routine.',
      icon: <TrendingUp size={48} color={theme.colors.primary} />,
      features: [
        { icon: '📈', text: 'Track progress over time' },
        { icon: '🎯', text: 'Personalized routines' },
        { icon: '💪', text: 'Motivation to improve' },
        { icon: '🏆', text: 'Celebrate milestones' },
      ],
    },
  ];

  const currentStepData = steps[currentStep];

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
        paddingBottom: insets.bottom + rvs(120),
      },
      header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: rvs(24),
      },
      skipButton: {
        padding: rs(8),
      },
      skipText: {
        fontSize: rms(14),
        color: theme.colors.textSecondary,
      },
      stepContainer: {
        alignItems: 'center',
        marginBottom: rvs(32),
      },
      iconContainer: {
        width: rms(120),
        height: rms(120),
        borderRadius: rms(60),
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: rvs(24),
      },
      title: {
        fontSize: rms(28),
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: rvs(8),
      },
      subtitle: {
        fontSize: rms(18),
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: rvs(16),
      },
      description: {
        fontSize: rms(16),
        textAlign: 'center',
        lineHeight: rms(24),
        marginBottom: rvs(32),
        paddingHorizontal: rs(20),
      },
      featuresContainer: {
        width: '100%',
        gap: rvs(16),
      },
      featureCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: rvs(18),
        borderRadius: responsiveBorderRadius(16),
        backgroundColor: theme.colors.card,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 2,
        }),
      },
      featureIcon: {
        fontSize: rms(28),
        marginRight: rs(16),
      },
      featureText: {
        fontSize: rms(16),
        flex: 1,
      },
      indicatorContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: rs(8),
        marginTop: rvs(24),
      },
      indicator: {
        width: rms(8),
        height: rms(8),
        borderRadius: rms(4),
        backgroundColor: theme.colors.border,
      },
      indicatorActive: {
        backgroundColor: theme.colors.primary,
        width: rms(24),
      },
      buttonContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: rs(20),
        paddingBottom: insets.bottom + rvs(20),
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
      buttonRow: {
        flexDirection: 'row',
        gap: rs(12),
      },
      button: {
        flex: 1,
        padding: rvs(18),
        borderRadius: responsiveBorderRadius(12),
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: rvs(56),
      },
      secondaryButton: {
        backgroundColor: theme.colors.card,
        borderWidth: 1,
        borderColor: theme.colors.border,
      },
      primaryButton: {
        backgroundColor: theme.colors.primary,
        flexDirection: 'row',
        alignItems: 'center',
        ...(Platform.OS !== 'web' && {
          shadowColor: theme.colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 8,
          elevation: 4,
        }),
      },
      buttonText: {
        fontSize: rms(16),
        fontWeight: '600',
      },
      buttonIcon: {
        marginLeft: rs(8),
      },
      infoCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        padding: rvs(16),
        borderRadius: responsiveBorderRadius(12),
        backgroundColor: theme.colors.primary + '10',
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
        marginTop: rvs(24),
        gap: rs(12),
      },
      infoText: {
        flex: 1,
        fontSize: rms(13),
        lineHeight: rms(18),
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
          <View style={{ width: rs(60) }} />
          <View style={{ flex: 1 }} />
          <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>

        <Animated.View
          style={[
            styles.stepContainer,
            {
              opacity: fadeAnim,
              transform: [
                { translateY: slideAnim },
                { scale: scaleAnim },
              ],
            },
          ]}
        >
          <View style={styles.iconContainer}>
            {currentStepData.icon}
          </View>

          <Text style={[styles.title, { color: theme.colors.text }]}>
            {currentStepData.title}
          </Text>

          <Text style={[styles.subtitle, { color: theme.colors.primary }]}>
            {currentStepData.subtitle}
          </Text>

          <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
            {currentStepData.description}
          </Text>

          <View style={styles.featuresContainer}>
            {currentStepData.features.map((feature, index) => (
              <Animated.View
                key={index}
                style={[
                  styles.featureCard,
                  {
                    opacity: fadeAnim,
                    transform: [{ translateX: slideAnim }],
                  },
                ]}
              >
                <Text style={styles.featureIcon}>{feature.icon}</Text>
                <Text style={[styles.featureText, { color: theme.colors.text }]}>
                  {feature.text}
                </Text>
              </Animated.View>
            ))}
          </View>

          {currentStep === 0 && (
            <View style={styles.infoCard}>
              <Info size={18} color={theme.colors.primary} />
              <Text style={[styles.infoText, { color: theme.colors.text }]}>
                Your photos are analyzed securely using AI. We never share your images and all data is encrypted.
              </Text>
            </View>
          )}
        </Animated.View>

        <View style={styles.indicatorContainer}>
          {steps.map((_, index) => (
            <View
              key={index}
              style={[
                styles.indicator,
                index === currentStep && styles.indicatorActive,
              ]}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.buttonContainer}>
        <View style={styles.buttonRow}>
          {currentStep > 0 && (
            <TouchableOpacity
              style={[styles.button, styles.secondaryButton]}
              onPress={() => setCurrentStep(currentStep - 1)}
              activeOpacity={0.7}
            >
              <Text style={[styles.buttonText, { color: theme.colors.text }]}>Previous</Text>
            </TouchableOpacity>
          )}
          {currentStep < steps.length - 1 ? (
            <TouchableOpacity
              style={[styles.button, styles.primaryButton, { flex: currentStep > 0 ? 1 : 1 }]}
              onPress={() => setCurrentStep(currentStep + 1)}
              activeOpacity={0.8}
            >
              <Text style={[styles.buttonText, { color: '#fff' }]}>Next</Text>
              <ArrowRight size={18} color="#fff" style={styles.buttonIcon} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.button, styles.primaryButton, { flex: 1 }]}
              onPress={handleGetStarted}
              activeOpacity={0.8}
            >
              <Camera size={20} color="#fff" />
              <Text style={[styles.buttonText, { color: '#fff', marginLeft: rs(8) }]}>
                Take Photos
              </Text>
              <ArrowRight size={18} color="#fff" style={styles.buttonIcon} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

