import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from './lib/auth/context';
import { NavigationContainer, DefaultTheme as NavDefaultTheme, DarkTheme as NavDarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import LoginScreen from './screens/LoginScreen';
import SignupScreen from './screens/SignupScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import DashboardScreen from './screens/DashboardScreen';
import AnalysesScreen from './screens/AnalysesScreen';
import RoutinesScreen from './screens/RoutinesScreen';
import ProfileScreen from './screens/ProfileScreen';
import SubscriptionScreen from './screens/SubscriptionScreen';
import PricingScreen from './screens/PricingScreen';
import AnalysisDetailScreen from './screens/AnalysisDetailScreen';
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
import { Home, BarChart3, Calendar, User } from 'lucide-react-native';
import { View, ActivityIndicator, StyleSheet, useColorScheme, Platform } from 'react-native';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LightTheme, DarkTheme } from './lib/theme';
import { initializePushNotifications } from './lib/notifications/pushToken';
import { scheduleTaskNotifications } from './lib/notifications/scheduleNotifications';
import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: 'https://55a9153e7ec454a732af40b879665c60@o4510410685612032.ingest.us.sentry.io/4510410687184896',

  // Adds more context data to events (IP address, cookies, user, etc.)
  // For more information, visit: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
  sendDefaultPii: true,

  // Enable Logs
  enableLogs: true,

  // Configure Session Replay
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1,
  integrations: [Sentry.mobileReplayIntegration(), Sentry.feedbackIntegration()],

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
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
        name="Subscription"
        component={SubscriptionScreen}
        options={{ title: 'Subscription' }}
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
  const { user, loading } = useAuth();
  const colorScheme = useColorScheme();

  // Initialize push notifications and schedule task reminders when user logs in
  useEffect(() => {
    if (user && !loading) {
      initializePushNotifications(user.id)
        .then(() => {
          // Schedule task notifications after push token is registered
          return scheduleTaskNotifications(user.id);
        })
        .catch((error) => {
        console.error('Failed to initialize push notifications:', error);
      });
    }
  }, [user, loading]);

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colorScheme === 'dark' ? '#000' : '#fff' }]}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  return (
    <NavigationContainer theme={colorScheme === 'dark' ? NavDarkTheme : NavDefaultTheme}>
      {user ? <MainStack /> : <AuthStack />}
    </NavigationContainer>
  );
}

export default Sentry.wrap(function App() {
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
});

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});