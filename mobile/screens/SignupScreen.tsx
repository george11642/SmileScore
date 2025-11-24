import React, { useState, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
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

export default function SignupScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const { signUp } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const modalScale = useRef(new Animated.Value(0)).current;

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingBottom: insets.bottom + rvs(20),
      },
      content: {
        padding: rs(20),
      },
      title: {
        fontSize: rms(32),
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: rvs(8),
      },
      subtitle: {
        fontSize: rms(16),
        textAlign: 'center',
        marginBottom: rvs(40),
      },
      form: {
        width: '100%',
      },
      input: {
        borderRadius: responsiveBorderRadius(8),
        padding: rvs(15),
        marginBottom: rvs(15),
        fontSize: rms(16),
      },
      button: {
        borderRadius: responsiveBorderRadius(8),
        padding: rvs(15),
        alignItems: 'center',
        marginTop: rvs(10),
      },
      buttonDisabled: {
        opacity: 0.6,
      },
      buttonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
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
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <Text style={[styles.title, { color: theme.colors.primary }]}>Create Account</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>Join SmileScore today</Text>

          {/* Email Confirmation Notice */}
          <View style={[styles.emailNotice, { backgroundColor: theme.colors.primary + '15', borderWidth: 1, borderColor: theme.colors.primary + '30' }]}>
            <Mail size={18} color={theme.colors.primary} style={styles.emailNoticeIcon} />
            <Text style={[styles.emailNoticeText, { color: theme.colors.text }]}>
              <Text style={{ fontWeight: '600' }}>Email verification required:</Text> After signing up, you'll receive a confirmation email. Please verify your email address to activate your account.
            </Text>
          </View>

          <View style={styles.form}>
            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.background, color: theme.colors.text }]}
              placeholder="Email"
              placeholderTextColor={theme.colors.textSecondary}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />

            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.background, color: theme.colors.text }]}
              placeholder="Password"
              placeholderTextColor={theme.colors.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
            />

            <TextInput
              style={[styles.input, { backgroundColor: theme.colors.background, color: theme.colors.text }]}
              placeholder="Confirm Password"
              placeholderTextColor={theme.colors.textSecondary}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
            />

            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.colors.primary }, loading && styles.buttonDisabled]}
              onPress={handleSignup}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Sign Up</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={[styles.linkText, { color: theme.colors.primary }]}>Already have an account? Sign in</Text>
            </TouchableOpacity>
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


