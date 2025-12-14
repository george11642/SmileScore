import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { GlassInput } from '../components/ui/GlassInput';
import { HapticButton } from '../components/ui/HapticButton';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { TrendingUp, DollarSign } from 'lucide-react-native';

export default function AffiliateLoginScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const { signIn, user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? DarkTheme : LightTheme;
  
  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }
  
  // Check if user is already authenticated and has subscription
  useEffect(() => {
    const checkAuthAndSubscription = async () => {
      if (user) {
        try {
          const { data, error } = await supabase
            .from('subscriptions')
            .select('id, status, current_period_end')
            .eq('user_id', user.id)
            .eq('status', 'active')
            .maybeSingle();

          if (error && error.code !== 'PGRST116') {
            console.warn('AffiliateLogin subscription check error:', error);
            setCheckingAuth(false);
            return;
          }

          // Check if subscription exists and hasn't expired
          let hasSubscription = !!data && data.status === 'active';
          if (hasSubscription && data.current_period_end) {
            const expirationDate = new Date(data.current_period_end);
            const now = new Date();
            if (expirationDate <= now) {
              // Subscription has expired
              hasSubscription = false;
            }
          }
          
          if (hasSubscription) {
            // User is authenticated and has subscription, navigate to affiliate dashboard
            navigation.replace('AffiliateDashboard');
          } else {
            // User is authenticated but no subscription
            setCheckingAuth(false);
          }
        } catch (error) {
          console.error('Error checking subscription:', error);
          setCheckingAuth(false);
        }
      } else {
        setCheckingAuth(false);
      }
    };

    checkAuthAndSubscription();
  }, [user, navigation]);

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
      iconContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: rvs(16),
        gap: rs(12),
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
      loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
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
      
      // After successful login, check subscription
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (currentUser) {
        const { data, error } = await supabase
          .from('subscriptions')
          .select('id, status, current_period_end')
          .eq('user_id', currentUser.id)
          .eq('status', 'active')
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          console.warn('Subscription check error:', error);
        }

        // Check if subscription exists and hasn't expired
        let hasSubscription = !!data && data.status === 'active';
        if (hasSubscription && data.current_period_end) {
          const expirationDate = new Date(data.current_period_end);
          const now = new Date();
          if (expirationDate <= now) {
            // Subscription has expired
            hasSubscription = false;
          }
        }
        
        if (hasSubscription) {
          // Navigate to affiliate dashboard
          navigation.replace('AffiliateDashboard');
        } else {
          Alert.alert(
            'Subscription Required',
            'You need an active subscription to access the affiliate dashboard. Please subscribe to continue.',
            [
              {
                text: 'Go to Pricing',
                onPress: () => navigation.navigate('Pricing'),
              },
              { text: 'OK' },
            ]
          );
        }
      }
    } catch (error: any) {
      Alert.alert('Login Failed', error.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color="#764ba2" />
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary, marginTop: 20 }]}>
          Checking authentication...
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <LinearGradient
        colors={isDark ? ['#1a0b2e', '#2d1b4e', '#1a0b2e'] : ['#faf5ff', '#e9d5ff', '#faf5ff']}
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
              <View style={styles.iconContainer}>
                <TrendingUp size={32} color="#764ba2" />
                <DollarSign size={32} color="#764ba2" />
              </View>
              <Text style={[styles.title, { color: '#764ba2' }]}>Affiliate Portal</Text>
            </Animated.View>
          </MotiView>
          
          <MotiView
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 600, delay: 200 }}
          >
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              Sign in to access your affiliate dashboard
            </Text>
          </MotiView>

          <View style={styles.form}>
            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 300 }}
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
              transition={{ type: 'timing', duration: 500, delay: 400 }}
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
              transition={{ type: 'timing', duration: 500, delay: 500 }}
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
              transition={{ type: 'timing', duration: 500, delay: 600 }}
            >
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => navigation.navigate('Login')}
              >
                <Text style={[styles.linkText, { color: '#764ba2' }]}>
                  Regular user? Sign in here
                </Text>
              </TouchableOpacity>
            </MotiView>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
