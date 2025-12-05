import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, Alert, Linking, ActivityIndicator } from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { Trophy, FileText, ShoppingBag, BookOpen, Bell, Settings, BarChart3, Users, LogOut, Trash2, Shield, HelpCircle } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { getApiUrl } from '../lib/utils/apiUrl';
import { PremiumCard } from '../components/ui/PremiumCard';
import { HapticButton } from '../components/ui/HapticButton';
import { GlassView } from '../components/ui/GlassView';
import { Badge } from '../components/ui/Badge';
import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

export default function ProfileScreen({ navigation }: any) {
  const { user, signOut } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const theme = isDark ? DarkTheme : LightTheme;
  const { scaling, insets } = useResponsive();
  const [hasSubscription, setHasSubscription] = useState<boolean | null>(null);
  const [managingSubscription, setManagingSubscription] = useState(false);
  const [checkingSubscription, setCheckingSubscription] = useState(true);

  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }

  useEffect(() => {
    if (user) {
      checkSubscription();
    }
  }, [user]);

  const checkSubscription = async () => {
    if (!user) {
      setHasSubscription(false);
      setCheckingSubscription(false);
      return;
    }

    setCheckingSubscription(true);
    try {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('id, status')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .maybeSingle();

      // Handle 406 or other HTTP errors gracefully
      if (error && error.code !== 'PGRST116') {
        console.warn('ProfileScreen subscription check error:', error);
        setHasSubscription(false);
        setCheckingSubscription(false);
        return;
      }

      // Only set to true if we actually have data with active status
      const hasSub = !!data && data.status === 'active';
      console.log('ProfileScreen subscription check:', { 
        hasSub, 
        hasData: !!data, 
        status: data?.status,
        userId: user.id 
      });
      setHasSubscription(hasSub);
    } catch (error) {
      // No subscription found or other error
      console.log('ProfileScreen subscription check failed:', error);
      setHasSubscription(false);
    } finally {
      setCheckingSubscription(false);
    }
  };

  const handleDeleteAccount = async () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const apiUrl = getApiUrl();
              const { data: { session } } = await supabase.auth.getSession();
              
              if (!session) {
                Alert.alert('Error', 'Please sign in to delete your account');
                return;
              }

              const response = await fetch(`${apiUrl}/api/profile/delete`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${session.access_token}`,
                },
              });

              if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to delete account');
              }

              // Sign out after successful deletion
              await handleSignOut();
            } catch (error: any) {
              console.error('Error deleting account:', error);
              Alert.alert('Error', error.message || 'Failed to delete account');
            }
          },
        },
      ]
    );
  };

  const handleSignOut = async () => {
    await signOut();
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  const handleManageSubscription = async () => {
    if (Platform.OS === 'web') {
      // Web: Get Stripe customer portal URL from backend
      try {
        setManagingSubscription(true);
        const apiUrl = getApiUrl();
        
        // Get user's session token for authenticated request
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          Alert.alert('Error', 'Please sign in to manage your subscription');
          setManagingSubscription(false);
          return;
        }

        // Call backend API to create Stripe customer portal session
        const response = await fetch(`${apiUrl}/api/stripe/create-portal-session`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            returnUrl: typeof window !== 'undefined' ? window.location.href : undefined,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Failed to create portal session');
        }

        const { url } = await response.json();
        
        if (url && typeof window !== 'undefined') {
          // Open Stripe customer portal in new window/tab
          window.open(url, '_blank');
        } else {
          throw new Error('No portal URL received');
        }
      } catch (error: any) {
        console.error('Error opening Stripe portal:', error);
        Alert.alert(
          'Error',
          error.message || 'Failed to open subscription management. Please try again or contact support.'
        );
      } finally {
        setManagingSubscription(false);
      }
      return;
    }

    // Mobile: Open native subscription management
    try {
      setManagingSubscription(true);
      
      // For iOS, try to open App Store subscription management
      if (Platform.OS === 'ios') {
        // iOS subscription management URL
        const url = 'https://apps.apple.com/account/subscriptions';
        const canOpen = await Linking.canOpenURL(url);
        if (canOpen) {
          await Linking.openURL(url);
        } else {
          // Fallback: Show instructions
          Alert.alert(
            'Manage Subscription',
            'To manage your subscription:\n\n1. Open Settings\n2. Tap your name at the top\n3. Tap Subscriptions\n4. Find SmileScore and manage your subscription',
            [{ text: 'OK' }]
          );
        }
      } else {
        // Android: Open Play Store subscription management
        // Try to open Play Store subscriptions page
        const packageName = 'com.smilescore.app'; // Update with actual package name
        const playStoreUrl = `https://play.google.com/store/account/subscriptions?package=${packageName}&sku=${packageName}`;
        
        try {
          const canOpen = await Linking.canOpenURL(playStoreUrl);
          if (canOpen) {
            await Linking.openURL(playStoreUrl);
          } else {
            // Fallback: Open Play Store app
            const playStoreAppUrl = `market://details?id=${packageName}`;
            const canOpenApp = await Linking.canOpenURL(playStoreAppUrl);
            if (canOpenApp) {
              await Linking.openURL(playStoreAppUrl);
            } else {
              // Final fallback: Show instructions
              Alert.alert(
                'Manage Subscription',
                'To manage your subscription:\n\n1. Open Google Play Store\n2. Tap Menu (☰)\n3. Tap Subscriptions\n4. Find SmileScore and manage your subscription',
                [{ text: 'OK' }]
              );
            }
          }
        } catch (linkError) {
          // Fallback: Show instructions
          Alert.alert(
            'Manage Subscription',
            'To manage your subscription:\n\n1. Open Google Play Store\n2. Tap Menu (☰)\n3. Tap Subscriptions\n4. Find SmileScore and manage your subscription',
            [{ text: 'OK' }]
          );
        }
      }
    } catch (error: any) {
      console.error('Error opening subscription management:', error);
      Alert.alert(
        'Error',
        'Failed to open subscription management. Please use your device\'s App Store or Google Play Store settings to manage your subscription.'
      );
    } finally {
      setManagingSubscription(false);
    }
  };

  const handleSubscriptionPress = () => {
    if (hasSubscription) {
      handleManageSubscription();
    } else {
      navigation.navigate('Pricing');
    }
  };

  const handleOpenPrivacyPolicy = async () => {
    try {
      const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://www.smile-score.com';
      const privacyUrl = `${appUrl}/privacy`;
      const canOpen = await Linking.canOpenURL(privacyUrl);
      if (canOpen) {
        await Linking.openURL(privacyUrl);
      } else {
        Alert.alert('Error', 'Unable to open Privacy Policy');
      }
    } catch (error) {
      console.error('Error opening privacy policy:', error);
      Alert.alert('Error', 'Failed to open Privacy Policy');
    }
  };

  const handleOpenTermsOfUse = async () => {
    try {
      const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://www.smile-score.com';
      const termsUrl = `${appUrl}/terms`;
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
  };

  const handleOpenExternalLink = async (url: string, label: string) => {
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Error', `Unable to open ${label}`);
      }
    } catch (error) {
      console.error(`Error opening link for ${label}:`, error);
      Alert.alert('Error', `Failed to open ${label}`);
    }
  };

  const citationLinks = [
    {
      label: 'American Dental Association – MouthHealthy',
      url: 'https://www.mouthhealthy.org/',
    },
    {
      label: 'NIH MedlinePlus – Dental Health',
      url: 'https://medlineplus.gov/dentalhealth.html',
    },
  ];

  const menuItems = [
    { icon: Trophy, label: 'Achievements', screen: 'Achievements', color: '#f59e0b', gradient: ['#f59e0b', '#d97706'] },
    { icon: FileText, label: 'Dentist Integration', screen: 'Dentist', color: '#667eea', gradient: theme.gradients.primary },
    { icon: ShoppingBag, label: 'Product Recommendations', screen: 'Products', color: '#764ba2', gradient: ['#764ba2', '#5b21b6'] },
    { icon: BookOpen, label: 'Educational Content', screen: 'Learn', color: '#10b981', gradient: theme.gradients.success },
    { icon: Bell, label: 'Notification Settings', screen: 'NotificationSettings', color: '#ef4444', gradient: ['#ef4444', '#dc2626'] },
  ];

  // Additional menu items that may need conditional rendering
  const additionalMenuItems = [
    { icon: BarChart3, label: 'Progress & Analytics', screen: 'Progress', color: '#667eea', gradient: theme.gradients.primary },
    { icon: Users, label: 'Affiliate Dashboard', screen: 'AffiliateDashboard', color: '#764ba2', gradient: ['#764ba2', '#5b21b6'] },
  ];

  // Legal and support menu items
  const legalMenuItems = [
    { icon: Shield, label: 'Privacy Policy', onPress: handleOpenPrivacyPolicy, color: '#3b82f6', gradient: ['#3b82f6', '#1d4ed8'] },
    { icon: FileText, label: 'Terms of Use (EULA)', onPress: handleOpenTermsOfUse, color: '#06b6d4', gradient: ['#06b6d4', '#0891b2'] },
    { icon: HelpCircle, label: 'Contact Support', onPress: async () => {
      try {
        const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://www.smile-score.com';
        const supportUrl = `${appUrl}/support`;
        const canOpen = await Linking.canOpenURL(supportUrl);
        if (canOpen) {
          await Linking.openURL(supportUrl);
        } else {
          Alert.alert('Error', 'Unable to open Support');
        }
      } catch (error) {
        console.error('Error opening support:', error);
        Alert.alert('Error', 'Failed to open Support');
      }
    }, color: '#8b5cf6', gradient: ['#8b5cf6', '#6d28d9'] },
  ];

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      content: {
        padding: rs(20),
        paddingBottom: insets.bottom + rvs(20),
      },
      title: {
        fontSize: rms(28),
        fontWeight: 'bold',
        marginBottom: rvs(24),
      },
      section: {
        borderRadius: responsiveBorderRadius(12),
        padding: rs(16),
        marginBottom: rvs(20),
      },
      label: {
        fontSize: rms(12),
        marginBottom: rvs(4),
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      value: {
        fontSize: rms(16),
        fontWeight: '600',
      },
      menuSection: {
        marginBottom: rvs(24),
      },
      sectionTitle: {
        fontSize: rms(18),
        fontWeight: '600',
        marginBottom: rvs(12),
      },
      menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
      },
      menuIconContainer: {
        width: rs(40),
        height: rvs(40),
        borderRadius: responsiveBorderRadius(20),
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: rs(12),
      },
      menuLabel: {
        fontSize: rms(16),
        fontWeight: '500',
        flex: 1,
      },
      button: {
        borderRadius: responsiveBorderRadius(12),
        padding: rvs(16),
        alignItems: 'center',
        marginBottom: rvs(12),
      },
      dangerButton: {
        marginTop: rvs(20),
      },
      buttonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
    });
  }, [scaling, insets.bottom]);

  const iconScale = useSharedValue(1);
  
  const handleIconPress = () => {
    iconScale.value = withSpring(1.2, { damping: 10 }, () => {
      iconScale.value = withSpring(1, { damping: 10 });
    });
  };

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
  }));

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top }}
      showsVerticalScrollIndicator={false}
    >
      {/* Glass Header with Gradient Overlay */}
      <View style={{ position: 'relative' }}>
        <LinearGradient
          colors={isDark ? ['rgba(102, 126, 234, 0.1)', 'rgba(118, 75, 162, 0.05)'] : ['rgba(102, 126, 234, 0.08)', 'rgba(118, 75, 162, 0.04)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border + '40',
          }}
        />
        <GlassView
          intensity={isDark ? 20 : 15}
          style={{
            paddingTop: insets.top + 20,
            paddingBottom: 20,
            paddingHorizontal: scaling.scale(20),
            borderBottomWidth: 0,
          }}
        >
          <MotiView
            from={{ opacity: 0, translateY: -10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500 }}
          >
            <Text style={[styles.title, { color: theme.colors.text }]}>Profile</Text>
          </MotiView>
        </GlassView>
      </View>

      <View style={styles.content}>
        {/* Email Card */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 100 }}
        >
          <PremiumCard
            gradientColors={theme.gradients.primary}
            style={{ marginBottom: scaling.verticalScale(24) }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: isDark ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.9)' }]}>Email</Text>
                <Text style={[styles.value, { color: '#ffffff', marginTop: scaling.verticalScale(4) }]}>{user?.email}</Text>
              </View>
              {hasSubscription !== null && (
                <Badge 
                  variant={hasSubscription ? 'success' : 'warning'} 
                  size="sm"
                  style={{ marginLeft: scaling.scale(12) }}
                >
                  {hasSubscription ? 'Active' : 'Inactive'}
                </Badge>
              )}
            </View>
          </PremiumCard>
        </MotiView>

        <View style={styles.menuSection}>
          <MotiView
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 200 }}
          >
            <LinearGradient
              colors={theme.gradients.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingHorizontal: scaling.scale(16),
                paddingVertical: scaling.verticalScale(12),
                borderRadius: responsiveBorderRadius(12),
                marginBottom: scaling.verticalScale(16),
              }}
            >
              <Text style={[styles.sectionTitle, { color: '#ffffff', fontWeight: '700' }]}>Features</Text>
            </LinearGradient>
          </MotiView>
          {menuItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <MotiView
                key={item.screen}
                from={{ opacity: 0, translateX: -20 }}
                animate={{ opacity: 1, translateX: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 300 + index * 50 }}
              >
                <PremiumCard
                  onPress={() => {
                    handleIconPress();
                    navigation.navigate(item.screen);
                  }}
                  delay={index * 50}
                  gradientColors={isDark ? [theme.colors.card, theme.colors.cardSecondary] : undefined}
                  style={{ marginBottom: scaling.verticalScale(12) }}
                >
                  <View style={styles.menuItem}>
                    <LinearGradient
                      colors={item.gradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.menuIconContainer, { overflow: 'hidden' }]}
                    >
                      <Animated.View style={[{ flex: 1, justifyContent: 'center', alignItems: 'center' }, iconAnimatedStyle]}>
                        <Icon size={24} color="#ffffff" />
                      </Animated.View>
                    </LinearGradient>
                    <Text style={[styles.menuLabel, { color: theme.colors.text }]}>{item.label}</Text>
                  </View>
                </PremiumCard>
              </MotiView>
            );
          })}
          <MotiView
            from={{ opacity: 0, translateX: -20 }}
            animate={{ opacity: 1, translateX: 0 }}
            transition={{ type: 'timing', duration: 400, delay: 300 + menuItems.length * 50 }}
          >
            <PremiumCard
              onPress={handleSubscriptionPress}
              disabled={managingSubscription || checkingSubscription}
              delay={menuItems.length * 50}
              gradientColors={isDark ? [theme.colors.card, theme.colors.cardSecondary] : undefined}
              style={{ marginBottom: scaling.verticalScale(12) }}
            >
              <View style={styles.menuItem}>
                <LinearGradient
                  colors={hasSubscription ? theme.gradients.success : ['#f59e0b', '#d97706']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.menuIconContainer, { overflow: 'hidden' }]}
                >
                  {(managingSubscription || checkingSubscription) ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Settings size={24} color="#ffffff" />
                  )}
                </LinearGradient>
                <Text style={[styles.menuLabel, { color: theme.colors.text }]}>
                  {checkingSubscription 
                    ? 'Checking...' 
                    : hasSubscription 
                      ? 'Manage Subscription' 
                      : 'Subscription'}
                </Text>
              </View>
            </PremiumCard>
          </MotiView>
          {additionalMenuItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <MotiView
                key={item.screen}
                from={{ opacity: 0, translateX: -20 }}
                animate={{ opacity: 1, translateX: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 400 + (menuItems.length + index) * 50 }}
              >
                <PremiumCard
                  onPress={() => {
                    handleIconPress();
                    navigation.navigate(item.screen);
                  }}
                  delay={(menuItems.length + index) * 50}
                  gradientColors={isDark ? [theme.colors.card, theme.colors.cardSecondary] : undefined}
                  style={{ marginBottom: scaling.verticalScale(12) }}
                >
                  <View style={styles.menuItem}>
                    <LinearGradient
                      colors={item.gradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.menuIconContainer, { overflow: 'hidden' }]}
                    >
                      <Animated.View style={[{ flex: 1, justifyContent: 'center', alignItems: 'center' }, iconAnimatedStyle]}>
                        <Icon size={24} color="#ffffff" />
                      </Animated.View>
                    </LinearGradient>
                    <Text style={[styles.menuLabel, { color: theme.colors.text }]}>{item.label}</Text>
                  </View>
                </PremiumCard>
              </MotiView>
            );
          })}
        </View>

        {/* Medical Sources & Citations */}
        <View style={styles.menuSection}>
          <MotiView
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 450 }}
          >
            <LinearGradient
              colors={['#0ea5e9', '#6366f1']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingHorizontal: scaling.scale(16),
                paddingVertical: scaling.verticalScale(12),
                borderRadius: responsiveBorderRadius(12),
                marginBottom: scaling.verticalScale(16),
              }}
            >
              <Text style={[styles.sectionTitle, { color: '#ffffff', fontWeight: '700' }]}>Medical Sources & Citations</Text>
            </LinearGradient>
          </MotiView>
          <MotiView
            from={{ opacity: 0, translateX: -20 }}
            animate={{ opacity: 1, translateX: 0 }}
            transition={{ type: 'timing', duration: 400, delay: 500 }}
          >
            <PremiumCard
              gradientColors={isDark ? [theme.colors.card, theme.colors.cardSecondary] : undefined}
              style={{ marginBottom: scaling.verticalScale(12) }}
            >
              {citationLinks.map((link) => (
                <TouchableOpacity
                  key={link.url}
                  onPress={() => handleOpenExternalLink(link.url, link.label)}
                  style={{ paddingVertical: scaling.verticalScale(6) }}
                >
                  <Text style={[styles.menuLabel, { color: theme.colors.text, textDecorationLine: 'underline' }]} numberOfLines={2}>
                    {link.label}
                  </Text>
                </TouchableOpacity>
              ))}
              <Text style={[styles.label, { color: theme.colors.muted, marginTop: scaling.verticalScale(8) }]}>
                Sources for oral health recommendations shown in the app.
              </Text>
            </PremiumCard>
          </MotiView>
        </View>

        {/* Legal & Support Section */}
        <View style={styles.menuSection}>
          <MotiView
            from={{ opacity: 0, translateY: 10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 500 }}
          >
            <LinearGradient
              colors={['#667eea', '#764ba2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                paddingHorizontal: scaling.scale(16),
                paddingVertical: scaling.verticalScale(12),
                borderRadius: responsiveBorderRadius(12),
                marginBottom: scaling.verticalScale(16),
              }}
            >
              <Text style={[styles.sectionTitle, { color: '#ffffff', fontWeight: '700' }]}>Legal & Support</Text>
            </LinearGradient>
          </MotiView>
          {legalMenuItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <MotiView
                key={item.label}
                from={{ opacity: 0, translateX: -20 }}
                animate={{ opacity: 1, translateX: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 550 + index * 50 }}
              >
                <PremiumCard
                  onPress={() => {
                    handleIconPress();
                    item.onPress();
                  }}
                  delay={index * 50}
                  gradientColors={isDark ? [theme.colors.card, theme.colors.cardSecondary] : undefined}
                  style={{ marginBottom: scaling.verticalScale(12) }}
                >
                  <View style={styles.menuItem}>
                    <LinearGradient
                      colors={item.gradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.menuIconContainer, { overflow: 'hidden' }]}
                    >
                      <Animated.View style={[{ flex: 1, justifyContent: 'center', alignItems: 'center' }, iconAnimatedStyle]}>
                        <Icon size={24} color="#ffffff" />
                      </Animated.View>
                    </LinearGradient>
                    <Text style={[styles.menuLabel, { color: theme.colors.text }]}>{item.label}</Text>
                  </View>
                </PremiumCard>
              </MotiView>
            );
          })}
        </View>

        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 600 }}
        >
          <HapticButton
            title="Sign Out"
            onPress={handleSignOut}
            variant="primary"
            size="lg"
            icon={<LogOut size={20} color="#fff" />}
            gradientColors={['#ef4444', '#dc2626']}
            style={styles.dangerButton}
          />

          <TouchableOpacity 
            onPress={handleDeleteAccount}
            style={{ 
              marginTop: scaling.verticalScale(16), 
              alignItems: 'center', 
              padding: scaling.verticalScale(8) 
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', opacity: 0.6 }}>
              <Trash2 size={16} color={theme.colors.text} style={{ marginRight: 8 }} />
              <Text style={{ color: theme.colors.text, fontSize: scaling.moderateScale(14) }}>Delete Account</Text>
            </View>
          </TouchableOpacity>
        </MotiView>
      </View>
    </ScrollView>
  );
}


