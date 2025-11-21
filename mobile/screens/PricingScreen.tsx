import React, { useState } from 'react';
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
import * as WebBrowser from 'expo-web-browser';

const PRICING = {
  essential: {
    monthly: {
      priceId: process.env.EXPO_PUBLIC_PRICE_ESSENTIAL_MONTHLY || 'price_1SUxZzGTPAW6nCkWIUFyB3Mh',
      price: '$9.99',
    },
    yearly: {
      priceId: process.env.EXPO_PUBLIC_PRICE_ESSENTIAL_YEARLY || 'price_1SUxa0GTPAW6nCkWnhZ7Z8bS',
      price: '$99.99',
    },
  },
  pro: {
    monthly: {
      priceId: process.env.EXPO_PUBLIC_PRICE_PRO_MONTHLY || 'price_1SUxa2GTPAW6nCkWMTInTgkw',
      price: '$19.99',
    },
    yearly: {
      priceId: process.env.EXPO_PUBLIC_PRICE_PRO_YEARLY || 'price_1SUxa2GTPAW6nCkW51rJ1aTi',
      price: '$199.99',
    },
  },
};

export default function PricingScreen({ navigation }: any) {
  const { user } = useAuth();
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState<string | null>(null);

  const handleSubscribe = async (tier: 'essential' | 'pro') => {
    if (!user) {
      Alert.alert('Sign In Required', 'Please sign in to subscribe');
      navigation.navigate('Login');
      return;
    }

    setLoading(tier);
    try {
      const priceId = PRICING[tier][billingPeriod].priceId;
      const apiUrl = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:3000';

      const response = await fetch(`${apiUrl}/api/stripe/create-checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'SmileScore-Mobile',
        },
        body: JSON.stringify({
          tier,
          priceId,
          isMobile: true,
        }),
      });

      const data = await response.json();
      if (data.url) {
        // Open Stripe Checkout in web browser
        const result = await WebBrowser.openBrowserAsync(data.url, {
          showInRecents: true,
          enableBarCollapsing: false,
        });

        // Check if checkout was successful by checking the result
        // The success page will show, and when dismissed, we refresh
        if (result.type === 'dismiss' || result.type === 'cancel') {
          // Small delay to allow webhook to process
          setTimeout(() => {
            navigation.goBack();
            // Navigate to subscription screen to show updated status
            navigation.navigate('Subscription');
          }, 1500);
        }
      } else {
        throw new Error('Failed to create checkout session');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to start checkout. Please try again.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Choose Your Plan</Text>
        <Text style={styles.subtitle}>Improve your oral hygiene with AI-powered guidance</Text>

        <View style={styles.billingToggle}>
          <TouchableOpacity
            style={[styles.toggleButton, billingPeriod === 'monthly' && styles.toggleButtonActive]}
            onPress={() => setBillingPeriod('monthly')}
          >
            <Text
              style={[
                styles.toggleButtonText,
                billingPeriod === 'monthly' && styles.toggleButtonTextActive,
              ]}
            >
              Monthly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleButton, billingPeriod === 'yearly' && styles.toggleButtonActive]}
            onPress={() => setBillingPeriod('yearly')}
          >
            <Text
              style={[
                styles.toggleButtonText,
                billingPeriod === 'yearly' && styles.toggleButtonTextActive,
              ]}
            >
              Yearly
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.plansContainer}>
          {/* Essential Plan */}
          <View style={styles.planCard}>
            <Text style={styles.planName}>Essential</Text>
            <View style={styles.priceContainer}>
              <Text style={styles.price}>{PRICING.essential[billingPeriod].price}</Text>
              <Text style={styles.pricePeriod}>/{billingPeriod === 'monthly' ? 'month' : 'year'}</Text>
            </View>
            <View style={styles.featuresList}>
              <Text style={styles.feature}>✓ Limited AI analyses per month</Text>
              <Text style={styles.feature}>✓ Standard routines and habit tracking</Text>
              <Text style={styles.feature}>✓ Basic charts and score history</Text>
            </View>
            <TouchableOpacity
              style={[styles.subscribeButton, loading === 'essential' && styles.buttonDisabled]}
              onPress={() => handleSubscribe('essential')}
              disabled={loading !== null}
            >
              {loading === 'essential' ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.subscribeButtonText}>Get Started</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Pro Plan */}
          <View style={[styles.planCard, styles.proPlanCard]}>
            <View style={styles.popularBadge}>
              <Text style={styles.popularText}>POPULAR</Text>
            </View>
            <Text style={styles.planName}>Pro</Text>
            <View style={styles.priceContainer}>
              <Text style={styles.price}>{PRICING.pro[billingPeriod].price}</Text>
              <Text style={styles.pricePeriod}>/{billingPeriod === 'monthly' ? 'month' : 'year'}</Text>
            </View>
            <View style={styles.featuresList}>
              <Text style={styles.feature}>✓ Unlimited AI analyses (fair use)</Text>
              <Text style={styles.feature}>✓ Advanced AI recommendations</Text>
              <Text style={styles.feature}>✓ Personalized routine tuning</Text>
              <Text style={styles.feature}>✓ Detailed analytics and comparisons</Text>
              <Text style={styles.feature}>✓ Enhanced share cards</Text>
              <Text style={styles.feature}>✓ Priority support</Text>
            </View>
            <TouchableOpacity
              style={[styles.subscribeButton, styles.proButton, loading === 'pro' && styles.buttonDisabled]}
              onPress={() => handleSubscribe('pro')}
              disabled={loading !== null}
            >
              {loading === 'pro' ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.subscribeButtonText}>Get Started</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.disclaimer}>
          <Text style={styles.disclaimerText}>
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
    backgroundColor: '#f5f5f5',
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
    color: '#333',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 24,
  },
  billingToggle: {
    flexDirection: 'row',
    backgroundColor: '#fff',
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
  toggleButtonActive: {
    backgroundColor: '#667eea',
  },
  toggleButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '600',
  },
  toggleButtonTextActive: {
    color: '#fff',
  },
  plansContainer: {
    gap: 16,
  },
  planCard: {
    backgroundColor: '#fff',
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
    borderColor: '#667eea',
  },
  popularBadge: {
    backgroundColor: '#667eea',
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
    color: '#333',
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
    color: '#333',
  },
  pricePeriod: {
    fontSize: 16,
    color: '#666',
    marginLeft: 4,
  },
  featuresList: {
    marginBottom: 24,
    gap: 8,
  },
  feature: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  subscribeButton: {
    backgroundColor: '#667eea',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  proButton: {
    backgroundColor: '#667eea',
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
    backgroundColor: '#fff3cd',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffc107',
  },
  disclaimerText: {
    fontSize: 12,
    color: '#856404',
    textAlign: 'center',
    lineHeight: 18,
  },
});

