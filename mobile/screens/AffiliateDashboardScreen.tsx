import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Share,
  Alert,
  TextInput,
  Linking,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { openWebApp } from '../lib/auth/webSync';
import {
  Users,
  DollarSign,
  TrendingUp,
  Copy,
  Share2,
  QrCode,
  Calendar,
  CheckCircle,
  Clock,
  ExternalLink,
} from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';
import { PremiumCard } from '../components/ui/PremiumCard';
import { GlassView } from '../components/ui/GlassView';
import { HapticButton } from '../components/ui/HapticButton';
import { MotiView } from 'moti';
import { AnimatedText } from '../components/ui/AnimatedText';
import { GlassInput } from '../components/ui/GlassInput';
import * as Haptics from 'expo-haptics';

type AffiliateData = {
  referral_code: string;
  total_referrals: number;
  active_referrals: number;
  commission_tier: 'base' | 'tier_2' | 'tier_3';
  commission_percentage: number;
  total_earnings: number;
  pending_earnings: number;
  paid_earnings: number;
};

type MonthlyEarning = {
  month: string;
  earnings: number;
  paid: number;
  pending: number;
};

export default function AffiliateDashboardScreen() {
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isDark = colorScheme === 'dark';
  const [loading, setLoading] = useState(true);
  const [affiliateData, setAffiliateData] = useState<AffiliateData | null>(null);
  const [monthlyEarnings, setMonthlyEarnings] = useState<MonthlyEarning[]>([]);
  const [referralUrl, setReferralUrl] = useState('');
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);
  const [enteredReferralCode, setEnteredReferralCode] = useState('');
  const [applyingCode, setApplyingCode] = useState(false);

  // Create scaling shortcuts with safe fallbacks
  const rs = scaling?.scale || ((size: number) => size);
  const rvs = scaling?.verticalScale || ((size: number) => size);
  const rms = scaling?.moderateScale || ((size: number) => size);

  useEffect(() => {
    if (user) {
      checkSubscription();
      loadAffiliateData();
    }
  }, [user]);

  const checkSubscription = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('subscriptions')
        .select('status, current_period_end')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      if (data) {
        // Check if subscription has expired
        if (data.current_period_end) {
          const expirationDate = new Date(data.current_period_end);
          const now = new Date();
          if (expirationDate <= now) {
            // Subscription has expired
            setHasActiveSubscription(false);
            return;
          }
        }
        setHasActiveSubscription(true);
      } else {
        setHasActiveSubscription(false);
      }
    } catch (error) {
      console.error('Error checking subscription:', error);
      setHasActiveSubscription(false);
    }
  };

  const loadAffiliateData = async () => {
    if (!user) return;

    try {
      // Check if user is an affiliate (has active subscription)
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('id, status, current_period_end')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      // Check if subscription exists and hasn't expired
      let hasValidSubscription = !!subscription && subscription.status === 'active';
      if (hasValidSubscription && subscription && subscription.current_period_end) {
        const expirationDate = new Date(subscription.current_period_end);
        const now = new Date();
        if (expirationDate <= now) {
          // Subscription has expired
          hasValidSubscription = false;
        }
      }

      if (!hasValidSubscription) {
        setLoading(false);
        return;
      }

      // Load or create affiliate record
      let { data: affiliate } = await supabase
        .from('affiliates')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (!affiliate) {
        // Create affiliate record
        const referralCode = user.id.substring(0, 8).toUpperCase();
        const { data: newAffiliate } = await supabase
          .from('affiliates')
          .insert({
            user_id: user.id,
            referral_code: referralCode,
            commission_tier: 'base',
            commission_percentage: 20,
          })
          .select()
          .single();

        affiliate = newAffiliate;
      }

      if (!affiliate) {
        setLoading(false);
        return;
      }

      // Calculate referral stats using referrals table
      const { data: referralData } = await supabase
        .from('referrals')
        .select('id, is_converted, referred_user_id')
        .eq('affiliate_id', affiliate.id);

      const totalReferrals = referralData?.length || 0;
      const activeReferrals =
        referralData?.filter((r) => r.is_converted).length || 0;

      // Determine commission tier
      let commissionTier: 'base' | 'tier_2' | 'tier_3' = 'base';
      let commissionPercentage = 20;

      if (activeReferrals >= 50) {
        commissionTier = 'tier_3';
        commissionPercentage = 30;
      } else if (activeReferrals >= 10) {
        commissionTier = 'tier_2';
        commissionPercentage = 25;
      }

      // Load earnings
      const { data: earnings } = await supabase
        .from('commissions')
        .select('amount, status, created_at')
        .eq('affiliate_id', affiliate.id);

      const totalEarnings = earnings?.reduce((sum, e) => sum + (e.amount || 0), 0) || 0;
      const paidEarnings =
        earnings?.filter((e) => e.status === 'paid').reduce((sum, e) => sum + (e.amount || 0), 0) || 0;
      const pendingEarnings = totalEarnings - paidEarnings;

      // Calculate monthly breakdown
      const monthlyMap: Record<string, { earnings: number; paid: number; pending: number }> = {};
      earnings?.forEach((earning) => {
        if (!earning.created_at) return; // Skip earnings without dates
        const month = new Date(earning.created_at).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
        });
        if (!monthlyMap[month]) {
          monthlyMap[month] = { earnings: 0, paid: 0, pending: 0 };
        }
        monthlyMap[month].earnings += earning.amount || 0;
        if (earning.status === 'paid') {
          monthlyMap[month].paid += earning.amount || 0;
        } else {
          monthlyMap[month].pending += earning.amount || 0;
        }
      });

      const monthly = Object.entries(monthlyMap)
        .map(([month, data]) => ({
          month,
          ...data,
        }))
        .sort((a, b) => new Date(b.month).getTime() - new Date(a.month).getTime())
        .slice(0, 6);

      setAffiliateData({
        referral_code: affiliate.referral_code,
        total_referrals: totalReferrals,
        active_referrals: activeReferrals,
        commission_tier: commissionTier,
        commission_percentage: commissionPercentage,
        total_earnings: totalEarnings,
        pending_earnings: pendingEarnings,
        paid_earnings: paidEarnings,
      });

      setMonthlyEarnings(monthly);

      // Generate referral URL
      if (affiliate.referral_code) {
        const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://smile-score.com';
        setReferralUrl(`${appUrl}/ref/${affiliate.referral_code}`);
      } else {
        console.error('Affiliate referral code is missing');
        setReferralUrl('');
      }
    } catch (error) {
      console.error('Error loading affiliate data:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyReferralLink = async () => {
    await Share.share({
      message: `Check out SmileScore! Use my referral link: ${referralUrl}`,
      url: referralUrl,
    });
  };

  const copyReferralCode = async () => {
    if (!affiliateData) return;

    if (Platform.OS === 'web') {
      navigator.clipboard.writeText(affiliateData.referral_code);
      Alert.alert('Copied!', 'Referral code copied to clipboard');
    } else {
      await Share.share({
        message: `My SmileScore referral code: ${affiliateData.referral_code}`,
      });
    }
  };

  const applyReferralCode = async () => {
    if (!enteredReferralCode.trim() || !user) return;
    
    setApplyingCode(true);
    try {
      // Check if the referral code exists
      const { data: affiliate } = await supabase
        .from('affiliates')
        .select('id, user_id')
        .eq('referral_code', enteredReferralCode.trim().toUpperCase())
        .single();

      if (!affiliate) {
        Alert.alert('Invalid Code', 'The referral code you entered is not valid.');
        setApplyingCode(false);
        return;
      }

      if (affiliate.user_id === user.id) {
        Alert.alert('Invalid Code', 'You cannot use your own referral code.');
        setApplyingCode(false);
        return;
      }

      // Create referral record in referrals table
      const { error } = await supabase
        .from('referrals')
        .insert({
          affiliate_id: affiliate.id,
          referred_user_id: user.id,
          is_converted: false,
        });

      if (error) {
        throw error;
      }

      Alert.alert('Success!', 'Referral code applied successfully.');
      setEnteredReferralCode('');
    } catch (error) {
      console.error('Error applying referral code:', error);
      Alert.alert('Error', 'Failed to apply referral code. Please try again.');
    } finally {
      setApplyingCode(false);
    }
  };

  const getTierLabel = (tier: string) => {
    switch (tier) {
      case 'tier_3':
        return 'Tier 3 (30%)';
      case 'tier_2':
        return 'Tier 2 (25%)';
      default:
        return 'Base (20%)';
    }
  };

  const styles = useMemo(() => {
    // Use scaling with safe fallbacks
    const rs = scaling?.scale || ((size: number) => size);
    const rvs = scaling?.verticalScale || ((size: number) => size);
    const rms = scaling?.moderateScale || ((size: number) => size);
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
      },
      content: {
        padding: rs(20),
        paddingBottom: insets.bottom + rvs(40),
        paddingTop: insets.top + rvs(20),
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
        marginBottom: rvs(24),
      },
      card: {
        borderRadius: responsiveBorderRadius(20),
        padding: rs(24),
        marginBottom: rvs(24),
        borderWidth: 1,
        ...(Platform.OS === 'web'
          ? { boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)' }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: rvs(4) },
              shadowOpacity: 0.08,
              shadowRadius: rvs(12),
              elevation: 5,
            }),
      },
      sectionTitle: {
        fontSize: rms(18),
        fontWeight: '700',
        marginBottom: rvs(16),
      },
      statsGrid: {
        flexDirection: 'row',
        justifyContent: 'space-around',
      },
      statItem: {
        alignItems: 'center',
        flex: 1,
      },
      statValue: {
        fontSize: rms(24),
        fontWeight: '700',
        marginTop: rvs(8),
        marginBottom: rvs(4),
      },
      statLabel: {
        fontSize: rms(12),
        textAlign: 'center',
      },
      earningsSummary: {
        gap: rvs(16),
      },
      earningItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: rvs(12),
        borderBottomWidth: 1,
      },
      earningStatus: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(6),
      },
      earningLabel: {
        fontSize: rms(14),
      },
      earningValue: {
        fontSize: rms(18),
        fontWeight: '700',
      },
      monthlySection: {
        marginTop: rvs(20),
        paddingTop: rvs(20),
        borderTopWidth: 1,
      },
      subsectionTitle: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(12),
      },
      monthlyItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: rvs(12),
        borderBottomWidth: 1,
      },
      monthLabel: {
        fontSize: rms(14),
        fontWeight: '600',
        marginBottom: rvs(4),
      },
      monthEarnings: {
        fontSize: rms(12),
      },
      monthStatus: {
        alignItems: 'flex-end',
      },
      monthPaid: {
        fontSize: rms(12),
        fontWeight: '600',
        marginBottom: rvs(2),
      },
      monthPending: {
        fontSize: rms(12),
        fontWeight: '600',
      },
      referralCodeSection: {
        marginBottom: rvs(20),
      },
      referralLabel: {
        fontSize: rms(14),
        marginBottom: rvs(8),
      },
      referralCodeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(12),
      },
      referralCode: {
        flex: 1,
        fontSize: rms(18),
        fontWeight: '700',
        letterSpacing: 2,
        padding: rvs(14),
        borderRadius: responsiveBorderRadius(12),
        textAlign: 'center',
        borderWidth: 1,
      },
      referralCodeInput: {
        flex: 1,
        fontSize: rms(18),
        fontWeight: '600',
        letterSpacing: 1,
        padding: rvs(14),
        borderRadius: responsiveBorderRadius(12),
        textAlign: 'center',
        borderWidth: 1.5,
      },
      copyButton: {
        padding: rvs(14),
        borderRadius: responsiveBorderRadius(12),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.1,
          shadowRadius: rvs(4),
          elevation: 3,
        }),
      },
      referralUrlSection: {
        marginBottom: rvs(20),
      },
      referralUrlContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(12),
      },
      referralUrl: {
        flex: 1,
        fontSize: rms(13),
        padding: rvs(14),
        borderRadius: responsiveBorderRadius(12),
        borderWidth: 1,
      },
      shareButton: {
        padding: rvs(14),
        borderRadius: responsiveBorderRadius(12),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(2) },
          shadowOpacity: 0.15,
          shadowRadius: rvs(8),
          elevation: 4,
        }),
      },
      qrSection: {
        alignItems: 'center',
        marginBottom: rvs(20),
        paddingTop: rvs(20),
        borderTopWidth: 1,
      },
      qrContainer: {
        padding: rs(20),
        borderRadius: responsiveBorderRadius(16),
        marginVertical: rvs(16),
        borderWidth: 1,
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.1,
          shadowRadius: rvs(12),
          elevation: 5,
        }),
      },
      qrHint: {
        fontSize: rms(12),
        textAlign: 'center',
        marginTop: rvs(8),
      },
      explainerSection: {
        marginTop: rvs(20),
        paddingTop: rvs(20),
        borderTopWidth: 1,
      },
      explainerTitle: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(8),
      },
      explainerText: {
        fontSize: rms(14),
        lineHeight: rms(20),
      },
      payoutText: {
        fontSize: rms(14),
        lineHeight: rms(20),
        marginBottom: rvs(12),
      },
      payoutAlert: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(8),
        padding: rvs(14),
        borderRadius: responsiveBorderRadius(12),
        borderWidth: 1,
      },
      payoutAlertText: {
        fontSize: rms(14),
        fontWeight: '500',
        flex: 1,
      },
      emptyText: {
        textAlign: 'center',
        fontSize: rms(16),
        padding: rs(40),
      },
      button: {
        paddingVertical: rvs(12),
        paddingHorizontal: rs(24),
        borderRadius: responsiveBorderRadius(12),
        alignItems: 'center',
        marginTop: rvs(16),
      },
      buttonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
      webDashboardSection: {
        marginTop: rvs(20),
        paddingTop: rvs(20),
        borderTopWidth: 1,
      },
      webDashboardTitle: {
        fontSize: rms(16),
        fontWeight: '600',
        marginBottom: rvs(8),
      },
      webDashboardText: {
        fontSize: rms(14),
        lineHeight: rms(20),
        marginBottom: rvs(16),
      },
      webDashboardButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: rs(8),
        paddingVertical: rvs(14),
        paddingHorizontal: rs(20),
        borderRadius: responsiveBorderRadius(12),
        ...(Platform.OS === 'web' ? {
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        } : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: rvs(4) },
          shadowOpacity: 0.15,
          shadowRadius: rvs(12),
          elevation: 5,
        }),
      },
      webDashboardButtonText: {
        color: '#fff',
        fontSize: rms(16),
        fontWeight: '600',
      },
    });
  }, [scaling, insets.top, insets.bottom]);

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!hasActiveSubscription) {
    return (
      <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <GlassView
          intensity={isDark ? 20 : 15}
          style={{
            paddingTop: insets.top + 20,
            paddingBottom: 20,
            paddingHorizontal: rs(20),
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border + '40',
          }}
        >
          <MotiView
            from={{ opacity: 0, translateY: -10 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500 }}
          >
            <Text style={[styles.title, { color: theme.colors.text }]}>Affiliate Dashboard</Text>
          </MotiView>
        </GlassView>
        <View style={styles.content}>
          <MotiView
            from={{ opacity: 0, translateY: 20 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 500, delay: 100 }}
          >
            <PremiumCard variant="default" style={{ marginBottom: rvs(24) }}>
              <Text style={[styles.emptyText, { color: theme.colors.text, textAlign: 'center' }]}>
                You need an active subscription to become an affiliate.
              </Text>
              <HapticButton
                title="View Subscription Plans"
                onPress={() => {
                  // Navigation would be handled by parent
                }}
                variant="primary"
                size="lg"
                style={{ marginTop: rvs(20) }}
              />
            </PremiumCard>
          </MotiView>
        </View>
      </ScrollView>
    );
  }

  if (!affiliateData) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
          Loading affiliate data...
        </Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + rvs(24) }}
      showsVerticalScrollIndicator={false}
    >
      {/* Glass Header */}
      <GlassView
        intensity={isDark ? 20 : 15}
        style={{
          paddingTop: insets.top + 20,
          paddingBottom: 20,
          paddingHorizontal: rs(20),
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border + '40',
        }}
      >
        <MotiView
          from={{ opacity: 0, translateY: -10 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500 }}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>Affiliate Dashboard</Text>
        </MotiView>
      </GlassView>

      <View style={[styles.content, { paddingTop: rvs(24) }]}>

        {/* Overview Section */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 100 }}
        >
          <PremiumCard variant="default" style={{ marginBottom: rvs(24) }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Overview</Text>
            <View style={styles.statsGrid}>
              <MotiView
                from={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'timing', duration: 400, delay: 200 }}
              >
                <View style={styles.statItem}>
                  <Users size={24} color={theme.colors.primary} />
                  <AnimatedText 
                    value={affiliateData.total_referrals} 
                    style={{ ...styles.statValue, color: theme.colors.text }}
                  />
                  <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Total Referrals</Text>
                </View>
              </MotiView>
              <MotiView
                from={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'timing', duration: 400, delay: 250 }}
              >
                <View style={styles.statItem}>
                  <TrendingUp size={24} color={theme.colors.success} />
                  <AnimatedText 
                    value={affiliateData.active_referrals} 
                    style={{ ...styles.statValue, color: theme.colors.text }}
                  />
                  <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Active Referrals</Text>
                </View>
              </MotiView>
              <MotiView
                from={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'timing', duration: 400, delay: 300 }}
              >
                <View style={styles.statItem}>
                  <DollarSign size={24} color={theme.colors.accent} />
                  <Text style={[styles.statValue, { color: theme.colors.text }]}>
                    {getTierLabel(affiliateData.commission_tier)}
                  </Text>
                  <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Commission Tier</Text>
                </View>
              </MotiView>
            </View>
          </PremiumCard>
        </MotiView>

        {/* Earnings Section */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 200 }}
        >
          <PremiumCard variant="default" style={{ marginBottom: rvs(24) }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Earnings</Text>
            <View style={styles.earningsSummary}>
              <MotiView
                from={{ opacity: 0, translateX: -10 }}
                animate={{ opacity: 1, translateX: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 300 }}
              >
                <View style={styles.earningItem}>
                  <Text style={[styles.earningLabel, { color: theme.colors.textSecondary }]}>Total Earnings</Text>
                  <AnimatedText 
                    value={affiliateData.total_earnings} 
                    formatter={(val) => `$${val.toFixed(2)}`}
                    style={{ ...styles.earningValue, color: theme.colors.text }}
                  />
                </View>
              </MotiView>
              <MotiView
                from={{ opacity: 0, translateX: -10 }}
                animate={{ opacity: 1, translateX: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 350 }}
              >
                <View style={styles.earningItem}>
                  <View style={styles.earningStatus}>
                    <CheckCircle size={16} color={theme.colors.success} />
                    <Text style={[styles.earningLabel, { color: theme.colors.textSecondary }]}>Paid</Text>
                  </View>
                  <AnimatedText 
                    value={affiliateData.paid_earnings} 
                    formatter={(val) => `$${val.toFixed(2)}`}
                    style={{ ...styles.earningValue, color: theme.colors.success }}
                  />
                </View>
              </MotiView>
              <MotiView
                from={{ opacity: 0, translateX: -10 }}
                animate={{ opacity: 1, translateX: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 400 }}
              >
                <View style={styles.earningItem}>
                  <View style={styles.earningStatus}>
                    <Clock size={16} color={theme.colors.accent} />
                    <Text style={[styles.earningLabel, { color: theme.colors.textSecondary }]}>Pending</Text>
                  </View>
                  <AnimatedText 
                    value={affiliateData.pending_earnings} 
                    formatter={(val) => `$${val.toFixed(2)}`}
                    style={{ ...styles.earningValue, color: theme.colors.accent }}
                  />
                </View>
              </MotiView>
            </View>

            {/* Monthly Breakdown */}
            {monthlyEarnings.length > 0 && (
              <View style={styles.monthlySection}>
                <Text style={[styles.subsectionTitle, { color: theme.colors.text }]}>Monthly Breakdown</Text>
                {monthlyEarnings.map((month, index) => (
                  <MotiView
                    key={index}
                    from={{ opacity: 0, translateY: 10 }}
                    animate={{ opacity: 1, translateY: 0 }}
                    transition={{ type: 'timing', duration: 400, delay: 450 + index * 50 }}
                  >
                    <View style={styles.monthlyItem}>
                      <View>
                        <Text style={[styles.monthLabel, { color: theme.colors.text }]}>{month.month}</Text>
                        <Text style={[styles.monthEarnings, { color: theme.colors.textSecondary }]}>
                          Total: ${month.earnings.toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.monthStatus}>
                        <Text style={[styles.monthPaid, { color: theme.colors.success }]}>
                          Paid: ${month.paid.toFixed(2)}
                        </Text>
                        {month.pending > 0 && (
                          <Text style={[styles.monthPending, { color: theme.colors.accent }]}>
                            Pending: ${month.pending.toFixed(2)}
                          </Text>
                        )}
                      </View>
                    </View>
                  </MotiView>
                ))}
              </View>
            )}
          </PremiumCard>
        </MotiView>

        {/* Referral Tools */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 300 }}
        >
          <PremiumCard variant="default" style={{ marginBottom: rvs(24) }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Referral Tools</Text>

            {/* Enter Referral Code Section */}
            <MotiView
              from={{ opacity: 0, translateY: 10 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 400, delay: 400 }}
            >
              <View style={styles.referralCodeSection}>
                <Text style={[styles.referralLabel, { color: theme.colors.text, fontWeight: '600', marginBottom: rvs(12) }]}>Enter Referral Code</Text>
                <View style={styles.referralCodeContainer}>
                  <GlassInput
                    value={enteredReferralCode}
                    onChangeText={setEnteredReferralCode}
                    placeholder="Enter code here"
                    autoCapitalize="characters"
                    maxLength={20}
                    style={{ flex: 1 }}
                  />
                  <HapticButton
                    title={applyingCode ? "" : "Apply"}
                    onPress={applyReferralCode}
                    disabled={!enteredReferralCode.trim() || applyingCode}
                    loading={applyingCode}
                    variant="primary"
                    size="md"
                    style={{ marginLeft: rs(12) }}
                  />
                </View>
                <Text style={[styles.qrHint, { color: theme.colors.textSecondary, marginTop: rvs(8), fontSize: rms(12) }]}>
                  Have a referral code? Enter it above to support a friend
                </Text>
              </View>
            </MotiView>

            <MotiView
              from={{ opacity: 0, translateY: 10 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 400, delay: 450 }}
            >
              <View style={[styles.qrSection, { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: rvs(20), marginTop: rvs(20) }]}>
                <Text style={[styles.referralLabel, { color: theme.colors.text, fontWeight: '600' }]}>Your Referral Code</Text>
                <View style={styles.referralCodeContainer}>
                  <PremiumCard variant="outline" style={{ flex: 1, padding: rvs(14) }}>
                    <Text style={{ color: theme.colors.text, fontSize: rms(18), fontWeight: '700', letterSpacing: 2, textAlign: 'center' }}>
                      {affiliateData.referral_code}
                    </Text>
                  </PremiumCard>
                  <HapticButton
                    title=""
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      copyReferralCode();
                    }}
                    variant="ghost"
                    size="md"
                    icon={<Copy size={20} color={theme.colors.primary} />}
                    style={{ marginLeft: rs(12) }}
                  />
                </View>
              </View>
            </MotiView>

            {/* Referral URL */}
            <MotiView
              from={{ opacity: 0, translateY: 10 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 400, delay: 500 }}
            >
              <View style={styles.referralUrlSection}>
                <Text style={[styles.referralLabel, { color: theme.colors.text, fontWeight: '600' }]}>Referral Link</Text>
                <View style={styles.referralUrlContainer}>
                  <PremiumCard variant="outline" style={{ flex: 1, padding: rvs(14) }}>
                    <Text style={{ color: theme.colors.text, fontSize: rms(13) }} numberOfLines={1}>
                      {referralUrl}
                    </Text>
                  </PremiumCard>
                  <HapticButton
                    title=""
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      copyReferralLink();
                    }}
                    variant="primary"
                    size="md"
                    icon={<Share2 size={20} color="#fff" />}
                    style={{ marginLeft: rs(12) }}
                  />
                </View>
              </View>
            </MotiView>

            {/* QR Code */}
            {referralUrl && (
              <MotiView
                from={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'timing', duration: 400, delay: 550 }}
              >
                <View style={[styles.qrSection, { borderTopWidth: 1, borderTopColor: theme.colors.border }]}>
                  <Text style={[styles.referralLabel, { color: theme.colors.text, fontWeight: '600' }]}>QR Code</Text>
                  <PremiumCard variant="outline" style={{ padding: rs(20), marginTop: rvs(12) }}>
                    <QRCode 
                      value={referralUrl} 
                      size={150}
                      backgroundColor={theme.colors.card}
                      color={theme.colors.text}
                    />
                  </PremiumCard>
                  <Text style={[styles.qrHint, { color: theme.colors.textSecondary }]}>
                    Share this QR code for easy referrals
                  </Text>
                </View>
              </MotiView>
            )}

            {/* Explainer Text */}
            <MotiView
              from={{ opacity: 0, translateY: 10 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 400, delay: 600 }}
            >
              <View style={styles.explainerSection}>
                <Text style={[styles.explainerTitle, { color: theme.colors.text }]}>How It Works</Text>
                <Text style={[styles.explainerText, { color: theme.colors.textSecondary }]}>
                  Share your referral link or code with friends. When they sign up and subscribe, you'll earn{' '}
                  {affiliateData.commission_percentage}% commission on their subscription payments.
                </Text>
              </View>
            </MotiView>
          </PremiumCard>
        </MotiView>

        {/* Payout Status */}
        <MotiView
          from={{ opacity: 0, translateY: 20 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: 'timing', duration: 500, delay: 400 }}
        >
          <PremiumCard variant="default" style={{ marginBottom: rvs(24) }}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Payout Status</Text>
            <Text style={[styles.payoutText, { color: theme.colors.textSecondary }]}>
              Payouts are processed manually by our team. You'll receive a notification when your payout is
              processed.
            </Text>
            {affiliateData.pending_earnings > 0 && (
              <MotiView
                from={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'timing', duration: 400, delay: 500 }}
              >
                <PremiumCard 
                  variant="outline" 
                  style={{ 
                    marginTop: rvs(16),
                    backgroundColor: theme.colors.warningLight,
                    borderColor: theme.colors.warning 
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8) }}>
                    <Clock size={20} color={theme.colors.warning} />
                    <Text style={[styles.payoutAlertText, { color: theme.colors.text, flex: 1 }]}>
                      You have ${affiliateData.pending_earnings.toFixed(2)} pending payout
                    </Text>
                  </View>
                </PremiumCard>
              </MotiView>
            )}
            
            {/* Web Dashboard Link */}
            <View style={styles.webDashboardSection}>
              <Text style={[styles.webDashboardTitle, { color: theme.colors.text }]}>
                Manage Payouts on Web Dashboard
              </Text>
              <Text style={[styles.webDashboardText, { color: theme.colors.textSecondary }]}>
                For detailed payout information, commission history, and payout management, visit the web affiliate dashboard.
              </Text>
              <HapticButton
                title="Open Web Dashboard"
                onPress={async () => {
                  try {
                    await openWebApp('/dashboard/affiliate');
                  } catch (error) {
                    console.error('Failed to open web dashboard:', error);
                    Alert.alert('Error', 'Could not open web dashboard. Please try again.');
                  }
                }}
                variant="primary"
                size="lg"
                icon={<ExternalLink size={18} color="#fff" />}
                style={{ marginTop: rvs(16) }}
              />
            </View>
          </PremiumCard>
        </MotiView>
      </View>
    </ScrollView>
  );
}

