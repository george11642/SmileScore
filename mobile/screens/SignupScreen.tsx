import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Animated,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { Mail, X } from 'lucide-react-native';
import { GlassInput } from '../components/ui/GlassInput';
import { HapticButton } from '../components/ui/HapticButton';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import AnimatedReanimated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

export default function SignupScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const { signUp, signInWithGoogle } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isDark = colorScheme === 'dark';
  const modalScale = useRef(new Animated.Value(0)).current;
  
  // Extract responsive functions for use in JSX
  const rs = scaling?.scale || ((val: number) => val);
  const rvs = scaling?.verticalScale || ((val: number) => val);
  const rms = scaling?.moderateScale || ((val: number) => val);
  
  // Breathing animation for logo
  const logoScale = useSharedValue(1);
  React.useEffect(() => {
    logoScale.value = withRepeat(
      withTiming(1.05, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);
  
  const logoAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }));

  const styles = useMemo(() => {
    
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
      },
      scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingBottom: insets.bottom + rvs(20),
        paddingTop: insets.top,
      },
      content: {
        padding: rs(20),
      },
      logoContainer: {
        alignItems: 'center',
        marginBottom: rvs(32),
      },
      title: {
        fontSize: rms(42),
        fontWeight: '800',
        textAlign: 'center',
        marginBottom: rvs(8),
        fontFamily: 'PlusJakartaSans_800ExtraBold',
        letterSpacing: -1,
      },
      subtitle: {
        fontSize: rms(16),
        textAlign: 'center',
        marginBottom: rvs(32),
        fontFamily: 'PlusJakartaSans_400Regular',
      },
      form: {
        width: '100%',
        gap: rvs(16),
      },
      inputContainer: {
        marginBottom: rvs(16),
      },
      linkButton: {
        marginTop: rvs(20),
        alignItems: 'center',
      },
      linkText: {
        fontSize: rms(14),
      },
      emailNotice: {
        borderRadius: responsiveBorderRadius(8),
        padding: rvs(12),
        marginBottom: rvs(20),
        flexDirection: 'row',
        alignItems: 'flex-start',
      },
      emailNoticeIcon: {
        marginRight: rs(10),
        marginTop: rvs(2),
      },
      emailNoticeText: {
        flex: 1,
        fontSize: rms(13),
        lineHeight: rms(18),
      },
      modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: rs(20),
      },
      modalContent: {
        backgroundColor: theme.colors.card,
        borderRadius: responsiveBorderRadius(20),
        padding: rs(24),
        width: '100%',
        maxWidth: rs(400),
        alignItems: 'center',
        ...(Platform.OS !== 'web' && {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 12,
          elevation: 8,
        }),
      },
      modalIconContainer: {
        width: rms(80),
        height: rms(80),
        borderRadius: rms(40),
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: rvs(20),
      },
      modalTitle: {
        fontSize: rms(24),
        fontWeight: '700',
        textAlign: 'center',
        marginBottom: rvs(12),
      },
      modalMessage: {
        fontSize: rms(15),
        textAlign: 'center',
        lineHeight: rms(22),
        marginBottom: rvs(8),
      },
      modalEmail: {
        fontSize: rms(16),
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: rvs(20),
        color: theme.colors.primary,
      },
      modalButton: {
        backgroundColor: theme.colors.primary,
        borderRadius: responsiveBorderRadius(12),
        paddingVertical: rvs(14),
        paddingHorizontal: rs(32),
        width: '100%',
        alignItems: 'center',
        marginTop: rvs(8),
      },
      modalButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      modalCloseButton: {
        position: 'absolute',
        top: rs(16),
        right: rs(16),
        padding: rs(8),
      },
    });
  }, [scaling, insets.bottom, theme]);

  const handleSignup = async () => {
    if (!email || !password || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      await signUp(email, password);
      setUserEmail(email);
      setShowVerificationModal(true);
      // Animate modal appearance
      Animated.spring(modalScale, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();
    } catch (error: any) {
      Alert.alert('Signup Failed', error.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      Alert.alert('Google Sign-Up Failed', error.message || 'Please try again');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCloseModal = () => {
    Animated.timing(modalScale, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowVerificationModal(false);
      navigation.replace('Login');
    });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <LinearGradient
        colors={isDark ? ['#0f172a', '#1e293b', '#0f172a'] : ['#f8fafc', '#e0e7ff', '#f8fafc']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientBackground}
      />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <MotiView
            from={{ opacity: 0, translateY: -20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 600 }}
            style={styles.logoContainer}
          >
            <AnimatedReanimated.View style={logoAnimatedStyle}>
              <Text style={[styles.title, { color: theme.colors.primary }]}>Create Account</Text>
            </AnimatedReanimated.View>
          </MotiView>
          
          <MotiView
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 600, delay: 200 }}
          >
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>Join SmileScore today</Text>
          </MotiView>

          {/* Email Confirmation Notice */}
          <MotiView
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 300 }}
          >
            <View style={[styles.emailNotice, { backgroundColor: theme.colors.primary + '15', borderWidth: 1, borderColor: theme.colors.primary + '30' }]}>
              <Mail size={18} color={theme.colors.primary} style={styles.emailNoticeIcon} />
              <Text style={[styles.emailNoticeText, { color: theme.colors.text }]}>
                <Text style={{ fontWeight: '600' }}>Email verification required:</Text> After signing up, you'll receive a confirmation email. Please verify your email address to activate your account.
              </Text>
            </View>
          </MotiView>

          <View style={styles.form}>
            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 400 }}
              style={styles.inputContainer}
            >
              <HapticButton
                title="Continue with Google"
                onPress={handleGoogleSignup}
                loading={googleLoading}
                disabled={loading || googleLoading}
                size="lg"
                variant="secondary"
                icon={
                  <Svg width={20} height={20} viewBox="0 0 24 24" style={{ marginRight: 8 }}>
                    <Path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <Path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <Path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <Path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </Svg>
                }
              />
            </MotiView>

            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ type: 'timing', duration: 500, delay: 450 }}
              style={{ alignItems: 'center', marginVertical: rvs(16) }}
            >
              <Text style={[styles.linkText, { color: theme.colors.textSecondary }]}>Or</Text>
            </MotiView>

            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 500 }}
              style={styles.inputContainer}
            >
              <GlassInput
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
            </MotiView>

            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 600 }}
              style={styles.inputContainer}
            >
              <GlassInput
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
              />
            </MotiView>

            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 700 }}
              style={styles.inputContainer}
            >
              <GlassInput
                placeholder="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoCapitalize="none"
              />
            </MotiView>

            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 800 }}
            >
              <HapticButton
                title="Sign Up"
                onPress={handleSignup}
                loading={loading}
                disabled={loading}
                size="lg"
              />
            </MotiView>

            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ type: 'timing', duration: 500, delay: 900 }}
            >
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => navigation.navigate('Login')}
              >
                <Text style={[styles.linkText, { color: theme.colors.primary }]}>Already have an account? Sign in</Text>
              </TouchableOpacity>
            </MotiView>
          </View>
        </View>
      </ScrollView>

      {/* Email Verification Modal */}
      <Modal
        visible={showVerificationModal}
        transparent
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <Animated.View
            style={[
              styles.modalContent,
              {
                transform: [{ scale: modalScale }],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={handleCloseModal}
              activeOpacity={0.7}
            >
              <X size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>

            <View style={styles.modalIconContainer}>
              <Mail size={40} color={theme.colors.primary} />
            </View>

            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              Check Your Email! 📧
            </Text>

            <Text style={[styles.modalMessage, { color: theme.colors.textSecondary }]}>
              We've sent a confirmation email to:
            </Text>

            <Text style={styles.modalEmail}>
              {userEmail}
            </Text>

            <Text style={[styles.modalMessage, { color: theme.colors.textSecondary }]}>
              Please click the link in the email to verify your account before signing in.
            </Text>

            <Text style={[styles.modalMessage, { color: theme.colors.textSecondary, fontSize: scaling.moderateScale(13), marginTop: scaling.verticalScale(8) }]}>
              Didn't receive it? Check your spam folder.
            </Text>

            <TouchableOpacity
              style={styles.modalButton}
              onPress={handleCloseModal}
              activeOpacity={0.8}
            >
              <Text style={styles.modalButtonText}>Got it!</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}


