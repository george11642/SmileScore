import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth/context';
import { supabase } from '../lib/supabase/client';
import { BookOpen, Video, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react-native';
import { useColorScheme } from 'react-native';
import { LightTheme, DarkTheme } from '../lib/theme';

// Simple HTML parser for educational content
const parseHTMLContent = (html: string, theme: any) => {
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
  const insets = useSafeAreaInsets();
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
      .select('tier')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();
    if (data) {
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
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: theme.colors.primary }]}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const accessible = canAccess();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.colors.card, borderBottomColor: theme.colors.border }]}>
        <TouchableOpacity
          style={styles.backButtonHeader}
          onPress={() => navigation.goBack()}
        >
          <ArrowLeft size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          {content.content_type === 'article' ? (
            <BookOpen size={24} color={theme.colors.primary} />
          ) : (
            <Video size={24} color={theme.colors.primary} />
          )}
          {content.is_pro_only && (
            <View style={styles.proBadge}>
              <Lock size={12} color="#fff" />
              <Text style={styles.proBadgeText}>Pro</Text>
            </View>
          )}
        </View>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {!accessible ? (
          <View style={[styles.lockedContainer, { backgroundColor: theme.colors.card }]}>
            <Lock size={48} color={theme.colors.textSecondary} />
            <Text style={[styles.lockedTitle, { color: theme.colors.text }]}>
              Pro Content
            </Text>
            <Text style={[styles.lockedText, { color: theme.colors.textSecondary }]}>
              This content is available for Pro subscribers only. Upgrade to access advanced educational content.
            </Text>
            <TouchableOpacity
              style={[styles.upgradeButton, { backgroundColor: theme.colors.primary }]}
              onPress={() => navigation.navigate('Subscription')}
            >
              <Text style={styles.upgradeButtonText}>Upgrade to Pro</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Title and Category */}
            <View style={styles.titleSection}>
              <Text style={[styles.title, { color: theme.colors.text }]}>{content.title}</Text>
              <View style={styles.categoryBadge}>
                <Text style={[styles.categoryText, { color: theme.colors.primary }]}>
                  {categories.find((c) => c.value === content.category)?.label || content.category}
                </Text>
              </View>
            </View>

            {/* Content */}
            <View style={[styles.contentSection, { backgroundColor: theme.colors.card }]}>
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
                  {parseHTMLContent(content.content, theme)}
                </View>
              )}
            </View>

            {/* Completion Badge */}
            {viewed && (
              <View style={[styles.completionBadge, { backgroundColor: theme.colors.success + '20' }]}>
                <CheckCircle2 size={20} color={theme.colors.success} />
                <Text style={[styles.completionText, { color: theme.colors.success }]}>
                  Marked as completed
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButtonHeader: {
    marginRight: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#764ba2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  proBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  titleSection: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 12,
    lineHeight: 36,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(102, 126, 234, 0.1)',
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  contentSection: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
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
  contentText: {
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 12,
  },
  heading2: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
    lineHeight: 28,
  },
  heading3: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
    lineHeight: 24,
  },
  listContainer: {
    marginVertical: 8,
    marginLeft: 8,
  },
  listItem: {
    flexDirection: 'row',
    marginBottom: 8,
    paddingRight: 16,
  },
  listBullet: {
    fontSize: 16,
    marginRight: 8,
  },
  listText: {
    fontSize: 16,
    lineHeight: 24,
    flex: 1,
  },
  videoPlaceholder: {
    alignItems: 'center',
    padding: 20,
  },
  videoPlaceholderText: {
    fontSize: 14,
    marginTop: 12,
    marginBottom: 20,
    fontStyle: 'italic',
  },
  lockedContainer: {
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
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
  lockedTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
  },
  lockedText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  upgradeButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  upgradeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  completionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  completionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 18,
    marginBottom: 20,
  },
  backButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

