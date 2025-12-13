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
import { useAuth } from '../lib/auth/context';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { GlassInput } from '../components/ui/GlassInput';
import { HapticButton } from '../components/ui/HapticButton';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';

export default function LoginScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { signIn, signInWithGoogle } = useAuth();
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
        marginBottom: rvs(48),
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
        marginTop: rvs(24),
        alignItems: 'center',
      },
      linkText: {
        fontSize: rms(14),
        fontFamily: 'PlusJakartaSans_500Medium',
      },
    });
  }, [scaling, insets.bottom, insets.top]);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      await signIn(email, password);
    } catch (error: any) {
      Alert.alert('Login Failed', error.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      Alert.alert('Google Sign-In Failed', error.message || 'Please try again');
    } finally {
      setGoogleLoading(false);
    }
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
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <MotiView
            from={{ opacity: 0, translateY: -20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 600 }}
            style={styles.logoContainer}
          >
            <Animated.View style={logoAnimatedStyle}>
              <Text style={[styles.title, { color: theme.colors.primary }]}>SmileScore</Text>
            </Animated.View>
          </MotiView>
          
          <MotiView
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 600, delay: 200 }}
          >
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>Sign in to continue</Text>
          </MotiView>

          <View style={styles.form}>
            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 300 }}
              style={styles.inputContainer}
            >
              <HapticButton
                title="Continue with Google"
                onPress={handleGoogleLogin}
                loading={googleLoading}
                disabled={loading || googleLoading}
                size="lg"
                variant="secondary"
                icon={
                  <Text style={{ fontSize: 18, marginRight: 8 }}>G</Text>
                }
              />
            </MotiView>

            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ type: 'timing', duration: 500, delay: 350 }}
              style={{ alignItems: 'center', marginVertical: rvs(16) }}
            >
              <Text style={[styles.linkText, { color: theme.colors.textSecondary }]}>Or</Text>
            </MotiView>

            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 400 }}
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
              transition={{ type: 'timing', duration: 500, delay: 500 }}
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
              transition={{ type: 'timing', duration: 500, delay: 600 }}
            >
              <HapticButton
                title="Sign In"
                onPress={handleLogin}
                loading={loading}
                disabled={loading}
                size="lg"
              />
            </MotiView>

            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ type: 'timing', duration: 500, delay: 700 }}
            >
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => navigation.navigate('Signup')}
              >
                <Text style={[styles.linkText, { color: theme.colors.primary }]}>Don't have an account? Sign up</Text>
              </TouchableOpacity>
            </MotiView>

            <MotiView
              from={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ type: 'timing', duration: 500, delay: 800 }}
            >
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => navigation.navigate('AffiliateLogin')}
              >
                <Text style={[styles.linkText, { color: '#764ba2' }]}>Affiliate? Sign in here</Text>
              </TouchableOpacity>
            </MotiView>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}


