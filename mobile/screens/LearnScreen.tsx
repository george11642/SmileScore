import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { BookOpen, Video, Lock, CheckCircle2 } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useNavigation } from '@react-navigation/native';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { PremiumCard } from '../components/ui/PremiumCard';
import { GlassView } from '../components/ui/GlassView';
import { MotiView } from 'moti';
import * as Haptics from 'expo-haptics';

type EducationalContent = {
  id: string;
  title: string;
  content_type: 'article' | 'video';
  content: string;
  category: string;
  tags: string[];
  is_pro_only: boolean;
};

const categories = [
  { value: 'brushing_technique', label: 'Brushing Technique' },
  { value: 'flossing_tips', label: 'Flossing Tips' },
  { value: 'understanding_score', label: 'Understanding Your Score' },
  { value: 'when_to_see_dentist', label: 'When to See a Dentist' },
  { value: 'basics', label: 'Oral Hygiene Basics' },
];

export default function LearnScreen() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const isDark = colorScheme === 'dark';
  const [content, setContent] = useState<EducationalContent[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      loadSubscriptionTier();
      loadContent();
    }
  }, [user, selectedCategory]);

  const loadSubscriptionTier = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('subscriptions')
      .select('tier, current_period_end')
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
          setSubscriptionTier(null);
          return;
        }
      }
      setSubscriptionTier(data.tier);
    }
  };

  const loadContent = async () => {
    if (!user) return;

    try {
      let query = supabase
        .from('educational_content')
        .select('*')
        .order('display_order', { ascending: true });

      if (selectedCategory) {
        query = query.eq('category', selectedCategory);
      }

      const { data } = await query;

      if (data) {
        setContent(data);
      }
    } catch (error) {
      console.error('Error loading content:', error);
    } finally {
      setLoading(false);
    }
  };

  const canAccess = (item: EducationalContent) => {
    if (!item.is_pro_only) return true;
    return subscriptionTier === 'pro';
  };

  const styles = useMemo(() => {
    const rs = scaling.scale;
    const rvs = scaling.verticalScale;
    const rms = scaling.moderateScale;
    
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
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
        marginBottom: rvs(8),
      },
      subtitle: {
        fontSize: rms(16),
        marginBottom: rvs(24),
      },
      categoryScroll: {
        marginBottom: rvs(24),
      },
      categoryButton: {
        paddingHorizontal: rs(16),
        paddingVertical: rvs(8),
        borderRadius: responsiveBorderRadius(20),
        marginRight: rs(8),
      },
      categoryButtonActive: {
        backgroundColor: '#667eea',
      },
      categoryButtonText: {
        fontSize: rms(14),
        fontWeight: '500',
      },
      categoryButtonTextActive: {
        color: '#fff',
      },
      contentList: {
        gap: rvs(16),
      },
      contentCard: {
        marginBottom: rvs(16),
      },
      contentCardLocked: {
        opacity: 0.6,
      },
      contentHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: rvs(12),
      },
      proBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#764ba2',
        paddingHorizontal: rs(8),
        paddingVertical: rvs(4),
        borderRadius: responsiveBorderRadius(8),
        gap: rs(4),
      },
      proBadgeText: {
        color: '#fff',
        fontSize: rms(10),
        fontWeight: '600',
      },
      contentTitle: {
        fontSize: rms(18),
        fontWeight: '600',
        marginBottom: rvs(8),
      },
      contentCategory: {
        fontSize: rms(14),
      },
      lockedText: {
        fontSize: rms(12),
        marginTop: rvs(8),
        fontStyle: 'italic',
      },
      emptyText: {
        textAlign: 'center',
        padding: rs(40),
        fontSize: rms(16),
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

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + scaling.verticalScale(20) }}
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
          <Text style={[styles.title, { color: theme.colors.text }]}>Educational Content</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Learn about proper oral hygiene techniques
          </Text>
        </MotiView>
      </GlassView>

      <View style={[styles.content, { paddingTop: scaling.verticalScale(20) }]}>
        {/* Category Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
          <MotiView
            from={{ opacity: 0, translateX: -20 }}
            animate={{ opacity: 1, translateX: 0 }}
            transition={{ type: 'timing', duration: 400, delay: 100 }}
          >
            <TouchableOpacity
              style={[
                styles.categoryButton,
                selectedCategory === null && styles.categoryButtonActive,
                { backgroundColor: theme.colors.card },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setSelectedCategory(null);
              }}
            >
              <Text
                style={[
                  styles.categoryButtonText,
                  selectedCategory === null && styles.categoryButtonTextActive,
                  { color: selectedCategory === null ? '#fff' : theme.colors.text },
                ]}
              >
                All
              </Text>
            </TouchableOpacity>
          </MotiView>
          {categories.map((cat, index) => (
            <MotiView
              key={cat.value}
              from={{ opacity: 0, translateX: -20 }}
              animate={{ opacity: 1, translateX: 0 }}
              transition={{ type: 'timing', duration: 400, delay: 150 + index * 50 }}
            >
              <TouchableOpacity
                style={[
                  styles.categoryButton,
                  selectedCategory === cat.value && styles.categoryButtonActive,
                  { backgroundColor: theme.colors.card },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedCategory(cat.value);
                }}
              >
                <Text
                  style={[
                    styles.categoryButtonText,
                    selectedCategory === cat.value && styles.categoryButtonTextActive,
                    { color: selectedCategory === cat.value ? '#fff' : theme.colors.text },
                  ]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            </MotiView>
          ))}
        </ScrollView>

        {/* Content List */}
        <View style={styles.contentList}>
          {content.map((item, index) => {
            const accessible = canAccess(item);
            return (
              <MotiView
                key={item.id}
                from={{ opacity: 0, translateY: 20 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: 'timing', duration: 400, delay: 300 + index * 50 }}
              >
                <PremiumCard
                  onPress={() => {
                    if (accessible) {
                      navigation.navigate('ContentDetail', { contentId: item.id });
                    } else {
                      navigation.navigate('Pricing');
                    }
                  }}
                  variant={accessible ? 'default' : 'glass'}
                  delay={index * 50}
                  style={[
                    styles.contentCard,
                    !accessible && styles.contentCardLocked,
                  ]}
                >
                  <View style={styles.contentHeader}>
                    {item.content_type === 'article' ? (
                      <BookOpen size={24} color={theme.colors.primary} />
                    ) : (
                      <Video size={24} color={theme.colors.primary} />
                    )}
                    {item.is_pro_only && (
                      <View style={styles.proBadge}>
                        <Lock size={12} color="#fff" />
                        <Text style={styles.proBadgeText}>Pro</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.contentTitle, { color: theme.colors.text }]}>{item.title}</Text>
                  <Text style={[styles.contentCategory, { color: theme.colors.textSecondary }]}>
                    {categories.find((c) => c.value === item.category)?.label || item.category}
                  </Text>
                  {!accessible && (
                    <Text style={[styles.lockedText, { color: theme.colors.textSecondary }]}>
                      Upgrade to Pro to access
                    </Text>
                  )}
                </PremiumCard>
              </MotiView>
            );
          })}
        </View>

        {content.length === 0 && (
          <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
            No content available in this category
          </Text>
        )}
      </View>
    </ScrollView>
  );
}
