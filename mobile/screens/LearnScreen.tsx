import React, { useEffect, useState } from 'react';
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
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : LightTheme;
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
      .select('tier')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();
    if (data) {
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

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Educational Content</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Learn about proper oral hygiene techniques
        </Text>

        {/* Category Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
          <TouchableOpacity
            style={[
              styles.categoryButton,
              selectedCategory === null && styles.categoryButtonActive,
              { backgroundColor: theme.colors.card },
            ]}
            onPress={() => setSelectedCategory(null)}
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
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.value}
              style={[
                styles.categoryButton,
                selectedCategory === cat.value && styles.categoryButtonActive,
                { backgroundColor: theme.colors.card },
              ]}
              onPress={() => setSelectedCategory(cat.value)}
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
          ))}
        </ScrollView>

        {/* Content List */}
        <View style={styles.contentList}>
          {content.map((item) => {
            const accessible = canAccess(item);
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.contentCard,
                  { backgroundColor: theme.colors.card },
                  !accessible && styles.contentCardLocked,
                ]}
                onPress={() => {
                  if (accessible) {
                    // Navigate to content detail - would need to create ContentDetailScreen
                    // navigation.navigate('ContentDetail', { contentId: item.id });
                  }
                }}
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
              </TouchableOpacity>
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
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 24,
  },
  categoryScroll: {
    marginBottom: 24,
  },
  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  categoryButtonActive: {
    backgroundColor: '#667eea',
  },
  categoryButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  categoryButtonTextActive: {
    color: '#fff',
  },
  contentList: {
    gap: 16,
  },
  contentCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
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
  contentCardLocked: {
    opacity: 0.6,
  },
  contentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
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
  contentTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  contentCategory: {
    fontSize: 14,
  },
  lockedText: {
    fontSize: 12,
    marginTop: 8,
    fontStyle: 'italic',
  },
  emptyText: {
    textAlign: 'center',
    padding: 40,
    fontSize: 16,
  },
});

