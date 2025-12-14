import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { BookOpen, Video, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';
import { useResponsive } from '../utils/useResponsive';
import { responsiveBorderRadius } from '../utils/responsiveStyles';
import { PremiumCard } from '../components/ui/PremiumCard';
import { GlassView } from '../components/ui/GlassView';
import { HapticButton } from '../components/ui/HapticButton';
import { MotiView } from 'moti';

// Simple HTML parser for educational content
const parseHTMLContent = (html: string, theme: any, styles: any) => {
  const elements: React.ReactNode[] = [];
  let keyCounter = 0;

  // Split by HTML tags while preserving structure
  const parts: Array<{ type: 'text' | 'tag'; content: string; tag?: string; isClosing?: boolean }> = [];
  const tagRegex = /<(\/?)([a-z0-9]+)([^>]*)>/gi;
  let lastIndex = 0;
  let match;

  while ((match = tagRegex.exec(html)) !== null) {
    // Add text before tag
    if (match.index > lastIndex) {
      const text = html.substring(lastIndex, match.index);
      if (text.trim()) {
        parts.push({ type: 'text', content: text });
      }
    }
    // Add tag
    parts.push({
      type: 'tag',
      content: match[0],
      tag: match[2].toLowerCase(),
      isClosing: match[1] === '/',
    });
    lastIndex = match.index + match[0].length;
  }
  // Add remaining text
  if (lastIndex < html.length) {
    const text = html.substring(lastIndex);
    if (text.trim()) {
      parts.push({ type: 'text', content: text });
    }
  }

  // Process into React elements
  let currentListItems: string[] = [];
  let inList = false;
  let currentParagraph = '';
  let currentHeading = '';
  let headingLevel: 'h2' | 'h3' | null = null;

  const flushParagraph = () => {
    if (currentParagraph.trim()) {
      elements.push(
        <Text key={`p-${keyCounter++}`} style={[styles.contentText, { color: theme.colors.text }]}>
          {currentParagraph.trim()}
          {'\n\n'}
        </Text>
      );
      currentParagraph = '';
    }
  };

  const flushList = () => {
    if (currentListItems.length > 0) {
      elements.push(
        <View key={`ul-${keyCounter++}`} style={styles.listContainer}>
          {currentListItems.map((item, idx) => (
            <View key={`li-${keyCounter++}`} style={styles.listItem}>
              <Text style={[styles.listBullet, { color: theme.colors.text }]}>• </Text>
              <Text style={[styles.listText, { color: theme.colors.text }]}>{item.trim()}</Text>
            </View>
          ))}
        </View>
      );
      currentListItems = [];
      inList = false;
    }
  };

  const flushHeading = () => {
    if (currentHeading.trim() && headingLevel) {
      flushList();
      flushParagraph();
      const headingStyle = headingLevel === 'h2' ? styles.heading2 : styles.heading3;
      elements.push(
        <Text key={`h-${keyCounter++}`} style={[headingStyle, { color: theme.colors.text }]}>
          {currentHeading.trim()}
          {'\n\n'}
        </Text>
      );
      currentHeading = '';
      headingLevel = null;
    }
  };

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];

    if (part.type === 'tag') {
      if (part.tag === 'h2' || part.tag === 'h3') {
        if (part.isClosing) {
          flushHeading();
        } else {
          flushList();
          flushParagraph();
          headingLevel = part.tag as 'h2' | 'h3';
        }
      } else if (part.tag === 'p') {
        if (part.isClosing) {
          flushParagraph();
        } else {
          flushList();
        }
      } else if (part.tag === 'ul') {
        if (part.isClosing) {
          flushList();
        } else {
          flushParagraph();
          inList = true;
        }
      } else if (part.tag === 'li') {
        if (part.isClosing && currentParagraph.trim()) {
          currentListItems.push(currentParagraph);
          currentParagraph = '';
        }
      }
    } else if (part.type === 'text') {
      const text = part.content.trim();
      if (!text) continue;

      if (headingLevel) {
        currentHeading += text + ' ';
      } else if (inList) {
        currentParagraph += text + ' ';
      } else {
        currentParagraph += text + ' ';
      }
    }
  }

  flushHeading();
  flushList();
  flushParagraph();

  return elements.length > 0 ? elements : [<Text key="fallback" style={[styles.contentText, { color: theme.colors.text }]}>{html.replace(/<[^>]*>/g, '')}</Text>];
};

type EducationalContent = {
  id: string;
  title: string;
  content_type: 'article' | 'video';
  content: string;
  category: string;
  tags: string[] | null;
  is_pro_only: boolean;
};

