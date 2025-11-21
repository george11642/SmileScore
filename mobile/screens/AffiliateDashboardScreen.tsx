import React, { useEffect, useState } from 'react';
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
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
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
} from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';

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
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [loading, setLoading] = useState(true);
  const [affiliateData, setAffiliateData] = useState<AffiliateData | null>(null);
  const [monthlyEarnings, setMonthlyEarnings] = useState<MonthlyEarning[]>([]);
  const [referralUrl, setReferralUrl] = useState('');
  const [hasActiveSubscription, setHasActiveSubscription] = useState(false);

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
        .select('status')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      setHasActiveSubscription(!!data);
    } catch (error) {
      console.error('Error checking subscription:', error);
    }
  };

  const loadAffiliateData = async () => {
    if (!user) return;

    try {
      // Check if user is an affiliate (has active subscription)
      const { data: subscription } = await supabase
        .from('subscriptions')
        .select('id, status')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single();

      if (!subscription) {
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

      // Calculate referral stats
      const { data: referrals } = await supabase
        .from('subscriptions')
        .select('id, status, user_id')
        .eq('referred_by', user.id);

      const totalReferrals = referrals?.length || 0;
      const activeReferrals =
        referrals?.filter((r) => r.status === 'active').length || 0;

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
        .from('affiliate_commissions')
        .select('amount, status, created_at')
        .eq('affiliate_id', affiliate.id);

      const totalEarnings = earnings?.reduce((sum, e) => sum + (e.amount || 0), 0) || 0;
      const paidEarnings =
        earnings?.filter((e) => e.status === 'paid').reduce((sum, e) => sum + (e.amount || 0), 0) || 0;
      const pendingEarnings = totalEarnings - paidEarnings;

      // Calculate monthly breakdown
      const monthlyMap: Record<string, { earnings: number; paid: number; pending: number }> = {};
      earnings?.forEach((earning) => {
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
      const appUrl = process.env.EXPO_PUBLIC_APP_URL || 'https://smilescore.app';
      setReferralUrl(`${appUrl}/?ref=${affiliate.referral_code}`);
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
        <View style={styles.content}>
          <Text style={[styles.title, { color: theme.colors.text }]}>Affiliate Dashboard</Text>
          <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.emptyText, { color: theme.colors.text }]}>
              You need an active subscription to become an affiliate.
            </Text>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.colors.primary }]}
              onPress={() => {
                // Navigation would be handled by parent
              }}
            >
              <Text style={styles.buttonText}>View Subscription Plans</Text>
            </TouchableOpacity>
          </View>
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
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Affiliate Dashboard</Text>

        {/* Overview Section */}
        <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Overview</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Users size={24} color={theme.colors.primary} />
              <Text style={[styles.statValue, { color: theme.colors.text }]}>
                {affiliateData.total_referrals}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Total Referrals</Text>
            </View>
            <View style={styles.statItem}>
              <TrendingUp size={24} color={theme.colors.success} />
              <Text style={[styles.statValue, { color: theme.colors.text }]}>
                {affiliateData.active_referrals}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Active Referrals</Text>
            </View>
            <View style={styles.statItem}>
              <DollarSign size={24} color={theme.colors.accent} />
              <Text style={[styles.statValue, { color: theme.colors.text }]}>
                {getTierLabel(affiliateData.commission_tier)}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Commission Tier</Text>
            </View>
          </View>
        </View>

        {/* Earnings Section */}
        <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Earnings</Text>
          <View style={styles.earningsSummary}>
            <View style={styles.earningItem}>
              <Text style={[styles.earningLabel, { color: theme.colors.textSecondary }]}>Total Earnings</Text>
              <Text style={[styles.earningValue, { color: theme.colors.text }]}>
                ${affiliateData.total_earnings.toFixed(2)}
              </Text>
            </View>
            <View style={styles.earningItem}>
              <View style={styles.earningStatus}>
                <CheckCircle size={16} color={theme.colors.success} />
                <Text style={[styles.earningLabel, { color: theme.colors.textSecondary }]}>Paid</Text>
              </View>
              <Text style={[styles.earningValue, { color: theme.colors.success }]}>
                ${affiliateData.paid_earnings.toFixed(2)}
              </Text>
            </View>
            <View style={styles.earningItem}>
              <View style={styles.earningStatus}>
                <Clock size={16} color={theme.colors.accent} />
                <Text style={[styles.earningLabel, { color: theme.colors.textSecondary }]}>Pending</Text>
              </View>
              <Text style={[styles.earningValue, { color: theme.colors.accent }]}>
                ${affiliateData.pending_earnings.toFixed(2)}
              </Text>
            </View>
          </View>

          {/* Monthly Breakdown */}
          {monthlyEarnings.length > 0 && (
            <View style={styles.monthlySection}>
              <Text style={[styles.subsectionTitle, { color: theme.colors.text }]}>Monthly Breakdown</Text>
              {monthlyEarnings.map((month, index) => (
                <View key={index} style={styles.monthlyItem}>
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
              ))}
            </View>
          )}
        </View>

        {/* Referral Tools */}
        <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Referral Tools</Text>

          {/* Referral Code */}
          <View style={styles.referralCodeSection}>
            <Text style={[styles.referralLabel, { color: theme.colors.textSecondary }]}>Your Referral Code</Text>
            <View style={styles.referralCodeContainer}>
              <Text style={[styles.referralCode, { color: theme.colors.text }]}>
                {affiliateData.referral_code}
              </Text>
              <TouchableOpacity
                style={[styles.copyButton, { backgroundColor: theme.colors.background }]}
                onPress={copyReferralCode}
              >
                <Copy size={18} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Referral URL */}
          <View style={styles.referralUrlSection}>
            <Text style={[styles.referralLabel, { color: theme.colors.textSecondary }]}>Referral Link</Text>
            <View style={styles.referralUrlContainer}>
              <Text style={[styles.referralUrl, { color: theme.colors.text }]} numberOfLines={1}>
                {referralUrl}
              </Text>
              <TouchableOpacity
                style={[styles.shareButton, { backgroundColor: theme.colors.primary }]}
                onPress={copyReferralLink}
              >
                <Share2 size={18} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          {/* QR Code */}
          {referralUrl && (
            <View style={styles.qrSection}>
              <Text style={[styles.referralLabel, { color: theme.colors.textSecondary }]}>QR Code</Text>
              <View style={styles.qrContainer}>
                <QRCode value={referralUrl} size={150} />
              </View>
              <Text style={[styles.qrHint, { color: theme.colors.textSecondary }]}>
                Share this QR code for easy referrals
              </Text>
            </View>
          )}

          {/* Explainer Text */}
          <View style={styles.explainerSection}>
            <Text style={[styles.explainerTitle, { color: theme.colors.text }]}>How It Works</Text>
            <Text style={[styles.explainerText, { color: theme.colors.textSecondary }]}>
              Share your referral link or code with friends. When they sign up and subscribe, you'll earn{' '}
              {affiliateData.commission_percentage}% commission on their subscription payments.
            </Text>
          </View>
        </View>

        {/* Payout Status */}
        <View style={[styles.card, { backgroundColor: theme.colors.card }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Payout Status</Text>
          <Text style={[styles.payoutText, { color: theme.colors.textSecondary }]}>
            Payouts are processed manually by our team. You'll receive a notification when your payout is
            processed.
          </Text>
          {affiliateData.pending_earnings > 0 && (
            <View style={styles.payoutAlert}>
              <Clock size={20} color={theme.colors.accent} />
              <Text style={[styles.payoutAlertText, { color: theme.colors.text }]}>
                You have ${affiliateData.pending_earnings.toFixed(2)} pending payout
              </Text>
            </View>
          )}
        </View>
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
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 24,
  },
  card: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)' }
      : {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 3,
        }),
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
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
    fontSize: 24,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  earningsSummary: {
    gap: 16,
  },
  earningItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  earningStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  earningLabel: {
    fontSize: 14,
  },
  earningValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  monthlySection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  monthlyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  monthLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  monthEarnings: {
    fontSize: 12,
  },
  monthStatus: {
    alignItems: 'flex-end',
  },
  monthPaid: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  monthPending: {
    fontSize: 12,
    fontWeight: '600',
  },
  referralCodeSection: {
    marginBottom: 20,
  },
  referralLabel: {
    fontSize: 14,
    marginBottom: 8,
  },
  referralCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  referralCode: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2,
    padding: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    textAlign: 'center',
  },
  copyButton: {
    padding: 12,
    borderRadius: 8,
  },
  referralUrlSection: {
    marginBottom: 20,
  },
  referralUrlContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  referralUrl: {
    flex: 1,
    fontSize: 12,
    padding: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
  },
  shareButton: {
    padding: 12,
    borderRadius: 8,
  },
  qrSection: {
    alignItems: 'center',
    marginBottom: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  qrContainer: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginVertical: 12,
  },
  qrHint: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  explainerSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  explainerTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  explainerText: {
    fontSize: 14,
    lineHeight: 20,
  },
  payoutText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  payoutAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
  },
  payoutAlertText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 16,
    padding: 40,
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

