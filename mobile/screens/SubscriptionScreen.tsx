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
import * as WebBrowser from 'expo-web-browser';
import { handleError } from '../utils/errorHandler';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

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

    try {
      const { data } = await supabase
        .from('subscriptions')
        .select('tier, status, current_period_end, cancel_at_period_end')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      if (data) {
        setSubscription(data);
      }
    } catch (error) {
      console.error('Error loading subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleManageSubscription = async () => {
    try {
      const apiUrl = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/stripe/create-portal`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();
      if (data.url) {
        const result = await WebBrowser.openBrowserAsync(data.url);
        if (result.type === 'dismiss') {
          // Reload subscription after closing browser
          loadSubscription();
        }
      } else {
        Alert.alert('Error', 'Failed to open subscription management');
      }
    } catch (error: any) {
      handleError(error, 'handleManageSubscription');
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
});

