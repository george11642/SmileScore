import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import { useResponsive } from '../../utils/useResponsive';
import { GlassInput } from '../../components/ui/GlassInput';
import { HapticButton } from '../../components/ui/HapticButton';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import { migrateAnonymousUser, handleExistingEmailMerge } from '../../lib/auth/userMigration';
import type { MergeStrategy } from '../../lib/auth/userMigration';

type AccountCreationPromptProps = {
  onComplete: () => void;
  onSkip: () => void;
  context?: 'post_purchase' | 'post_scan';
};

export default function AccountCreationPrompt({
  onComplete,
  onSkip,
  context = 'post_purchase',
}: AccountCreationPromptProps) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMergeDialog, setShowMergeDialog] = useState(false);
  const [mergeEmail, setMergeEmail] = useState('');
  const [mergePassword, setMergePassword] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);

  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? DarkTheme : LightTheme;

  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }

  // Extract responsive functions for use in JSX
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  // Context-specific messaging
  const headline =
    context === 'post_purchase' ? 'Save Your Progress' : 'Create Your Account';
  const subheadline =
    context === 'post_purchase'
      ? 'Protect your purchase and scan history'
      : 'Secure your smile journey';

  const handleEmailSubmit = async () => {
    if (!email.trim()) {
      setError('Please enter a valid email');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await migrateAnonymousUser({ email: email.trim() });

      if (result.success) {
        if (result.needsEmailVerification) {
          Alert.alert(
            'Check Your Email',
            'We sent you a verification link. Click it to activate your account.',
            [{ text: 'OK', onPress: onComplete }]
          );
        } else {
          Alert.alert('Success', 'Account created successfully!', [
            { text: 'OK', onPress: onComplete },
          ]);
        }
      } else if (result.needsMerge) {
        // Email already exists, show merge dialog
        setMergeEmail(email.trim());
        setShowMergeDialog(true);
        setLoading(false);
      } else {
        setError(result.error || 'Failed to create account');
        setLoading(false);
      }
    } catch (err) {
      console.error('[AccountCreationPrompt] Error during email conversion:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      setLoading(false);
    }
  };

  const handleOAuthSubmit = async (provider: 'google' | 'apple') => {
    const setProviderLoading = provider === 'google' ? setGoogleLoading : setAppleLoading;

    setProviderLoading(true);
    setError(null);

    try {
      const result = await migrateAnonymousUser({ provider });

      if (result.success) {
        Alert.alert('Success', 'Account created successfully!', [
          { text: 'OK', onPress: onComplete },
        ]);
      } else {
        setError(result.error || `Failed to sign in with ${provider}`);
      }
    } catch (err) {
      console.error(`[AccountCreationPrompt] Error during ${provider} OAuth:`, err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setProviderLoading(false);
    }
  };

  const handleMergeSubmit = async () => {
    if (!mergePassword.trim()) {
      setError('Please enter your password');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Strategy: keep_anonymous - preserve anonymous user's data
      const result = await handleExistingEmailMerge(
        mergeEmail,
        mergePassword.trim(),
        'keep_anonymous'
      );

      if (result.success) {
        Alert.alert(
          'Accounts Merged',
          'Your scan history has been added to your existing account.',
          [{ text: 'OK', onPress: onComplete }]
        );
        setShowMergeDialog(false);
      } else {
        setError(result.error || 'Failed to merge accounts');
      }
    } catch (err) {
      console.error('[AccountCreationPrompt] Error during merge:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleUseDifferentEmail = () => {
    setShowMergeDialog(false);
    setMergeEmail('');
    setMergePassword('');
    setEmail('');
    setError(null);
  };

  const styles = useMemo(
    () =>
      StyleSheet.create({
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
          paddingTop: insets.top + rvs(20),
        },
        content: {
          padding: rs(20),
        },
        header: {
          alignItems: 'center',
          marginBottom: rvs(32),
        },
        icon: {
          fontSize: rms(64),
          marginBottom: rvs(16),
        },
        headline: {
          fontSize: rms(32),
          fontWeight: '800',
          textAlign: 'center',
          marginBottom: rvs(8),
          fontFamily: 'PlusJakartaSans_800ExtraBold',
          letterSpacing: -0.5,
        },
        subheadline: {
          fontSize: rms(16),
          textAlign: 'center',
          marginBottom: rvs(8),
          fontFamily: 'PlusJakartaSans_400Regular',
        },
        benefits: {
          alignItems: 'center',
          marginBottom: rvs(24),
        },
        benefit: {
          fontSize: rms(14),
          textAlign: 'center',
          marginBottom: rvs(4),
          fontFamily: 'PlusJakartaSans_400Regular',
        },
        authOptions: {
          width: '100%',
          maxWidth: 400,
          alignSelf: 'center',
        },
        oauthButton: {
          marginBottom: rvs(12),
        },
        divider: {
          flexDirection: 'row',
          alignItems: 'center',
          marginVertical: rvs(20),
        },
        dividerLine: {
          flex: 1,
          height: 1,
        },
        dividerText: {
          marginHorizontal: rs(12),
          fontSize: rms(14),
          fontFamily: 'PlusJakartaSans_400Regular',
        },
        emailForm: {
          marginBottom: rvs(16),
        },
        input: {
          marginBottom: rvs(12),
        },
        submitButton: {
          marginTop: rvs(8),
        },
        error: {
          color: '#EF4444',
          fontSize: rms(14),
          textAlign: 'center',
          marginBottom: rvs(12),
          fontFamily: 'PlusJakartaSans_500Medium',
        },
        skipContainer: {
          alignItems: 'center',
          marginTop: rvs(24),
        },
        skipButton: {
          paddingVertical: rvs(12),
          paddingHorizontal: rs(16),
        },
        skipText: {
          fontSize: rms(14),
          fontFamily: 'PlusJakartaSans_600SemiBold',
        },
        skipSubtext: {
          fontSize: rms(12),
          textAlign: 'center',
          marginTop: rvs(8),
          fontFamily: 'PlusJakartaSans_400Regular',
        },
        mergeDialog: {
          backgroundColor: isDark ? 'rgba(30, 30, 30, 0.98)' : 'rgba(255, 255, 255, 0.98)',
          borderRadius: rs(16),
          padding: rs(24),
          marginHorizontal: rs(20),
        },
        mergeTitle: {
          fontSize: rms(24),
          fontWeight: '700',
          textAlign: 'center',
          marginBottom: rvs(12),
          fontFamily: 'PlusJakartaSans_700Bold',
        },
        mergeDescription: {
          fontSize: rms(14),
          textAlign: 'center',
          marginBottom: rvs(24),
          fontFamily: 'PlusJakartaSans_400Regular',
        },
        mergeButtons: {
          flexDirection: 'column',
          gap: rvs(12),
        },
      }),
    [isDark, theme, rs, rvs, rms, insets]
  );

  // Merge dialog view
  if (showMergeDialog) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={
            isDark
              ? ['#000000', '#1a1a2e', '#16213e']
              : ['#f0f9ff', '#e0f2fe', '#bae6fd']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientBackground}
        />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <MotiView
              from={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'timing', duration: 300 }}
              style={styles.mergeDialog}
            >
              <Text style={[styles.mergeTitle, { color: theme.text }]}>
                This Email Already Has An Account
              </Text>
              <Text style={[styles.mergeDescription, { color: theme.secondaryText }]}>
                Sign in with your password to merge your anonymous scan data with your existing
                account.
              </Text>

              {error && <Text style={styles.error}>{error}</Text>}

              <View style={styles.emailForm}>
                <GlassInput
                  placeholder="Password"
                  value={mergePassword}
                  onChangeText={setMergePassword}
                  secureTextEntry
                  autoCapitalize="none"
                  style={styles.input}
                  editable={!loading}
                />
              </View>

              <View style={styles.mergeButtons}>
                <HapticButton
                  title="Merge My Data"
                  onPress={handleMergeSubmit}
                  loading={loading}
                  style={styles.submitButton}
                />
                <HapticButton
                  title="Use Different Email"
                  onPress={handleUseDifferentEmail}
                  variant="secondary"
                  disabled={loading}
                />
              </View>
            </MotiView>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // Main account creation view
  return (
    <View style={styles.container}>
      <LinearGradient
        colors={
          isDark
            ? ['#000000', '#1a1a2e', '#16213e']
            : ['#f0f9ff', '#e0f2fe', '#bae6fd']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientBackground}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.content}>
            {/* Header */}
            <MotiView
              from={{ opacity: 0, translateY: -20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500 }}
              style={styles.header}
            >
              <Text style={styles.icon}>🔒</Text>
              <Text style={[styles.headline, { color: theme.text }]}>{headline}</Text>
              <Text style={[styles.subheadline, { color: theme.secondaryText }]}>
                {subheadline}
              </Text>
              <View style={styles.benefits}>
                <Text style={[styles.benefit, { color: theme.secondaryText }]}>
                  ✓ Sync across devices
                </Text>
                <Text style={[styles.benefit, { color: theme.secondaryText }]}>
                  ✓ Never lose your scan history
                </Text>
                <Text style={[styles.benefit, { color: theme.secondaryText }]}>
                  ✓ Unlock personalized recommendations
                </Text>
              </View>
            </MotiView>

            {/* Auth options */}
            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 200 }}
              style={styles.authOptions}
            >
              {/* Google OAuth */}
              <HapticButton
                title="Continue with Google"
                onPress={() => handleOAuthSubmit('google')}
                loading={googleLoading}
                variant="secondary"
                style={styles.oauthButton}
                icon="logo-google"
              />

              {/* Apple OAuth (iOS only) */}
              {Platform.OS === 'ios' && (
                <HapticButton
                  title="Continue with Apple"
                  onPress={() => handleOAuthSubmit('apple')}
                  loading={appleLoading}
                  variant="secondary"
                  style={styles.oauthButton}
                  icon="logo-apple"
                />
              )}

              {/* Divider */}
              <View style={styles.divider}>
                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                <Text style={[styles.dividerText, { color: theme.secondaryText }]}>or</Text>
                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              </View>

              {/* Email form */}
              {error && <Text style={styles.error}>{error}</Text>}

              <View style={styles.emailForm}>
                <GlassInput
                  placeholder="Email address"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  style={styles.input}
                  editable={!loading}
                />
                <HapticButton
                  title="Create Account"
                  onPress={handleEmailSubmit}
                  loading={loading}
                  style={styles.submitButton}
                />
              </View>
            </MotiView>

            {/* Skip button */}
            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ type: 'timing', duration: 500, delay: 400 }}
              style={styles.skipContainer}
            >
              <TouchableOpacity style={styles.skipButton} onPress={onSkip}>
                <Text style={[styles.skipText, { color: theme.accent }]}>Skip for Now</Text>
              </TouchableOpacity>
              <Text style={[styles.skipSubtext, { color: theme.secondaryText }]}>
                You can create an account later in Settings
              </Text>
            </MotiView>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
