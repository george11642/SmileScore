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
} from 'react-native';
import { useAuth } from '../../lib/auth/context';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../../lib/theme';
import {
  initializeRevenueCat,
  getOfferings,
  purchasePackage,
  restorePurchases,
} from '../../lib/revenuecat/client';
import type { PurchasesOffering, PurchasesPackage } from 'react-native-purchases';
import { useResponsive } from '../../utils/useResponsive';
import { responsiveBorderRadius } from '../../utils/responsiveStyles';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { X, CheckCircle2 } from 'lucide-react-native';

interface PaywallScreenProps {
  onPurchaseComplete: () => void;
  onDismiss: () => void;
  context?: 'teaser' | 'feature';
}

export default function PaywallScreen({
  onPurchaseComplete,
  onDismiss,
  context = 'teaser',
}: PaywallScreenProps) {
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isDark = colorScheme === 'dark';
  const { scaling, insets } = useResponsive();

  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [loading, setLoading] = useState<boolean>(false);
  const [restoring, setRestoring] = useState<boolean>(false);
  const [offerings, setOfferings] = useState<PurchasesOffering | null>(null);
  const [initialized, setInitialized] = useState(false);

  // Animation for period selection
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

  // Shortcuts for scaling
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  // Initialize RevenueCat
  useEffect(() => {
    const initRevenueCat = async () => {
      if (Platform.OS === 'web') {
        setInitialized(true);
        return;
      }

      try {
        // For anonymous users, RevenueCat uses anonymous ID by default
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
        if (error?.code !== 'ConfigurationError' && error?.code !== 'StoreProblemError') {
          Alert.alert('Error', 'Failed to load subscription options. Please try again later.');
        }
        setInitialized(true);
      }
    };

    initRevenueCat();
  }, [user]);

  // Get product identifier
  const getProductIdentifier = (period: 'monthly' | 'yearly'): string => {
    return `smilescore_${period}`;
  };

  // Get package for current period
  const getPackage = (): PurchasesPackage | null => {
    if (!offerings) return null;
    const productId = getProductIdentifier(billingPeriod);

    // Try iOS format
    const byProduct = offerings.availablePackages.find(pkg => pkg.product.identifier === productId);
    if (byProduct) return byProduct;

    // Try Android format
    const byProductAndroid = offerings.availablePackages.find(
      pkg => pkg.product.identifier === `${productId}:base` || pkg.product.identifier.startsWith(`${productId}:`)
    );
    if (byProductAndroid) return byProductAndroid;

    // Try stripped format
    const byProductStripped = offerings.availablePackages.find(
      pkg => pkg.product.identifier.split(':')[0] === productId
    );
    if (byProductStripped) return byProductStripped;

    // Fallback
    const byPackage = offerings.availablePackages.find(pkg => pkg.identifier === productId);
    return byPackage || null;
  };

  // Get package for specific period
  const getPackageForPeriod = (period: 'monthly' | 'yearly'): PurchasesPackage | null => {
    if (!offerings) return null;
    const productId = getProductIdentifier(period);

    const byProduct = offerings.availablePackages.find(pkg => pkg.product.identifier === productId);
    if (byProduct) return byProduct;

    const byProductAndroid = offerings.availablePackages.find(
      pkg => pkg.product.identifier === `${productId}:base` || pkg.product.identifier.startsWith(`${productId}:`)
    );
    if (byProductAndroid) return byProductAndroid;

    const byProductStripped = offerings.availablePackages.find(
      pkg => pkg.product.identifier.split(':')[0] === productId
    );
    if (byProductStripped) return byProductStripped;

    const byPackage = offerings.availablePackages.find(pkg => pkg.identifier === productId);
    return byPackage || null;
  };

  // Get display price
  const getDisplayPrice = (period: 'monthly' | 'yearly'): string => {
    const pkg = getPackageForPeriod(period);
    if (pkg?.product?.priceString) {
      return pkg.product.priceString;
    }
    return period === 'monthly' ? '$9.99' : '$59.99';
  };

  // Calculate monthly equivalent for yearly
  const getMonthlyEquivalent = (): string => {
    const yearlyPrice = getDisplayPrice('yearly');
    const match = yearlyPrice.match(/\$?(\d+\.?\d*)/);
    if (match) {
      const price = parseFloat(match[1]);
      const monthly = (price / 12).toFixed(2);
      return `$${monthly}`;
    }
    return '$4.99';
  };

  const handlePurchase = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Info', 'Web subscriptions are handled through Stripe. Please use the web app.');
      return;
    }

    if (!initialized || !offerings) {
      Alert.alert('Error', 'Subscription options are still loading. Please try again.');
      return;
    }

    setLoading(true);
    try {
      const packageToPurchase = getPackage();

      if (!packageToPurchase) {
        const availablePackages = offerings?.availablePackages || [];
        const isPreviewMode = availablePackages.some(
          pkg => pkg.identifier === 'preview-package-id' || pkg.product.identifier === 'preview-product-id'
        );

        if (isPreviewMode) {
          Alert.alert(
            'Development Build Required',
            'RevenueCat subscriptions are not available in Expo Go. Please use a development build to test subscriptions.',
            [{ text: 'OK' }]
          );
          setLoading(false);
          return;
        }

        throw new Error(`Subscription package not found for ${billingPeriod}`);
      }

      // Purchase (works for both authenticated and anonymous users)
      const customerInfo = await purchasePackage(packageToPurchase);

      Alert.alert(
        'Success!',
        'You now have access to your full smile analysis.',
        [
          {
            text: 'Continue',
            onPress: () => {
              onPurchaseComplete();
            },
          },
        ]
      );
    } catch (error: any) {
      if (error.message === 'Purchase was cancelled') {
        setLoading(false);
        return;
      }

      let errorMessage = 'Failed to complete purchase. Please try again.';
      if (error.message) {
        errorMessage = error.message;
      }

      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Info', 'Restore is not needed on web.');
      return;
    }

    setRestoring(true);
    try {
      const customerInfo = await restorePurchases();
      const hasActiveSubscription = Object.keys(customerInfo.entitlements.active).length > 0;

      if (hasActiveSubscription) {
        Alert.alert(
          'Success',
          'Your purchases have been restored!',
          [
            {
              text: 'Continue',
              onPress: () => {
                onPurchaseComplete();
              },
            },
          ]
        );
      } else {
        Alert.alert('No Purchases Found', 'We couldn\'t find any active subscriptions to restore.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to restore purchases. Please try again.');
    } finally {
      setRestoring(false);
    }
  };

  const styles = useMemo(() => {
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      scrollContent: {
        paddingBottom: rvs(40),
      },
      header: {
        paddingTop: insets.top + rvs(16),
        paddingHorizontal: rs(24),
        paddingBottom: rvs(24),
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      closeButton: {
        width: rs(36),
        height: rs(36),
        borderRadius: rs(18),
        justifyContent: 'center',
        alignItems: 'center',
      },
      headerText: {
        flex: 1,
        alignItems: 'center',
      },
      title: {
        fontSize: rms(28),
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: -0.5,
      },
      subtitle: {
        fontSize: rms(15),
        textAlign: 'center',
        marginTop: rvs(4),
        letterSpacing: 0.1,
      },
      valueSection: {
        paddingHorizontal: rs(24),
        marginBottom: rvs(32),
      },
      valueGrid: {
        gap: rvs(16),
      },
      valueCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        padding: rs(16),
        borderRadius: responsiveBorderRadius(12),
        ...(Platform.OS === 'web' ? {
          boxShadow: `0 ${rvs(2)}px ${rvs(8)}px rgba(0, 0, 0, 0.06)`,
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.06,
          shadowRadius: rvs(8),
          elevation: 2,
        }),
      },
      valueIcon: {
        marginRight: rs(12),
        marginTop: rvs(2),
      },
      valueContent: {
        flex: 1,
      },
      valueTitle: {
        fontSize: rms(16),
        fontWeight: '700',
        marginBottom: rvs(4),
        letterSpacing: -0.2,
      },
      valueDescription: {
        fontSize: rms(14),
        lineHeight: rms(20),
        letterSpacing: 0.1,
      },
      pricingSection: {
        paddingHorizontal: rs(24),
        marginBottom: rvs(24),
      },
      pricingOptions: {
        gap: rvs(12),
      },
      pricingOption: {
        borderRadius: responsiveBorderRadius(16),
        padding: rs(16),
        borderWidth: 2,
        ...(Platform.OS === 'web' ? {
          boxShadow: `0 ${rvs(4)}px ${rvs(12)}px rgba(0, 0, 0, 0.08)`,
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.08,
          shadowRadius: rvs(8),
          elevation: 3,
        }),
      },
      pricingContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
      pricingLeft: {
        flex: 1,
      },
      pricingLabel: {
        fontSize: rms(16),
        fontWeight: '700',
        marginBottom: rvs(4),
        letterSpacing: -0.2,
      },
      pricingPrice: {
        fontSize: rms(19),
        fontWeight: '800',
        letterSpacing: -0.3,
      },
      pricingSubtext: {
        fontSize: rms(13),
        fontWeight: '600',
        marginTop: rvs(4),
        opacity: 0.75,
      },
      savingsBadge: {
        paddingHorizontal: rs(12),
        paddingVertical: rvs(6),
        borderRadius: responsiveBorderRadius(8),
      },
      savingsText: {
        color: '#fff',
        fontSize: rms(12),
        fontWeight: '800',
        letterSpacing: 0.5,
      },
      purchaseButton: {
        borderRadius: responsiveBorderRadius(16),
        padding: rvs(18),
        alignItems: 'center',
        marginBottom: rvs(16),
        ...(Platform.OS === 'web' ? {
          boxShadow: `0 ${rvs(4)}px ${rvs(12)}px rgba(102, 126, 234, 0.3)`,
        } : {
          shadowColor: '#667eea',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.3,
          shadowRadius: rvs(12),
          elevation: 6,
        }),
      },
      buttonDisabled: {
        opacity: 0.5,
      },
      purchaseButtonText: {
        color: '#fff',
        fontSize: rms(18),
        fontWeight: '800',
        letterSpacing: 0.3,
      },
      restoreButton: {
        alignItems: 'center',
        paddingVertical: rvs(12),
      },
      restoreButtonText: {
        fontSize: rms(14),
        fontWeight: '500',
        letterSpacing: 0.1,
      },
    });
  }, [scaling, insets, rs, rvs, rms]);

  const valueProps = context === 'teaser'
    ? [
        { title: '8+ detailed categories', desc: 'Complete breakdown of your oral health' },
        { title: 'Personalized tips', desc: 'Expert recommendations for improvement' },
        { title: 'Track progress', desc: 'See your smile improve over time' },
        { title: 'Unlimited scans', desc: 'Analyze your smile as often as you want' },
      ]
    : [
        { title: 'Unlimited analyses', desc: 'Get comprehensive insights anytime' },
        { title: 'Personalized routines', desc: 'AI-powered habit tracking' },
        { title: 'Progress analytics', desc: 'Track your improvement journey' },
        { title: 'Priority support', desc: 'Get help when you need it' },
      ];

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ width: rs(36) }} />
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              {context === 'teaser' ? 'Unlock Your Full Analysis' : 'SmileScore Pro'}
            </Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              {context === 'teaser' ? 'Get the complete picture' : 'Unlimited access to all features'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onDismiss}
            style={[styles.closeButton, { backgroundColor: theme.colors.card }]}
            activeOpacity={0.7}
          >
            <X size={rms(20)} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        {/* Value Proposition */}
        <View style={styles.valueSection}>
          <View style={styles.valueGrid}>
            {valueProps.map((prop, index) => (
              <MotiView
                key={index}
                from={{ opacity: 0, translateX: -20 }}
                animate={{ opacity: 1, translateX: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 100 + index * 50 }}
              >
                <View style={[styles.valueCard, { backgroundColor: theme.colors.card }]}>
                  <View style={styles.valueIcon}>
                    <CheckCircle2 size={rms(22)} color={theme.colors.primary} />
                  </View>
                  <View style={styles.valueContent}>
                    <Text style={[styles.valueTitle, { color: theme.colors.text }]}>
                      {prop.title}
                    </Text>
                    <Text style={[styles.valueDescription, { color: theme.colors.textSecondary }]}>
                      {prop.desc}
                    </Text>
                  </View>
                </View>
              </MotiView>
            ))}
          </View>
        </View>

        {/* Pricing Options */}
        <View style={styles.pricingSection}>
          <View style={styles.pricingOptions}>
            {/* Yearly */}
            <Animated.View style={selectionAnimatedStyle}>
              <TouchableOpacity
                onPress={() => handlePeriodChange('yearly')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.pricingOption,
                    {
                      backgroundColor: billingPeriod === 'yearly'
                        ? theme.colors.primary + '20'
                        : theme.colors.card,
                      borderColor: billingPeriod === 'yearly'
                        ? theme.colors.primary
                        : theme.colors.border,
                    },
                  ]}
                >
                  <View style={styles.pricingContent}>
                    <View style={styles.pricingLeft}>
                      <Text style={[styles.pricingLabel, { color: theme.colors.text }]}>
                        Annual Plan
                      </Text>
                      <Text style={[styles.pricingPrice, { color: theme.colors.text }]}>
                        {getDisplayPrice('yearly')}
                      </Text>
                      <Text style={[styles.pricingSubtext, { color: theme.colors.textSecondary }]}>
                        Just {getMonthlyEquivalent()}/month
                      </Text>
                    </View>
                    <View style={[styles.savingsBadge, { backgroundColor: theme.colors.primary }]}>
                      <Text style={styles.savingsText}>SAVE 50%</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            </Animated.View>

            {/* Monthly */}
            <Animated.View style={selectionAnimatedStyle}>
              <TouchableOpacity
                onPress={() => handlePeriodChange('monthly')}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.pricingOption,
                    {
                      backgroundColor: billingPeriod === 'monthly'
                        ? theme.colors.primary + '20'
                        : theme.colors.card,
                      borderColor: billingPeriod === 'monthly'
                        ? theme.colors.primary
                        : theme.colors.border,
                    },
                  ]}
                >
                  <View style={styles.pricingContent}>
                    <View style={styles.pricingLeft}>
                      <Text style={[styles.pricingLabel, { color: theme.colors.text }]}>
                        Monthly Plan
                      </Text>
                      <Text style={[styles.pricingPrice, { color: theme.colors.text }]}>
                        {getDisplayPrice('monthly')}
                      </Text>
                      <Text style={[styles.pricingSubtext, { color: theme.colors.textSecondary }]}>
                        Billed monthly
                      </Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>

        {/* Purchase Button */}
        <View style={styles.pricingSection}>
          <TouchableOpacity
            onPress={handlePurchase}
            activeOpacity={0.8}
            disabled={loading || !initialized}
          >
            <LinearGradient
              colors={theme.gradients.primary as any}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.purchaseButton, (loading || !initialized) && styles.buttonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.purchaseButtonText}>
                  {context === 'teaser' ? 'Unlock Now' : 'Start Free Trial'}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Restore Purchases */}
          <TouchableOpacity
            onPress={handleRestore}
            style={styles.restoreButton}
            activeOpacity={0.7}
            disabled={restoring}
          >
            {restoring ? (
              <ActivityIndicator size="small" color={theme.colors.textSecondary} />
            ) : (
              <Text style={[styles.restoreButtonText, { color: theme.colors.textSecondary }]}>
                Restore Purchases
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
