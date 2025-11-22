import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { handleError } from '../utils/errorHandler';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import {
  initializeRevenueCat,
  getCustomerInfo,
  restorePurchases,
  hasActiveSubscription,
  getSubscriptionTier,
  syncSubscriptionToBackend,
} from '../lib/revenuecat/client';

type Subscription = {
  tier: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

export default function SubscriptionScreen({ navigation }: any) {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadSubscription();
    }
  }, [user]);

  // Refresh when screen comes into focus (e.g., after checkout)
  useFocusEffect(
    React.useCallback(() => {
      if (user) {
        loadSubscription();
      }
    }, [user])
  );

  const loadSubscription = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // For web, use Supabase query (Stripe)
      if (Platform.OS === 'web') {
        const { data } = await supabase
          .from('subscriptions')
          .select('tier, status, current_period_end, cancel_at_period_end')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .single();

        if (data) {
          setSubscription(data);
        }
        setLoading(false);
        return;
      }

      // For mobile, initialize RevenueCat and get customer info
      try {
        await initializeRevenueCat(user.id);
        const customerInfo = await getCustomerInfo();

        if (customerInfo && hasActiveSubscription(customerInfo)) {
          const tier = getSubscriptionTier(customerInfo);
          const activeEntitlement = Object.values(customerInfo.entitlements.active)[0];
          
          if (tier && activeEntitlement) {
            // Sync to backend
            await syncSubscriptionToBackend(customerInfo);

            // Also check Supabase for period end date
            const { data: subData } = await supabase
              .from('subscriptions')
              .select('current_period_end, cancel_at_period_end')
              .eq('user_id', user.id)
              .eq('payment_provider', 'revenuecat')
              .eq('status', 'active')
              .single();

            setSubscription({
              tier,
              status: 'active',
              current_period_end: subData?.current_period_end || activeEntitlement.expirationDate || null,
              cancel_at_period_end: subData?.cancel_at_period_end || false,
            });
          }
        } else {
          // Check Supabase as fallback
          const { data } = await supabase
            .from('subscriptions')
            .select('tier, status, current_period_end, cancel_at_period_end')
            .eq('user_id', user.id)
            .eq('status', 'active')
            .single();

          if (data) {
            setSubscription(data);
          }
        }
      } catch (rcError) {
        console.error('Error loading RevenueCat subscription:', rcError);
        // Fallback to Supabase query
        const { data } = await supabase
          .from('subscriptions')
          .select('tier, status, current_period_end, cancel_at_period_end')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .single();

        if (data) {
          setSubscription(data);
        }
      }
    } catch (error) {
      console.error('Error loading subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleManageSubscription = async () => {
    if (Platform.OS === 'web') {
      // Web uses Stripe portal - redirect to web app subscription page
      const apiUrl = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:3000';
      if (typeof window !== 'undefined') {
        window.location.href = `${apiUrl}/dashboard/subscription`;
      }
      return;
    }

    // Mobile: Open native subscription management
    Alert.alert(
      'Manage Subscription',
      'To manage your subscription, please use your device\'s App Store or Play Store settings.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Store',
          onPress: () => {
            // iOS: Settings > [Your Name] > Subscriptions
            // Android: Play Store > Subscriptions
            Alert.alert(
              'Instructions',
              Platform.OS === 'ios'
                ? 'Go to Settings > [Your Name] > Subscriptions to manage your subscription.'
                : 'Open Google Play Store > Menu > Subscriptions to manage your subscription.'
            );
          },
        },
      ]
    );
  };

  const handleRestorePurchases = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Info', 'Restore purchases is only available on mobile devices.');
      return;
    }

    setLoading(true);
    try {
      if (!user) {
        Alert.alert('Error', 'Please sign in to restore purchases');
        setLoading(false);
        return;
      }

      await initializeRevenueCat(user.id);
      const customerInfo = await restorePurchases();
      
      if (hasActiveSubscription(customerInfo)) {
        await syncSubscriptionToBackend(customerInfo);
        Alert.alert('Success', 'Purchases restored successfully!');
        loadSubscription();
      } else {
        Alert.alert('No Purchases Found', 'We couldn\'t find any active subscriptions to restore.');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to restore purchases. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = () => {
    navigation.navigate('Pricing');
  };

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Subscription</Text>

        {subscription ? (
          <View style={[styles.subscriptionCard, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.planBadge, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.planText}>{subscription.tier.toUpperCase()}</Text>
            </View>

            <View style={styles.infoSection}>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>Status:</Text>
                <Text style={[styles.infoValue, { color: theme.colors.text }]}>{subscription.status}</Text>
              </View>

              {subscription.current_period_end && (
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>Renews:</Text>
                  <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                    {new Date(subscription.current_period_end).toLocaleDateString()}
                  </Text>
                </View>
              )}

              {subscription.cancel_at_period_end && (
                <View style={[styles.warningBox, { backgroundColor: theme.colors.accent + '20', borderColor: theme.colors.accent }]}>
                  <Text style={[styles.warningText, { color: theme.colors.accent }]}>
                    Your subscription will cancel at the end of the current period.
                  </Text>
                </View>
              )}
            </View>

            <TouchableOpacity style={[styles.button, { backgroundColor: theme.colors.primary }]} onPress={handleManageSubscription}>
              <Text style={styles.buttonText}>Manage Subscription</Text>
            </TouchableOpacity>
            {Platform.OS !== 'web' && (
              <TouchableOpacity 
                style={[styles.button, styles.restoreButton, { backgroundColor: theme.colors.card, borderColor: theme.colors.primary }]} 
                onPress={handleRestorePurchases}
              >
                <Text style={[styles.buttonText, { color: theme.colors.primary }]}>Restore Purchases</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={[styles.noSubscriptionCard, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.noSubscriptionTitle, { color: theme.colors.text }]}>No Active Subscription</Text>
            <Text style={[styles.noSubscriptionText, { color: theme.colors.textSecondary }]}>
              Subscribe to unlock all SmileScore features and start tracking your oral hygiene
              journey.
            </Text>
            <TouchableOpacity style={[styles.button, { backgroundColor: theme.colors.primary }]} onPress={handleSubscribe}>
              <Text style={styles.buttonText}>View Plans</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  subscriptionCard: {
    borderRadius: 12,
    padding: 20,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    }),
  },
  planBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 20,
  },
  planText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  infoSection: {
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 16,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  warningBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  warningText: {
    fontSize: 14,
  },
  noSubscriptionCard: {
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    }),
  },
  noSubscriptionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 12,
  },
  noSubscriptionText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  button: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    width: '100%',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  restoreButton: {
    marginTop: 12,
    borderWidth: 1,
  },
});

