import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, useCallback, useRef } from 'react';
import * as Linking from 'expo-linking';
import { AuthProvider, useAuth } from './lib/auth/context';
import { NavigationContainer, DefaultTheme as NavDefaultTheme, DarkTheme as NavDarkTheme, NavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { 
  useFonts, 
  PlusJakartaSans_400Regular, 
  PlusJakartaSans_500Medium, 
  PlusJakartaSans_600SemiBold, 
  PlusJakartaSans_700Bold, 
  PlusJakartaSans_800ExtraBold 
} from '@expo-google-fonts/plus-jakarta-sans';
import LoginScreen from './screens/LoginScreen';
import SignupScreen from './screens/SignupScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import OnboardingFlow from './screens/onboarding/OnboardingFlow';
import AffiliateLoginScreen from './screens/AffiliateLoginScreen';
import FirstAnalysisGuideScreen from './screens/FirstAnalysisGuideScreen';
import FirstAnalysisCelebrationScreen from './screens/FirstAnalysisCelebrationScreen';
import DashboardScreen from './screens/DashboardScreen';
import AnalysesScreen from './screens/AnalysesScreen';
import RoutinesScreen from './screens/RoutinesScreen';
import HabitsScreen from './screens/HabitsScreen';
import ProfileScreen from './screens/ProfileScreen';
import PricingScreen from './screens/PricingScreen';
import AnalysisDetailScreen from './screens/AnalysisDetailScreen';
import AnalysisResultsScreen from './screens/AnalysisResultsScreen';
import CameraScreen from './app/camera/CameraScreen';
import AchievementsScreen from './screens/AchievementsScreen';
import DentistScreen from './screens/DentistScreen';
import ProductsScreen from './screens/ProductsScreen';
import LearnScreen from './screens/LearnScreen';
import ContentDetailScreen from './screens/ContentDetailScreen';
import NotificationSettingsScreen from './screens/NotificationSettingsScreen';
import ProgressScreen from './screens/ProgressScreen';
import AffiliateDashboardScreen from './screens/AffiliateDashboardScreen';
import RoutineCustomizationScreen from './screens/RoutineCustomizationScreen';
import { Home, BarChart3, Calendar, User, CheckSquare } from 'lucide-react-native';
import { View, ActivityIndicator, StyleSheet, useColorScheme, Platform } from 'react-native';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LightTheme, DarkTheme } from './lib/theme';
import { initializePushNotifications } from './lib/notifications/pushToken';
import { scheduleTaskNotifications } from './lib/notifications/scheduleNotifications';
import { useOnboardingProgress } from './lib/hooks/useOnboardingProgress';
import { 
  setupNotificationListeners, 
  cleanupNotificationListeners, 
  setNotificationNavigationRef,
  handleInitialNotification 
} from './lib/notifications/notificationHandler';
import { supabase } from './lib/supabase/client';

// Sentry is completely disabled in development builds to avoid constructor errors
// Only initialize in production builds (not dev builds or Expo Go)
// We use a function to prevent the require from being evaluated at module load time
const initSentry = () => {
  if (process.env.NODE_ENV === 'production' && !__DEV__) {
    try {
      // Use dynamic import to prevent bundling in development
      const Sentry = require('@sentry/react-native');
      Sentry.init({
        dsn: 'https://55a9153e7ec454a732af40b879665c60@o4510410685612032.ingest.us.sentry.io/4510410687184896',
        sendDefaultPii: true,
        enableLogs: true,
      });
      console.log('Sentry initialized in production mode');
    } catch (error) {
      console.error('Failed to initialize Sentry:', error);
    }
  } else {
    console.log('Sentry disabled in development mode');
  }
};

// Only call in production
if (process.env.NODE_ENV === 'production' && !__DEV__) {
  initSentry();
}

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="AffiliateLogin" component={AffiliateLoginScreen} />
    </Stack.Navigator>
  );
}