const categories = [
  { value: 'brushing_technique', label: 'Brushing Technique' },
  { value: 'flossing_tips', label: 'Flossing Tips' },
  { value: 'understanding_score', label: 'Understanding Your Score' },
  { value: 'when_to_see_dentist', label: 'When to See a Dentist' },
  { value: 'basics', label: 'Oral Hygiene Basics' },
];

export default function ContentDetailScreen({ route, navigation }: any) {
  const { contentId } = route.params;
  const { user } = useAuth();
  const { scaling, insets } = useResponsive();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
  const [content, setContent] = useState<EducationalContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscriptionTier, setSubscriptionTier] = useState<string | null>(null);
  const [viewed, setViewed] = useState(false);

  useEffect(() => {
    if (user && contentId) {
      loadSubscriptionTier();
      loadContent();
    }
  }, [user, contentId]);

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
    if (!user || !contentId) return;

    try {
      const { data, error } = await supabase
        .from('educational_content')
        .select('*')
        .eq('id', contentId)
        .single();

      if (error) {
        console.error('Error loading content:', error);
        return;
      }

      if (data) {
        setContent(data);
        // Mark as viewed
        await markAsViewed(data.id);
      }
    } catch (error) {
      console.error('Error loading content:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsViewed = async (contentId: string) => {
    if (!user || viewed) return;

    try {
      // Check if already viewed
      const { data: existing } = await supabase
        .from('user_content_progress')
        .select('id')
        .eq('user_id', user.id)
        .eq('content_id', contentId)
        .single();

      if (!existing) {
        // Insert new progress record
        await supabase
          .from('user_content_progress')
          .insert({
            user_id: user.id,
            content_id: contentId,
            viewed_at: new Date().toISOString(),
            completed: true,
          });
        setViewed(true);
      } else {
        // Update existing record
        await supabase
          .from('user_content_progress')
          .update({
            viewed_at: new Date().toISOString(),
            completed: true,
          })
          .eq('id', existing.id);
        setViewed(true);
      }
    } catch (error) {
      console.error('Error marking content as viewed:', error);
    }
  };

  const canAccess = () => {
    if (!content) return false;
    if (!content.is_pro_only) return true;
    return subscriptionTier === 'pro';
  };

  // Guard against undefined scaling during initial render
  if (!scaling) {
    return null;
  }

  // Create scaling shortcuts for use in JSX
  const rs = scaling.scale;
  const rvs = scaling.verticalScale;
  const rms = scaling.moderateScale;

  const styles = useMemo(() => {
    
    return StyleSheet.create({
      container: {
        flex: 1,
      },
      centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
      },
      header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: rs(16),
        paddingVertical: rvs(12),
        paddingTop: insets.top + rvs(12),
        borderBottomWidth: 1,
      },
      backButtonHeader: {
        marginRight: rs(16),
        padding: 0,
      },
      headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rs(8),
        flex: 1,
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
      scrollView: {
        flex: 1,
      },
      content: {
        padding: rs(20),
        paddingTop: rvs(20),
        paddingBottom: insets.bottom + rvs(40),
      },
      titleSection: {
        marginBottom: rvs(24),
      },
      title: {
        fontSize: rms(28),
        fontWeight: '700',
        marginBottom: rvs(12),
        lineHeight: rms(36),
      },
      categoryBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: rs(12),
        paddingVertical: rvs(6),
        borderRadius: responsiveBorderRadius(12),
        backgroundColor: 'rgba(102, 126, 234, 0.1)',
      },
      categoryText: {
        fontSize: rms(12),
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
      },
      contentText: {
        fontSize: rms(16),
        lineHeight: rms(24),
        marginBottom: rvs(12),
      },
      heading2: {
        fontSize: rms(22),
        fontWeight: '700',
        marginTop: rvs(16),
        marginBottom: rvs(8),
        lineHeight: rms(28),
      },
      heading3: {
        fontSize: rms(18),
        fontWeight: '600',
        marginTop: rvs(12),
        marginBottom: rvs(6),
        lineHeight: rms(24),
      },
      listContainer: {
        marginVertical: rvs(8),
        marginLeft: rs(8),
      },
      listItem: {
        flexDirection: 'row',
        marginBottom: rvs(8),
        paddingRight: rs(16),
      },
      listBullet: {
        fontSize: rms(16),
        marginRight: rs(8),
      },
      listText: {
        fontSize: rms(16),
        lineHeight: rms(24),
        flex: 1,
      },
      videoPlaceholder: {
        alignItems: 'center',
        padding: rs(20),
      },
      videoPlaceholderText: {
        fontSize: rms(14),
        marginTop: rvs(12),
        marginBottom: rvs(20),
        fontStyle: 'italic',
      },
      lockedTitle: {
        fontSize: rms(24),
        fontWeight: '700',
        marginTop: rvs(16),
        marginBottom: rvs(8),
      },
      lockedText: {
        fontSize: rms(16),
        textAlign: 'center',
        marginBottom: rvs(24),
        lineHeight: rms(24),
      },
      completionText: {
        fontSize: rms(14),
        fontWeight: '600',
      },
      errorText: {
        fontSize: rms(18),
        marginBottom: rvs(20),
      },
    });
  }, [scaling, insets.bottom]);

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!content) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.errorText, { color: theme.colors.text }]}>Content not found</Text>
        <HapticButton
          title="Go Back"
          variant="primary"
          size="lg"
          onPress={() => navigation.goBack()}
          gradientColors={theme.gradients.primary}
          style={{ marginTop: rvs(20) }}
        />
      </View>
    );
  }

  const accessible = canAccess();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      {/* Glass Header */}
      <GlassView
        intensity={Platform.OS === 'ios' ? 80 : 0}
        style={[styles.header, { borderBottomColor: theme.colors.border }]}
      >
        <HapticButton
          variant="ghost"
          size="sm"
          onPress={() => navigation.goBack()}
          style={styles.backButtonHeader}
          icon={<ArrowLeft size={24} color={theme.colors.text} />}
        />
        <View style={styles.headerContent}>
          {content.content_type === 'article' ? (
            <BookOpen size={24} color={theme.colors.primary} />
          ) : (
            <Video size={24} color={theme.colors.primary} />
          )}
          {content.is_pro_only && (
            <PremiumCard
              variant="default"
              style={{ paddingHorizontal: rs(8), paddingVertical: rvs(4), marginLeft: rs(8) }}
              gradientColors={theme.gradients.primary}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(4) }}>
                <Lock size={12} color="#fff" />
                <Text style={styles.proBadgeText}>Pro</Text>
              </View>
            </PremiumCard>
          )}
        </View>
      </GlassView>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {!accessible ? (
          <MotiView
            from={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'timing', duration: 500 }}
          >
            <PremiumCard
              variant="default"
              style={{ alignItems: 'center', padding: rs(40) }}
            >
              <Lock size={48} color={theme.colors.textSecondary} />
              <Text style={[styles.lockedTitle, { color: theme.colors.text }]}>
                Pro Content
              </Text>
              <Text style={[styles.lockedText, { color: theme.colors.textSecondary }]}>
                This content is available for Pro subscribers only. Upgrade to access advanced educational content.
              </Text>
              <HapticButton
                title="Upgrade to Pro"
                variant="primary"
                size="lg"
                onPress={() => navigation.navigate('Pricing')}
                gradientColors={theme.gradients.primary}
                style={{ marginTop: rvs(24) }}
              />
            </PremiumCard>
          </MotiView>
        ) : (
          <>
            {/* Title and Category */}
            <MotiView
              from={{ opacity: 0, translateY: -10 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500 }}
            >
              <View style={styles.titleSection}>
                <Text style={[styles.title, { color: theme.colors.text }]}>{content.title}</Text>
                <PremiumCard
                  variant="outline"
                  style={{ alignSelf: 'flex-start', paddingHorizontal: rs(12), paddingVertical: rvs(6), marginTop: rvs(12) }}
                >
                  <Text style={[styles.categoryText, { color: theme.colors.primary }]}>
                    {categories.find((c) => c.value === content.category)?.label || content.category}
                  </Text>
                </PremiumCard>
              </View>
            </MotiView>

            {/* Content */}
            <MotiView
              from={{ opacity: 0, translateY: 20 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 500, delay: 200 }}
            >
              <PremiumCard variant="default" style={{ marginBottom: rvs(24) }}>
                {content.content_type === 'video' ? (
                  <View style={styles.videoPlaceholder}>
                    <Video size={48} color={theme.colors.textSecondary} />
                    <Text style={[styles.videoPlaceholderText, { color: theme.colors.textSecondary }]}>
                      Video content coming soon
                    </Text>
                    <Text style={[styles.contentText, { color: theme.colors.text }]}>
                      {content.content}
                    </Text>
                  </View>
                ) : (
                  <View>
                    {parseHTMLContent(content.content, theme, styles)}
                  </View>
                )}
              </PremiumCard>
            </MotiView>

            {/* Completion Badge */}
            {viewed && (
              <MotiView
                from={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', delay: 400 }}
              >
                <PremiumCard
                  variant="default"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: rs(8), padding: rvs(12) }}
                  gradientColors={theme.gradients.success}
                >
                  <CheckCircle2 size={20} color="#fff" />
                  <Text style={[styles.completionText, { color: '#fff' }]}>
                    Marked as completed
                  </Text>
                </PremiumCard>
              </MotiView>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

