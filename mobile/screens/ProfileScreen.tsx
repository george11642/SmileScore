import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, Alert, Linking, ActivityIndicator } from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { Trophy, FileText, ShoppingBag, BookOpen, Bell, Settings, BarChart3, Users } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { getApiUrl } from '../lib/utils/apiUrl';

export default function ProfileScreen({ navigation }: any) {
  const { user, signOut } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const { scaling, insets } = useResponsive();
  const [hasSubscription, setHasSubscription] = useState<boolean | null>(null);
  const [managingSubscription, setManagingSubscription] = useState(false);
  const [checkingSubscription, setCheckingSubscription] = useState(true);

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

  const menuItems = [
    { icon: Trophy, label: 'Achievements', screen: 'Achievements', color: '#f59e0b' },
    { icon: FileText, label: 'Dentist Integration', screen: 'Dentist', color: '#667eea' },
    { icon: ShoppingBag, label: 'Product Recommendations', screen: 'Products', color: '#764ba2' },
    { icon: BookOpen, label: 'Educational Content', screen: 'Learn', color: '#10b981' },
    { icon: Bell, label: 'Notification Settings', screen: 'NotificationSettings', color: '#ef4444' },
  ];

  // Additional menu items that may need conditional rendering
  const additionalMenuItems = [
    { icon: BarChart3, label: 'Progress & Analytics', screen: 'Progress', color: '#667eea' },
    { icon: Users, label: 'Affiliate Dashboard', screen: 'AffiliateDashboard', color: '#764ba2' },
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
        borderRadius: responsiveBorderRadius(12),
        padding: rs(16),
        marginBottom: rvs(12),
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

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top }}
    >
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Profile</Text>

        <View style={[styles.section, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Email</Text>
          <Text style={[styles.value, { color: theme.colors.text }]}>{user?.email}</Text>
        </View>

        <View style={styles.menuSection}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Features</Text>
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <TouchableOpacity
                key={item.screen}
                style={[styles.menuItem, { backgroundColor: theme.colors.card }]}
                onPress={() => navigation.navigate(item.screen)}
              >
                <View style={[styles.menuIconContainer, { backgroundColor: item.color + '20' }]}>
                  <Icon size={24} color={item.color} />
                </View>
                <Text style={[styles.menuLabel, { color: theme.colors.text }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            style={[styles.menuItem, { backgroundColor: theme.colors.card }]}
            onPress={handleSubscriptionPress}
            disabled={managingSubscription || checkingSubscription}
          >
            <View style={[styles.menuIconContainer, { backgroundColor: '#64748b20' }]}>
              {(managingSubscription || checkingSubscription) ? (
                <ActivityIndicator size="small" color="#64748b" />
              ) : (
                <Settings size={24} color="#64748b" />
              )}
            </View>
            <Text style={[styles.menuLabel, { color: theme.colors.text }]}>
              {checkingSubscription 
                ? 'Checking...' 
                : hasSubscription 
                  ? 'Manage Subscription' 
                  : 'Subscription'}
            </Text>
          </TouchableOpacity>
          {additionalMenuItems.map((item) => {
            const Icon = item.icon;
            return (
              <TouchableOpacity
                key={item.screen}
                style={[styles.menuItem, { backgroundColor: theme.colors.card }]}
                onPress={() => navigation.navigate(item.screen)}
              >
                <View style={[styles.menuIconContainer, { backgroundColor: item.color + '20' }]}>
                  <Icon size={24} color={item.color} />
                </View>
                <Text style={[styles.menuLabel, { color: theme.colors.text }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={[styles.button, styles.dangerButton, { backgroundColor: '#ef4444' }]}
          onPress={handleSignOut}
        >
          <Text style={styles.buttonText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}