function MainTabs() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textSecondary,
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.card,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Analyses"
        component={AnalysesScreen}
        options={{
          tabBarIcon: ({ color, size }) => <BarChart3 size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Routines"
        component={RoutinesScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Calendar size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Habits"
        component={HabitsScreen}
        options={{
          tabBarIcon: ({ color, size }) => <CheckSquare size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

function MainStack() {
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: theme.colors.card,
        },
        headerTintColor: theme.colors.text,
        contentStyle: {
          backgroundColor: theme.colors.background,
        },
      }}
    >
      <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen
        name="Camera"
        component={CameraScreen}
        options={{ title: 'Take Photo', presentation: 'modal', headerShown: false }}
      />
      <Stack.Screen
        name="AnalysisDetail"
        component={AnalysisDetailScreen}
        options={{ title: 'Analysis Details' }}
      />
      <Stack.Screen
        name="AnalysisResults"
        component={AnalysisResultsScreen}
        options={{ title: 'Full Analysis' }}
      />
      <Stack.Screen
        name="FirstAnalysisCelebration"
        component={FirstAnalysisCelebrationScreen}
        options={{ title: 'Congratulations!', headerShown: false }}
      />
      <Stack.Screen
        name="Pricing"
        component={PricingScreen}
        options={{ title: 'Pricing' }}
      />
      <Stack.Screen
        name="Achievements"
        component={AchievementsScreen}
        options={{ title: 'Achievements' }}
      />
      <Stack.Screen
        name="Dentist"
        component={DentistScreen}
        options={{ title: 'Dentist Integration' }}
      />
      <Stack.Screen
        name="Products"
        component={ProductsScreen}
        options={{ title: 'Product Recommendations' }}
      />
      <Stack.Screen
        name="Learn"
        component={LearnScreen}
        options={{ title: 'Educational Content' }}
      />
      <Stack.Screen
        name="ContentDetail"
        component={ContentDetailScreen}
        options={{ title: 'Content Detail' }}
      />
      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
        options={{ title: 'Notification Settings' }}
      />
      <Stack.Screen
        name="Progress"
        component={ProgressScreen}
        options={{ title: 'Progress & Analytics' }}
      />
      <Stack.Screen
        name="AffiliateDashboard"
        component={AffiliateDashboardScreen}
        options={{ title: 'Affiliate Dashboard' }}
      />
      <Stack.Screen
        name="RoutineCustomization"
        component={RoutineCustomizationScreen}
        options={{ title: 'Customize Routine' }}
      />
    </Stack.Navigator>
  );
}

function RootNavigator() {
  const { user, loading, isAnonymous } = useAuth();
  const colorScheme = useColorScheme();
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null);
  const [firstAnalysisCompleted, setFirstAnalysisCompleted] = useState<boolean | null>(null);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [checkingFirstAnalysis, setCheckingFirstAnalysis] = useState(true);

  // Track if Realtime has successfully set values (to prevent polling from overriding)
  const realtimeValuesSet = useRef({ onboarding: false, firstAnalysis: false });

  // Check local onboarding progress for anonymous users
  const { isComplete: localOnboardingComplete, loading: localProgressLoading } = useOnboardingProgress();

  // Check onboarding status when user is available
  const checkOnboarding = useCallback(async () => {
    console.log('🔍 [RootNavigator] checkOnboarding called');
    console.log('👤 [RootNavigator] User:', { id: user?.id, email: user?.email });
    
    if (!user) {
      console.log('⚠️ [RootNavigator] No user, clearing onboarding state');
      setOnboardingCompleted(null);
      setCheckingOnboarding(false);
      realtimeValuesSet.current = { onboarding: false, firstAnalysis: false };
      return;
    }

    try {
      console.log('📊 [RootNavigator] Querying profiles table for user:', user.id);
      const { data: rawData, error } = await supabase
        .from('profiles')
        .select('onboarding_completed, first_analysis_completed')
        .eq('id', user.id)
        .single();
      
      // BUGFIX: Handle case where .single() returns an array instead of object
      const data = Array.isArray(rawData) ? rawData[0] : rawData;

      if (error) {
        console.error('❌ [RootNavigator] Error checking onboarding status:', {
          code: error.code,
          message: error.message,
          details: error.details,
        });
        // If profile doesn't exist yet, assume onboarding not completed
        // But don't override if Realtime has already set the value
        if (!realtimeValuesSet.current.onboarding) {
          console.log('⚠️ [RootNavigator] Setting default values (false, false)');
          setOnboardingCompleted(false);
          setFirstAnalysisCompleted(false);
        } else {
          console.log('ℹ️ [RootNavigator] Keeping Realtime values, not overriding with defaults');
        }
      } else {
        console.log('✅ [RootNavigator] Profile data retrieved:', {
          onboarding_completed: data?.onboarding_completed,
          onboarding_completed_type: typeof data?.onboarding_completed,
          onboarding_completed_isNull: data?.onboarding_completed === null,
          onboarding_completed_isUndefined: data?.onboarding_completed === undefined,
          first_analysis_completed: data?.first_analysis_completed,
          first_analysis_completed_type: typeof data?.first_analysis_completed,
        });
        console.log('📦 [RootNavigator] FULL data object:', JSON.stringify(data, null, 2));
        
        // FIXED: Properly handle null/undefined vs explicit boolean values
        // - true = completed (allow through)
        // - false = not completed (show onboarding)  
        // - null/undefined = not completed (show onboarding) - this is the default for new users
        // The verification step in OnboardingScreen ensures the value is ALWAYS true after completing
        const pollingOnboarding = data?.onboarding_completed === true;
        const pollingFirstAnalysis = data?.first_analysis_completed === true;
        
        console.log('🔍 [RootNavigator] Interpreted values:', {
          pollingOnboarding,
          pollingFirstAnalysis,
          reasoning: `onboarding: ${data?.onboarding_completed} (${typeof data?.onboarding_completed}) -> ${pollingOnboarding}, firstAnalysis: ${data?.first_analysis_completed} -> ${pollingFirstAnalysis}`,
        });
        
        // Only update if Realtime hasn't set this value, OR if polling has valid data
        if (!realtimeValuesSet.current.onboarding || data?.onboarding_completed !== undefined) {
          setOnboardingCompleted(pollingOnboarding);
          console.log('📊 [RootNavigator] Set onboarding_completed from polling:', pollingOnboarding);
        } else {
          console.log('⏭️ [RootNavigator] Skipping onboarding update (Realtime value preserved)');
        }
        
        if (!realtimeValuesSet.current.firstAnalysis || data?.first_analysis_completed !== undefined) {
          setFirstAnalysisCompleted(pollingFirstAnalysis);
          console.log('📊 [RootNavigator] Set first_analysis_completed from polling:', pollingFirstAnalysis);
        } else {
          console.log('⏭️ [RootNavigator] Skipping first_analysis update (Realtime value preserved)');
        }
        
        console.log('🧭 [RootNavigator] Navigation decision:', {
          onboarding_completed: pollingOnboarding,
          first_analysis_completed: pollingFirstAnalysis,
          nextScreen: !pollingOnboarding 
            ? 'OnboardingScreen' 
            : !pollingFirstAnalysis 
            ? 'FirstAnalysisGuide' 
            : 'MainStack',
        });
      }
    } catch (error) {
      console.error('❌ [RootNavigator] Exception in checkOnboarding:', error);
      // Only set defaults if Realtime hasn't set values
      if (!realtimeValuesSet.current.onboarding) {
        setOnboardingCompleted(false);
        setFirstAnalysisCompleted(false);
      }
    } finally {
      setCheckingOnboarding(false);
      setCheckingFirstAnalysis(false);
      console.log('✅ [RootNavigator] checkOnboarding complete');
    }
  }, [user]);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        // If no user, immediately set checking states to false
        setCheckingOnboarding(false);
        setCheckingFirstAnalysis(false);
        setOnboardingCompleted(null);
        setFirstAnalysisCompleted(null);
      } else {
      checkOnboarding();
      }
    }
  }, [user, loading, checkOnboarding]);

  // Listen for profile changes to detect when onboarding is completed
  // Realtime is now ENABLED on the profiles table
  // This listener will receive UPDATE events when profile changes
  useEffect(() => {
    if (!user) {
      console.log('⚠️ [RootNavigator] Realtime: No user, skipping subscription');
      return;
    }

    console.log('📡 [RootNavigator] Realtime: Setting up subscription for user:', user.id);
    console.log('✅ [RootNavigator] Realtime: Realtime is ENABLED on profiles table');

    // Use a unique channel name per user to avoid conflicts
    const channelName = `profile-changes-${user.id}`;
    
    // Remove any existing channel with the same name first
    supabase.removeChannel(supabase.channel(channelName));

    const channel = supabase
      .channel(channelName, {
        config: {
          broadcast: { self: false },
          presence: { key: user.id },
        },
      })
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`,
        },
        (payload) => {
          console.log('🔔 [RootNavigator] Realtime: Received UPDATE event!', {
            old: payload.old,
            new: payload.new,
          });
          
          if (payload.new) {
            if ('onboarding_completed' in payload.new) {
              console.log('✅ [RootNavigator] Realtime: Setting onboarding_completed to:', payload.new.onboarding_completed);
              setOnboardingCompleted(payload.new.onboarding_completed as boolean);
              realtimeValuesSet.current.onboarding = true;
            }
            if ('first_analysis_completed' in payload.new) {
              console.log('✅ [RootNavigator] Realtime: Setting first_analysis_completed to:', payload.new.first_analysis_completed);
              setFirstAnalysisCompleted(payload.new.first_analysis_completed as boolean);
              realtimeValuesSet.current.firstAnalysis = true;
            }
          }
        }
      )
      .subscribe((status, err) => {
        console.log('📡 [RootNavigator] Realtime: Subscription status:', status);
        if (err) {
          console.error('❌ [RootNavigator] Realtime: Subscription error:', err);
          // Don't show error to user - polling will handle it as fallback
        }
        if (status === 'SUBSCRIBED') {
          console.log('✅ [RootNavigator] Realtime: Successfully subscribed to', channelName);
        } else if (status === 'CHANNEL_ERROR') {
          console.warn('⚠️ [RootNavigator] Realtime: Channel error - will use polling fallback. Error:', err);
          // Realtime failed, but polling will handle updates as fallback
        } else if (status === 'TIMED_OUT') {
          console.warn('⚠️ [RootNavigator] Realtime: Connection timed out - will use polling fallback');
        } else if (status === 'CLOSED') {
          console.warn('⚠️ [RootNavigator] Realtime: Connection closed - will use polling fallback');
        }
      });

    return () => {
      console.log('🔌 [RootNavigator] Realtime: Unsubscribing from', channelName);
      try {
      supabase.removeChannel(channel);
      } catch (error) {
        console.warn('⚠️ [RootNavigator] Realtime: Error removing channel:', error);
      }
    };
  }, [user]);

  // Periodically check onboarding status as a fallback (in case realtime is delayed)
  // Polling will STOP once Realtime has set the values (prevents conflict)
  useEffect(() => {
    if (!user || (onboardingCompleted && firstAnalysisCompleted)) {
      if (onboardingCompleted && firstAnalysisCompleted) {
        console.log('✅ [RootNavigator] Polling: Both onboarding and first analysis completed, stopping polling');
      }
      return;
    }

    // Stop polling if Realtime has already set the values
    if (realtimeValuesSet.current.onboarding && realtimeValuesSet.current.firstAnalysis) {
      console.log('✅ [RootNavigator] Polling: Realtime has set values, no need for polling');
      return;
    }

    // Stop polling if user is on FirstAnalysisGuide (they're actively doing the analysis)
    // Only poll if we're waiting for onboarding to complete
    if (onboardingCompleted && !firstAnalysisCompleted) {
      console.log('⏸️ [RootNavigator] Polling: User is on FirstAnalysisGuide, reducing polling frequency');
      // Use a longer interval when user is on FirstAnalysisGuide (they're actively working)
      const interval = setInterval(() => {
        if (realtimeValuesSet.current.onboarding && realtimeValuesSet.current.firstAnalysis) {
          console.log('✅ [RootNavigator] Polling: Realtime has set values during polling, stopping');
          clearInterval(interval);
          return;
        }
        // Only check occasionally while user is doing analysis
        checkOnboarding();
      }, 5000); // Check every 5 seconds when user is on FirstAnalysisGuide

      return () => {
        console.log('🔌 [RootNavigator] Polling: Stopping FirstAnalysisGuide polling');
        clearInterval(interval);
      };
    }

    console.log('⏰ [RootNavigator] Polling: Starting periodic checks every 3 seconds');
    console.log('📊 [RootNavigator] Polling: Current state:', { onboardingCompleted, firstAnalysisCompleted });
    console.log('📊 [RootNavigator] Polling: Realtime flags:', realtimeValuesSet.current);
    
    const interval = setInterval(() => {
      // Double-check before each poll - stop if Realtime has set values
      if (realtimeValuesSet.current.onboarding && realtimeValuesSet.current.firstAnalysis) {
        console.log('✅ [RootNavigator] Polling: Realtime has set values during polling, stopping');
        clearInterval(interval);
        return;
      }
      // Only log occasionally to reduce console spam
      checkOnboarding();
    }, 3000); // Check every 3 seconds (reduced from 1 second for better performance)

    return () => {
      console.log('🔌 [RootNavigator] Polling: Stopping periodic checks');
      clearInterval(interval);
    };
  }, [user, onboardingCompleted, firstAnalysisCompleted, checkOnboarding]);

  // Initialize push notifications and schedule task reminders when user logs in
  useEffect(() => {
    if (user && !loading && onboardingCompleted && firstAnalysisCompleted) {
      initializePushNotifications(user.id)
        .then(() => {
          // Schedule task notifications after push token is registered
          return scheduleTaskNotifications(user.id);
        })
        .catch((error) => {
        console.error('Failed to initialize push notifications:', error);
      });
    }
  }, [user, loading, onboardingCompleted, firstAnalysisCompleted]);

  // Navigation ref for notification handling
  // IMPORTANT: These hooks MUST be before any early returns to follow Rules of Hooks
  const navigationRef = useRef<NavigationContainerRef<any>>(null);
  
  // Set up notification listeners on mount
  useEffect(() => {
    setupNotificationListeners();
    
    return () => {
      cleanupNotificationListeners();
    };
  }, []);
  
  const handleDeepLink = useCallback(async (url: string) => {
    try {
      const parsed = Linking.parse(url);
      const params: Record<string, string> = {};

      // Collect query params
      if (parsed.queryParams) {
        Object.entries(parsed.queryParams).forEach(([key, value]) => {
          if (typeof value === 'string') {
            params[key] = value;
          }
        });
      }

      // Collect fragment params (Supabase uses hash fragments for tokens)
      const hash = url.split('#')[1];
      if (hash) {
        hash.split('&').forEach((part: string) => {
          if (!part) return;
          const [key, value] = part.split('=');
          if (key) {
            params[key] = decodeURIComponent(value ?? '');
          }
        });
      }

      const accessToken = params['access_token'];
      const refreshToken = params['refresh_token'];
      const code = params['code'];
      const referralCode = params['ref'];

      // Handle referral code from affiliate links
      if (referralCode) {
        console.log('🔗 [DeepLink] Found referral code:', referralCode);
        const { storeReferralCode } = await import('./lib/utils/referral-storage');
        await storeReferralCode(referralCode);
      }

      // Handle OAuth tokens (from hash fragments)
      if (accessToken && refreshToken) {
        console.log('🔑 [DeepLink] Setting session from OAuth tokens');
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (error) {
          console.error('❌ [DeepLink] Failed to set session from tokens:', error);
        } else {
          console.log('✅ [DeepLink] Session set from OAuth tokens');
        }
      } 
      // Handle OAuth code (from query parameters)
      else if (code) {
        console.log('🔑 [DeepLink] Exchanging OAuth code for session');
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        
        if (error) {
          console.error('❌ [DeepLink] Failed to exchange code for session:', error);
        } else {
          console.log('✅ [DeepLink] Session set from OAuth code');
        }
      } 
      else if (!referralCode) {
        console.log('ℹ️ [DeepLink] No tokens, code, or referral code found in URL');
      }
    } catch (error) {
      console.error('❌ [DeepLink] Error handling deep link:', error);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        await handleDeepLink(initialUrl);
      }
    };

    init();

    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleDeepLink(url);
    });

    return () => {
      subscription.remove();
    };
  }, [handleDeepLink]);

  // Handle navigation ref and initial notification
  const onNavigationReady = useCallback(() => {
    if (navigationRef.current) {
      setNotificationNavigationRef(navigationRef.current);
      // Check if app was opened from a notification
      handleInitialNotification();
    }
  }, []);

  if (loading || checkingOnboarding || checkingFirstAnalysis || localProgressLoading) {
    console.log('⏳ [RootNavigator] Render: Showing loading screen', {
      loading,
      checkingOnboarding,
      checkingFirstAnalysis,
      localProgressLoading,
    });
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colorScheme === 'dark' ? '#000' : '#fff' }]}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  // Navigation decision tree:
  // 1. No user AND local onboarding incomplete -> OnboardingFlow (will create anonymous)
  // 2. Anonymous user AND local onboarding incomplete -> OnboardingFlow (continue)
  // 3. Anonymous user AND local onboarding complete -> MainStack (anonymous usage)
  // 4. Permanent user AND server onboarding incomplete -> Original OnboardingScreen
  // 5. Permanent user AND server onboarding complete -> MainStack (or FirstAnalysisGuide)

  // Determine navigation path
  let navigationPath: 'auth' | 'new_onboarding' | 'old_onboarding' | 'first_analysis' | 'main';

  if (!user) {
    // No user at all -> Check if local onboarding was completed (resume anonymous session)
    // or start fresh onboarding
    if (localOnboardingComplete) {
      // User completed anonymous onboarding but session expired - go to auth
      navigationPath = 'auth';
    } else {
      // Brand new user - start anonymous onboarding
      navigationPath = 'new_onboarding';
    }
  } else if (isAnonymous) {
    // Anonymous user exists
    if (localOnboardingComplete) {
      // Anonymous user finished onboarding - allow main app usage
      navigationPath = 'main';
    } else {
      // Anonymous user mid-onboarding - continue flow
      navigationPath = 'new_onboarding';
    }
  } else {
    // Permanent user - use server-side onboarding status
    if (!onboardingCompleted) {
      navigationPath = 'old_onboarding';
    } else if (!firstAnalysisCompleted) {
      navigationPath = 'first_analysis';
    } else {
      navigationPath = 'main';
    }
  }

  console.log('🎯 [RootNavigator] Render: Navigation decision:', {
    user: !!user,
    isAnonymous,
    onboardingCompleted,
    firstAnalysisCompleted,
    localOnboardingComplete,
    navigationPath,
  });

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={colorScheme === 'dark' ? NavDarkTheme : NavDefaultTheme}
      onReady={onNavigationReady}
    >
      {navigationPath === 'auth' && <AuthStack />}

      {navigationPath === 'new_onboarding' && (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="OnboardingFlow">
            {(props) => (
              <OnboardingFlow
                {...props}
                initialUser={user}
                onComplete={() => {
                  // After onboarding complete, just navigate to main
                  // The local progress state will handle the routing
                }}
              />
            )}
          </Stack.Screen>
          <Stack.Screen
            name="Camera"
            component={CameraScreen}
            options={{ title: 'Take Photo', presentation: 'modal', headerShown: false }}
          />
        </Stack.Navigator>
      )}

      {navigationPath === 'old_onboarding' && (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        </Stack.Navigator>
      )}

      {navigationPath === 'first_analysis' && (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="FirstAnalysisGuide" component={FirstAnalysisGuideScreen} />
          <Stack.Screen
            name="Camera"
            component={CameraScreen}
            options={{ title: 'Take Photo', presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="FirstAnalysisCelebration"
            component={FirstAnalysisCelebrationScreen}
            options={{ title: 'Congratulations!', headerShown: false }}
          />
        </Stack.Navigator>
      )}

      {navigationPath === 'main' && <MainStack />}
    </NavigationContainer>
  );
}

function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  
  // Track session sync completion on web (must complete before AuthProvider renders)
  const [sessionSynced, setSessionSynced] = useState(Platform.OS !== 'web');

  // Sync session from cookies on web platform BEFORE AuthProvider renders
  useEffect(() => {
    if (Platform.OS === 'web' && fontsLoaded && !sessionSynced) {
      if (__DEV__) {
        console.log('[App] Starting session sync before AuthProvider renders');
      }
      
      // Import and run session sync, properly awaiting completion
      (async () => {
        try {
          const { syncSessionFromCookies } = await import('./lib/auth/syncSession');
          const synced = await syncSessionFromCookies();
          if (__DEV__) {
            console.log('[App] Session sync completed:', synced);
          }
          // Only mark as synced after promise resolves
          setSessionSynced(true);
        } catch (error) {
          console.error('[App] Error syncing session:', error);
          // Still mark as synced to avoid blocking the app
          setSessionSynced(true);
        }
      })();
    }
  }, [fontsLoaded, sessionSynced]);

  // Don't render AuthProvider until fonts are loaded and (on web) session is synced
  if (!fontsLoaded || !sessionSynced) {
    return null; 
  }

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style={Platform.OS === 'ios' ? 'dark' : 'auto'} />
          <RootNavigator />
        </AuthProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

// Only wrap with Sentry in production builds (not development/Expo Go)
// Sentry.wrap causes "constructor is not callable" errors in Expo Go
// because Sentry's native modules aren't available
export default App;

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});
