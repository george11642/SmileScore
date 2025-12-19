import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Linking,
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
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { PremiumCard } from '../components/ui/PremiumCard';
import { HapticButton } from '../components/ui/HapticButton';
import { GlassView } from '../components/ui/GlassView';
import { MotiView } from 'moti';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

export default function PricingScreen({ navigation }: any) {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isDark = colorScheme === 'dark';
  const { scaling, insets, dimensions } = useResponsive();

  const selectionScale = useSharedValue(1);

  const handlePeriodChange = (period: 'monthly' | 'yearly') => {
    selectionScale.value = withSpring(1.02, { damping: 10 }, () => {
      selectionScale.value = withSpring(1, { damping: 10 });
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setBillingPeriod(period);
  };

  const selectionAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: selectionScale.value }],
  }));
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState<string | null>(null);
  const [offerings, setOfferings] = useState<PurchasesOffering | null>(null);
  const [initialized, setInitialized] = useState(false);

  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }

  // Create reactive styles that update on dimension changes
  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;

    return StyleSheet.create({
      container: {
        flex: 1,
      },
      content: {
        paddingHorizontal: rs(20),
        paddingBottom: rvs(20),
      },
      title: {
        fontSize: rms(30),
        fontWeight: '800',
        textAlign: 'center',
        marginBottom: rvs(28),
        letterSpacing: -0.5,
        lineHeight: rms(36),
      },
      featuresList: {
        marginBottom: rvs(28),
        gap: rvs(18),
      },
      featureItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
      },
      featureIconContainer: {
        width: rs(28),
        height: rvs(28),
        borderRadius: responsiveBorderRadius(14),
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: rs(14),
        marginTop: rvs(1),
      },
      featureIcon: {
        fontSize: rms(16),
        fontWeight: '700',
      },
      featureContent: {
        flex: 1,
        paddingTop: rvs(1),
      },
      featureName: {
        fontSize: rms(16),
        fontWeight: '700',
        marginBottom: rvs(4),
        letterSpacing: -0.2,
        lineHeight: rms(20),
      },
      featureDescription: {
        fontSize: rms(14),
        lineHeight: rms(20),
        letterSpacing: 0.1,
      },
      pricingOptions: {
        gap: rvs(12),
        marginBottom: rvs(20),
      },
      pricingOption: {
        borderRadius: responsiveBorderRadius(16),
        padding: rs(16),
        ...(Platform.OS === 'web' ? {
          boxShadow: `0 ${rvs(4)}px ${rvs(12)}px rgba(0, 0, 0, 0.08)`,
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.12,
          shadowRadius: rvs(8),
          elevation: 4,
        }),
      },
      pricingOptionContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      pricingOptionLeft: {
        flex: 1,
      },
      pricingOptionLabel: {
        fontSize: rms(16),
        fontWeight: '700',
        marginBottom: rvs(4),
        letterSpacing: -0.2,
      },
      pricingOptionPrice: {
        fontSize: rms(19),
        fontWeight: '800',
        letterSpacing: -0.3,
        lineHeight: rms(24),
      },
      pricingOptionSubPrice: {
        fontSize: rms(13),
        fontWeight: '600',
        letterSpacing: -0.2,
        lineHeight: rms(18),
        opacity: 0.75,
        marginTop: rvs(4),
      },
      savingsBadge: {
        paddingHorizontal: rs(12),
        paddingVertical: rvs(6),
        borderRadius: responsiveBorderRadius(8),
        ...(Platform.OS === 'web' ? {
          boxShadow: `0 ${rvs(2)}px ${rvs(4)}px rgba(0, 0, 0, 0.15)`,
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.15,
          shadowRadius: rvs(4),
          elevation: 3,
        }),
      },
      savingsText: {
        color: '#fff',
        fontSize: rms(12),
        fontWeight: '800',
        letterSpacing: 0.5,
      },
      subscribeButton: {
        borderRadius: responsiveBorderRadius(16),
        padding: rvs(18),
        alignItems: 'center',
        marginBottom: rvs(20),
      },
      buttonDisabled: {
        opacity: 0.5,
      },
      subscribeButtonText: {
        color: '#fff',
        fontSize: rms(19),
        fontWeight: '800',
        marginBottom: rvs(4),
        letterSpacing: 0.3,
      },
      cancelText: {
        color: '#fff',
        fontSize: rms(12),
        opacity: 0.95,
        fontWeight: '500',
        letterSpacing: 0.2,
      },
      footerLinks: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: rvs(24),
        paddingTop: rvs(4),
      },
      footerLink: {
        fontSize: rms(14),
        fontWeight: '500',
        letterSpacing: 0.1,
      },
      footerSeparator: {
        fontSize: rms(14),
        marginHorizontal: rs(8),
      },
    });
  }, [scaling, dimensions.width, dimensions.height]);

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
        console.log('RevenueCat offerings loaded:', {
          hasOfferings: !!currentOfferings,
          availablePackages: currentOfferings?.availablePackages?.map(pkg => ({
            identifier: pkg.identifier,
            productId: pkg.product.identifier,
            platform: pkg.product.productType,
          })) || [],
        });

        // Check if we're in Preview API mode (Expo Go)
        const isPreviewMode = currentOfferings?.availablePackages?.some(
          pkg => pkg.identifier === 'preview-package-id' || pkg.product.identifier === 'preview-product-id'
        );

        if (isPreviewMode) {
          console.warn('⚠️ RevenueCat is in Preview API mode (Expo Go). Real subscriptions require a development build.');
        }

        setOfferings(currentOfferings);
        setInitialized(true);
      } catch (error: any) {
        console.error('Failed to initialize RevenueCat:', error);
        // Don't show alert for configuration errors - they're expected if products aren't set up
        if (error?.code !== 'ConfigurationError' && error?.code !== 'StoreProblemError') {
          Alert.alert('Error', 'Failed to load subscription options. Please try again later.');
        } else {
          console.warn('RevenueCat not fully configured - subscription options may be limited');
        }
        // Still set initialized to true so UI can render
        setInitialized(true);
      }
    };

    initRevenueCat();
  }, [user]);

  // Get product identifier based on billing period (matches RevenueCat product IDs)
  const getProductIdentifier = (period: 'monthly' | 'yearly'): string => {
    return `smilescore_${period}`;
  };

  // Get package from offerings by product identifier (pro tier only)
  // RevenueCat uses package identifiers like $rc_monthly/$rc_annual, but products are smilescore_monthly/smilescore_yearly
  // iOS products use simple format: smilescore_monthly
  // Android products use Google Play format: smilescore_monthly:basePlanId
  const getPackage = (): PurchasesPackage | null => {
    if (!offerings) return null;

    const productId = getProductIdentifier(billingPeriod);

    // Try to find by exact product identifier match (iOS format)
    const byProduct = offerings.availablePackages.find(pkg => pkg.product.identifier === productId);
    if (byProduct) return byProduct;

    // Try to find by product identifier with :base suffix (Android format)
    const byProductAndroid = offerings.availablePackages.find(
      pkg => pkg.product.identifier === `${productId}:base` || pkg.product.identifier.startsWith(`${productId}:`)
    );
    if (byProductAndroid) return byProductAndroid;

    // Try to find by stripping basePlanId from Android products (e.g., "smilescore_monthly:base" -> "smilescore_monthly")
    const byProductStripped = offerings.availablePackages.find(
      pkg => pkg.product.identifier.split(':')[0] === productId
    );
    if (byProductStripped) return byProductStripped;

    // Fallback: try package identifier (for backwards compatibility)
    const byPackage = offerings.availablePackages.find(pkg => pkg.identifier === productId);
    return byPackage || null;
  };

  // Get package for a specific period
  const getPackageForPeriod = (period: 'monthly' | 'yearly'): PurchasesPackage | null => {
    if (!offerings) return null;
    const productId = getProductIdentifier(period);

    // Try to find by exact product identifier match (iOS format)
    const byProduct = offerings.availablePackages.find(pkg => pkg.product.identifier === productId);
    if (byProduct) return byProduct;

    // Try to find by product identifier with :base suffix (Android format)
    const byProductAndroid = offerings.availablePackages.find(
      pkg => pkg.product.identifier === `${productId}:base` || pkg.product.identifier.startsWith(`${productId}:`)
    );
    if (byProductAndroid) return byProductAndroid;

    // Try to find by stripping basePlanId from Android products
    const byProductStripped = offerings.availablePackages.find(
      pkg => pkg.product.identifier.split(':')[0] === productId
    );
    if (byProductStripped) return byProductStripped;

    // Fallback: try package identifier (for backwards compatibility)
    const byPackage = offerings.availablePackages.find(pkg => pkg.identifier === productId);
    return byPackage || null;
  };

  // Get display price for a specific period
  const getDisplayPrice = (period: 'monthly' | 'yearly'): string => {
    const pkg = getPackageForPeriod(period);
    if (pkg?.product?.priceString) {
      return pkg.product.priceString;
    }
    // Fallback prices
    return period === 'monthly' ? '$9.99' : '$59.99';
  };

  // Calculate monthly equivalent for yearly plan
  const getMonthlyEquivalent = (): string => {
    const yearlyPrice = getDisplayPrice('yearly');
    // Extract number from price string (e.g., "$119.99" -> 119.99)
    const match = yearlyPrice.match(/\$?(\d+\.?\d*)/);
    if (match) {
      const price = parseFloat(match[1]);
      const monthly = (price / 12).toFixed(2);
      return `$${monthly}`;
    }
    return '$9.99';
  };

  const handleSubscribe = async () => {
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

    setLoading('pro');
    try {
      const packageToPurchase = getPackage();

      if (!packageToPurchase) {
        // Debug: Log available packages to help diagnose the issue
        const availablePackages = offerings?.availablePackages || [];
        const lookingFor = getProductIdentifier(billingPeriod);

        // Check if we're in Preview API mode (Expo Go)
        const isPreviewMode = availablePackages.some(
          pkg => pkg.identifier === 'preview-package-id' || pkg.product.identifier === 'preview-product-id'
        );

        if (isPreviewMode) {
          Alert.alert(
            'Development Build Required',
            'RevenueCat subscriptions are not available in Expo Go. To test subscriptions, you need to create a development build.\n\nFor now, please use the web app at http://10.0.0.36:3000 to subscribe via Stripe.',
            [{ text: 'OK' }]
          );
          setLoading(null);
          return;
        }

        console.error('=== SUBSCRIPTION PACKAGE ERROR ===');
        console.error('Looking for package identifier:', lookingFor);
        console.error('Available packages:', availablePackages.map(pkg => ({
          identifier: pkg.identifier,
          productId: pkg.product.identifier,
          platform: pkg.product.productType,
        })));
        console.error('Billing period:', billingPeriod);
        console.error('Offerings object:', offerings ? 'exists' : 'null');
        console.error('==================================');
        throw new Error(`Subscription package not found for pro ${billingPeriod}. Looking for: ${lookingFor}`);
      }

      // Check for referral code from multiple sources:
      // 1. Navigation params (if passed directly)
      // 2. Stored referral code from deep link (affiliate links)
      const navReferralCode = navigation.getState()?.routes?.find((r: any) => r.params?.referralCode)?.params?.referralCode;

      // Import and check stored referral code
      const { getStoredReferralCode, clearReferralCode } = await import('../lib/utils/referral-storage');
      const storedReferralCode = await getStoredReferralCode();

      // Use navigation param if available, otherwise use stored code
      const referralCode = navReferralCode || storedReferralCode;

      // Purchase the package
      const customerInfo = await purchasePackage(packageToPurchase, referralCode);

      // Clear stored referral code after successful purchase (attribution is complete)
      if (storedReferralCode) {
        await clearReferralCode();
      }

      // Sync subscription to backend
      await syncSubscriptionToBackend(customerInfo);

      Alert.alert(
        'Success',
        'You\'ve successfully subscribed to SmileScore Pro!',
        [
          {
            text: 'OK',
            onPress: () => {
              // If we're in a tab navigator, navigate to Dashboard instead of going back
              if (navigation.getParent()?.getState()?.type === 'tab') {
                navigation.navigate('Dashboard');
              } else {
                navigation.goBack();
              }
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
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + scaling.verticalScale(24) }}
      showsVerticalScrollIndicator={false}
    >
      {/* Glass Header */}
      <GlassView
        intensity={isDark ? 20 : 15}
        style={{
          paddingTop: insets.top + 20,
          paddingBottom: 20,
          paddingHorizontal: scaling.scale(20),
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border + '40',
        }}
      >
        <MotiView
          from={{ opacity: 0, translateY: -10 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>Choose Your Plan</Text>
        </MotiView>
      </GlassView>

      <View style={[styles.content, { paddingTop: scaling.verticalScale(24) }]}>

        {/* Features List */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 100 }}
          style={styles.featuresList}
        >
          {[
            { name: 'Unlimited AI analyses', desc: 'Get comprehensive oral hygiene insights' },
            { name: 'Personalized routines', desc: 'AI-powered habit tracking and recommendations' },
            { name: 'Progress analytics', desc: 'Track your improvement over time' },
            { name: 'Priority support', desc: 'Get help when you need it' },
          ].map((feature, index) => (
            <MotiView
              key={feature.name}
              from={{ opacity: 0, translateX: -20 }}
              animate={{ opacity: 1, translateX: 0 }}
              transition={{ type: 'timing', duration: 400, delay: 200 + index * 50 }}
            >
              <View style={styles.featureItem}>
                <View style={[styles.featureIconContainer, { backgroundColor: theme.colors.primary + '15' }]}>
                  <Text style={[styles.featureIcon, { color: theme.colors.primary }]}>✓</Text>
                </View>
                <View style={styles.featureContent}>
                  <Text style={[styles.featureName, { color: theme.colors.text }]}>{feature.name}</Text>
                  <Text style={[styles.featureDescription, { color: theme.colors.textSecondary }]}>{feature.desc}</Text>
                </View>
              </View>
            </MotiView>
          ))}
        </MotiView>

        {/* Pricing Options */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 400 }}
          style={styles.pricingOptions}
        >
          {/* Annual Plan */}
          <Animated.View style={selectionAnimatedStyle}>
            <PremiumCard
              onPress={() => handlePeriodChange('yearly')}
              variant={billingPeriod === 'yearly' ? 'default' : 'outline'}
              gradientColors={billingPeriod === 'yearly' ? theme.gradients.primary : undefined}
              style={[
                styles.pricingOption,
                billingPeriod === 'yearly' && { borderWidth: 2.5, borderColor: theme.colors.primary },
              ]}
            >
              <View style={styles.pricingOptionContent}>
                <View style={styles.pricingOptionLeft}>
                  <Text style={[styles.pricingOptionLabel, { color: billingPeriod === 'yearly' ? '#fff' : theme.colors.text }]}>
                    SmileScore Pro Annual
                  </Text>
                  <Text style={[styles.pricingOptionPrice, { color: billingPeriod === 'yearly' ? '#fff' : theme.colors.text }]}>
                    {getDisplayPrice('yearly')}
                  </Text>
                  <Text style={[styles.pricingOptionSubPrice, { color: billingPeriod === 'yearly' ? '#fff' : theme.colors.text }]}>
                    Subscription Length: 1 Year
                  </Text>
                  <Text style={[styles.pricingOptionSubPrice, { color: billingPeriod === 'yearly' ? '#fff' : theme.colors.text, marginTop: 4 }]}>
                    Just {getMonthlyEquivalent()}/month
                  </Text>
                  <Text style={[styles.pricingOptionSubPrice, { color: billingPeriod === 'yearly' ? '#fff' : theme.colors.text, marginTop: 4, fontWeight: '600' }]}>
                    Includes 7-day free trial
                  </Text>
                </View>
                <View style={[styles.savingsBadge, { backgroundColor: billingPeriod === 'yearly' ? 'rgba(255,255,255,0.3)' : theme.colors.primary }]}>
                  <Text style={styles.savingsText}>SAVE 50%</Text>
                </View>
              </View>
            </PremiumCard>
          </Animated.View>

          {/* Monthly Plan */}
          <Animated.View style={selectionAnimatedStyle}>
            <PremiumCard
              onPress={() => handlePeriodChange('monthly')}
              variant={billingPeriod === 'monthly' ? 'default' : 'outline'}
              gradientColors={billingPeriod === 'monthly' ? theme.gradients.primary : undefined}
              style={[
                styles.pricingOption,
                billingPeriod === 'monthly' && { borderWidth: 2.5, borderColor: theme.colors.primary },
              ]}
            >
              <View style={styles.pricingOptionContent}>
                <View style={styles.pricingOptionLeft}>
                  <Text style={[styles.pricingOptionLabel, { color: billingPeriod === 'monthly' ? '#fff' : theme.colors.text }]}>
                    SmileScore Pro Monthly
                  </Text>
                  <Text style={[styles.pricingOptionPrice, { color: billingPeriod === 'monthly' ? '#fff' : theme.colors.text }]}>
                    {getDisplayPrice('monthly')}
                  </Text>
                  <Text style={[styles.pricingOptionSubPrice, { color: billingPeriod === 'monthly' ? '#fff' : theme.colors.text }]}>
                    Subscription Length: 1 Month
                  </Text>
                </View>
              </View>
            </PremiumCard>
          </Animated.View>
        </MotiView>

        {/* Required Subscription Information - Apple Guideline 3.1.2 */}
        <View style={{ marginBottom: scaling.verticalScale(16), paddingHorizontal: scaling.scale(20) }}>
          <Text style={[styles.pricingOptionSubPrice, {
            color: theme.colors.textSecondary,
            textAlign: 'center',
            fontSize: scaling.moderateScale(12),
            lineHeight: scaling.moderateScale(18),
          }]}>
            By continuing, you agree to our{' '}
            <Text
              style={{ textDecorationLine: 'underline', color: theme.colors.primary }}
              onPress={async () => {
                const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://www.smile-score.com';
                const termsUrl = `${appUrl}/terms`;
                try {
                  const canOpen = await Linking.canOpenURL(termsUrl);
                  if (canOpen) {
                    await Linking.openURL(termsUrl);
                  } else {
                    Alert.alert('Error', 'Unable to open Terms of Use');
                  }
                } catch (error) {
                  console.error('Error opening Terms of Use:', error);
                  Alert.alert('Error', 'Failed to open Terms of Use');
                }
              }}
            >
              Terms of Use (EULA)
            </Text>
            {' '}and{' '}
            <Text
              style={{ textDecorationLine: 'underline', color: theme.colors.primary }}
              onPress={async () => {
                const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://www.smile-score.com';
                const privacyUrl = `${appUrl}/privacy`;
                try {
                  const canOpen = await Linking.canOpenURL(privacyUrl);
                  if (canOpen) {
                    await Linking.openURL(privacyUrl);
                  } else {
                    Alert.alert('Error', 'Unable to open Privacy Policy');
                  }
                } catch (error) {
                  console.error('Error opening Privacy Policy:', error);
                  Alert.alert('Error', 'Failed to open Privacy Policy');
                }
              }}
            >
              Privacy Policy
            </Text>
          </Text>
        </View>

        {/* Continue Button */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 500 }}
        >
          <View>
            <HapticButton
              title="Continue"
              onPress={handleSubscribe}
              loading={loading === 'pro'}
              disabled={loading !== null || !initialized}
              size="lg"
              style={styles.subscribeButton}
            />
            <Text style={[styles.cancelText, { textAlign: 'center', marginTop: scaling.verticalScale(8) }]}>Cancel anytime</Text>
          </View>
        </MotiView>

        {/* Footer Links */}
        <View style={styles.footerLinks}>
          <TouchableOpacity
            onPress={async () => {
              const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://www.smile-score.com';
              const privacyUrl = `${appUrl}/privacy`;
              try {
                const canOpen = await Linking.canOpenURL(privacyUrl);
                if (canOpen) {
                  await Linking.openURL(privacyUrl);
                } else {
                  Alert.alert('Error', 'Unable to open privacy policy');
                }
              } catch (error) {
                console.error('Error opening privacy policy:', error);
                Alert.alert('Error', 'Failed to open privacy policy');
              }
            }}
          >
            <Text style={[styles.footerLink, { color: theme.colors.textSecondary }]}>Privacy policy</Text>
          </TouchableOpacity>
          <Text style={[styles.footerSeparator, { color: theme.colors.textSecondary }]}> • </Text>
          <TouchableOpacity
            onPress={async () => {
              const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://www.smile-score.com';
              const termsUrl = `${appUrl}/terms`;
              try {
                const canOpen = await Linking.canOpenURL(termsUrl);
                if (canOpen) {
                  await Linking.openURL(termsUrl);
                } else {
                  Alert.alert('Error', 'Unable to open Terms of Use');
                }
              } catch (error) {
                console.error('Error opening Terms of Use:', error);
                Alert.alert('Error', 'Failed to open Terms of Use');
              }
            }}
          >
            <Text style={[styles.footerLink, { color: theme.colors.textSecondary }]}>Terms of Use (EULA)</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}


