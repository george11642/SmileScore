import React, { useState, useEffect } from 'react';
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
import { useAuth } from '../lib/auth/context';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import {
  initializeRevenueCat,
  getOfferings,
  purchasePackage,
  syncSubscriptionToBackend,
} from '../lib/revenuecat/client';
import type { PurchasesOffering, PurchasesPackage } from 'react-native-purchases';

export default function PricingScreen({ navigation }: any) {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState<string | null>(null);
  const [offerings, setOfferings] = useState<PurchasesOffering | null>(null);
  const [initialized, setInitialized] = useState(false);

  // Initialize RevenueCat on mount
  useEffect(() => {
    const initRevenueCat = async () => {
      if (Platform.OS === 'web') {
        // Web uses Stripe, skip RevenueCat initialization
        setInitialized(true);
        return;
      }

      try {
        if (user?.id) {
          await initializeRevenueCat(user.id);
        } else {
          await initializeRevenueCat();
        }
        
        const currentOfferings = await getOfferings();
        setOfferings(currentOfferings);
        setInitialized(true);
      } catch (error: any) {
        console.error('Failed to initialize RevenueCat:', error);
        Alert.alert('Error', 'Failed to load subscription options. Please try again later.');
      }
    };

    initRevenueCat();
  }, [user]);

  // Get package identifier based on tier and billing period
  const getPackageIdentifier = (tier: 'essential' | 'pro', period: 'monthly' | 'yearly'): string => {
    return `${tier}_${period}`;
  };

  // Get package from offerings
  const getPackageForTier = (tier: 'essential' | 'pro'): PurchasesPackage | null => {
    if (!offerings) return null;
    
    const identifier = getPackageIdentifier(tier, billingPeriod);
    return offerings.availablePackages.find(pkg => pkg.identifier === identifier) || null;
  };

  // Get display price from package
  const getDisplayPrice = (tier: 'essential' | 'pro'): string => {
    const pkg = getPackageForTier(tier);
    if (pkg?.product?.priceString) {
      return pkg.product.priceString;
    }
    // Fallback prices
    if (tier === 'essential') {
      return billingPeriod === 'monthly' ? '$9.99' : '$99.99';
    } else {
      return billingPeriod === 'monthly' ? '$19.99' : '$199.99';
    }
  };

  const handleSubscribe = async (tier: 'essential' | 'pro') => {
    if (!user) {
      Alert.alert('Sign In Required', 'Please sign in to subscribe');
      navigation.navigate('Login');
      return;
    }

    // Web platform uses Stripe Checkout
    if (Platform.OS === 'web') {
      Alert.alert('Info', 'Web subscriptions are handled through Stripe Checkout. Please use the web app.');
      return;
    }

    if (!initialized || !offerings) {
      Alert.alert('Error', 'Subscription options are still loading. Please try again in a moment.');
      return;
    }

    setLoading(tier);
    try {
      const packageToPurchase = getPackageForTier(tier);
      
      if (!packageToPurchase) {
        throw new Error(`Subscription package not found for ${tier} ${billingPeriod}`);
      }

      // Check for referral code in navigation params or URL
      const referralCode = navigation.getState()?.routes?.find((r: any) => r.params?.referralCode)?.params?.referralCode;

      // Purchase the package
      const customerInfo = await purchasePackage(packageToPurchase, referralCode);

      // Sync subscription to backend
      await syncSubscriptionToBackend(customerInfo);

      Alert.alert(
        'Success',
        `You've successfully subscribed to the ${tier} plan!`,
        [
          {
            text: 'OK',
            onPress: () => {
              navigation.goBack();
              navigation.navigate('Subscription');
            },
          },
        ]
      );
    } catch (error: any) {
      let errorMessage = 'Failed to complete purchase. Please try again.';
      
      if (error.message === 'Purchase was cancelled') {
        // User cancelled - don't show error
        setLoading(null);
        return;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(null);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Choose Your Plan</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>Improve your oral hygiene with AI-powered guidance</Text>

        <View style={[styles.billingToggle, { backgroundColor: theme.colors.card }]}>
          <TouchableOpacity
            style={[styles.toggleButton, billingPeriod === 'monthly' && { backgroundColor: theme.colors.primary }]}
            onPress={() => setBillingPeriod('monthly')}
          >
            <Text
              style={[
                styles.toggleButtonText,
                { color: billingPeriod === 'monthly' ? '#fff' : theme.colors.textSecondary },
              ]}
            >
              Monthly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleButton, billingPeriod === 'yearly' && { backgroundColor: theme.colors.primary }]}
            onPress={() => setBillingPeriod('yearly')}
          >
            <Text
              style={[
                styles.toggleButtonText,
                { color: billingPeriod === 'yearly' ? '#fff' : theme.colors.textSecondary },
              ]}
            >
              Yearly
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.plansContainer}>
          {/* Essential Plan */}
          <View style={[styles.planCard, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.planName, { color: theme.colors.text }]}>Essential</Text>
            <View style={styles.priceContainer}>
              <Text style={[styles.price, { color: theme.colors.text }]}>{getDisplayPrice('essential')}</Text>
              <Text style={[styles.pricePeriod, { color: theme.colors.textSecondary }]}>/{billingPeriod === 'monthly' ? 'month' : 'year'}</Text>
            </View>
            <View style={styles.featuresList}>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Limited AI analyses per month</Text>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Standard routines and habit tracking</Text>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Basic charts and score history</Text>
            </View>
            <TouchableOpacity
              style={[styles.subscribeButton, { backgroundColor: theme.colors.primary }, (loading !== null || !initialized) && styles.buttonDisabled]}
              onPress={() => handleSubscribe('essential')}
              disabled={loading !== null || !initialized}
            >
              {loading === 'essential' ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.subscribeButtonText}>Get Started</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Pro Plan */}
          <View style={[styles.planCard, styles.proPlanCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.primary }]}>
            <View style={[styles.popularBadge, { backgroundColor: theme.colors.primary }]}>
              <Text style={styles.popularText}>POPULAR</Text>
            </View>
            <Text style={[styles.planName, { color: theme.colors.text }]}>Pro</Text>
            <View style={styles.priceContainer}>
              <Text style={[styles.price, { color: theme.colors.text }]}>{getDisplayPrice('pro')}</Text>
              <Text style={[styles.pricePeriod, { color: theme.colors.textSecondary }]}>/{billingPeriod === 'monthly' ? 'month' : 'year'}</Text>
            </View>
            <View style={styles.featuresList}>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Unlimited AI analyses (fair use)</Text>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Advanced AI recommendations</Text>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Personalized routine tuning</Text>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Detailed analytics and comparisons</Text>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Enhanced share cards</Text>
              <Text style={[styles.feature, { color: theme.colors.text }]}>✓ Priority support</Text>
            </View>
            <TouchableOpacity
              style={[styles.subscribeButton, { backgroundColor: theme.colors.primary }, (loading !== null || !initialized) && styles.buttonDisabled]}
              onPress={() => handleSubscribe('pro')}
              disabled={loading !== null || !initialized}
            >
              {loading === 'pro' ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.subscribeButtonText}>Get Started</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.disclaimer, { backgroundColor: theme.colors.accent + '20', borderColor: theme.colors.accent }]}>
          <Text style={[styles.disclaimerText, { color: theme.colors.accent }]}>
            SmileScore is not a replacement for professional dental care. This service does not
            provide medical advice, diagnosis, or treatment.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
  },
  billingToggle: {
    flexDirection: 'row',
    borderRadius: 8,
    padding: 4,
    marginBottom: 24,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 6,
  },
  toggleButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  plansContainer: {
    gap: 16,
  },
  planCard: {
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
  proPlanCard: {
    borderWidth: 2,
  },
  popularBadge: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 12,
  },
  popularText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  planName: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: 20,
  },
  price: {
    fontSize: 36,
    fontWeight: 'bold',
  },
  pricePeriod: {
    fontSize: 16,
    marginLeft: 4,
  },
  featuresList: {
    marginBottom: 24,
    gap: 8,
  },
  feature: {
    fontSize: 14,
    lineHeight: 20,
  },
  subscribeButton: {
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  proButton: {
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  subscribeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  disclaimer: {
    marginTop: 24,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  disclaimerText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
});

